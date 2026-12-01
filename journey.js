/* Раздел «Путешествие»: две карты уровня с остановками-чекпоинтами и мини-играми.

Карта N5 и карта N4 собраны build/build_journey.py: уровень целиком разложен по
остановкам (слова, кандзи, конструкции и пазлы предложений). У остановки есть прогресс
0–100%: это доля её мини-игр, в которых набрано не меньше 85% верных ответов. Один заход
мини-игры проходит через ВЕСЬ материал остановки, поэтому 85% захода = 85% по всему
материалу остановки в этом режиме.

Правило прохода: следующая остановка открывается, когда 85% верных набрано в КАЖДОЙ
мини-игре предыдущей остановки (порог лежит в чанке data/journeymaps.js — поле pass).
Просто «закрыть 85% слов» уже не достаточно: нужно сдать все игры остановки.

Прогресс пути лежит в localStorage (jlpt4.journey.v1) рядом с остальным прогрессом сайта. */
(function () {
  "use strict";
  var JLPT = window.JLPT;
  var esc = JLPT.esc;

  var KEY = "jlpt4.journey.v1";
  var PASS = 85;   // процент верных, нужный в каждой мини-игре остановки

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
  /* Последний нарисованный экран пути: нужен, чтобы перерисовать карту, когда
     уровень меняют не здесь (переключателем в шапке или в Профиле). */
  var lastView = null;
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

  // Элемент остановки закрыт, если по нему был верный ответ мини-игры либо он уже
  // стоит в уровне памяти «знаю» (box >= 2) после обычного тренажёра. Закрытые
  // элементы игра ставит в конец захода, чтобы сначала отрабатывать новое.
  function isClosed(key, stopStore, boxOf) {
    if (stopStore && stopStore.items && stopStore.items[key]) return true;
    var box = boxOf ? boxOf(key) : 0;
    return box >= 2;
  }

  /* Сколько материала у мини-игры на этой остановке: ровно столько вопросов должно
     быть отвечено в заходе, чтобы заход считался полным. */
  function gameSize(stop, task) {
    if (task.scope === "vocab") return (stop.words || []).length;
    if (task.scope === "kanji") return (stop.kanjiChars || []).length;
    if (task.scope === "grammar") return (stop.grammar || []).length;
    if (task.scope === "sentence") return (stop.puzzles || []).length;
    return 0;
  }

  /* Процент лучшего ПОЛНОГО захода мини-игры: заход = весь материал остановки,
     поэтому его процент и есть процент по всей остановке. Прерванный заход
     (отвечено меньше материала) не засчитывается — иначе 85% можно было бы
     «набрать», ответив пару слов и выйдя.
     Старые записи (до правила «85% в каждой мини-игре») засчитываем, только если
     в них отвечено не меньше материала остановки. */
  function gameBest(rec, size) {
    if (!rec) return 0;
    if (rec.bestRun) return rec.bestRun;
    if (rec.best && rec.asked >= (size || 0)) return rec.best;
    return 0;
  }

  function gamePassed(stopStore, task, size) {
    var rec = stopStore && stopStore.tasks ? stopStore.tasks[task.id] : null;
    return gameBest(rec, size) >= PASS;
  }

  // Мини-игры, для которых на остановке есть материал: именно они и должны быть сданы.
  function gamesOf(stop) {
    return TASKS.filter(function (t) { return taskMaterial(stop, t).length > 0; });
  }

  // Сколько мини-игр остановки сдано и какие ещё нет.
  function gamesOfStop(stop, stopStore) {
    var games = gamesOf(stop);
    var done = games.filter(function (t) { return gamePassed(stopStore, t, gameSize(stop, t)); });
    var left = games.filter(function (t) { return !gamePassed(stopStore, t, gameSize(stop, t)); });
    return { games: games, done: done, left: left };
  }

  // Прогресс остановки = доля её мини-игр, сданных на PASS% и выше.
  function progressOf(stop, stopStore) {
    var games = gamesOf(stop);
    if (!games.length) return 100;
    var done = games.filter(function (t) { return gamePassed(stopStore, t, gameSize(stop, t)); }).length;
    return Math.round((done / games.length) * 100);
  }

  // Покрытие материала остановки (по элементам есть хотя бы один верный ответ) —
  // справочная цифра: по ней видно, что на остановке ещё не закрыто.
  function coverageOf(stop, stopStore, boxOf) {
    var keys = stopKeys(stop);
    if (!keys.length) return 100;
    var closed = 0;
    keys.forEach(function (k) { if (isClosed(k, stopStore, boxOf)) closed++; });
    return Math.round((closed / keys.length) * 100);
  }

  function isUnlocked(map, index) {
    if (index <= 0) return true;
    var prev = map.stops[index - 1];
    // 100% прогресса остановки = 85% верных набрано в каждой её мини-игре
    return progressOf(prev, store.stops[prev.id]) >= 100;
  }

  JLPT.journeyMath = {
    stopKeys: stopKeys,
    gamesOf: gamesOf,
    gameSize: function (stop, task) { return gameSize(stop, task); },
    gameBest: function (rec, size) { return gameBest(rec, size); },
    gamePassed: function (stop, stopStore, taskId) {
      var t = TASKS.filter(function (x) { return x.id === taskId; })[0];
      return !!t && gamePassed(stopStore, t, gameSize(stop, t));
    },
    coverageOf: function (stop, stopStore) { return coverageOf(stop, stopStore, boxOf); },
    progressOf: function (stop, stopStore) { return progressOf(stop, stopStore); },
    isUnlocked: function (map, index) { return isUnlocked(map, index); },
    passMark: PASS
  };
  /* Прогресс пути наружу: им пользуются автотесты (проверить, что остановка открывается
     после 85% во всех мини-играх) и экран «Прогресс». */
  JLPT.journeyStore = function () { return store; };

  // если уровень поменяли в другом месте (шапка, Профиль), карта пути перерисовывается
  if (JLPT.onLevel) {
    JLPT.onLevel(function () {
      store.map = JLPT.mapId();
      store.stop = null;
      save();
      if (lastView) render(lastView.el, lastView.journey);
    });
  }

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

  /* ------------------------------------------------ блоки остановок ------- */
  /* Разделы «Слова», «Кандзи» и «Грамматика» могут показывать тот же материал, что
     лежит на карте пути, — блоками по остановкам: «東京 · Токио» — 49 слов, 7 кандзи,
     6 конструкций. Здесь только разбиение по остановкам (одна карта правды с
     «Путешествием»), карточки в блоках рисует app.js. */
  var indexCache = { journey: null, scopes: {} };

  function idsOf(stop, scope) {
    if (scope === "vocab") return stop.words || [];
    if (scope === "kanji") return stop.kanjiChars || [];
    if (scope === "grammar") return stop.grammar || [];
    if (scope === "sentence") return stop.puzzles || [];
    return [];
  }

  // element id -> остановка, где он лежит (первая по порядку карты: там он и изучается)
  function buildStopIndex(scope, journey) {
    var index = {};
    (journey.maps || []).forEach(function (m) {
      (m.stops || []).forEach(function (s, i) {
        idsOf(s, scope).forEach(function (id) {
          var key = String(id);
          if (index[key]) return;
          index[key] = {
            mapId: m.id, mapTitle: m.title, mapLevel: m.level,
            stop: s, n: i + 1, total: (m.stops || []).length
          };
        });
      });
    });
    return index;
  }

  function stopIndexOf(scope, journey) {
    if (!journey || !(journey.maps || []).length) return null;
    if (indexCache.journey !== journey) indexCache = { journey: journey, scopes: {} };
    if (!indexCache.scopes[scope]) indexCache.scopes[scope] = buildStopIndex(scope, journey);
    return indexCache.scopes[scope];
  }

  /* Блоки в порядке карты. opts.map — карта ("n5" / "n4") или пусто = обе карты;
     opts.stop — id одной остановки или пусто = все остановки сразу.
     Что на карте не разложено (например кандзи вне списков JLPT), честно попадает
     в последний блок «вне остановок». */
  function groupsOfStops(scope, journey, rows, keyOf, opts) {
    var index = stopIndexOf(scope, journey);
    if (!index) return null;
    opts = opts || {};
    var buckets = {}, rest = [];
    (rows || []).forEach(function (row) {
      var hit = index[String(keyOf(row))];
      if (!hit) { rest.push(row); return; }
      if (opts.map && hit.mapId !== opts.map) { rest.push(row); return; }
      var bucket = buckets[hit.mapId + "|" + hit.stop.id];
      if (!bucket) {
        bucket = buckets[hit.mapId + "|" + hit.stop.id] = {
          id: hit.stop.id, mapId: hit.mapId, mapTitle: hit.mapTitle, mapLevel: hit.mapLevel,
          stop: hit.stop, n: hit.n, total: hit.total, items: []
        };
      }
      bucket.items.push(row);
    });
    var out = [];
    (journey.maps || []).forEach(function (m) {
      if (opts.map && m.id !== opts.map) return;
      (m.stops || []).forEach(function (s) {
        var bucket = buckets[m.id + "|" + s.id];
        if (bucket && bucket.items.length) out.push(bucket);
      });
    });
    if (opts.stop) out = out.filter(function (g) { return g.id === opts.stop; });
    else if (rest.length) out.push({ id: "rest", rest: true, items: rest });
    return out;
  }

  // Открыть нужную остановку по ссылке вида #/journey?stop=n4-03
  function pickStop(journey, id) {
    var maps = journey.maps || [];
    for (var i = 0; i < maps.length; i++) {
      if (findStop(maps[i], id)) { store.map = maps[i].id; store.stop = id; return true; }
    }
    return false;
  }

  JLPT.journeyGroups = {
    index: stopIndexOf,
    blocks: function (scope, journey, rows, keyOf, opts) {
      return groupsOfStops(scope, journey, rows, keyOf, opts);
    },
    idsOf: idsOf,
    counts: counts,
    pickStop: pickStop
  };

  /* ------------------------------------------------ rendering ------------ */
  function render(appEl, journey) {
    // уровень выбран один на весь сайт, поэтому карта пути берётся от него:
    // N5 — карта N5, N4 — карта N4 (перейти на другую карту можно вкладками внизу)
    var map = findMap(journey, JLPT.mapId ? JLPT.mapId() : store.map);
    if (!map) {
      appEl.innerHTML = "<section class='section'><h2>Путешествие</h2>" +
        "<div class='empty'>Не удалось загрузить карты пути (data/journeymaps.js).</div></section>";
      return;
    }
    if (store.map !== map.id) { store.map = map.id; store.stop = null; }
    lastView = { el: appEl, journey: journey };
    store.map = map.id;

    var index = 0;
    map.stops.forEach(function (s, i) { if (s.id === (store.stop || map.stops[0].id)) index = i; });
    var current = map.stops[index];
    var currentStore = stopState(current.id);
    var currentGames = gamesOfStop(current, currentStore);
    var currentPct = progressOf(current, currentStore);

    var passedCount = 0, sum = 0;
    map.stops.forEach(function (s) {
      var p = progressOf(s, store.stops[s.id]);
      sum += p;
      if (p >= 100) passedCount++;
    });

    var tabs = "<div class='subtabs'>" + chips(
      (journey.maps || []).map(function (m) { return [m.id, m.title]; }), store.map, "map") + "</div>";

    var stats = "<div class='hero-stats journey-stats'>" +
      "<div class='stat'><b>" + passedCount + " / " + map.stops.length + "</b><span>остановок пройдено</span></div>" +
      "<div class='stat'><b>" + Math.round(sum / map.stops.length) + "%</b><span>средний прогресс карты</span></div>" +
      "<div class='stat'><b>" + currentGames.done.length + " / " + currentGames.games.length +
        "</b><span>мини-игр сдано на «" + esc(current.ru) + "»</span></div>" +
      "<div class='stat'><b>" + PASS + "%</b><span>верных в каждой мини-игре</span></div>" +
      "</div>";

    /* Лента маршрута: порядок остановок виден и на телефоне, и на большом экране.
       Проценты здесь — доля мини-игр остановки, сданных на PASS% и выше. */
    var ribbon = map.stops.map(function (s, i) {
      var g = gamesOfStop(s, store.stops[s.id]);
      var pct = progressOf(s, store.stops[s.id]);
      var open = isUnlocked(map, i);
      var state = pct >= 100 ? "✅" : (open ? "" : "🔒");
      return "<button class='stop" + (s.id === current.id ? " current" : "") +
        (open ? "" : " locked") + (pct >= 100 ? " passed" : "") + "' data-stop='" + s.id + "'" +
        " title='сдано " + g.done.length + " мини-игр из " + g.games.length + "'>" +
        "<span class='stop-n'>" + (i + 1) + "</span>" +
        "<span class='stop-emoji'>" + s.emoji + "</span>" +
        "<span class='stop-name'><b>" + esc(s.kanji) + "</b><i>" + esc(s.ru) + "</i></span>" +
        "<span class='stop-pct'>" + g.done.length + "/" + g.games.length + "</span>" +
        bar(pct) +
        "<span class='stop-state'>" + state + "</span>" +
        "</button>";
    }).join("<span class='stop-arrow' aria-hidden='true'>›</span>");

    /* Декоративная карта: остановки стоят на своих местах, между ними пунктирный путь. */
    var points = map.stops.map(function (s) { return s.x + "," + s.y; }).join(" ");
    var nodes = map.stops.map(function (s, i) {
      var g = gamesOfStop(s, store.stops[s.id]);
      var pct = progressOf(s, store.stops[s.id]);
      var open = isUnlocked(map, i);
      return "<button class='map-node" + (s.id === current.id ? " current" : "") +
        (open ? "" : " locked") + (pct >= 100 ? " passed" : "") +
        "' data-stop='" + s.id + "' style='left:" + s.x + "%;top:" + s.y + "%'>" +
        "<span class='node-dot'>" + s.emoji + "</span>" +
        "<span class='node-label'>" + esc(s.kanji) + "</span>" +
        "<span class='node-pct'>" + g.done.length + "/" + g.games.length + "</span>" +
        "</button>";
    }).join("");
    var mapPanel = "<div class='route-map'><svg class='route-line' viewBox='0 0 100 100' preserveAspectRatio='none'" +
      " aria-hidden='true'><polyline points='" + points + "'/></svg>" +
      "<span class='map-note'>маршрут " + esc(map.route) + "</span>" + nodes + "</div>";

    /* Карточка остановки: прогресс, мини-игры, статус блокировки. */
    var nextStop = map.stops[index + 1];
    var gate = nextStop
      ? "<div class='notice'>Дальше — «" + esc(nextStop.kanji) + " " + esc(nextStop.ru) + "». " +
        "Она откроется, когда " + PASS + "% верных будет набрано в каждой мини-игре этой остановки" +
        (currentGames.left.length ? " (не сдано ещё " + currentGames.left.length + ")" : "") + ".</div>"
      : "<div class='feedback ok' style='margin-top:14px'>Это финиш карты " + esc(map.title) +
        ". Пройдёте его — уровень закрыт целиком.</div>";

    var taskHtml = TASKS.map(function (t) {
      var rec = currentStore.tasks[t.id];
      var material = taskMaterial(current, t);
      var size = gameSize(current, t);
      var best = gameBest(rec, size);
      var passed = gamePassed(currentStore, t, size);
      return "<div class='card mini-game" + (material ? "" : " empty-game") + (passed ? " passed" : "") +
        "' data-task='" + t.id + "'>" +
        "<div class='emoji'>" + t.emoji + "</div>" +
        "<h3>" + esc(t.title) + "</h3>" +
        "<p>" + esc(material ? material.join(" · ") : "на этой остановке нет материала для этой игры") + "</p>" +
        "<div class='row' style='margin-top:10px'>" +
          gamePill(rec, passed, best) +
          (material ? "<button class='btn pink mini'>Играть</button>" : "") +
        "</div></div>";
    }).join("");

    appEl.innerHTML =
      "<section class='section journey-page'><h2>Путешествие по Японии</h2>" +
      "<p class='sub'>Две карты: <b>N5</b> и <b>N4</b>. Уровень разложен по остановкам — на каждой лежат " +
      "её слова, иероглифы, конструкции и предложения. Каждая мини-игра проходит через ВЕСЬ материал " +
      "остановки: все её слова, все иероглифы и все конструкции, ничего не пропускается. " +
      "Остановка считается пройденной, когда в каждой её мини-игре набрано не меньше " + PASS +
      "% правильных ответов — только тогда открывается следующая.</p>" +
      tabs + stats +
      "<div class='journey-wrap'>" + ribbon + "</div>" + mapPanel +
      "<div class='card stop-card' id='stop-card'>" +
        "<div class='row' style='justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px'>" +
          "<h3 style='margin:0'>" + current.emoji + " " + (index + 1) + " · " + esc(current.kanji) +
            " <span class='count'>" + esc(current.ru) + " · " + esc(current.romaji) + "</span></h3>" +
          "<span class='pill' id='stop-pct'>" + stopPillText(current, currentStore) + "</span>" +
        "</div>" +
        "<div class='stop-progress' id='stop-bar'>" + bar(currentPct, "big") + "</div>" +
        "<p class='sub' style='margin-top:8px'>" + esc(current.note) + " " + esc(counts(current)) + ".</p>" +
        stopFeedback(current, currentStore) +
        gate +
        "<div class='row' style='margin-top:14px'>" +
          "<button class='btn violet' id='stop-all'>Пройти остановку целиком</button>" +
          (current.kanjiChars && current.kanjiChars.length
            ? "<a class='btn ghost' href='#/train?scope=kanji&mode=kanji-trace&level=" + esc(map.level || "") +
              "&keys=" + encodeURIComponent(current.kanjiChars.join(",")) + "'>✍️ Прописать иероглифы остановки</a>"
            : "") +
          "<button class='btn ghost' id='stop-reset'>Сбросить прогресс остановки</button>" +
        "</div>" +
        "<h3 style='margin-top:18px'>Мини-игры остановки</h3>" +
        "<p class='sub'>В каждой игре нужно набрать " + PASS + "% верных ответов — один заход проходит " +
        "через весь материал остановки. Сданы должны быть все игры, отмеченные ✅.</p>" +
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

  function taskMaterial(stop, task) {
    if (task.scope === "vocab") return (stop.words || []).length ? [stop.words.length + " слов остановки"] : [];
    if (task.scope === "kanji") return (stop.kanjiChars || []).length ? [stop.kanjiChars.length + " иероглифов"] : [];
    if (task.scope === "grammar") return (stop.grammar || []).length ? [stop.grammar.length + " конструкций"] : [];
    if (task.scope === "sentence") return (stop.puzzles || []).length ? [stop.puzzles.length + " пазлов"] : [];
    return [];
  }

  /* Тексты правила «85% в каждой мини-игре» — одна формулировка на карте,
     в карточке остановки и в итоге захода. */
  function gamePill(rec, passed, best) {
    var runs = rec && rec.runs ? rec.runs : 0;
    if (!rec || !runs) return "<span class='pill'>ещё не играли · нужно " + PASS + "%</span>";
    return "<span class='pill" + (passed ? " ok" : " no") + "'>" +
      (passed ? "сдано ✅ " : "не сдано ") + best + "% · заходов " + runs +
      (passed ? "" : " · нужно " + PASS + "%") + "</span>";
  }

  function stopPillText(stop, stopStore) {
    var g = gamesOfStop(stop, stopStore);
    return "сдано " + g.done.length + " из " + g.games.length + " мини-игр · прогресс " +
      progressOf(stop, stopStore) + "%";
  }

  function stopFeedback(stop, stopStore) {
    var g = gamesOfStop(stop, stopStore);
    var pct = progressOf(stop, stopStore);
    if (!g.left.length) {
      return "<div class='feedback ok'>Остановка пройдена: во всех " + g.games.length +
        " мини-играх не меньше " + PASS + "% верных. Дорога дальше открыта ✅</div>";
    }
    var detail = g.left.map(function (t) {
      var rec = stopStore.tasks ? stopStore.tasks[t.id] : null;
      return t.title + " — " + gameBest(rec, gameSize(stop, t)) + "%";
    }).join(", ");
    return "<div class='feedback no'>Нужно " + PASS + "% правильных ответов в каждой мини-игре. " +
      "Не сдано " + g.left.length + " из " + g.games.length + ": " + esc(detail) +
      ". Прогресс остановки " + pct + "%.</div>";
  }

  // После захода в мини-игру числа остановки пересчитываются на месте: панель итогов
  // тренажёра с ошибками не пропадает, а карта и карточка показывают новый прогресс.
  function refreshNumbers(appEl, journey, map, index) {
    var stop = map.stops[index];
    var stopStore = stopState(stop.id);
    var games = gamesOfStop(stop, stopStore);
    var pct = progressOf(stop, stopStore);
    paintProgress(map, stop);

    var pill = document.getElementById("stop-pct");
    if (pill) pill.textContent = stopPillText(stop, stopStore);
    var feedback = appEl.querySelector(".stop-card .feedback");
    if (feedback) feedback.innerHTML = stopFeedback(stop, stopStore);

    map.stops.forEach(function (s, i) {
      var g = gamesOfStop(s, store.stops[s.id]);
      var p = progressOf(s, store.stops[s.id]);
      var open = isUnlocked(map, i);
      Array.prototype.forEach.call(appEl.querySelectorAll("[data-stop]"), function (el) {
        if (el.getAttribute("data-stop") !== s.id) return;
        el.classList.toggle("locked", !open);
        el.classList.toggle("passed", p >= 100);
        var pctEl = el.querySelector(".stop-pct") || el.querySelector(".node-pct");
        if (pctEl) pctEl.textContent = g.done.length + "/" + g.games.length;
        var fill = el.querySelector(".stop-bar i");
        if (fill) fill.style.width = p + "%";
        var state = el.querySelector(".stop-state");
        if (state) state.textContent = p >= 100 ? "✅" : (open ? "" : "🔒");
      });
    });

    var miniCells = appEl.querySelectorAll(".mini-game");
    TASKS.forEach(function (t) {
      Array.prototype.forEach.call(miniCells, function (el) {
        if (el.getAttribute("data-task") !== t.id) return;
        var hit = el.querySelector(".pill");
        var rec = stopStore.tasks[t.id];
        var size = gameSize(stop, t);
        var passed = gamePassed(stopStore, t, size);
        if (hit) hit.innerHTML = gamePill(rec, passed, gameBest(rec, size));
        el.classList.toggle("passed", passed);
      });
    });

    var statEls = appEl.querySelectorAll(".journey-stats .stat b");
    if (statEls.length >= 2) {
      var passedCount = 0, sum = 0;
      map.stops.forEach(function (s) {
        var p = progressOf(s, store.stops[s.id]);
        sum += p;
        if (p >= 100) passedCount++;
      });
      statEls[0].textContent = passedCount + " / " + map.stops.length;
      statEls[1].textContent = Math.round(sum / map.stops.length) + "%";
      if (statEls.length >= 3) statEls[2].textContent = games.done.length + " / " + games.games.length;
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
    var games = gamesOfStop(stop, stopStore);
    if (circuit && circuit.mark) circuit.mark(task.id);

    /* Мини-игра переезжает в начало страницы: сразу под шапкой остаются полоса
       с названием игры и сама карточка, а карта, лента маршрута и список игр
       опускаются вниз и скрыты, пока идёт заход. */
    if (afterEl && JLPT.moveFront) JLPT.moveFront(afterEl);
    JLPT.startPlay(mount, "play-strip", "play-label", task.emoji + " " + task.title);
    var pctPill = document.getElementById("play-pct");
    if (pctPill) {
      pctPill.textContent = "сдано " + games.done.length + " из " + games.games.length +
        " мини-игр · в этой игре нужно " + PASS + "%";
    }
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

      // Заход считаем один раз: именно его процент и решает, сдана ли мини-игра.
      var rec = stopStore.tasks[task.id] || (stopStore.tasks[task.id] = { asked: 0, right: 0, runs: 0, bestRun: 0 });
      rec.runs = (rec.runs || 0) + 1;
      save();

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
          rec.asked += 1;
          if (ok) rec.right += 1;
          stopStore.tries += 1;
          if (ok) stopStore.right += 1;
          save();
          paintProgress(map, stop);
        },
        onFinish: function (result) {
          var accuracy = result.asked ? Math.round((result.right / result.asked) * 100) : 0;
          /* Засчитывается только полный заход: он дошёл до конца материала остановки.
             Прерванный заход («ответил три слова и вышел») 85% не даёт. */
          var planned = typeof result.planned === "number" ? result.planned : queue.length;
          var reached = typeof result.reached === "number" ? result.reached : result.asked;
          var fullRun = planned > 0 && reached >= planned;
          if (fullRun) rec.bestRun = Math.max(rec.bestRun || 0, accuracy);
          save();
          // Панель итогов тренажёра (с ошибками и пояснениями) остаётся на месте:
          // под ней добавляем переход к следующей мини-игре и обновляем числа остановки.
          refreshNumbers(app, journey, map, stopIndex);
          var after = document.getElementById("journey-after");
          if (!after) return;
          var nowStore = stopState(stop.id);
          var nowGames = gamesOfStop(stop, nowStore);
          var passed = gamePassed(nowStore, task, gameSize(stop, task));
          // Дальше ведём к игре, которая ещё не сдана, а не просто по порядку списка.
          var nextTask = circuit && circuit.next(nowStore);
          after.innerHTML =
            "<div class='card circuit-note'><h3>" + task.emoji + " «" + esc(task.title) + "» — " +
            accuracy + "%" + (passed ? " ✅ сдано" : "") + "</h3>" +
            "<div class='row'><span class='pill'>верных " + result.right + " из " + result.asked + "</span>" +
            "<span class='pill'>весь материал остановки: " + queue.length + "</span>" +
            "<span class='pill'>нужно " + PASS + "% в каждой мини-игре</span>" +
            "<span class='pill" + (passed ? " ok" : " no") + "'>сдано " + nowGames.done.length + " из " +
            nowGames.games.length + "</span></div>" +
            (!fullRun
              ? "<div class='feedback no' style='margin-top:12px'>Заход не доигран: пройдено " +
                reached + " вопросов из " + planned + ". Прерванный заход не засчитывается — " +
                "доиграйте мини-игру до конца, и её процент пойдёт в прогресс остановки.</div>"
              : passed
                ? "<div class='feedback ok' style='margin-top:12px'>Игра сдана: " + accuracy +
                  "% верных — этого хватает.</div>"
                : "<div class='feedback no' style='margin-top:12px'>Эту игру нужно повторить: в ней " +
                  accuracy + "% вместо " + PASS + "%. Повтор — тот же материал остановки.</div>") +
            (nowGames.left.length
              ? ""
              : "<div class='feedback ok' style='margin-top:12px'>Все мини-игры остановки сданы на " +
                PASS + "% и выше — остановка пройдена, следующая открыта ✅</div>") +
            "<div class='row' style='margin-top:12px'>" +
              (nextTask ? "<button class='btn violet' id='next-game'>Дальше: " + nextTask.emoji + " " +
                esc(nextTask.title) + "</button>" : "") +
              "<button class='btn ghost' id='repeat-game'>Ещё раз эта игра</button>" +
              (nowGames.left.length ? "" : "<button class='btn' id='to-next-stop'>Следующая остановка</button>") +
            "</div></div>";
          var nextBtn = document.getElementById("next-game");
          if (nextBtn) {
            nextBtn.onclick = function () { play(app, journey, map, stopIndex, nextTask, circuit); };
          }
          var repeat = document.getElementById("repeat-game");
          if (repeat) repeat.onclick = function () { play(app, journey, map, stopIndex, task, null); };
          var toNext = document.getElementById("to-next-stop");
          if (toNext && map.stops[stopIndex + 1]) {
            toNext.onclick = function () {
              store.stop = map.stops[stopIndex + 1].id;
              save();
              render(app, journey);
              if (typeof location !== "undefined") location.hash = "#/journey";
            };
          }
          toView(after);
        },
        start: function (m) { JLPT.train(cfg, m); }
      };
      JLPT.train(cfg, mount);
    });
  }

  // Прогресс остановки перекрашивается после каждого ответа, не перерисовывая страницу.
  function paintProgress(map, stop) {
    var stopStore = stopState(stop.id);
    var g = gamesOfStop(stop, stopStore);
    var pct = progressOf(stop, stopStore);
    var pill = document.getElementById("stop-pct");
    if (pill) pill.textContent = stopPillText(stop, stopStore);
    var playPill = document.getElementById("play-pct");
    if (playPill) {
      playPill.textContent = "сдано " + g.done.length + " из " + g.games.length +
        " мини-игр · нужно " + PASS + "% в каждой";
    }
    var holder = document.getElementById("stop-bar");
    if (holder) holder.innerHTML = bar(pct, "big");
    Array.prototype.forEach.call(document.querySelectorAll("[data-stop]"), function (el) {
      if (el.getAttribute("data-stop") !== stop.id) return;
      var pctEl = el.querySelector(".stop-pct") || el.querySelector(".node-pct");
      if (pctEl) pctEl.textContent = g.done.length + "/" + g.games.length;
      var fill = el.querySelector(".stop-bar i");
      if (fill) fill.style.width = pct + "%";
      el.classList.toggle("passed", pct >= 100);
    });
  }

  function wire(appEl, journey, map, currentIndex) {
    Array.prototype.forEach.call(appEl.querySelectorAll("[data-map]"), function (b) {
      b.onclick = function () {
        var target = findMap(journey, b.getAttribute("data-map"));
        if (!target) return;
        // вкладка карты меняет уровень всего сайта, а не только этой страницы
        if (JLPT.setLevel && JLPT.level && JLPT.level() !== target.level) JLPT.setLevel(target.level);
        store.map = target.id;
        store.stop = target.stops && target.stops[0] ? target.stops[0].id : null;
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
        var available = gamesOf(map.stops[currentIndex]);
        if (!available.length) return;
        var played = {};
        var stop = map.stops[currentIndex];
        /* Маршрут остановки ведёт от игры к игре, но не по порядку списка, а по тому,
           что ещё не сдано: цель — 85% верных в каждой мини-игре остановки. */
        var circuit = {
          mark: function (id) { played[id] = true; },
          next: function (stopStore) {
            var i;
            // только игры, которые ещё не сданы и ещё не играны в этом маршруте
            for (i = 0; i < available.length; i++) {
              var t = available[i];
              if (played[t.id] || gamePassed(stopStore, t, gameSize(stop, t))) continue;
              return t;
            }
            return null;   // сдано всё — дальше ведёт кнопка «Следующая остановка»
          }
        };
        play(appEl, journey, map, currentIndex,
          circuit.next(stopState(stop.id)) || available[0], circuit);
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
        if (pctPill) {
          var stop = map.stops[currentIndex];
          var g = gamesOfStop(stop, stopState(stop.id));
          pctPill.textContent = "сдано " + g.done.length + " из " + g.games.length +
            " мини-игр · нужно " + PASS + "% в каждой";
        }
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
  JLPT.journeyPage = function (appEl, query) {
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
        // ссылка вида #/journey?stop=n4-03 открывает прямо эту остановку
        if (query && query.stop) pickStop(journey, query.stop);
        render(appEl, journey);
      });
  };
  JLPT.journeyIndexPuzzles = indexPuzzles;
})();
