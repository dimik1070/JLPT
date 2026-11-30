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
    // cum[i] — расстояние от начала черточки до i-й точки: по нему видно, какую
    // часть черточки человек уже провёл и сколько осталось до конца.
    var cum = [0];
    for (var i = 1; i < pts.length; i++) cum.push(cum[i - 1] + dist(pts[i - 1], pts[i]));
    var info = {
      d: d,
      pts: pts,
      cum: cum,
      start: pts[0],
      end: pts[pts.length - 1],
      len: cum[cum.length - 1],
      dir: directionText(pts),
      curved: bend > 7,
      shape: shape,
      label: (shape || directionText(pts)) + (bend > 7 ? " · с изгибом" : "")
    };
    strokeCache[key] = info;
    return info;
  }

  /* -------------------------------------------------- оценка ------------- */
  /* Насколько строго принимается черточка.

     «Доводить до конца» значит: хвост черточки — последние проценты её длины —
     обязан быть проведён. reach — до какой доли длины черточки дотянулся рисунок
     (1 = до самого конца), begin — от какой доли начал (1 = с самого начала).
     Дополнительно конец рисунка должен оказаться рядом с концом черточки (endTol —
     во сколько раз шире допуска TOL). */
  var LEVELS = {
    soft: {
      key: "soft", name: "свободная", note: "важно попасть в черточку",
      coverage: 0.55, reach: 0.0, begin: 0.0, endTol: 2.6, strayMax: 0.5,
      lenLo: 0.45, lenHi: 2.4, scoreLo: 70, tailCells: 1e9, tailPct: 0, headCells: 1e9, headPct: 0
    },
    strict: {
      key: "strict", name: "строгая", note: "черточку нужно доводить до конца",
      coverage: 0.78, reach: 0.85, begin: 0.8, endTol: 1.6, strayMax: 0.42,
      lenLo: 0.55, lenHi: 2.6, scoreLo: 76, tailCells: 2, tailPct: 0.06, headCells: 2, headPct: 0.12
    },
    hard: {
      key: "hard", name: "очень строгая", note: "до конца и строго по линии",
      coverage: 0.84, reach: 0.94, begin: 0.9, endTol: 1.4, strayMax: 0.35,
      lenLo: 0.7, lenHi: 2.2, scoreLo: 82, tailCells: 1.2, tailPct: 0.04, headCells: 1.2, headPct: 0.08
    }
  };
  var DEFAULT_LEVEL = "strict";
  function levelOf(name) { return LEVELS[name] || LEVELS[DEFAULT_LEVEL]; }

  var REF_SAMPLES = 48;    // на сколько отрезков делим эталон при проверке совпадения
  var USER_SAMPLES = 56;   // и на сколько — то, что провёл человек

  /* Насколько далеко по черточке прошёл палец: каждая точка рисунка проецируется на
     ломаную KanjiVG в её БЛИЖАЙШЕЕ место, и берётся самое дальнее из этих положений.
     Важно, что ближайшее: у прямой черточки все её отрезки лежат на одной линии, и
     простая проекция «на любой отрезок» показала бы, что палец дошёл до конца, даже
     если он остановился в десяти клетках до него. */
  function arcRange(ref, userPts) {
    var pts = ref.pts, cum = ref.cum, n = pts.length;
    var lo = Infinity, hi = -1, hits = 0;
    for (var k = 0; k < userPts.length; k++) {
      var p = userPts[k];
      var bestD = Infinity, bestS = -1;
      for (var i = 1; i < n; i++) {
        var a = pts[i - 1], b = pts[i];
        var vx = b[0] - a[0], vy = b[1] - a[1];
        var l2 = vx * vx + vy * vy;
        if (!l2) continue;
        var t = clamp(((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / l2, 0, 1);
        var d = dist(p, [a[0] + vx * t, a[1] + vy * t]);
        if (d > TOL) continue;
        var s = cum[i - 1] + Math.sqrt(l2) * t;
        // Ближайшая точка ломаной — честное положение пальца на черточке.
        if (bestD === Infinity || d < bestD - 1e-9 || (Math.abs(d - bestD) < 1e-9 && s < bestS)) { bestD = d; bestS = s; }
      }
      if (bestS >= 0 && bestD <= TOL) { hits++; if (bestS < lo) lo = bestS; if (bestS > hi) hi = bestS; }
    }
    if (hi < 0) return { hits: 0, lo: 0, hi: 0, len: 0 };
    return { hits: hits, lo: lo, hi: hi, len: hi - lo };
  }
  // Точка эталона на заданном расстоянии от его начала.
  function pointAtArc(ref, s) {
    var pts = ref.pts, cum = ref.cum;
    for (var i = 1; i < pts.length; i++) {
      if (cum[i] >= s) {
        var seg = cum[i] - cum[i - 1];
        var t = seg > 0 ? clamp((s - cum[i - 1]) / seg, 0, 1) : 0;
        return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t,
                pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t];
      }
    }
    return pts[pts.length - 1].slice();
  }
  // Часть эталона от s1 до s2 — чтобы на доске нарисовать ровно то, что не дописано.
  function sliceRef(ref, from, to) {
    if (to <= from + 0.5) return [];
    var out = [pointAtArc(ref, from)];
    for (var i = 0; i < ref.pts.length; i++) {
      if (ref.cum[i] > from && ref.cum[i] < to) out.push(ref.pts[i]);
    }
    out.push(pointAtArc(ref, to));
    return out;
  }

  /* Что человек провёл относительно эталона: где начал, куда дотянулся, сколько
     ушло в сторону. Отдельно от итогового решения — нужно и для живого отчёта на
     доске, пока палец ещё идёт. */
  function strokeMetrics(ref, user, refSamples) {
    var rs = refSamples || resample(ref.pts, REF_SAMPLES);
    var us = resample(user, USER_SAMPLES);
    var n = rs.length;
    var hit = 0;
    for (var i = 0; i < n; i++) {
      for (var j = 0; j < us.length; j++) {
        if (dist(rs[i], us[j]) <= TOL) { hit++; break; }
      }
    }
    var arc = arcRange(ref, us);
    var coverage = hit / n;
    var strays = 1 - coveredCount(us, rs, TOL * 2) / us.length;
    return {
      refSamples: rs, arc: arc, coverage: coverage, strays: strays,
      reach: ref.len ? clamp(arc.hi / ref.len, 0, 1) : 0,        // до какой доли длины дотянулся
      begin: ref.len ? clamp(1 - arc.lo / ref.len, 0, 1) : 0,    // от какой доли начал
      tailGap: Math.max(0, ref.len - arc.hi),                    // сколько клеток не дописано
      headGap: Math.max(0, arc.lo),                              // сколько пропущено в начале
      tailPts: arc.hi < ref.len ? sliceRef(ref, arc.hi, ref.len) : [],
      headPts: arc.lo > 0.5 ? sliceRef(ref, 0, arc.lo) : []
    };
  }

  // Живой отчёт: сколько эталонной черточки уже проведено (для полоски прогресса и
  // для закрашивания пройденной части). Считается по укрупнённой ломаной — быстро.
  function progressOf(ref, userPts) {
    var user = (userPts || []).filter(function (p) { return p && isFinite(p[0]) && isFinite(p[1]); });
    if (user.length < 2) return { frac: 0, from: 0, to: 0, part: [] };
    var arc = arcRange(ref, resample(user, 30));
    var from = arc.lo, to = arc.hi;
    return { frac: ref.len ? clamp(to / ref.len, 0, 1) : 0, from: from, to: to, part: sliceRef(ref, from, to) };
  }

  /* Оценка одной проведённой черточки.
     ref — эталон (strokeOf), userPts — точки пальца или мыши в тех же единицах сетки.
     level — строгость ("soft" | "strict" | "hard"); по умолчанию строгая: черточку
     нужно довести до конца. ok — черточка принята; score 0..100; why — что поправить
     словами; missHead/missTail — d-строки ненаписанных начала и хвоста для доски. */
  function scoreStroke(ref, userPts, strokeNumber, level) {
    var L = levelOf(level);
    var user = (userPts || []).filter(function (p) { return p && isFinite(p[0]) && isFinite(p[1]); });
    if (user.length < 2) {
      return { ok: false, score: 0, coverage: 0, reach: 0, begin: 0, level: L.key, tailGap: 0, headGap: 0,
               missHead: "", missTail: "", why: ["Нужно провести черточку, а не поставить точку."] };
    }
    var uLen = polylineLength(user);
    var m = strokeMetrics(ref, user);
    var coverage = m.coverage, reach = m.reach, begin = m.begin, strays = m.strays;
    var startDist = dist(user[0], ref.start);
    var endDist = dist(user[user.length - 1], ref.end);
    var startScore = clamp(1 - startDist / (2.2 * TOL), 0, 1);
    var endScore = clamp(1 - endDist / (2.2 * TOL), 0, 1);
    var reverse = coverage > 0.45 && dist(user[0], ref.end) + 4 < startDist;
    var tooShort = uLen < 0.45 * ref.len;
    // «Слишком длинно» — про лишние петли, а промер начинается с 12 клеток: короткая
    // черточка (丶, 、) от дрожи руки и так выходит длиннее самой себя в несколько раз.
    var longBase = Math.max(ref.len, 12);
    var tooLong = uLen > 2.4 * longBase;
    var short = uLen < L.lenLo * ref.len, long = uLen > L.lenHi * longBase;
    // Короткие черточки (丶, 、, маленькие крючки) бывают длиной 5–8 клеток сетки,
    // поэтому порог «не точка, а черточка» берём пропорционально самой черточке.
    var minLen = Math.min(9, ref.len * 0.6);
    // Сколько осталось не дописанным: для длинной черточки — последние проценты её
    // длины, для короткой — несколько клеток (иначе крючок в 6 клеток невозможно
    // было бы «довести» в принципе).
    var tailAllowed = L.tailCells + L.tailPct * ref.len;
    var headAllowed = L.headCells + L.headPct * ref.len;
    var unfinished = m.tailGap > tailAllowed + 0.5;
    var unstarted = m.headGap > headAllowed + 0.5;
    var endFar = endDist > L.endTol * TOL;
    var tailGap = Math.round(m.tailGap), headGap = Math.round(m.headGap);

    var score = 100 * (0.34 * coverage + 0.09 * startScore + 0.11 * endScore +
                       0.11 * (1 - strays) + 0.25 * reach + 0.10 * begin -
                       (tooLong ? 0.08 : 0) - (reverse ? 0.14 : 0));
    score = Math.max(0, Math.min(100, Math.round(score)));
    var ok = score >= L.scoreLo && coverage >= L.coverage && !reverse && !tooShort &&
             !short && !long && !unfinished && !unstarted && !endFar &&
             strays <= L.strayMax && uLen >= minLen;

    var why = [];
    var where = strokeNumber === undefined ? "" : "сейчас нужна " + ordinal(strokeNumber) + " черточка (" + ref.label + ")";
    if (reverse) {
      why.push("Черточка «" + ref.dir + "» ведётся в другую сторону: начинайте там, где она начинается.");
    } else if (coverage < L.coverage && where) {
      why.push("Рисунок не совпал: " + where + ".");
    }
    if (unstarted) {
      why.push("Черточка начата не с начала: пропущено ~" + headGap + " клеток в начале — ставьте палец на кружок с номером.");
    }
    if (unfinished) {
      var fromPt = m.tailPts[0] || ref.end;
      why.push("Черточка не доведена до конца: не хватает ~" + tailGap + " клеток — ведите её дальше " +
               sideText(fromPt, ref.end) + " до конца черточки.");
    } else if (endFar) {
      why.push("Палец оторвался слишком далеко от конца черточки: дотяните ещё ~" +
               Math.round(endDist) + " клеток (" + sideText(user[user.length - 1], ref.end) + ").");
    } else if (endDist > TOL * 1.2 && L.key !== "soft") {
      why.push("Конец черточки чуть не достигнут: точите там, где " + sideText(user[user.length - 1], ref.end) + ".");
    }
    if (tooShort && !unfinished) why.push("Черточка оборвана: ведите её целиком (" + ref.label + ").");
    if (short && !tooShort && !unfinished && !unstarted && L.key !== "soft") why.push("Рисунок короче черточки: ведите её от начала до конца (" + ref.label + ").");
    if (long) why.push("Рисунок длиннее черточки: ведите одним движением по направляющей, без лишних петель.");
    if (strays > L.strayMax) why.push("Часть рисунка ушла в сторону от черточки — ведите по направляющей.");
    if (ok && !why.length) why.push("Черточка «" + ref.label + "» ведена верно, от начала до конца.");
    return {
      ok: ok, score: score, coverage: Math.round(coverage * 100), strays: Math.round(strays * 100),
      reach: Math.round(reach * 100), begin: Math.round(begin * 100), level: L.key,
      unfinished: unfinished, unstarted: unstarted, endFar: endFar,
      tailGap: tailGap, headGap: headGap,
      // Подсветка ненаписанного возвращается только когда она действительно нужна:
      // принята черточка или нет — решает уровень строгости, а не наличие остатка.
      missHead: m.headGap > headAllowed && m.headPts.length > 1 ? dFromPoints(m.headPts) : "",
      missTail: m.tailGap > tailAllowed && m.tailPts.length > 1 ? dFromPoints(m.tailPts) : "",
      startDist: Math.round(startDist), endDist: Math.round(endDist), reverse: reverse,
      tooShort: tooShort, length: Math.round(uLen), why: why
    };
  }

  // Ломаная → равные по длине отрезки: так рисунок и эталон сравниваются по точкам.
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
     live — точки текущего движения, rejected — отвергнутый рисунок, part — уже
     проведённая часть нужной черточки, miss — {head, tail} не дописанные концы,
     show — показать эталон. */
  function board(q, st, guide) {
    var strokes = q.strokes;
    var now = strokes[st.at];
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
    var miss = "";
    if (st.miss) {
      if (st.miss.head) miss += "<path class='trace-miss-head' d='" + st.miss.head + "'/>";
      if (st.miss.tail) miss += "<path class='trace-miss-tail' d='" + st.miss.tail + "'/>";
    }
    var guideNow = "", marks = "", part = "";
    if (guide !== "none" && now) {
      guideNow = "<path class='trace-guide' d='" + now.d + "'/>";
      // Пройденная часть черточки закрашивается отдельно: сразу видно, сколько ещё осталось.
      part = "<path class='trace-part' id='trace-part' d='" + dFromPoints(st.part || []) + "'/>";
      marks = numberMark(now, st.at);
    }
    var show = st.show && now ? "<path class='trace-show' d='" + now.d + "'/>" : "";
    // Слой живого рисунка есть всегда: тренажёр дописывает ему d на каждом движении
    // пальца, не перерисовывая всю доску.
    var live = "<path class='trace-live' id='trace-live' d='" + dFromPoints(st.live || []) + "'/>";
    return "<svg class='trace-board' id='trace-board' viewBox='0 0 109 109' role='img' " +
      "aria-label='доска для прописи иероглифа " + JLPT.esc(q.char) + "'>" +
      gridHtml() + ghost + accepted + guideNow + show + part + live + wrong + miss + marks + "</svg>";
  }

  /* Счётчик прогресса — одна линия без номеров: сколько черточек, столько секторов,
     один сектор = одна черточка. Проведённая черточка закрашивает сектор целиком,
     отвергнутая — ровно на ту долю эталона, которую успели пройти, а текущая
     заполняется живьём, пока палец идёт по черточке. */
  function strokeBar(q, st) {
    var total = q.strokes.length;
    var doneCount = (st.done || []).filter(function (r) { return r.ok; }).length;
    var segs = q.strokes.map(function (s, i) {
      var rec = (st.done || []).filter(function (r) { return r.i === i; })[0];
      var cls = "trace-seg", pct = 0;
      if (rec && rec.ok) { cls += " done"; pct = 100; }
      else if (rec) { cls += " bad"; pct = clamp(Math.round(rec.reach || 0), 10, 92); }
      else { cls += " todo"; }
      var current = (i === st.at && !st.finished);
      if (current) cls += " now";
      return "<i class='" + cls + "'>" +
        "<b" + (current ? " id='trace-seg-now'" : "") + " style='width:" + pct + "%'></b></i>";
    }).join("");
    return "<span class='trace-bar' role='progressbar' aria-valuemin='0' aria-valuemax='" + total +
      "' aria-valuenow='" + doneCount + "' aria-label='проведено " + doneCount + " черточек из " + total + "'>" +
      segs + "</span>";
  }

  JLPT.traceMath = {
    grid: GRID, tol: TOL,
    flattenPath: flattenPath, strokeOf: strokeOf, resample: resample,
    scoreStroke: scoreStroke, dFromPoints: dFromPoints, polylineLength: polylineLength,
    directionText: directionText, sideText: sideText,
    levels: LEVELS, levelOf: levelOf, defaultLevel: DEFAULT_LEVEL,
    progressOf: progressOf, strokeMetrics: strokeMetrics
  };
  JLPT.traceBoard = board;
  JLPT.traceBar = strokeBar;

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
