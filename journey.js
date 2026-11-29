/* Раздел «Путешествие»: две карты уровня с остановками-чекпоинтами и мини-играми.

Карта N5 и карта N4 собраны build/build_journey.py: уровень целиком разложен по
остановкам (слова, кандзи, конструкции и пазлы предложений). У остановки есть прогресс
0–100%: это доля её элементов, по которым есть хотя бы один верный ответ в мини-играх
(или которые уже уверенно знакомы по тренажёру). Следующая остановка открывается, когда
на предыдущей набрано 85% (порог лежит в чанке data/journeymaps.js — поле pass).

Прогресс пути лежит в localStorage (jlpt4.journey.v1) рядом с остальным прогрессом сайта. */
(function () {
  "use strict";
  var JLPT = window.JLPT;
  var esc = JLPT.esc;

  var KEY = "jlpt4.journey.v1";
  var PASS = 85;   // сколько процентов остановки нужно набрать, чтобы открыть следующую

  /* Мини-игры остановки: всё уже существующие режимы тренажёра, но материал —
     только тот, что лежит на этой остановке. */
  var TASKS = [
    { id: "w-meaning", scope: "vocab", mode: "choice-ru", emoji: "🎴", title: "Слово → перевод", count: 12 },
    { id: "w-listen", scope: "vocab", mode: "listening", emoji: "🎧", title: "Слово на слух", count: 10, test: true },
    { id: "w-blank", scope: "vocab", mode: "example-blank", emoji: "🧩", title: "Пропуск в предложении", count: 8, test: true },
    { id: "w-write", scope: "vocab", mode: "typing", emoji: "⌨️", title: "Напиши слово", count: 8 },
    { id: "k-reading", scope: "kanji", mode: "kanji-reading", emoji: "🈯", title: "Чтение кандзи", count: 8 },
    { id: "k-meaning", scope: "kanji", mode: "kanji-meaning", emoji: "💡", title: "Значение кандзи", count: 8 },
    { id: "g-meaning", scope: "grammar", mode: "gram-meaning", emoji: "📚", title: "Конструкция → смысл", count: 8 },
    { id: "g-blank", scope: "grammar", mode: "gram-blank", emoji: "✏️", title: "Заполните пропуск", count: 6, test: true },
    { id: "s-soft", scope: "sentence", mode: "build-soft", emoji: "🧩", title: "Собрать предложение по переводу", count: 6 },
    { id: "s-build", scope: "sentence", mode: "build", emoji: "🎧", title: "Собрать предложение на слух", count: 6, test: true }
  ];

  /* ------------------------------------------------ store ---------------- */
  function defaults() { return { stops: {}, map: "n5", stop: null, created: Date.now() }; }
  var store = defaults();
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) {
      var parsed = JSON.parse(raw);
      store = Object.assign(defaults(), parsed);
      store.stops = store.stops || {};
    }
  } catch (e) { store = defaults(); }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* переполнение */ }
  }
  function stopState(id) {
    return store.stops[id] || (store.stops[id] = { items: {}, tasks: {}, tries: 0, right: 0 });
  }

  /* ------------------------------------------------ pure math ------------ */
  // Ключи элементов остановки в том же формате, что и карточки тренажёра: w:id, k:иероглиф, g:id.
  function stopKeys(stop) {
    var keys = [];
    (stop.words || []).forEach(function (id) { keys.push("w:" + id); });
    (stop.kanjiChars || []).forEach(function (ch) { keys.push("k:" + ch); });
    (stop.grammar || []).forEach(function (id) { keys.push("g:" + id); });
    return keys;
  }

  // Элемент закрыт, если по нему был верный ответ в мини-игре остановки
  // либо он уже стоит в уровне памяти «знаю» (box >= 2) после обычного тренажёра.
  function isClosed(key, stopStore, boxOf) {
    if (stopStore && stopStore.items && stopStore.items[key]) return true;
    var box = boxOf ? boxOf(key) : 0;
    return box >= 2;
  }

  function progressOf(stop, stopStore, boxOf) {
    var keys = stopKeys(stop);
    if (!keys.length) return 100;
    var closed = 0;
    keys.forEach(function (k) { if (isClosed(k, stopStore, boxOf)) closed++; });
    return Math.round((closed / keys.length) * 100);
  }

  function isUnlocked(map, index, boxOf) {
    if (index <= 0) return true;
    var prev = map.stops[index - 1];
    return progressOf(prev, store.stops[prev.id], boxOf) >= PASS;
  }

  JLPT.journeyMath = {
    stopKeys: stopKeys,
    progressOf: function (stop, stopStore) { return progressOf(stop, stopStore, boxOf); },
    isUnlocked: function (map, index) { return isUnlocked(map, index, boxOf); },
    passMark: PASS
  };

  var boxOf = function (key) {
    var item = JLPT.store.state.items[key];
    return item ? (item.box || 0) : 0;
  };

  /* Пазл предложения закрывает то слово или конструкцию, из которой он собран:
     верно собрал предложение из «両親» — элемент «両親» на остановке считается закрытым. */
  var puzzleSrc = {};
  function indexPuzzles(list) {
    puzzleSrc = {};
    (list || []).forEach(function (p) { puzzleSrc[p.id] = (p.src === "g" ? "g:" : "w:") + p.sid; });
  }

  function toView(el) {
    if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ------------------------------------------------ helpers -------------- */
  function chips(items, active, attr) {
    return items.map(function (it) {
      return "<button class='chip" + (it[0] === active ? " active" : "") + "' data-" + attr +
        "='" + it[0] + "'>" + esc(it[1]) + "</button>";
    }).join("");
  }

  function bar(pct, cls) {
    return "<span class='stop-bar" + (cls ? " " + cls : "") + "'><i style='width:" + pct + "%'></i></span>";
  }

  function counts(stop) {
    return (stop.words || []).length + " слов · " + (stop.kanjiChars || []).length + " кандзи · " +
      (stop.grammar || []).length + " конструкций · " + (stop.puzzles || []).length + " пазлов";
  }

  function findMap(journey, id) {
    var found = null;
    (journey.maps || []).forEach(function (m) { if (m.id === id) found = m; });
    return found || (journey.maps || [])[0];
  }

  function findStop(map, id) {
    var found = null;
    (map.stops || []).forEach(function (s) { if (s.id === id) found = s; });
    return found || null;
  }

  /* ------------------------------------------------ rendering ------------ */
  function render(appEl, journey) {
    var map = findMap(journey, store.map);
    if (!map) {
      appEl.innerHTML = "<section class='section'><h2>Путешествие</h2>" +
        "<div class='empty'>Не удалось загрузить карты пути (data/journeymaps.js).</div></section>";
      return;
    }
    store.map = map.id;

    var index = 0;
    map.stops.forEach(function (s, i) { if (s.id === (store.stop || map.stops[0].id)) index = i; });
    var current = map.stops[index];
    var currentStore = stopState(current.id);
    var currentPct = progressOf(current, currentStore, boxOf);

    var passedCount = 0, sum = 0;
    map.stops.forEach(function (s) {
      var p = progressOf(s, store.stops[s.id], boxOf);
      sum += p;
      if (p >= PASS) passedCount++;
    });

    var tabs = "<div class='subtabs'>" + chips(
      (journey.maps || []).map(function (m) { return [m.id, m.title]; }), store.map, "map") + "</div>";

    var stats = "<div class='hero-stats journey-stats'>" +
      "<div class='stat'><b>" + passedCount + " / " + map.stops.length + "</b><span>остановок пройдено</span></div>" +
      "<div class='stat'><b>" + Math.round(sum / map.stops.length) + "%</b><span>средний прогресс карты</span></div>" +
      "<div class='stat'><b>" + counts(current).split(" · ")[0] + "</b><span>слов на «" + esc(current.ru) + "»</span></div>" +
      "<div class='stat'><b>" + PASS + "%</b><span>нужно, чтобы открыть дальше</span></div>" +
      "</div>";

    /* Лента маршрута: порядок остановок виден и на телефоне, и на большом экране. */
    var ribbon = map.stops.map(function (s, i) {
      var pct = progressOf(s, store.stops[s.id], boxOf);
      var open = isUnlocked(map, i, boxOf);
      var state = pct >= PASS ? "✅" : (open ? "" : "🔒");
      return "<button class='stop" + (s.id === current.id ? " current" : "") +
        (open ? "" : " locked") + (pct >= PASS ? " passed" : "") + "' data-stop='" + s.id + "'>" +
        "<span class='stop-n'>" + (i + 1) + "</span>" +
        "<span class='stop-emoji'>" + s.emoji + "</span>" +
        "<span class='stop-name'><b>" + esc(s.kanji) + "</b><i>" + esc(s.ru) + "</i></span>" +
        "<span class='stop-pct'>" + pct + "%</span>" +
        bar(pct) +
        "<span class='stop-state'>" + state + "</span>" +
        "</button>";
    }).join("<span class='stop-arrow' aria-hidden='true'>›</span>");

    /* Декоративная карта: остановки стоят на своих местах, между ними пунктирный путь. */
    var points = map.stops.map(function (s) { return s.x + "," + s.y; }).join(" ");
    var nodes = map.stops.map(function (s, i) {
      var pct = progressOf(s, store.stops[s.id], boxOf);
      var open = isUnlocked(map, i, boxOf);
      return "<button class='map-node" + (s.id === current.id ? " current" : "") +
        (open ? "" : " locked") + (pct >= PASS ? " passed" : "") +
        "' data-stop='" + s.id + "' style='left:" + s.x + "%;top:" + s.y + "%'>" +
        "<span class='node-dot'>" + s.emoji + "</span>" +
        "<span class='node-label'>" + esc(s.kanji) + "</span>" +
        "<span class='node-pct'>" + pct + "%</span>" +
        "</button>";
    }).join("");
    var mapPanel = "<div class='route-map'><svg class='route-line' viewBox='0 0 100 100' preserveAspectRatio='none'" +
      " aria-hidden='true'><polyline points='" + points + "'/></svg>" +
      "<span class='map-note'>маршрут " + esc(map.route) + "</span>" + nodes + "</div>";

    /* Карточка остановки: прогресс, мини-игры, статус блокировки. */
    var nextStop = map.stops[index + 1];
    var gate = nextStop
      ? "<div class='notice'>Дальше — «" + esc(nextStop.kanji) + " " + esc(nextStop.ru) + "». " +
        "Она откроется, когда здесь будет " + PASS + "%.</div>"
      : "<div class='feedback ok' style='margin-top:14px'>Это финиш карты " + esc(map.title) +
        ". Пройдёте его — уровень закрыт целиком.</div>";

    var taskHtml = TASKS.map(function (t) {
      var rec = currentStore.tasks[t.id] || { asked: 0, right: 0, best: 0 };
      var material = taskMaterial(map, current, t);
      var best = Math.max(rec.best || 0, rec.asked ? Math.round((rec.right / rec.asked) * 100) : 0);
      return "<div class='card mini-game" + (material ? "" : " empty-game") + "' data-task='" + t.id + "'>" +
        "<div class='emoji'>" + t.emoji + "</div>" +
        "<h3>" + esc(t.title) + "</h3>" +
        "<p>" + esc(material ? material.join(" · ") : "на этой остановке нет материала для этой игры") + "</p>" +
        "<div class='row' style='margin-top:10px'>" +
          (rec.asked ? "<span class='pill'>лучший заход " + best + "% · заходов " + rec.asked + "</span>"
                     : "<span class='pill'>ещё не играли</span>") +
          (material ? "<button class='btn pink mini'>Играть</button>" : "") +
        "</div></div>";
    }).join("");

    appEl.innerHTML =
      "<section class='section journey-page'><h2>Путешествие по Японии</h2>" +
      "<p class='sub'>Две карты: <b>N5</b> и <b>N4</b>. Уровень разложен по остановкам — на каждой лежат " +
      "её слова, иероглифы, конструкции и предложения. Остановка закрывается, когда по её элементам есть " +
      "верные ответы: прогресс 0–100%, а " + PASS + "% открывают дорогу дальше. Каждая мини-игра проходит " +
      "через ВЕСЬ материал остановки — все её слова, все иероглифы и все конструкции, ничего не пропускается.</p>" +
      tabs + stats +
      "<div class='journey-wrap'>" + ribbon + "</div>" + mapPanel +
      "<div class='card stop-card' id='stop-card'>" +
        "<div class='row' style='justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px'>" +
          "<h3 style='margin:0'>" + current.emoji + " " + (index + 1) + " · " + esc(current.kanji) +
            " <span class='count'>" + esc(current.ru) + " · " + esc(current.romaji) + "</span></h3>" +
          "<span class='pill' id='stop-pct'>прогресс " + currentPct + "%</span>" +
        "</div>" +
        "<div class='stop-progress' id='stop-bar'>" + bar(currentPct, "big") + "</div>" +
        "<p class='sub' style='margin-top:8px'>" + esc(current.note) + " " + esc(counts(current)) + ".</p>" +
        (currentPct >= PASS
          ? "<div class='feedback ok'>Остановка пройдена — " + PASS + "% набрано. Можно идти дальше " +
            "или закреплять здесь.</div>"
          : "<div class='feedback no'>До прохода не хватает " + (PASS - currentPct) + "%. Мини-игры всегда " +
            "показывают сначала то, на этой остановке что ещё не закрыто.</div>") +
        gate +
        "<div class='row' style='margin-top:14px'>" +
          "<button class='btn violet' id='stop-all'>Пройти остановку целиком</button>" +
          "<button class='btn ghost' id='stop-reset'>Сбросить прогресс остановки</button>" +
        "</div>" +
        "<h3 style='margin-top:18px'>Мини-игры остановки</h3>" +
        "<div class='mini-grid'>" + taskHtml + "</div>" +
      "</div>" +
      "<div class='play-strip' id='play-strip'>" +
        "<button class='btn ghost mini' id='back-map'>← к карте</button>" +
        "<span class='pill' id='play-label'></span>" +
        "<span class='pill' id='play-pct'></span>" +
      "</div>" +
      "<div id='journey-play' class='section'></div>" +
      "<div id='journey-after' class='section'></div>" +
      "</section>";

    wire(appEl, journey, map, index);
  }

  function taskMaterial(map, stop, task) {
    if (task.scope === "vocab") return (stop.words || []).length ? [stop.words.length + " слов остановки"] : [];
    if (task.scope === "kanji") return (stop.kanjiChars || []).length ? [stop.kanjiChars.length + " иероглифов"] : [];
    if (task.scope === "grammar") return (stop.grammar || []).length ? [stop.grammar.length + " конструкций"] : [];
    if (task.scope === "sentence") return (stop.puzzles || []).length ? [stop.puzzles.length + " пазлов"] : [];
    return [];
  }

  // После захода в мини-игру числа остановки пересчитываются на месте: панель итогов
  // тренажёра с ошибками не пропадает, а карта и карточка показывают новый прогресс.
  function refreshNumbers(appEl, journey, map, index) {
    var stop = map.stops[index];
    var stopStore = stopState(stop.id);
    var pct = progressOf(stop, stopStore, boxOf);
    paintProgress(map, stop);

    var pill = document.getElementById("stop-pct");
    if (pill) pill.textContent = "прогресс " + pct + "%";
    var feedback = appEl.querySelector(".stop-card .feedback");
    if (feedback) {
      feedback.className = "feedback " + (pct >= PASS ? "ok" : "no");
      feedback.textContent = pct >= PASS
        ? "Остановка пройдена — " + PASS + "% набрано. Можно идти дальше или закреплять здесь."
        : "До прохода не хватает " + (PASS - pct) + "%. Мини-игры всегда показывают сначала то, " +
          "что на этой остановке ещё не закрыто.";
    }

    map.stops.forEach(function (s, i) {
      var p = progressOf(s, store.stops[s.id], boxOf);
      var open = isUnlocked(map, i, boxOf);
      Array.prototype.forEach.call(appEl.querySelectorAll("[data-stop]"), function (el) {
        if (el.getAttribute("data-stop") !== s.id) return;
        el.classList.toggle("locked", !open);
        el.classList.toggle("passed", p >= PASS);
        var pctEl = el.querySelector(".stop-pct") || el.querySelector(".node-pct");
        if (pctEl) pctEl.textContent = p + "%";
        var fill = el.querySelector(".stop-bar i");
        if (fill) fill.style.width = p + "%";
        var state = el.querySelector(".stop-state");
        if (state) state.textContent = p >= PASS ? "✅" : (open ? "" : "🔒");
      });
    });

    var miniCells = appEl.querySelectorAll(".mini-game");
    TASKS.forEach(function (t) {
      var cell = null;
      Array.prototype.forEach.call(miniCells, function (el) {
        if (el.getAttribute("data-task") === t.id) {
          var hit = el.querySelector(".pill");
          if (hit) cell = hit;
        }
      });
      if (!cell) return;
      var rec = stopStore.tasks[t.id];
      if (!rec || !rec.asked) { cell.textContent = "ещё не играли"; return; }
      var best = Math.max(rec.best || 0, Math.round((rec.right / rec.asked) * 100));
      cell.textContent = "лучший заход " + best + "% · заходов " + rec.asked;
    });

    var statEls = appEl.querySelectorAll(".journey-stats .stat b");
    if (statEls.length >= 2) {
      var passedCount = 0, sum = 0;
      map.stops.forEach(function (s) {
        var p = progressOf(s, store.stops[s.id], boxOf);
        sum += p;
        if (p >= PASS) passedCount++;
      });
      statEls[0].textContent = passedCount + " / " + map.stops.length;
      statEls[1].textContent = Math.round(sum / map.stops.length) + "%";
    }
  }

  /* ------------------------------------------------ playing -------------- */
  function play(appEl, journey, map, stopIndex, task, circuit) {
    var app = document.getElementById("app");
    var mount = document.getElementById("journey-play");
    if (!app || !mount) return;
    var afterEl = document.getElementById("journey-after");
    if (afterEl) afterEl.innerHTML = "";
    var stop = map.stops[stopIndex];
    var stopStore = stopState(stop.id);
    var pctNow = progressOf(stop, stopStore, boxOf);

    /* Мини-игра переезжает в начало страницы: сразу под шапкой остаются полоса
       с названием игры и сама карточка, а карта, лента маршрута и список игр
       опускаются вниз и скрыты, пока идёт заход. */
    if (afterEl && JLPT.moveFront) JLPT.moveFront(afterEl);
    JLPT.startPlay(mount, "play-strip", "play-label", task.emoji + " " + task.title);
    var pctPill = document.getElementById("play-pct");
    if (pctPill) pctPill.textContent = "прогресс остановки " + pctNow + "%";
    mount.innerHTML = "<div class='empty'>Готовлю мини-игру «" + esc(task.title) + "»…</div>";
    if (JLPT.stickToTop) JLPT.stickToTop(mount);

    var wanted = {};
    if (task.scope === "vocab") (stop.words || []).forEach(function (id) { wanted["w:" + id] = true; });
    if (task.scope === "kanji") (stop.kanjiChars || []).forEach(function (ch) { wanted["k:" + ch] = true; });
    if (task.scope === "grammar") (stop.grammar || []).forEach(function (id) { wanted["g:" + id] = true; });
    if (task.scope === "sentence") (stop.puzzles || []).forEach(function (id) { wanted["s:" + id] = true; });

    Promise.resolve(JLPT.hints ? JLPT.hints() : null).then(function (hintsData) {
      if (hintsData && hintsData.pos) { /* тренажёр сам подхватит подсказки */ }
      return JLPT.pool(task.scope, map.level);
    }).then(function (pool) {
      var scoped = pool.filter(function (e) { return wanted[e.key]; });
      if (!scoped.length) {
        mount.innerHTML = "<div class='empty'>На этой остановке нет материала для этой мини-игры.</div>";
        return;
      }
      // Сначала то, что на остановке ещё не закрыто, потом закрепление остального.
      // Игра берёт ВЕСЬ материал остановки: ни слова, ни иероглифы, ни конструкции не
      // пропускаются, иначе прогресс остановки не отражал бы реальное знание.
      var fresh = scoped.filter(function (e) { return !isClosed(e.key, stopStore, boxOf); });
      var later = scoped.filter(function (e) { return isClosed(e.key, stopStore, boxOf); });
      var queue = fresh.concat(later);

      var cfg = {
        scope: task.scope,
        mode: task.mode,
        level: map.level,
        scopeLabel: "остановка " + stop.ru,
        test: !!task.test,
        pool: scoped,
        queue: queue,
        onAnswer: function (key, ok) {
          if (ok && key) {
            stopStore.items[key] = 1;
            if (key.indexOf("s:") === 0) {
              var src = puzzleSrc[key.slice(2)];
              if (src) stopStore.items[src] = 1;
            }
          }
          var rec = stopStore.tasks[task.id] || (stopStore.tasks[task.id] = { asked: 0, right: 0, best: 0 });
          rec.asked += 1;
          if (ok) rec.right += 1;
          rec.best = Math.max(rec.best || 0, Math.round((rec.right / rec.asked) * 100));
          stopStore.tries += 1;
          if (ok) stopStore.right += 1;
          save();
          paintProgress(map, stop);
        },
        onFinish: function (result) {
          save();
          // Панель итогов тренажёра (с ошибками и пояснениями) остаётся на месте:
          // под ней добавляем переход к следующей мини-игре и обновляем числа остановки.
          refreshNumbers(app, journey, map, stopIndex);
          var after = document.getElementById("journey-after");
          if (!after) return;
          var nextTask = circuit && circuit.next();
          var accuracy = result.asked ? Math.round((result.right / result.asked) * 100) : 0;
          var pct = progressOf(stop, stopState(stop.id), boxOf);
          after.innerHTML =
            "<div class='card circuit-note'><h3>" + task.emoji + " «" + esc(task.title) + "» — " +
            accuracy + "%</h3>" +
            "<div class='row'><span class='pill'>верных " + result.right + " из " + result.asked + "</span>" +
            "<span class='pill'>прогресс остановки " + pct + "%</span>" +
            (pct >= PASS ? "<span class='pill'>остановка пройдена ✅</span>" : "") + "</div>" +
            "<div class='row' style='margin-top:12px'>" +
              (nextTask ? "<button class='btn violet' id='next-game'>Дальше: " + nextTask.emoji + " " +
                esc(nextTask.title) + "</button>" : "") +
              "<button class='btn ghost' id='repeat-game'>Ещё раз эта игра</button>" +
            "</div></div>";
          var nextBtn = document.getElementById("next-game");
          if (nextBtn) {
            nextBtn.onclick = function () { play(app, journey, map, stopIndex, nextTask, circuit); };
          }
          var repeat = document.getElementById("repeat-game");
          if (repeat) repeat.onclick = function () { play(app, journey, map, stopIndex, task, null); };
          toView(after);
        },
        start: function (m) { JLPT.train(cfg, m); }
      };
      JLPT.train(cfg, mount);
    });
  }

  // Прогресс остановки перекрашивается после каждого ответа, не перерисовывая страницу.
  function paintProgress(map, stop) {
    var pct = progressOf(stop, stopState(stop.id), boxOf);
    var pill = document.getElementById("stop-pct");
    if (pill) pill.textContent = "прогресс " + pct + "%";
    var playPill = document.getElementById("play-pct");
    if (playPill) playPill.textContent = "прогресс остановки " + pct + "%";
    var holder = document.getElementById("stop-bar");
    if (holder) holder.innerHTML = bar(pct, "big");
    Array.prototype.forEach.call(document.querySelectorAll("[data-stop]"), function (el) {
      if (el.getAttribute("data-stop") !== stop.id) return;
      var pctEl = el.querySelector(".stop-pct") || el.querySelector(".node-pct");
      if (pctEl) pctEl.textContent = pct + "%";
      var fill = el.querySelector(".stop-bar i");
      if (fill) fill.style.width = pct + "%";
      el.classList.toggle("passed", pct >= PASS);
    });
  }

  function wire(appEl, journey, map, currentIndex) {
    Array.prototype.forEach.call(appEl.querySelectorAll("[data-map]"), function (b) {
      b.onclick = function () {
        store.map = b.getAttribute("data-map");
        var nextMap = findMap(journey, store.map);
        store.stop = nextMap && nextMap.stops[0] ? nextMap.stops[0].id : null;
        save();
        render(appEl, journey);
      };
    });
    Array.prototype.forEach.call(appEl.querySelectorAll("[data-stop]"), function (b) {
      b.onclick = function () {
        store.stop = b.getAttribute("data-stop");
        save();
        render(appEl, journey);
      };
    });

    var all = document.getElementById("stop-all");
    if (all) {
      all.onclick = function () {
        var available = TASKS.filter(function (t) { return taskMaterial(map, map.stops[currentIndex], t).length; });
        if (!available.length) return;
        var pos = 0;
        var circuit = { next: function () { pos += 1; return available[pos] || null; } };
        play(appEl, journey, map, currentIndex, available[0], circuit);
      };
    }
    var reset = document.getElementById("stop-reset");
    if (reset) {
      reset.onclick = function () {
        var stop = map.stops[currentIndex];
        if (!window.confirm("Забыть прогресс остановки «" + stop.ru + "»?")) return;
        store.stops[stop.id] = { items: {}, tasks: {}, tries: 0, right: 0 };
        save();
        render(appEl, journey);
      };
    }
    /* «← к карте»: карта и игры возвращаются на экран, игра продолжается снизу */
    var backMap = document.getElementById("back-map");
    if (backMap) {
      backMap.onclick = function () {
        var section = appEl.querySelector(".journey-page");
        JLPT.endPlay(section, document.getElementById("stop-card"));
        var pctPill = document.getElementById("play-pct");
        if (pctPill) pctPill.textContent = "прогресс остановки " +
          progressOf(map.stops[currentIndex], stopState(map.stops[currentIndex].id), boxOf) + "%";
      };
    }
    Array.prototype.forEach.call(appEl.querySelectorAll(".mini-game"), function (card) {
      var task = TASKS.filter(function (t) { return t.id === card.getAttribute("data-task"); })[0];
      var button = card.querySelector("button");
      if (!button || !task) return;
      button.onclick = function () { play(appEl, journey, map, currentIndex, task, null); };
    });
  }

  /* ------------------------------------------------ page entry ----------- */
  JLPT.journeyPage = function (appEl) {
    appEl.innerHTML = "<section class='section'><h2>Путешествие</h2>" +
      "<div class='empty'>Загружаю карты уровня…</div></section>";
    Promise.all([JLPT.journeyData(), JLPT.puzzles(null), JLPT.hints ? JLPT.hints() : Promise.resolve(null)])
      .then(function (parts) {
        var journey = parts[0];
        if (!journey || !journey.maps || !journey.maps.length) {
          appEl.innerHTML = "<section class='section'><h2>Путешествие</h2>" +
            "<div class='empty'>Карты не найдены: файл data/journeymaps.js отсутствует. Соберите его командой " +
            "<code>python build/build_journey.py</code>.</div></section>";
          return;
        }
        indexPuzzles(parts[1]);
        // порог прохода задаёт файл карт: один источник правды для сайта и теста
        if (journey.pass) {
          PASS = journey.pass;
          JLPT.journeyMath.passMark = PASS;
        }
        render(appEl, journey);
      });
  };
  JLPT.journeyIndexPuzzles = indexPuzzles;
})();
