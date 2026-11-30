/* Пропись иероглифов: порядок черточек и проверка рисунка пальцем или мышью.

   Геометрия черточек — из KanjiVG (© Ulrich Apel, CC BY-SA 3.0), чанк data/strokes.js
   собран build/build_strokes.py. Здесь: разбор SVG-пути в точки, оценка того, что
   человек провёл пальцем или мышью, и разметка доски для рисования.

   Вся математика — обычные функции без DOM: её проверяют автотесты build/tests/test_trace.js. */
(function () {
  "use strict";
  var JLPT = window.JLPT;
  var GRID = 109;          // сетка KanjiVG: viewBox 0 0 109 109
  var TOL = 8.5;           // допуск в единицах сетки: ~8 % ширины иероглифа

  /* ------------------------------------------------ разбор пути ---------- */
  var NUM_RE = /-?(?:\d+\.\d*|\.\d+|\d+)(?:e[-+]?\d+)?/gi;
  var CMD_RE = /([MmLlHhVvCcSsQqTtAaZz])([^MmLlHhVvCcSsQqTtAaZz]*)/g;

  function numbers(text) {
    var found = String(text).match(NUM_RE) || [];
    var out = [];
    for (var i = 0; i < found.length; i++) {
      var v = parseFloat(found[i]);
      if (isFinite(v)) out.push(v);
    }
    return out;
  }

  function dist(a, b) {
    var dx = a[0] - b[0], dy = a[1] - b[1];
    return Math.sqrt(dx * dx + dy * dy);
  }
  function polylineLength(pts) {
    var sum = 0;
    for (var i = 1; i < pts.length; i++) sum += dist(pts[i - 1], pts[i]);
    return sum;
  }
  function pushPoint(pts, p, dedupe) {
    if (dedupe && pts.length) {
      var last = pts[pts.length - 1];
      if (Math.abs(last[0] - p[0]) < 0.2 && Math.abs(last[1] - p[1]) < 0.2) return;
    }
    pts.push([p[0], p[1]]);
  }
  function lineTo(pts, from, to, step) {
    var n = Math.max(1, Math.min(120, Math.ceil(dist(from, to) / step)));
    for (var i = 1; i <= n; i++) {
      var t = i / n;
      pushPoint(pts, [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t], true);
    }
  }
  function cubicTo(pts, p0, c1, c2, p3, step) {
    var rough = dist(p0, c1) + dist(c1, c2) + dist(c2, p3);
    var n = Math.max(2, Math.min(80, Math.ceil(rough / step)));
    for (var i = 1; i <= n; i++) {
      var t = i / n, m = 1 - t;
      var a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, d = t * t * t;
      pushPoint(pts, [a * p0[0] + b * c1[0] + c * c2[0] + d * p3[0],
                      a * p0[1] + b * c1[1] + c * c2[1] + d * p3[1]], true);
    }
  }
  function quadTo(pts, p0, c1, p2, step) {
    // квадратичную кривую превращаем в кубическую: в KanjiVG её нет, но путь должен разбираться любой
    cubicTo(pts, p0,
      [p0[0] + 2 / 3 * (c1[0] - p0[0]), p0[1] + 2 / 3 * (c1[1] - p0[1])],
      [p2[0] + 2 / 3 * (c1[0] - p2[0]), p2[1] + 2 / 3 * (c1[1] - p2[1])], p2, step);
  }

  /* d-строка SVG → ломаная точка за точкой. Поддерживаются M/L/H/V/C/S/Q/T/Z
     в абсолютном и относительном написании; дуги A (в KanjiVG их нет) заменяются
     прямой, чтобы разбор никогда не падал. */
  function flattenPath(d, stepSize) {
    var step = Math.max(0.4, stepSize || 1.6);
    var text = String(d || "");
    var pts = [];
    var cur = [0, 0], start = [0, 0], prevCtrl = null, prevCmd = "";
    var m;
    CMD_RE.lastIndex = 0;
    while ((m = CMD_RE.exec(text))) {
      var cmd = m[1];
      var nums = numbers(m[2]);
      var rel = cmd === cmd.toLowerCase();
      var up = cmd.toUpperCase();
      var i = 0;

      if (up === "M" || up === "L") {
        for (i = 0; i + 1 < nums.length; i += 2) {
          var absolute = !rel || (up === "M" && i === 0);
          var nx = absolute ? nums[i] : cur[0] + nums[i];
          var ny = absolute ? nums[i + 1] : cur[1] + nums[i + 1];
          if (up === "M") {
            if (!pts.length || i > 0) pushPoint(pts, [nx, ny], false);
            start = [nx, ny];
          } else {
            lineTo(pts, cur, [nx, ny], step);
          }
          cur = [nx, ny];
          prevCtrl = null;
        }
      } else if (up === "H" || up === "V") {
        for (i = 0; i < nums.length; i++) {
          var hx = up === "H" ? (rel ? cur[0] + nums[i] : nums[i]) : cur[0];
          var hy = up === "V" ? (rel ? cur[1] + nums[i] : nums[i]) : cur[1];
          lineTo(pts, cur, [hx, hy], step);
          cur = [hx, hy];
          prevCtrl = null;
        }
      } else if (up === "C") {
        for (i = 0; i + 5 < nums.length; i += 6) {
          var c1 = [rel ? cur[0] + nums[i] : nums[i], rel ? cur[1] + nums[i + 1] : nums[i + 1]];
          var c2 = [rel ? cur[0] + nums[i + 2] : nums[i + 2], rel ? cur[1] + nums[i + 3] : nums[i + 3]];
          var p3 = [rel ? cur[0] + nums[i + 4] : nums[i + 4], rel ? cur[1] + nums[i + 5] : nums[i + 5]];
          cubicTo(pts, cur, c1, c2, p3, step);
          cur = p3;
          prevCtrl = c2;
        }
      } else if (up === "S") {
        for (i = 0; i + 3 < nums.length; i += 4) {
          var mirror = (prevCmd === "C" || prevCmd === "S")
            ? [2 * cur[0] - prevCtrl[0], 2 * cur[1] - prevCtrl[1]]
            : [cur[0], cur[1]];
          var s2 = [rel ? cur[0] + nums[i] : nums[i], rel ? cur[1] + nums[i + 1] : nums[i + 1]];
          var s3 = [rel ? cur[0] + nums[i + 2] : nums[i + 2], rel ? cur[1] + nums[i + 3] : nums[i + 3]];
          cubicTo(pts, cur, mirror, s2, s3, step);
          cur = s3;
          prevCtrl = s2;
        }
      } else if (up === "Q") {
        for (i = 0; i + 3 < nums.length; i += 4) {
          var q1 = [rel ? cur[0] + nums[i] : nums[i], rel ? cur[1] + nums[i + 1] : nums[i + 1]];
          var q2 = [rel ? cur[0] + nums[i + 2] : nums[i + 2], rel ? cur[1] + nums[i + 3] : nums[i + 3]];
          quadTo(pts, cur, q1, q2, step);
          cur = q2;
          prevCtrl = q1;
        }
      } else if (up === "T") {
        for (i = 0; i + 1 < nums.length; i += 2) {
          var tm = (prevCmd === "Q" || prevCmd === "T")
            ? [2 * cur[0] - prevCtrl[0], 2 * cur[1] - prevCtrl[1]]
            : [cur[0], cur[1]];
          var t2 = [rel ? cur[0] + nums[i] : nums[i], rel ? cur[1] + nums[i + 1] : nums[i + 1]];
          quadTo(pts, cur, tm, t2, step);
          cur = t2;
          prevCtrl = tm;
        }
      } else if (up === "A") {
        // дуги в KanjiVG не встречаются: ведём прямой, чтобы разбор не ломался
        for (i = 6; i + 1 < nums.length; i += 7) {
          var ax = rel ? cur[0] + nums[i] : nums[i];
          var ay = rel ? cur[1] + nums[i + 1] : nums[i + 1];
          lineTo(pts, cur, [ax, ay], step);
          cur = [ax, ay];
          prevCtrl = null;
        }
      } else if (up === "Z") {
        lineTo(pts, cur, start, step);
        cur = start;
        prevCtrl = null;
      }
      prevCmd = up;
    }
    if (!pts.length) pts.push([0, 0]);
    return pts;
  }

  /* ------------------------------------------------- черточка ----------- */
  /* Как надо вести черту: «слева направо», «сверху вниз», «с изгибом». Нужно,
     чтобы подсказка после ошибки была словами, а не «см. картинку». */
  function directionText(pts) {
    var a = pts[0], b = pts[pts.length - 1];
    var dx = b[0] - a[0], dy = b[1] - a[1];
    if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return "короткий крючок";
    if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? "слева направо" : "справа налево";
    return dy > 0 ? "сверху вниз" : "снизу вверх";
  }
  function bendAmount(pts) {
    var a = pts[0], b = pts[pts.length - 1];
    var len = dist(a, b);
    if (len < 6) return 0;
    var max = 0;
    for (var i = 1; i < pts.length - 1; i++) {
      var t = ((pts[i][0] - a[0]) * (b[0] - a[0]) + (pts[i][1] - a[1]) * (b[1] - a[1])) / (len * len);
      var px = a[0] + (b[0] - a[0]) * t, py = a[1] + (b[1] - a[1]) * t;
      max = Math.max(max, dist(pts[i], [px, py]));
    }
    return max;
  }
  // Форма черточки по-русски: то, что говоришь вслух, когда показываешь порядок.
  var SHAPE_NAMES = {
    "㇐": "горизонтальная", "㇑": "вертикальная слева", "㇒": "падающая вертикальная",
    "㇓": "вертикальная с крюком вправо", "㇔": "короткая падающая", "㇕": "горизонтальная с углом",
    "㇖": "горизонтальная с крюком", "㇗": "вертикальная с углом", "㇘": "ломаная",
    "㇙": "вертикальная с острым углом", "㇚": "вертикальная с крюком вверх",
    "㇛": "вертикальная с изгибом", "㇜": "диагональная с изгибом", "㇝": "вертикальная с двойным углом",
    "㇟": "горизонтальная с вертикальным спуском", "㇠": "горизонтальная с крюком вверх",
    "㇡": "вертикальная с изгибом вниз", "㇢": "крючок слева", "㇣": "короткая диагональная"
  };

  var strokeCache = {};
  function strokeOf(d, typeCode) {
    var key = d + "|" + (typeCode || "");
    if (strokeCache[key]) return strokeCache[key];
    var pts = flattenPath(d);
    var bend = bendAmount(pts);
    var shape = SHAPE_NAMES[typeCode || ""] || "";
    var info = {
      d: d,
      pts: pts,
      start: pts[0],
      end: pts[pts.length - 1],
      len: polylineLength(pts),
      dir: directionText(pts),
      curved: bend > 7,
      shape: shape,
      label: (shape || directionText(pts)) + (bend > 7 ? " · с изгибом" : "")
    };
    strokeCache[key] = info;
    return info;
  }

  /* -------------------------------------------------- оценка ------------- */
  function resample(pts, count) {
    if (pts.length < 2) return pts.map(function (p) { return [p[0], p[1]]; });
    var total = polylineLength(pts);
    if (total <= 0) return [pts[0].slice()];
    var every = total / (count - 1);
    var out = [pts[0].slice()], walked = 0, i = 1;
    while (out.length < count && i < pts.length) {
      var seg = dist(pts[i - 1], pts[i]);
      if (walked + seg >= every && seg > 0) {
        var t = (every - walked) / seg;
        var nx = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t;
        var ny = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t;
        out.push([nx, ny]);
        pts = [[nx, ny]].concat(pts.slice(i));
        i = 1; walked = 0;
      } else {
        walked += seg; i++;
      }
    }
    while (out.length < count) out.push(pts[pts.length - 1].slice());
    return out;
  }
  function coveredCount(from, against, radius) {
    var hit = 0;
    for (var i = 0; i < from.length; i++) {
      for (var j = 0; j < against.length; j++) {
        if (dist(from[i], against[j]) <= radius) { hit++; break; }
      }
    }
    return hit;
  }
  // «правее / левее / выше / ниже»: куда дотянуть рисунок до нужной точки.
  function sideText(from, to) {
    var dx = to[0] - from[0], dy = to[1] - from[1];
    var parts = [];
    if (dx > 3) parts.push("правее"); else if (dx < -3) parts.push("левее");
    if (dy > 3) parts.push("ниже"); else if (dy < -3) parts.push("выше");
    if (!parts.length) return "чуть ближе к нужному месту";
    return parts.join(" и ");
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function ordinal(n) { return (n + 1) + "-я"; }

  /* Оценка одной проведённой черточки.
     ref — эталон (strokeOf), userPts — точки пальца или мыши в тех же единицах сетки.
     ok — черточка принята; score 0..100; why — что поправить словами. */
  function scoreStroke(ref, userPts, strokeNumber) {
    var user = (userPts || []).filter(function (p) { return p && isFinite(p[0]) && isFinite(p[1]); });
    if (user.length < 2) {
      return { ok: false, score: 0, coverage: 0, why: ["Нужно провести черточку, а не поставить точку."] };
    }
    var uLen = polylineLength(user);
    var refSamples = resample(ref.pts, 40);
    var userSamples = resample(user, 48);
    var coverage = coveredCount(refSamples, userSamples, TOL) / refSamples.length;
    var strays = 1 - coveredCount(userSamples, refSamples, TOL * 2) / userSamples.length;
    var startDist = dist(user[0], ref.start);
    var endDist = dist(user[user.length - 1], ref.end);
    var startScore = clamp(1 - startDist / (2.2 * TOL), 0, 1);
    var endScore = clamp(1 - endDist / (2.2 * TOL), 0, 1);
    var reverse = coverage > 0.45 && dist(user[0], ref.end) + 4 < startDist;
    var tooShort = uLen < 0.45 * ref.len;
    var tooLong = uLen > 2.4 * ref.len;
    // Короткие черточки (丶, 、, маленькие крючки) бывают длиной 5–8 клеток сетки,
    // поэтому порог «не точка, а черточка» берём пропорционально самой черточке.
    var minLen = Math.min(9, ref.len * 0.6);

    var score = 100 * (0.55 * coverage + 0.16 * startScore + 0.14 * endScore +
                       0.15 * (1 - strays) - (tooLong ? 0.08 : 0) - (reverse ? 0.14 : 0));
    score = Math.max(0, Math.min(100, Math.round(score)));
    var ok = score >= 70 && coverage >= 0.55 && !reverse && !tooShort && uLen >= minLen;

    var why = [];
    var where = strokeNumber === undefined ? "" : "сейчас нужна " + ordinal(strokeNumber) + " черточка (" + ref.label + ")";
    if (reverse) {
      why.push("Черточка «" + ref.dir + "» ведётся в другую сторону: начинайте там, где она начинается.");
    } else if (coverage < 0.55 && where) {
      why.push("Рисунок не совпал: " + where + ".");
    }
    if (startDist > TOL * 1.2) why.push("Начинайте черточку " + sideText(user[0], ref.start) + ".");
    if (endDist > TOL * 1.2) why.push("Доведите черточку до конца — она кончается " + sideText(user[user.length - 1], ref.end) + ".");
    if (tooShort) why.push("Черточка оборвалась на середине: ведите её целиком (" + ref.label + ").");
    if (strays > 0.35) why.push("Часть рисунка ушла в сторону от черточки — ведите по направляющей.");
    if (ok && !why.length) why.push("Черточка «" + ref.label + "» ведена верно.");
    return { ok: ok, score: score, coverage: Math.round(coverage * 100), strays: Math.round(strays * 100),
             startDist: Math.round(startDist), endDist: Math.round(endDist), reverse: reverse,
             tooShort: tooShort, length: Math.round(uLen), why: why };
  }

  /* --------------------------------------------------- доска ------------- */
  function dFromPoints(pts) {
    if (!pts.length) return "";
    var out = "M" + pts[0][0].toFixed(1) + "," + pts[0][1].toFixed(1);
    for (var i = 1; i < pts.length; i++) out += "L" + pts[i][0].toFixed(1) + "," + pts[i][1].toFixed(1);
    return out;
  }
  function gridHtml() {
    // Клетка прописи: рамка, середины и диагонали — по ним видно, где начинается черточка.
    return "<g class='trace-grid'>" +
      "<path class='frame' d='M4,4H105V105H4Z'/>" +
      "<path class='mid' d='M54.5,4V105'/>" +
      "<path class='mid' d='M4,54.5H105'/>" +
      "<path class='mid' d='M8,8L101,101'/>" +
      "<path class='mid' d='M101,8L8,101'/>" +
      "</g>";
  }
  function numberMark(stroke, index) {
    var p = stroke.start;
    var x = clamp(p[0] - 11, 3, 98), y = clamp(p[1] - 9, 8, 100);
    return "<g class='trace-num'><circle cx='" + x.toFixed(1) + "' cy='" + y.toFixed(1) + "' r='7.5'/><text x='" +
      x.toFixed(1) + "' y='" + (y + 3.4).toFixed(1) + "'>" + (index + 1) + "</text></g>";
  }

  /* Разметка доски. st: { at — номер текущей черточки, done — [{i, ok, score}],
     live — точки текущего движения, rejected — отвергнутый рисунок, show — показать эталон. */
  function board(q, st, guide) {
    var strokes = q.strokes;
    var ghost = "";
    if (guide === "ghost") {
      ghost = "<g class='trace-ghost'>" + strokes.map(function (s) {
        return "<path d='" + s.d + "'/>";
      }).join("") + "</g>";
    }
    var accepted = "<g class='trace-done'>" + (st.done || []).filter(function (r) { return r.ok; }).map(function (r) {
      return "<path d='" + strokes[r.i].d + "'/>";
    }).join("") + "</g>";
    var wrong = st.rejected ? "<path class='trace-wrong' d='" + dFromPoints(st.rejected) + "'/>" : "";
    var guideNow = "";
    if (guide !== "none" && strokes[st.at]) guideNow = "<path class='trace-guide' d='" + strokes[st.at].d + "'/>";
    var show = st.show && strokes[st.at] ? "<path class='trace-show' d='" + strokes[st.at].d + "'/>" : "";
    var marks = "";
    if (guide !== "none" && strokes[st.at]) marks = numberMark(strokes[st.at], st.at);
    // Слой живого рисунка есть всегда: тренажёр дописывает ему d на каждом движении
    // пальца, не перерисовывая всю доску.
    var live = "<path class='trace-live' id='trace-live' d='" + dFromPoints(st.live || []) + "'/>";
    return "<svg class='trace-board' id='trace-board' viewBox='0 0 109 109' role='img' " +
      "aria-label='доска для прописи иероглифа " + JLPT.esc(q.char) + "'>" +
      gridHtml() + ghost + accepted + guideNow + show + live + wrong + marks + "</svg>";
  }

  // Строка-счётчик черточек: какие уже проведены, какая сейчас.
  function strokeChips(q, st) {
    return q.strokes.map(function (s, i) {
      var rec = (st.done || []).filter(function (r) { return r.i === i; })[0];
      var cls = rec ? (rec.ok ? "ok" : "no") : (i === st.at ? "now" : "todo");
      return "<span class='trace-stroke " + cls + "'>" + (i + 1) + (rec ? (rec.ok ? " ✓" : " ✗") : "") + "</span>";
    }).join("");
  }

  JLPT.traceMath = {
    grid: GRID, tol: TOL,
    flattenPath: flattenPath, strokeOf: strokeOf, resample: resample,
    scoreStroke: scoreStroke, dFromPoints: dFromPoints, polylineLength: polylineLength,
    directionText: directionText, sideText: sideText
  };
  JLPT.traceBoard = board;
  JLPT.traceChips = strokeChips;

  /* Статичная картинка порядка черточек (для карточки иероглифа): все черточки
     и номер у начала каждой — по нему видно, с какой черточки начинают писать. */
  JLPT.tracePreview = function (char) {
    var strokes = JLPT.traceStrokes(char);
    if (!strokes) return "";
    return "<svg class='trace-preview' viewBox='0 0 109 109' role='img' aria-label='порядок черточек " +
      JLPT.esc(char) + "'>" + gridHtml() +
      strokes.map(function (s) { return "<path d='" + s.d + "'/>"; }).join("") +
      strokes.map(function (s, i) { return numberMark(s, i); }).join("") + "</svg>";
  };

  /* Порядок черточек для иероглифа: строки d из чанка → объекты с точками и подсказками.
     Возвращает null, если геометрии нет (тогда режим этот иероглиф пропускает). */
  JLPT.traceStrokes = function (char) {
    var paths = JLPT.strokePaths ? JLPT.strokePaths(char) : null;
    if (!paths || !paths.length) return null;
    var out = [];
    for (var i = 0; i < paths.length; i++) out.push(strokeOf(paths[i]));
    return out;
  };
})();
