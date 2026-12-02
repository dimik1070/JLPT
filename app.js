/* Страницы сайта и маршрутизация. */
(function () {
  "use strict";
  var JLPT = window.JLPT;
  var esc = JLPT.esc, fu = JLPT.furigana;

  var SCOPE_LABEL = { kana: "Кана", vocab: "Слова", kanji: "Кандзи", grammar: "Грамматика", sentence: "Предложения" };

  function modeValid(scope, id) {
    var ok = false;
    (window.JLPT.trainModes || []).forEach(function (m) { if (m.scope === scope && m.id === id) ok = true; });
    return ok;
  }

  /* ------------------------------------------------ sakura petals ------- */
  (function petals() {
    var host = document.getElementById("petals");
    if (!host) return;
    for (var i = 0; i < 14; i++) {
      var p = document.createElement("i");
      p.className = "petal";
      p.style.left = (Math.random() * 100).toFixed(2) + "%";
      p.style.animationDuration = (9 + Math.random() * 14).toFixed(2) + "s";
      p.style.animationDelay = (-Math.random() * 16).toFixed(2) + "s";
      p.style.transform = "scale(" + (0.6 + Math.random() * 0.8).toFixed(2) + ")";
      host.appendChild(p);
    }
  })();

  /* ------------------------------------------------ helpers ------------- */
  function ruby(text) { return fu(text); }
  function setHTML(el, html) { el.innerHTML = html; }

  /* Разделы страницы сверху: кнопки-вкладки (attr — имя data-атрибута обработчика). */
  function subtabs(items, active, attr) {
    return "<div class='subtabs'>" + items.map(function (it) {
      return "<button class='chip" + (it[0] === active ? " active" : "") + "' data-" + attr +
        "='" + it[0] + "'>" + esc(it[1]) + "</button>";
    }).join("") + "</div>";
  }

  /* ------------------------------------------------- один уровень ---------
     Уровень выбран один на весь сайт: N5 или N4. Лексика, кандзи, грамматика,
     карта пути и тренажёр показывают только материал этого уровня, а в шапке
     рядом с «日本語» видно, какой уровень сейчас. Выбор сохраняется в настройках. */
  var logoLevel = document.getElementById("logo-level");
  var levelSwitch = document.getElementById("level-switch");
  var menuLevel = document.getElementById("menu-level");
  var LEVEL_TAB = { N5: "Уровень N5", N4: "Уровень N4" };
  var LEVEL_SHORT = { N5: "N5", N4: "N4" };
  var LEVEL_MENU = { N5: "N5 · основы", N4: "N4 · экзамен" };
  var currentTop = "home";

  function levelChips(labels, attr) {
    var lv = JLPT.level();
    return JLPT.LEVELS.map(function (x) {
      return "<button class='chip" + (x === lv ? " active" : "") + "' data-" + attr + "='" + x + "'>" +
        esc(labels[x] || x) + "</button>";
    }).join("");
  }
  // вкладки уровня на странице раздела (тот же вид, что и остальные вкладки)
  function levelTabs(labels) {
    return "<div class='subtabs level-tabs'>" + levelChips(labels || LEVEL_TAB, "lv") + "</div>";
  }
  function wireLevels() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-lv]"), function (b) {
      b.onclick = function () { JLPT.setLevel(b.getAttribute("data-lv")); };
    });
  }
  function paintLevel() {
    var lv = JLPT.level();
    if (logoLevel) logoLevel.textContent = lv;
    if (levelSwitch) levelSwitch.innerHTML = levelChips(LEVEL_SHORT, "lv");
    if (menuLevel) menuLevel.innerHTML = "<span class='menu-level-label'>уровень</span>" +
      levelChips(LEVEL_MENU, "lv");
    document.title = "日本語 " + lv + " — японский язык: слова, кандзи, грамматика";
    // Хирагана и катакана — материал уровня N5: на N4 этой ссылки нет.
    var kanaLevel = lv === "N5";
    Array.prototype.forEach.call(document.querySelectorAll("#nav a, #menu-panel a"), function (a) {
      if (a.getAttribute("href") !== "#/kana") return;
      a.classList.toggle("level-off", !kanaLevel);
      if (kanaLevel) a.removeAttribute("aria-hidden");
      else a.setAttribute("aria-hidden", "true");
    });
    wireLevels();
  }

  /* Сворачиваемая панель фильтров: summary показывает, что сейчас выбрано. */
  function filterPanel(title, chosen, body, open) {
    return "<details class='filters-box'" + (open ? " open" : "") + ">" +
      "<summary><span class='caret'>▶</span>" + esc(title) +
      "<span class='hint'>" + esc(chosen) + "</span></summary>" +
      "<div class='inner'>" + body + "</div></details>";
  }
  function group(label, body) {
    return "<div class='group'><span class='group-label'>" + esc(label) + "</span>" + body + "</div>";
  }

  /* ---------- материал блоками по остановкам «Путешествия» ----------------
     Тот же разбивка слов, кандзи и грамматики, что на карте пути: блок
     «東京 · Токио» — 49 слов, 7 кандзи, 6 конструкций. Разбивку даёт
     journey.js (JLPT.journeyGroups), здесь только заголовки блоков и карточки. */
  var GROUP_TABS = [["list", "одним списком"], ["stops", "блоками по остановкам"]];

  function blockLimitsHtml(values, active) {
    return values.map(function (n) {
      return "<option value='" + n + "'" + (n === active ? " selected" : "") + ">" +
        (n ? "по " + n : "все карточки") + "</option>";
    }).join("");
  }

  // список остановок в фильтрах: id + название + состав остановки
  function stopSelectHtml(journey, mapId, active) {
    var html = "<select class='input' id='stop'><option value=''" + (active ? "" : " selected") + ">" +
      "все остановки" + (mapId ? "" : " обеих карт") + "</option>";
    (journey.maps || []).forEach(function (m) {
      if (mapId && m.id !== mapId) return;
      html += "<optgroup label='" + esc(m.title) + "'>";
      (m.stops || []).forEach(function (s, i) {
        html += "<option value='" + esc(s.id) + "'" + (s.id === active ? " selected" : "") + ">" +
          esc((s.n || (i + 1)) + " · " + s.kanji + " " + s.ru + " (" + JLPT.journeyGroups.counts(s) + ")") +
          "</option>";
      });
      html += "</optgroup>";
    });
    return html + "</select>";
  }

  function stopLabel(journey, id) {
    var label = id;
    (journey.maps || []).forEach(function (m) {
      (m.stops || []).forEach(function (s) { if (s.id === id) label = s.kanji + " " + s.ru; });
    });
    return label;
  }

  // «на 1 остановке» / «на 14 остановках»
  function stopsPhrase(n) {
    var one = (n % 10 === 1) && (n % 100 !== 11);
    return "на " + n + (one ? " остановке" : " остановках");
  }

  /* Один блок = одна остановка: в заголовке эмодзи, номер на карте, название,
     состав остановки и кнопки «тренажёр этой остановки» и «остановка на карте». */
  function renderStopBlocks(listEl, groups, o) {
    var openId = (o.openId && groups.some(function (g) { return g.id === o.openId; }))
      ? o.openId : (groups[0] ? groups[0].id : "");
    var openAll = o.openAll || groups.length <= 2;
    listEl.innerHTML = groups.map(function (g) {
      var items = g.items, cap = o.blockLimit;            // 0 = все карточки блока
      var shown = cap ? Math.min(items.length, o.shown[g.id] || cap) : items.length;
      var open = openAll || (Object.prototype.hasOwnProperty.call(o.open, g.id)
        ? o.open[g.id] : g.id === openId);
      var head = g.rest
        ? "<span class='sb-emoji'>🧩</span><span class='sb-name'><b>Вне остановок</b>" +
          "<i>этого материала на карте пути нет</i></span><span class='pill'>" +
          items.length + " " + o.noun + "</span>"
        : "<span class='sb-emoji'>" + g.stop.emoji + "</span>" +
          "<span class='sb-n'>" + g.n + " / " + g.total + "</span>" +
          "<span class='sb-name'><b>" + esc(g.stop.kanji) + "</b><i>" + esc(g.stop.ru) + " · " +
            esc(g.stop.romaji) + " · " + esc(g.mapTitle) + "</i></span>" +
          "<span class='pill'>" + esc(JLPT.journeyGroups.counts(g.stop)) + "</span>" +
          (shown < items.length ? "<span class='pill'>показано " + shown + " из " + items.length + "</span>" : "");
      var actions = g.rest ? "" :
        "<div class='row sb-actions'>" +
          "<a class='btn pink mini' href='#/train?scope=" + o.scope + "&level=" + esc(g.mapLevel || "") +
            "&keys=" + encodeURIComponent(items.map(o.keyOf).join(",")) + "'>🎯 Тренажёр этой остановки</a>" +
          (o.scope === "kanji"
            ? "<a class='btn violet mini' href='#/train?scope=kanji&mode=kanji-trace&level=" + esc(g.mapLevel || "") +
              "&keys=" + encodeURIComponent(items.map(o.keyOf).join(",")) + "'>✍️ Пропись этой остановки</a>"
            : "") +
          "<a class='btn ghost mini' href='#/journey?stop=" + encodeURIComponent(g.id) + "'>🧭 Остановка на карте пути</a>" +
        "</div>";
      var more = shown < items.length
        ? "<button class='btn ghost mini' data-block='" + esc(g.id) + "'>Показать ещё " +
          Math.min(cap || items.length, items.length - shown) + " " + o.noun + "</button>"
        : "";
      return "<details class='card stop-block" + (g.rest ? " rest-block" : "") + "' data-blockid='" +
        esc(g.id) + "'" + (open ? " open" : "") + ">" +
        "<summary>" + head + "<span class='caret sb-caret'>▶</span></summary>" +
        (g.rest ? "" : "<p class='sub sb-note'>" + esc(g.stop.note) + "</p>") +
        actions +
        "<div class='grid " + o.cols + " block-grid'>" + items.slice(0, shown).map(o.card).join("") + "</div>" +
        more +
        "</details>";
    }).join("");
  }

  /* Кнопки «показать ещё» внутри блока и «развернуть / свернуть все блоки».
     openState запоминает, какие блоки пользователь уже раскрыл, чтобы перерисовка
     (фильтр, «показать ещё») не сворачивала их обратно. */
  function wireStopBlocks(listEl, openState, onMore) {
    Array.prototype.forEach.call(listEl.querySelectorAll("[data-block]"), function (b) {
      b.onclick = function () { onMore(b.getAttribute("data-block")); };
    });
    Array.prototype.forEach.call(listEl.querySelectorAll(".stop-block"), function (d) {
      if (!d.addEventListener) return;
      d.addEventListener("toggle", function () {
        openState[d.getAttribute("data-blockid")] = !!d.open;
      });
    });
    var openBtn = document.getElementById("blocks-open"), closeBtn = document.getElementById("blocks-close");
    function setAll(open) {
      Array.prototype.forEach.call(listEl.querySelectorAll(".stop-block"), function (d) { d.open = open; });
    }
    if (openBtn) openBtn.onclick = function () { setAll(true); };
    if (closeBtn) closeBtn.onclick = function () { setAll(false); };
  }

  /* Полоса над игрой: её видно только пока идёт заход (класс .playing в CSS).
     Нажав «← …» можно вернуться к режимам, не прерывая тренировку. */
  function playStrip(backId, backLabel) {
    return "<div class='play-strip' id='play-strip'>" +
      "<button class='btn ghost mini' id='" + backId + "'>← " + esc(backLabel) + "</button>" +
      "<span class='pill' id='play-label'></span>" +
      "<span class='play-extra' id='play-extra'></span>" +
      "</div>";
  }

  /* Кнопка озвучки: data-say хранит японский текст (фуригану), JLPT.say сам
     подбирает готовую MP3-запись или голос браузера. */
  function sayBtn(text, cls) {
    return "<button class='say" + (cls ? " " + cls : "") + "' data-say=\"" + esc(text) + "\"" +
      " title=\"Прослушать по-японски\" aria-label=\"Прослушать по-японски\">🔊</button>";
  }
  function sayChip(text, label) {
    return "<button class='say-chip' data-say=\"" + esc(text) + "\">" +
      "<span>" + esc(text) + "</span><i>" + esc(label) + "</i></button>";
  }

  var sayHintShown = false;
  function sayHint() {
    if (sayHintShown) return;
    sayHintShown = true;
    var t = document.createElement("div");
    t.className = "toast";
    t.innerHTML = "Озвучки сейчас нет: браузер не нашёл японский голос. Нажмите «あ» вверху — там подсказка, как его добавить, и настройки голоса.";
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add("out"); }, 6000);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 7200);
  }

  function findSay(node) {
    while (node && node !== document) {
      if (node.getAttribute && node.hasAttribute("data-say")) return node;
      node = node.parentNode;
    }
    return null;
  }

  // Capture-фаза нужна, чтобы кнопка внутри флеш-карточки не переворачивала её.
  document.addEventListener("click", function (e) {
    var btn = findSay(e.target);
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    btn.classList.add("busy");
    JLPT.say(btn.getAttribute("data-say")).then(function (ok) {
      btn.classList.remove("busy");
      btn.classList.toggle("miss", !ok);
      if (!ok) sayHint();
    });
  }, true);

  function cardWord(v) {
    var pos = (v.pos || []).slice(0, 3).map(function (p) { return "<span class='badge'>" + esc(p) + "</span>"; }).join(" ");
    var ex = (v.ex || []).slice(0, 2).map(function (e) {
      return "<div class='example'><div class='ja'>" + ruby(e.fu) + sayBtn(e.fu, "inline") +
        "</div><div class='ru'>" + esc(e.ru) + "</div></div>";
    }).join("");
    var chips = (v.kanji || []).map(function (ch) {
      return "<a class='kchip' href='#/kanji/" + encodeURIComponent(ch) + "'>" + esc(ch) + "</a>";
    }).join("");
    return "<article class='card entry' data-wordid='" + v.id + "'>" +
      "<div class='tools'>" + sayBtn(v.reading) + "</div>" +
      "<div class='head'><span class='word'>" + ruby(v.word) + "</span>" +
        (v.reading !== v.word ? "<span class='reading'>" + esc(v.reading) + "</span>" : "") +
        "<span class='romaji'>" + esc(v.romaji) + "</span>" + JLPT.levelBadge(v.level) + "</div>" +
      "<div class='mean'>" + esc(v.ru) + "</div>" +
      "<div class='pos'>" + pos + "</div>" +
      (chips ? "<div class='kanji-chips'>" + chips + "</div>" : "") +
      ex + "</article>";
  }

  function cardKanji(k) {
    var say = (k.say || []).slice(0, 3).map(function (s) {
      return sayChip(s.t, s.r === "on" ? "オン" : "クン");
    }).join("");
    return "<div class='card kanji-card'>" +
      "<a class='kanji-link' href='#/kanji/" + encodeURIComponent(k.char) + "'>" +
      "<div class='row' style='justify-content:space-between'>" +
        "<div class='kanji-glyph'>" + esc(k.char) + "</div>" +
        "<div class='kanji-meta' style='text-align:right'>" + JLPT.levelBadge(k.level) +
          "<div>черточек: " + esc(k.strokes == null ? "?" : k.strokes) + (k.grade ? " · класс " + k.grade : "") +
          (k.freq ? " · #" + k.freq : "") + "</div></div>" +
      "</div>" +
      "<div class='readings'>" +
        "<span><b>オン:</b> " + esc((k.on || []).join("、") || "—") + "</span>" +
        "<span><b>クン:</b> " + ruby((k.kun || []).join("、") || "—") + "</span>" +
      "</div>" +
      "<div class='mean' style='margin-top:8px'>" + esc(k.ru) + "</div>" +
      "</a>" +
      "<div class='say-chips'>" + say +
        "<a class='btn violet mini' href='#/train?scope=kanji&mode=kanji-trace&keys=" +
        encodeURIComponent(k.char) + "'>✍️ прописать</a></div>" +
      "</div>";
  }

  function cardGrammar(g, tagNames) {
    var tags = (g.tags || []).map(function (t) {
      return "<span class='badge'>" + esc((tagNames && tagNames[t]) || t) + "</span>";
    }).join(" ");
    var ex = (g.ex || []).slice(0, 5).map(function (e) {
      return "<div class='example'><div class='ja'>" + ruby(e.fu) + sayBtn(e.fu, "inline") +
        "</div><div class='ru'>" + esc(e.ru) + "</div></div>";
    }).join("");
    return "<article class='card entry'>" +
      "<div class='head'><span class='word'>" + esc(g.pattern) + "</span>" +
        JLPT.levelBadge(g.level) + "</div>" +
      "<div class='mean'>" + esc(g.ru) + "</div>" +
      "<div class='pos'>" + tags + "</div>" +
      (g.formationRu ? "<div class='example'><div class='ja'>Образование</div><div class='ru'>" + esc(g.formationRu) + "</div></div>" : "") +
      (g.notes ? "<p class='sub' style='margin-top:8px'>" + esc(g.notes) + "</p>" : "") +
      ex + "</article>";
  }

  /* ------------------------------------------------- home --------------- */
  function pageHome() {
    var lv = JLPT.level();
    setHTML(appEl, "<div class='empty'>Загрузка…</div>");
    Promise.all([JLPT.meta(), JLPT.vocabByLevel(lv), JLPT.kanji(), JLPT.grammar(), JLPT.journeyData()]).then(function (res) {
      var meta = res[0], words = res[1] || [], kanjiAll = res[2], gramAll = res[3], journey = res[4];
      var kanji = kanjiAll.filter(function (k) { return k.level === lv; });
      var grammar = gramAll.filter(function (g) { return g.level === lv; });
      var st = JLPT.stats();
      var daily = JLPT.pick(words, 4);
      var dueCount = 0;
      words.forEach(function (v) { if (JLPT.isDue("w:" + v.id)) dueCount++; });

      // где вы сейчас на карте пути этого же уровня
      var map = ((journey && journey.maps) || []).filter(function (m) { return m.level === lv; })[0];
      var journeyLine = "";
      if (map && (map.stops || []).length) {
        var jstore = JLPT.journeyStore ? JLPT.journeyStore() : null;
        var jstops = jstore ? (jstore.stops || {}) : {};
        var at = 0;
        map.stops.forEach(function (s, i) { if (jstore && s.id === jstore.stop) at = i; });
        var stop = map.stops[at];
        var passed = map.stops.filter(function (s) {
          return JLPT.journeyMath && JLPT.journeyMath.progressOf(s, jstops[s.id]) >= 100;
        }).length;
        journeyLine = "<div class='grid cols-1' style='margin-top:14px'><a class='card link' href='#/journey?stop=" +
          encodeURIComponent(stop.id) + "'><h3>" + stop.emoji + " Путь " + lv + ": остановка " + (at + 1) +
          " · " + esc(stop.kanji) + " <span class='count'>" + esc(stop.ru) + " · " + esc(stop.romaji) + "</span></h3>" +
          "<p>" + stopsPhrase(map.stops.length) + " уровня " + lv + ", пройдено " + passed +
          ". На остановке " + (stop.words || []).length + " слов, " + (stop.kanjiChars || []).length +
          " кандзи и " + (stop.grammar || []).length + " конструкций.</p></a></div>";
      }

      setHTML(appEl,
        "<section class='hero'>" +
          "<h1>日本語 " + lv + " · японский по базе JLPT</h1>" +
          "<p>Сейчас открыт уровень " + lv + ": " + words.length + " слов, " + kanji.length +
          " иероглифов и " + grammar.length + " грамматических конструкций с примерами и русскими " +
          "переводами. Весь запас базы — " + meta.counts.vocab + " слов и " + meta.counts.grammar +
          " конструкций уровней N5 и N4.</p>" +
          "<div class='hero-stats'>" +
            "<div class='stat'><b>" + words.length + "</b><span>слов " + lv + "</span></div>" +
            "<div class='stat'><b>" + kanji.length + "</b><span>кандзи " + lv + "</span></div>" +
            "<div class='stat'><b>" + grammar.length + "</b><span>конструкций " + lv + "</span></div>" +
            "<div class='stat'><b>" + st.items + "</b><span>уже тренировали</span></div>" +
          "</div>" +
          "<div class='row' style='margin-top:18px'>" +
            levelTabs({ N5: "материал N5", N4: "материал N4" }) +
          "</div>" +
          "<div class='row' style='margin-top:12px'>" +
            "<a class='btn pink' href='#/train'>Начать тренировку</a>" +
            "<a class='btn ghost' href='#/words'>Смотреть слова</a>" +
            "<a class='btn ghost' href='#/profile'>Профиль и настройки</a>" +
          "</div>" +
        "</section>" +

        "<section class='section'><h2>Что внутри уровня " + lv + "</h2>" +
        "<p class='sub'>" + (lv === "N5"
          ? "N5 — фундамент: базовые слова, кандзи и конструкции. По ним же идёт карта пути, и тренажёр берёт только этот уровень."
          : "N4 — материал экзамена: лексика, кандзи и грамматика уровня N4. Уровень N5 доступен переключателем сверху.") + "</p>" +
        "<div class='grid cols-3'>" +
          "<a class='card link' href='#/words'><h3>Слова " + lv + "</h3><p>" + words.length + " слов: кандзи, кана, ромадзи, часть речи, перевод и примеры.</p></a>" +
          "<a class='card link' href='#/kanji'><h3>Кандзи " + lv + "</h3><p>" + kanji.length + " иероглифов: чтения, значения, черточки, слова с этим кандзи.</p></a>" +
          "<a class='card link' href='#/grammar'><h3>Грамматика " + lv + "</h3><p>" + grammar.length + " конструкций: образование, значение, темы, примеры.</p></a>" +
        "</div>" + (lv === "N5"
          ? "<div class='grid cols-1' style='margin-top:14px'><a class='card link' href='#/kana'>" +
            "<h3>Хирагана и катакана <span class='count'>211 знаков · пропись, звучание, слова</span></h3>" +
            "<p>Отдельный раздел уровня N5: полный ряд азбук с ромадзи и примерами слов, порядок черточек " +
            "для прописи пальцем и 175 простых слов, записанных только каной.</p></a></div>"
          : "") + journeyLine + "</section>" +

        "<section class='section'><h2>Тренировка запоминания</h2>" +
        "<p class='sub'>" + (JLPT.trainModes || []).filter(function (m) { return m.scope !== "kana" || lv === "N5"; }).length +
        " режимов уровня " + lv + ": " +
        (lv === "N5" ? "азбуки (пропись каны по черточкам, чтение знака, знак по ромадзи и на слух), " : "") +
        "карточки (их можно переворачивать обратно к иероглифу), выбор перевода, чтение кандзи, аудирование, похожие конструкции, поиск ошибки и сборка предложения — как в блоке 言語知識(文法・読解) на экзамене. После ответа — пояснение: правильный ответ, подсказка из базы и пример.</p>" +
        "<div class='grid cols-3'>" +
          modeCard("vocab", "flash") + modeCard("vocab", "reading") + modeCard("kanji", "kanji-reading") +
        "</div>" +
        "<div class='row' style='margin-top:14px'>" +
          "<span class='pill'>изучено " + st.items + "</span>" +
          "<span class='pill'>верных " + st.accuracy + "%</span>" +
          "<span class='pill'>к повтору сейчас: " + dueCount + " слов</span>" +
          "<a class='btn' href='#/train'>Все режимы</a>" +
        "</div></section>" +

        "<section class='section'><h2>Слова дня · " + lv + "</h2>" +
        "<div class='grid cols-2'>" + daily.map(cardWord).join("") + "</div>" +
        "<div class='row' style='margin-top:14px'><button class='btn ghost' id='shuffle'>Другие четыре слова</button></div>" +
        "</section>" +

        "<section class='section'><div class='notice'>" + esc(meta.attribution) + "</div></section>");

      document.getElementById("shuffle").onclick = function () {
        var cards = document.querySelectorAll(".grid.cols-2 .card.entry");
        var fresh = JLPT.pick(words, 4).map(cardWord).join("");
        if (cards.length === 4) {
          var holder = cards[0].parentNode;
          holder.innerHTML = fresh;
        }
      };
      wireLevels();
    });
  }

  function modeCard(scope, id) {
    var m = null;
    JLPT.trainModes.forEach(function (x) { if (x.scope === scope && x.id === id) m = x; });
    if (!m) return "";
    return "<a class='card link mode-card' href='#/train'><div class='emoji'>" + m.emoji + "</div>" +
      "<h3>" + esc(m.title) + "</h3><p>" + esc(m.desc) + "</p></a>";
  }

  /* ------------------------------------------------- words page --------- */
  var wordFilters = { pos: "", q: "", limit: 40, sort: "reading", group: "list", stop: "", blockLimit: 25 };
  var WORD_BLOCK_LIMITS = [12, 25, 50, 0];
  var WORD_SORTS = [
    ["reading", "по чтению (японский порядок)"],
    ["word", "по иероглифу"],
    ["ru", "по русскому переводу"],
    ["romaji", "по ромадзи"]
  ];
  /* --------------------------------------------------- азбуки N5 -----------
     Хирагана и катакана — два отдельных блока. Внутри блока знаки идут рядами
     годзюона, дальше дзёкуон (濁点 и 半濁点), 拗音 и служебные знаки. У каждого
     знака: ромадзи, звучание, простые слова N5 с этим знаком и порядок черточек
     (те же данные KanjiVG, что и у прописи иероглифов). Слитные знаки вроде きゃ
     отдельной геометрии в KanjiVG не имеют — для них показаны обе половинки.
     Раздел относится к уровню N5: на N4 ссылки «Кана» в меню нет. */
  var KANA_GROUP = {
    basic: "五十音 — основные ряды", dakuten: "濁点 — звонкие пары",
    handakuten: "半濁点 — ぱ行", youon: "拗音 — слитные с ゃ・ゅ・ょ", extra: "служебные знаки"
  };
  var KANA_GROUP_ORDER = ["basic", "dakuten", "handakuten", "youon", "extra"];
  var KANA_WORDS_SHOWN = 40;
  var kanaSel = { ex: true, words: KANA_WORDS_SHOWN };

  // Слово относится к той азбуке, которой в нём больше (смешанные тоже учитываются).
  function kanaScriptOf(word) {
    var hira = 0, kata = 0;
    String(word).split("").forEach(function (ch) {
      var c = ch.charCodeAt(0);
      if (c >= 0x3041 && c <= 0x309F) hira++;
      else if (c >= 0x30A1 && c <= 0x30FF) kata++;
    });
    return kata > hira ? "kata" : "hira";
  }

  // Порядок черточек знака: целый знак или две половинки слитного (き + ゃ).
  function kanaStrokeHtml(char, glyph) {
    if (glyph && glyph.length) {
      return "<div class='kana-stroke'>" + JLPT.tracePreview(char) +
        "<a class='kana-trace' title='прописать " + esc(char) + " по черточкам' " +
        "href='#/train?scope=kana&mode=kana-trace&level=N5&keys=" + encodeURIComponent(char) + "'>✍️ " +
        glyph.length + "</a></div>";
    }
    if (char.length === 2) {
      var parts = char.split("");
      var previews = parts.map(function (p) {
        var g = JLPT.strokePaths(p);
        return g && g.length ? JLPT.tracePreview(p) : "";
      });
      if (previews[0] && previews[1]) {
        return "<div class='kana-stroke kana-stroke-parts'>" + previews.join("<span class='kana-plus'>+</span>") +
          "<span class='kana-stroke-note'>" + esc(char) + " = " + esc(parts[0]) + " + " + esc(parts[1]) + "</span></div>";
      }
    }
    return "";
  }

  function kanaCellHtml(e, glyphs, level) {
    var ex = kanaSel.ex ? (e.ex || []).slice(0, 2).map(function (w) {
      return "<span class='kana-ex-item' title='" + esc(w.ru) + "'>" + esc(w.w) +
             " <i>" + esc(w.romaji) + "</i></span>";
    }).join("") : "";
    return "<div class='kana-cell'>" +
      "<button class='kana-sign' data-say=\"" + esc(e.char) + "\" title=\"Прослушать " + esc(e.char) + "\">" +
        esc(e.char) + "</button>" +
      "<span class='kana-romaji'>" + esc(e.romaji) + "</span>" +
      kanaStrokeHtml(e.char, glyphs[e.char]) +
      (e.note ? "<span class='kana-note'>" + esc(e.note) + "</span>" : "") +
      (ex ? "<div class='kana-ex'>" + ex + "</div>" : "") +
      "</div>";
  }

  function kanaWordsHtml(words, limit) {
    var shown = limit ? words.slice(0, limit) : words;
    var cards = shown.map(function (w) {
      return "<div class='kana-word'>" +
        "<button class='kana-word-jp' data-say=\"" + esc(w.w) + "\" title='Прослушать слово'>" + esc(w.w) + "</button>" +
        "<span class='kana-word-romaji'>" + esc(w.romaji) + "</span>" +
        "<span class='kana-word-ru'>" + esc(w.ru) + "</span></div>";
    }).join("");
    var more = (limit && words.length > limit)
      ? "<div class='row'><button class='btn ghost mini' data-more-words='1'>показать все " +
        words.length + " слов</button></div>" : "";
    return cards + more;
  }

  function kanaBlockHtml(set, data, glyphs) {
    var byGroup = {};
    set.entries.forEach(function (e) { (byGroup[e.group] = byGroup[e.group] || []).push(e); });
    var groups = KANA_GROUP_ORDER.filter(function (g) { return byGroup[g]; }).map(function (g) {
      var list = byGroup[g];
      if (g === "extra") {
        return "<div class='kana-group'><h3>" + esc(KANA_GROUP[g]) +
          "<span class='pill'>" + list.length + "</span></h3>" +
          "<div class='kana-cells kana-cells-loose'>" +
          list.map(function (e) { return kanaCellHtml(e, glyphs, set.id); }).join("") + "</div></div>";
      }
      var rows = {};
      list.forEach(function (e) { (rows[e.row] = rows[e.row] || []).push(e); });
      var rowsHtml = Object.keys(rows).map(function (label) {
        return "<div class='kana-row'><span class='kana-row-label'>" + esc(label) + "行</span>" +
          "<div class='kana-cells'>" + rows[label].map(function (e) {
            return kanaCellHtml(e, glyphs, set.id);
          }).join("") + "</div></div>";
      }).join("");
      return "<div class='kana-group'><h3>" + esc(KANA_GROUP[g]) +
        "<span class='pill'>" + list.length + "</span></h3>" + rowsHtml + "</div>";
    }).join("");

    var words = (data.kanaWords || []).filter(function (w) { return kanaScriptOf(w.w) === set.id; });
    var traceable = set.entries.filter(function (e) { return glyphs[e.char] && glyphs[e.char].length; }).length;
    var withEx = set.entries.filter(function (e) { return (e.ex || []).length; }).length;
    return "<section class='kana-block' id='kana-" + set.id + "'>" +
      "<div class='kana-block-head'>" +
        "<h2>" + esc(set.name) + " <span class='kana-jp'>" + esc(set.kana) + "</span></h2>" +
        "<p class='lead'>" + esc(set.where) + "</p>" +
        "<div class='row kana-facts'>" +
          "<span class='pill'>" + set.entries.length + " знаков</span>" +
          "<span class='pill'>" + withEx + " с примерами</span>" +
          "<span class='pill'>✍️ " + traceable + " можно прописать</span>" +
          "<span class='pill'>" + words.length + " слов только этой азбукой</span>" +
        "</div>" +
        "<div class='row kana-block-actions'>" +
          "<a class='btn pink mini' href='#/train?scope=kana&level=N5&alphabet=" + set.id + "'>тренировать" +
          "<span class='mini-sub'>знаки этой азбуки</span></a>" +
          "<a class='btn mini' href='#/train?scope=kana&mode=kana-listen&level=N5&alphabet=" + set.id + "'>тест на слух</a>" +
          "<a class='btn mini' href='#/train?scope=kana&mode=kana-trace&level=N5&alphabet=" + set.id + "'>прописать азбуку</a>" +
        "</div>" +
      "</div>" +
      groups +
      "<details class='kana-words-box' open><summary><span class='caret'>▶</span>Простые слова этой азбуки " +
        "<span class='hint'>пишутся только " + esc(set.name.toLowerCase()) + "ой · уровень N5</span></summary>" +
        "<div class='kana-words'>" + kanaWordsHtml(words, kanaSel.words) + "</div></details>" +
      "</section>";
  }

  function pageKana(query) {
    if (query.level) JLPT.setLevel(query.level);
    var lv = JLPT.level();
    if (query.ex) kanaSel.ex = query.ex !== "off";
    if (query.all) kanaSel.words = 0;
    if (lv !== "N5") {
      setHTML(appEl,
        "<section class='section kana-page'><h1>Хирагана и катакана</h1>" +
        "<div class='notice'>Азбуки — часть уровня <b>N5</b>: их изучают раньше слов и иероглифов. " +
        "Переключите уровень на N5, чтобы открыть раздел с знаками, прописью, звучанием и простыми словами.</div>" +
        levelTabs() + "</section>");
      wireLevels();
      return;
    }
    setHTML(appEl, "<section class='section kana-page'><div class='empty'>Загружаю азбуки…</div></section>");
    Promise.all([JLPT.kana(), JLPT.strokes()]).then(function (parts) {
      var data = parts[0], strokes = parts[1];
      if (!data || !(data.alphabets || []).length) {
        setHTML(appEl, "<section class='section kana-page'><div class='empty'>Данные азбук не загрузились.</div></section>");
        return;
      }
      var glyphs = (strokes && strokes.glyphs) || {};
      var total = data.alphabets.reduce(function (n, s) { return n + s.entries.length; }, 0);
      var traceable = data.alphabets.reduce(function (n, s) {
        return n + s.entries.filter(function (e) { return glyphs[e.char] && glyphs[e.char].length; }).length;
      }, 0);
      setHTML(appEl,
        "<section class='section kana-page'>" +
        "<h1>Хирагана и катакана <span class='pill'>" + total + " знаков</span></h1>" +
        "<p class='lead'>Две азбуки одного и того же звука: у каждого знака хираганы есть такой же знак " +
        "катаканы. Н5 начинают с них: сначала эти 211 знаков и простые слова, записанные только каной " +
        "(かばん, テレビ, おいしい), и только потом иероглифы. Нажмите на знак, чтобы его услышать, " +
        "и прописывайте по черточкам — порядок тот же, что у иероглифов.</p>" +
        "<div class='row kana-actions'>" +
          "<a class='btn pink' href='#/train?scope=kana&level=N5'>🎯 Тренировать и тестировать</a>" +
          "<a class='btn' href='#/train?scope=kana&mode=kana-trace&level=N5'>✍️ Прописать " + traceable + " знаков</a>" +
          "<button class='btn ghost mini" + (kanaSel.ex ? " active" : "") + "' id='kana-ex' " +
            "aria-pressed='" + (kanaSel.ex ? "true" : "false") + "'>примеры слов</button>" +
        "</div>" +
        levelTabs() +
        "<div class='kana-blocks'>" +
          data.alphabets.map(function (set) { return kanaBlockHtml(set, data, glyphs); }).join("") +
        "</div>" +
        "<p class='hint'>Геометрия черточек: KanjiVG (CC BY-SA 3.0) · порядок слогов: годзюон.</p>" +
        "</section>");
      wireLevels();
      var exBtn = document.getElementById("kana-ex");
      if (exBtn) exBtn.onclick = function () { kanaSel.ex = !kanaSel.ex; pageKana({}); };
      Array.prototype.forEach.call(document.querySelectorAll("[data-more-words]"), function (b) {
        b.onclick = function () { kanaSel.words = 0; pageKana({}); };
      });
    });
  }

  function pageWords(preset) {
    if (preset && preset.level) JLPT.setLevel(preset.level);
    var lv = JLPT.level();
    setHTML(appEl, "<div class='empty'>Загрузка словаря…</div>");
    Promise.all([JLPT.vocabByLevel(lv), JLPT.journeyData()]).then(function (res) {
      var all = res[0] || [], journey = res[1];
      var stopsOn = !!(journey && (journey.maps || []).length);
      var posList = {};
      all.forEach(function (v) { (v.pos || []).forEach(function (p) { posList[p] = (posList[p] || 0) + 1; }); });
      var posKeys = Object.keys(posList).sort(function (a, b) { return posList[b] - posList[a]; });
      if (preset && preset.group) wordFilters.group = preset.group;
      if (preset && preset.stop) wordFilters.stop = preset.stop;
      if (!stopsOn) wordFilters.group = "list";
      var byStops = stopsOn && wordFilters.group === "stops";
      // блоки соответствуют карте пути того же уровня, что открыт сейчас
      var blockMap = JLPT.mapId(lv);

      var sortLabel = (WORD_SORTS.filter(function (s) { return s[0] === wordFilters.sort; })[0] || WORD_SORTS[0])[1];
      var posLabel = wordFilters.pos ? wordFilters.pos : "все части речи";
      var chosen = posLabel + " · " + sortLabel + " · " +
        (byStops ? "блоками: " + (wordFilters.stop ? stopLabel(journey, wordFilters.stop) : "все остановки")
                 : "по " + wordFilters.limit);

      setHTML(appEl,
        "<section class='section'><h2>Слова уровня " + lv + "</h2>" +
        "<p class='sub'>" + all.length + " слов уровня " + lv + ". Поиск по кандзи, кане, ромадзи и русскому переводу." +
        (stopsOn ? " Режим «блоками по остановкам» показывает словарь так же, как он разложен на карте «Путешествия»." : "") +
        "</p>" +
        levelTabs() +
        (stopsOn ? subtabs(GROUP_TABS, wordFilters.group, "grp") : "") +
        "<div class='filters'>" +
          "<input class='input' id='q' placeholder='есть, 食べる, taberu…' value=" + JSON.stringify(wordFilters.q) + ">" +
          "<button class='btn violet' id='drill'>Тренировать этот набор</button>" +
          (byStops ? "<button class='btn ghost mini' id='blocks-open'>развернуть все блоки</button>" +
                     "<button class='btn ghost mini' id='blocks-close'>свернуть все блоки</button>" : "") +
          "<span class='count' id='count'></span>" +
        "</div>" +
        filterPanel("Фильтры и сортировка", chosen,
          group("часть речи",
            "<select class='input' id='pos'><option value=''>Все части речи</option>" +
            posKeys.map(function (p) {
              return "<option value='" + esc(p) + "'" + (wordFilters.pos === p ? " selected" : "") + ">" + esc(p) + " (" + posList[p] + ")</option>";
            }).join("") + "</select>") +
          group("сортировка",
            "<select class='input' id='sort'>" + WORD_SORTS.map(function (s) {
              return "<option value='" + s[0] + "'" + (wordFilters.sort === s[0] ? " selected" : "") + ">" + esc(s[1]) + "</option>";
            }).join("") + "</select>") +
          (byStops
            ? group("остановка", stopSelectHtml(journey, blockMap, wordFilters.stop)) +
              group("карточек в блоке", "<select class='input' id='blimit'>" +
                blockLimitsHtml(WORD_BLOCK_LIMITS, wordFilters.blockLimit) + "</select>")
            : group("показывать",
                "<select class='input' id='limit'>" + [40, 100, 200, 400].map(function (n) {
                  return "<option value='" + n + "'" + (wordFilters.limit === n ? " selected" : "") + ">по " + n + "</option>";
                }).join("") + "</select>")) +
          "<a class='btn ghost' href='#/train?scope=vocab&level=" + lv + "'>К тренажёру " + lv + "</a>",
          false) +
        "<div id='list'></div></section>");

      var qEl = document.getElementById("q");
      var posEl = document.getElementById("pos");
      var sortEl = document.getElementById("sort");
      var limitEl = document.getElementById("limit");
      var stopEl = document.getElementById("stop");
      var blimitEl = document.getElementById("blimit");
      var listEl = document.getElementById("list");
      var countEl = document.getElementById("count");

      function filtered() {
        var q = wordFilters.q.trim().toLowerCase();
        var qn = JLPT.normRomaji(q);
        return all.filter(function (v) {
          if (wordFilters.pos && (v.pos || []).indexOf(wordFilters.pos) < 0) return false;
          if (!q) return true;
          if (v.word.indexOf(q) >= 0 || v.reading.indexOf(q) >= 0) return true;
          if (v.ru && v.ru.toLowerCase().indexOf(q) >= 0) return true;
          if (qn && JLPT.normRomaji(v.romaji).indexOf(qn) >= 0) return true;
          return (v.en || []).join(" ").toLowerCase().indexOf(q) >= 0;
        });
      }
      var shownLimit = wordFilters.limit;
      var blockShown = {};      // сколько карточек раскрыто в каждом блоке
      var blockOpen = {};       // какие блоки раскрыл сам пользователь
      function sortRows(rows) {
        var s = wordFilters.sort;
        if (s === "reading") return rows;              // база уже упорядочена по чтению
        var arr = rows.slice();
        if (s === "word") {
          arr.sort(function (a, b) { return a.word < b.word ? -1 : a.word > b.word ? 1 : 0; });
        } else if (s === "romaji") {
          arr.sort(function (a, b) { return String(a.romaji || "").localeCompare(String(b.romaji || "")); });
        } else if (s === "ru") {
          arr.sort(function (a, b) { return String(a.ru || "").localeCompare(String(b.ru || ""), "ru"); });
        }
        return arr;
      }
      function restart() { shownLimit = wordFilters.limit; blockShown = {}; draw(); }
      function draw() {
        var rows = sortRows(filtered());
        if (byStops) {
          var groups = JLPT.journeyGroups.blocks("vocab", journey, rows,
            function (v) { return v.id; }, { map: blockMap, stop: wordFilters.stop });
          var stops = (groups || []).filter(function (g) { return !g.rest; }).length;
          countEl.textContent = rows.length + " слов " + stopsPhrase(stops) +
            (wordFilters.stop ? " (выбрана одна)" : "");
          renderStopBlocks(listEl, groups || [], {
            scope: "vocab", cols: "cols-2", noun: "слов", card: cardWord,
            keyOf: function (v) { return v.id; }, blockLimit: wordFilters.blockLimit,
            shown: blockShown, open: blockOpen,
            openId: JLPT.journeyStore ? JLPT.journeyStore().stop : ""
          });
          wireStopBlocks(listEl, blockOpen, function (id) {
            blockShown[id] = (blockShown[id] || wordFilters.blockLimit) + (wordFilters.blockLimit || 12);
            draw();
          });
          return;
        }
        var shown = rows.slice(0, shownLimit);
        countEl.textContent = rows.length + " слов" + (shown.length < rows.length ? ", показано " + shown.length : "");
        listEl.innerHTML = "<div class='grid cols-2'>" +
          (shown.map(cardWord).join("") || "<div class='empty'>Ничего не найдено.</div>") + "</div>";
        if (rows.length > shown.length) {
          var more = document.createElement("button");
          more.className = "btn ghost";
          more.textContent = "Показать ещё " + Math.min(wordFilters.limit, rows.length - shown.length);
          more.onclick = function () { shownLimit += wordFilters.limit; draw(); };
          listEl.appendChild(more);
        }
      }
      qEl.oninput = function () { wordFilters.q = qEl.value; restart(); };
      posEl.onchange = function () { wordFilters.pos = posEl.value; restart(); };
      sortEl.onchange = function () { wordFilters.sort = sortEl.value; restart(); };
      if (limitEl) limitEl.onchange = function () { wordFilters.limit = parseInt(limitEl.value, 10) || 40; restart(); };
      if (stopEl) stopEl.onchange = function () { wordFilters.stop = stopEl.value; blockShown = {}; draw(); };
      if (blimitEl) blimitEl.onchange = function () {
        var v = parseInt(blimitEl.value, 10);
        wordFilters.blockLimit = isNaN(v) ? 25 : v;
        blockShown = {}; draw();
      };
      Array.prototype.forEach.call(document.querySelectorAll("[data-grp]"), function (b) {
        b.onclick = function () { wordFilters.group = b.getAttribute("data-grp"); pageWords(); };
      });
      wireLevels();
      document.getElementById("drill").onclick = function () {
        var rows = filtered();
        if (!rows.length) return;
        location.hash = "#/train?scope=vocab&level=" + lv + "&keys=" +
          encodeURIComponent(rows.map(function (v) { return v.id; }).join(","));
      };
      draw();
    });
  }

  /* ------------------------------------------------- kanji page --------- */
  var kanjiFilters = { src: "", q: "", limit: 60, sort: "level", rad: "", group: "list", stop: "", blockLimit: 60 };
  var KANJI_BLOCK_LIMITS = [12, 60, 250, 0];
  var KANJI_SORTS = [
    ["level", "по порядку списка JLPT"],
    ["strokes", "по числу черточек"],
    ["freq", "по частотности в японском"],
    ["radical", "по радикалу"],
    ["ru", "по русскому значению"]
  ];
  var KANJI_SRC = [["", "все иероглифы уровня"], ["core", "только из списка JLPT"]];
  function pageKanji(preset) {
    if (preset && preset.level) JLPT.setLevel(preset.level);
    if (preset && preset.src !== undefined) kanjiFilters.src = preset.src;
    var lv = JLPT.level();
    setHTML(appEl, "<div class='empty'>Загрузка кандзи…</div>");
    Promise.all([JLPT.kanji(), JLPT.journeyData()]).then(function (res) {
      var all = (res[0] || []).filter(function (k) { return k.level === lv; }), journey = res[1];
      var stopsOn = !!(journey && (journey.maps || []).length);
      if (preset && preset.group) kanjiFilters.group = preset.group;
      if (preset && preset.stop) kanjiFilters.stop = preset.stop;
      if (!stopsOn) kanjiFilters.group = "list";
      var byStops = stopsOn && kanjiFilters.group === "stops";
      var blockMap = JLPT.mapId(lv);

      var ksortLabel = (KANJI_SORTS.filter(function (s) { return s[0] === kanjiFilters.sort; })[0] || KANJI_SORTS[0])[1];
      var srcLabel = (KANJI_SRC.filter(function (s) { return s[0] === kanjiFilters.src; })[0] || KANJI_SRC[0])[1];
      setHTML(appEl,
        "<section class='section'><h2>Кандзи уровня " + lv + "</h2>" +
        "<p class='sub'>" + all.filter(function (k) { return k.core; }).length + " иероглифов из официального списка " + lv +
        " и " + all.filter(function (k) { return !k.core; }).length +
        " тех, что встречаются в лексике " + lv + "." +
        (stopsOn ? " Режим «блоками по остановкам» разкладывает иероглифы по карте «Путешествия»." : "") + "</p>" +
        levelTabs() +
        (stopsOn ? subtabs(GROUP_TABS, kanjiFilters.group, "grp") : "") +
        "<div class='filters'>" +
          "<input class='input' id='q' placeholder='иероглиф, чтение или значение' value=" + JSON.stringify(kanjiFilters.q) + ">" +
          "<button class='btn violet' id='drill'>Тренировать кандзи</button>" +
          (byStops ? "<button class='btn ghost mini' id='blocks-open'>развернуть все блоки</button>" +
                     "<button class='btn ghost mini' id='blocks-close'>свернуть все блоки</button>" : "") +
          "<span class='count' id='count'></span>" +
        "</div>" +
        filterPanel("Фильтры и сортировка",
          srcLabel + " · " + ksortLabel + " · " + (byStops
            ? "блоками: " + (kanjiFilters.stop ? stopLabel(journey, kanjiFilters.stop) : "все остановки")
            : "по " + kanjiFilters.limit),
          group("показывать",
            "<select class='input' id='src'>" + KANJI_SRC.map(function (s) {
              return "<option value='" + s[0] + "'" + (kanjiFilters.src === s[0] ? " selected" : "") + ">" + esc(s[1]) + "</option>";
            }).join("") + "</select>") +
          group("сортировка",
            "<select class='input' id='sort'>" + KANJI_SORTS.map(function (s) {
              return "<option value='" + s[0] + "'" + (kanjiFilters.sort === s[0] ? " selected" : "") + ">" + esc(s[1]) + "</option>";
            }).join("") + "</select>") +
          (byStops
            ? group("остановка", stopSelectHtml(journey, blockMap, kanjiFilters.stop)) +
              group("карточек в блоке", "<select class='input' id='blimit'>" +
                blockLimitsHtml(KANJI_BLOCK_LIMITS, kanjiFilters.blockLimit) + "</select>")
            : group("сколько сразу",
                "<select class='input' id='limit'>" + [60, 120, 250, all.length].map(function (n) {
                  return "<option value='" + n + "'" + (kanjiFilters.limit === n ? " selected" : "") + ">по " + n + "</option>";
                }).join("") + "</select>")) +
          group("радикал",
            "<select class='input' id='rad'><option value=''>Любой радикал</option>" +
            all.map(function (k) { return k.radical; }).filter(function (r, i, list) { return r && list.indexOf(r) === i; })
              .sort().map(function (r) {
                return "<option value='" + esc(r) + "'" + (kanjiFilters.rad === r ? " selected" : "") + ">" + esc(r) + "</option>";
              }).join("") + "</select>") +
          "<a class='btn ghost' href='#/train?scope=kanji&level=" + lv + "'>К тренажёру " + lv + "</a>",
          false) +
        "<div id='list'></div></section>");

      var qEl = document.getElementById("q"), listEl = document.getElementById("list"), countEl = document.getElementById("count");
      var sortEl = document.getElementById("sort"), limitEl = document.getElementById("limit"), radEl = document.getElementById("rad");
      var stopEl = document.getElementById("stop"), blimitEl = document.getElementById("blimit");
      var srcEl = document.getElementById("src");
      function filtered() {
        var q = kanjiFilters.q.trim().toLowerCase();
        return all.filter(function (k) {
          if (kanjiFilters.src === "core" && !k.core) return false;
          if (kanjiFilters.rad && k.radical !== kanjiFilters.rad) return false;
          if (!q) return true;
          if (k.char.indexOf(q) >= 0) return true;
          if ((k.on || []).join(" ").toLowerCase().indexOf(q) >= 0) return true;
          if ((k.kun || []).join(" ").toLowerCase().indexOf(q) >= 0) return true;
          return !!k.ru && k.ru.toLowerCase().indexOf(q) >= 0;
        });
      }
      function sortRows(rows) {
        var s = kanjiFilters.sort;
        if (s === "level") return rows;
        var arr = rows.slice();
        if (s === "strokes") arr.sort(function (a, b) { return (a.strokes || 0) - (b.strokes || 0); });
        else if (s === "freq") arr.sort(function (a, b) { return (a.freq || 99999) - (b.freq || 99999); });
        else if (s === "radical") arr.sort(function (a, b) { return String(a.radical || "").localeCompare(String(b.radical || "")); });
        else if (s === "ru") arr.sort(function (a, b) { return String(a.ru || "").localeCompare(String(b.ru || ""), "ru"); });
        return arr;
      }
      var shownLimit = kanjiFilters.limit;
      var blockShown = {}, blockOpen = {};
      function restart() { shownLimit = kanjiFilters.limit; blockShown = {}; draw(); }
      function draw() {
        var rows = sortRows(filtered());
        if (byStops) {
          var groups = JLPT.journeyGroups.blocks("kanji", journey, rows,
            function (k) { return k.char; }, { map: blockMap, stop: kanjiFilters.stop });
          var stops = (groups || []).filter(function (g) { return !g.rest; }).length;
          countEl.textContent = rows.length + " иероглифов " + stopsPhrase(stops) +
            (kanjiFilters.stop ? " (выбрана одна)" : "");
          renderStopBlocks(listEl, groups || [], {
            scope: "kanji", cols: "cols-3", noun: "иероглифов", card: cardKanji,
            keyOf: function (k) { return k.char; }, blockLimit: kanjiFilters.blockLimit,
            shown: blockShown, open: blockOpen,
            openId: JLPT.journeyStore ? JLPT.journeyStore().stop : ""
          });
          wireStopBlocks(listEl, blockOpen, function (id) {
            blockShown[id] = (blockShown[id] || kanjiFilters.blockLimit) + (kanjiFilters.blockLimit || 12);
            draw();
          });
          return;
        }
        var shown = rows.slice(0, shownLimit);
        countEl.textContent = rows.length + " иероглифов" + (shown.length < rows.length ? ", показано " + shown.length : "");
        listEl.innerHTML = "<div class='grid cols-3'>" +
          (shown.map(cardKanji).join("") || "<div class='empty'>Не найдено.</div>") + "</div>";
        if (rows.length > shown.length) {
          var more = document.createElement("button");
          more.className = "btn ghost"; more.textContent = "Показать ещё " + Math.min(kanjiFilters.limit, rows.length - shown.length);
          more.onclick = function () { shownLimit += kanjiFilters.limit; draw(); };
          listEl.appendChild(more);
        }
      }
      qEl.oninput = function () { kanjiFilters.q = qEl.value; restart(); };
      sortEl.onchange = function () { kanjiFilters.sort = sortEl.value; restart(); };
      if (limitEl) limitEl.onchange = function () { kanjiFilters.limit = parseInt(limitEl.value, 10) || 60; restart(); };
      if (stopEl) stopEl.onchange = function () { kanjiFilters.stop = stopEl.value; blockShown = {}; draw(); };
      if (blimitEl) blimitEl.onchange = function () {
        var v = parseInt(blimitEl.value, 10);
        kanjiFilters.blockLimit = isNaN(v) ? 60 : v;
        blockShown = {}; draw();
      };
      radEl.onchange = function () { kanjiFilters.rad = radEl.value; restart(); };
      if (srcEl) srcEl.onchange = function () { kanjiFilters.src = srcEl.value; restart(); };
      Array.prototype.forEach.call(document.querySelectorAll("[data-grp]"), function (b) {
        b.onclick = function () { kanjiFilters.group = b.getAttribute("data-grp"); pageKanji(); };
      });
      wireLevels();
      document.getElementById("drill").onclick = function () {
        var rows = filtered();
        if (!rows.length) return;
        location.hash = "#/train?scope=kanji&level=" + lv + "&keys=" +
          encodeURIComponent(rows.map(function (k) { return k.char; }).join(","));
      };
      draw();
    });
  }

  /* Порядок черточек в карточке иероглифа: картинка с номерами у начала каждой
     черточки и ссылка «прописать» — тот же порядок, что в тренажёре прописи. */
  function strokePreviewBlock(k) {
    if (!JLPT.tracePreview) return "";
    var strokes = JLPT.traceStrokes ? JLPT.traceStrokes(k.char) : null;
    if (!strokes || !strokes.length) return "";
    var order = strokes.map(function (s, i) { return (i + 1) + " " + s.label; }).join(" · ");
    var counted = k.strokes && k.strokes !== strokes.length
      ? " в базе " + k.strokes + " черточек, по KanjiVG " + strokes.length
      : strokes.length + " черточек";
    return "<div class='kanji-strokes'>" +
      "<div class='ks-head'><b>Порядок черточек</b><span>" + esc(counted) + "</span>" +
      "<a class='btn violet mini' href='#/train?scope=kanji&mode=kanji-trace&keys=" +
        encodeURIComponent(k.char) + "'>✍️ Прописать пальцем или мышью</a></div>" +
      "<p class='sub prompt-sub'>" + esc(order) + "</p>" +
      JLPT.tracePreview(k.char) +
      "<p class='sub prompt-sub'>Порядок черточек: KanjiVG © Ulrich Apel, CC BY-SA 3.0</p>" +
      "</div>";
  }

  function pageKanjiChar(ch) {
    setHTML(appEl, "<div class='empty'>Загрузка…</div>");
    Promise.all([JLPT.kanji(), JLPT.strokes ? JLPT.strokes() : Promise.resolve(null)]).then(function (res) {
      var all = res[0];
      var k = all.filter(function (x) { return x.char === ch; })[0];
      if (!k) { setHTML(appEl, "<div class='empty'>Иероглиф «" + esc(ch) + "» не найден в базе.</div>"); return; }
      var words = k.words || [];
      setHTML(appEl,
        "<section class='section'><a class='btn ghost' href='#/kanji'>← Все кандзи</a>" +
        "<div class='card' style='margin-top:14px'>" +
          "<div class='row' style='justify-content:space-between;align-items:flex-start'>" +
            "<div class='kanji-glyph' style='font-size:96px'>" + esc(k.char) + "</div>" +
            "<div class='kanji-meta' style='text-align:right'>" + JLPT.levelBadge(k.level) +
              (k.core ? "" : " <span class='badge kanji'>вне списка JLPT</span>") +
              "<div style='margin-top:8px'>черточек: " + esc(k.strokes == null ? "?" : k.strokes) +
              (k.grade ? " · школьный класс " + k.grade : "") + (k.freq ? " · частотность #" + k.freq : "") +
              (k.radical ? " · радикал " + k.radical : "") + "</div>" +
              "<div style='margin-top:8px'><a class='btn pink' href='#/train?scope=kanji&keys=" + encodeURIComponent(k.char) + "'>Потренировать</a></div>" +
            "</div>" +
          "</div>" +
          "<div class='readings' style='margin-top:14px'>" +
            "<span><b>Онъёме (オン):</b> " + esc((k.on || []).join("、") || "—") + "</span>" +
            "<span><b>Кунъёме (クン):</b> " + ruby((k.kun || []).join("、") || "—") + "</span>" +
            "<span><b>Русское значение:</b> " + esc(k.ru) + "</span>" +
            "<span><b>English:</b> " + esc((k.meaningsEn || []).join("; ")) + "</span>" +
            (k.sourceNote ? "<span class='notice'>" + esc(k.sourceNote) + "</span>" : "") +
          "</div>" +
          (k.say && k.say.length
            ? "<div style='margin-top:14px'><div class='f-label' style='margin-bottom:8px'>Озвучка чтений</div>" +
              "<div class='say-chips'>" + k.say.map(function (s) {
                return sayChip(s.t, s.r === "on" ? "オン" : "クン");
              }).join("") + "</div></div>"
            : "") +
        strokePreviewBlock(k) +
        "</div>" +
        "<h2 class='section' style='margin-top:26px'>Слова с этим иероглифом</h2>" +
        "<div class='grid cols-2'>" + words.map(function (w) {
          return "<div class='card entry'><div class='tools'>" + sayBtn(w.reading || w.word) + "</div>" +
            "<div class='head'><span class='word'>" + ruby(w.word) + "</span>" +
            (w.reading && w.reading !== w.word ? "<span class='reading'>" + esc(w.reading) + "</span>" : "") +
            (w.level ? JLPT.levelBadge(w.level) : "") + "</div><div class='mean'>" + esc(w.ru || "") + "</div></div>";
        }).join("") + "</div></section>");
    });
  }

  /* ------------------------------------------------- grammar page ------- */
  var gramFilters = { tag: "", q: "", sort: "level", group: "list", stop: "" };
  var GRAM_SORTS = [
    ["level", "по порядку списка уровня"],
    ["pattern", "по конструкции"],
    ["ru", "по русскому значению"]
  ];
  function pageGrammar(preset) {
    if (preset && preset.level) JLPT.setLevel(preset.level);
    var lv = JLPT.level();
    setHTML(appEl, "<div class='empty'>Загрузка грамматики…</div>");
    Promise.all([JLPT.grammar(), JLPT.meta(), JLPT.journeyData()]).then(function (res) {
      var all = (res[0] || []).filter(function (g) { return g.level === lv; }), meta = res[1], journey = res[2];
      var stopsOn = !!(journey && (journey.maps || []).length);
      if (preset && preset.group) gramFilters.group = preset.group;
      if (preset && preset.stop) gramFilters.stop = preset.stop;
      if (!stopsOn) gramFilters.group = "list";
      var byStops = stopsOn && gramFilters.group === "stops";
      var blockMap = JLPT.mapId(lv);
      var tagNames = {};
      meta.tags.forEach(function (t) { tagNames[t.tag] = t.ru; });
      var usedTags = {};
      all.forEach(function (g) { (g.tags || []).forEach(function (t) { usedTags[t] = (usedTags[t] || 0) + 1; }); });
      var tagKeys = Object.keys(usedTags).sort(function (a, b) { return usedTags[b] - usedTags[a]; });

      var gsortLabel = (GRAM_SORTS.filter(function (s) { return s[0] === gramFilters.sort; })[0] || GRAM_SORTS[0])[1];
      setHTML(appEl,
        "<section class='section'><h2>Грамматика уровня " + lv + "</h2>" +
        "<p class='sub'>" + all.length + " конструкций уровня " + lv + ": образование, значение, темы и примеры с переводом. Конструкции другого уровня доступны переключателем уровня." +
        (stopsOn ? " Режим «блоками по остановкам» разкладывает конструкции по карте «Путешествия»." : "") + "</p>" +
        levelTabs() +
        (stopsOn ? subtabs(GROUP_TABS, gramFilters.group, "grp") : "") +
        "<div class='filters'>" +
          "<input class='input' id='q' placeholder='например: たい, はず, かな' value=" + JSON.stringify(gramFilters.q) + ">" +
          "<button class='btn violet' id='drill'>Тренировать этот набор</button>" +
          (byStops ? "<button class='btn ghost mini' id='blocks-open'>развернуть все блоки</button>" +
                     "<button class='btn ghost mini' id='blocks-close'>свернуть все блоки</button>" : "") +
          "<span class='count' id='count'></span>" +
        "</div>" +
        filterPanel("Фильтры и порядок",
          (gramFilters.tag ? (tagNames[gramFilters.tag] || gramFilters.tag) : "все темы") + " · " + gsortLabel +
          " · " + (byStops ? "блоками: " + (gramFilters.stop ? stopLabel(journey, gramFilters.stop) : "все остановки")
                           : "одним списком"),
          group("тема",
            "<select class='input' id='tag'><option value=''>Все темы</option>" +
            tagKeys.map(function (t) {
              return "<option value='" + esc(t) + "'" + (gramFilters.tag === t ? " selected" : "") + ">" + esc(tagNames[t] || t) + " (" + usedTags[t] + ")</option>";
            }).join("") + "</select>") +
          group("порядок",
            "<select class='input' id='sort'>" + GRAM_SORTS.map(function (s) {
              return "<option value='" + s[0] + "'" + (gramFilters.sort === s[0] ? " selected" : "") + ">" + esc(s[1]) + "</option>";
            }).join("") + "</select>") +
          (byStops ? group("остановка", stopSelectHtml(journey, blockMap, gramFilters.stop)) : "") +
          "<a class='btn ghost' href='#/train?scope=grammar&level=" + lv + "'>К тренажёру " + lv + "</a>",
          false) +
        "<div id='list'></div></section>");

      var qEl = document.getElementById("q"), tagEl = document.getElementById("tag");
      var sortEl = document.getElementById("sort"), stopEl = document.getElementById("stop");
      var listEl = document.getElementById("list"), countEl = document.getElementById("count");
      function filtered() {
        var q = gramFilters.q.trim().toLowerCase();
        return all.filter(function (g) {
          if (gramFilters.tag && (g.tags || []).indexOf(gramFilters.tag) < 0) return false;
          if (!q) return true;
          if (g.pattern.toLowerCase().indexOf(q) >= 0) return true;
          if (g.ru && g.ru.toLowerCase().indexOf(q) >= 0) return true;
          if (g.formationRu && g.formationRu.toLowerCase().indexOf(q) >= 0) return true;
          if (g.romaji && JLPT.normRomaji(g.romaji).indexOf(JLPT.normRomaji(q)) >= 0) return true;
          return false;
        });
      }
      function sortRows(rows) {
        var s = gramFilters.sort;
        if (s === "level") return rows;
        var arr = rows.slice();
        if (s === "pattern") arr.sort(function (a, b) { return String(a.pattern).localeCompare(String(b.pattern)); });
        else if (s === "ru") arr.sort(function (a, b) { return String(a.ru || "").localeCompare(String(b.ru || ""), "ru"); });
        return arr;
      }
      var blockOpen = {};
      function draw() {
        var rows = sortRows(filtered());
        if (byStops) {
          var groups = JLPT.journeyGroups.blocks("grammar", journey, rows,
            function (g) { return g.id; }, { map: blockMap, stop: gramFilters.stop });
          var stops = (groups || []).filter(function (g) { return !g.rest; }).length;
          countEl.textContent = rows.length + " конструкций " + stopsPhrase(stops) +
            (gramFilters.stop ? " (выбрана одна)" : "");
          renderStopBlocks(listEl, groups || [], {
            scope: "grammar", cols: "cols-2", noun: "конструкций",
            card: function (g) { return cardGrammar(g, tagNames); },
            keyOf: function (g) { return g.id; }, blockLimit: 0,
            shown: {}, open: blockOpen,
            openId: JLPT.journeyStore ? JLPT.journeyStore().stop : ""
          });
          wireStopBlocks(listEl, blockOpen, function () { draw(); });
          return;
        }
        countEl.textContent = rows.length + " конструкций";
        listEl.innerHTML = "<div class='grid cols-2'>" +
          (rows.map(function (g) { return cardGrammar(g, tagNames); }).join("") || "<div class='empty'>Не найдено.</div>") + "</div>";
      }
      qEl.oninput = function () { gramFilters.q = qEl.value; draw(); };
      tagEl.onchange = function () { gramFilters.tag = tagEl.value; draw(); };
      sortEl.onchange = function () { gramFilters.sort = sortEl.value; draw(); };
      if (stopEl) stopEl.onchange = function () { gramFilters.stop = stopEl.value; draw(); };
      Array.prototype.forEach.call(document.querySelectorAll("[data-grp]"), function (b) {
        b.onclick = function () { gramFilters.group = b.getAttribute("data-grp"); pageGrammar(); };
      });
      wireLevels();
      document.getElementById("drill").onclick = function () {
        var rows = filtered();
        if (!rows.length) return;
        location.hash = "#/train?scope=grammar&level=" + lv + "&keys=" +
          encodeURIComponent(rows.map(function (g) { return g.id; }).join(","));
      };
      draw();
    });
  }

  /* ------------------------------------------------- train page --------- */
  var trainSel = { scope: "vocab", mode: "flash", count: 20, focus: "mix", kind: "all", alphabet: "all" };
  /* Подсказки в прописи иероглифов (режим «Пропись иероглифа»): образец — весь
     иероглиф, черточка — только нужная сейчас, по памяти — пустая клетка.
     Строгость решает, засчитывать ли черточку, оборванную на середине: строгая
     требует довести её до конца, очень строгая — ещё и почти точно по линии. */
  var TRACE_GUIDES = [["ghost", "образец целиком"], ["next", "только черточка"], ["none", "по памяти"]];
  var TRACE_STRICT = [["soft", "свободная"], ["strict", "строгая"], ["hard", "очень строгая"]];
  function savedSetting(name, fallback) {
    var st = (JLPT.store && JLPT.store.state && JLPT.store.state.settings) || {};
    return st[name] || fallback;
  }
  var traceGuide = savedSetting("traceGuide", "ghost");
  var traceStrict = savedSetting("traceStrict", "strict");
  function rememberTrace() {
    if (!JLPT.store || !JLPT.store.state) return;
    JLPT.store.state.settings.traceGuide = traceGuide;
    JLPT.store.state.settings.traceStrict = traceStrict;
    JLPT.store.save();
  }

  // Тесты отличаются от тренировки: счёт идёт на точность, а не на интервальное
  // повторение (train.js при test=true не обновляет карточки памяти).
  var KIND_LABEL = { all: "все режимы", drill: "тренировка", test: "тесты" };

  // Порядок вкладок тренажёра: на N5 первым идёт раздел «Кана» — азбуки учат до слов и кандзи.
  function scopeTabs(lv) {
    var tabs = [["vocab", "Слова"], ["kanji", "Кандзи"], ["grammar", "Грамматика"], ["sentence", "Предложения"]];
    if (lv === "N5") tabs.unshift(["kana", "Кана"]);
    return tabs;
  }

  function pageTrain(query) {
    if (query.level) JLPT.setLevel(query.level);
    var lv = JLPT.level();
    if (query.scope) trainSel.scope = query.scope;
    if (query.alphabet) trainSel.alphabet = query.alphabet;
    // Азбук на уровне N4 нет: с такой ссылкой возвращаемся к словам этого уровня.
    if (trainSel.scope === "kana" && lv !== "N5") trainSel.scope = "vocab";
    trainSel.keys = query.keys ? query.keys.split(",").filter(Boolean) : null;
    if (query.mode && modeValid(trainSel.scope, query.mode)) trainSel.mode = query.mode;
    if (!modeValid(trainSel.scope, trainSel.mode)) trainSel.mode = "flash";
    var scopeLabel = SCOPE_LABEL[trainSel.scope] + " · " + lv;

    function chips(attr, items, active) {
      return items.map(function (it) {
        return "<button class='chip" + (String(it[0]) === String(active) ? " active" : "") +
          "' data-" + attr + "='" + it[0] + "'>" + esc(it[1]) + "</button>";
      }).join("");
    }
    var FOCUSES = [["mix", "смешанные"], ["new", "новые"], ["due", "к повторению"], ["weak", "слабые"]];
    var COUNTS = [[10, "10 вопросов"], [20, "20"], [40, "40"], [60, "60"], [100, "100"]];
    function labelOf(pairs, value, fallback) {
      var found = pairs.filter(function (x) { return String(x[0]) === String(value); })[0];
      return found ? found[1] : fallback;
    }
    // подпись свёрнутой панели всегда показывает то, что сейчас выбрано
    function trainHint() {
      var hint = document.querySelector(".filters-box .hint");
      if (!hint) return;
      hint.textContent = "уровень " + lv + " · " +
        labelOf(FOCUSES, trainSel.focus, "смешанные") + " · " +
        labelOf(COUNTS, trainSel.count, "20");
    }

    // Режимы и тесты — сразу под вкладками, на первом экране: листать вниз не нужно.
    // Настройка и длинное описание убраны в сворачиваемую панель под режимам.
    setHTML(appEl,
      "<section class='section train-top'>" +
      playStrip("to-modes", "другие режимы", "#/train") +
      subtabs(scopeTabs(lv), trainSel.scope, "s") +
      levelTabs() +
      subtabs([["all", "все режимы"], ["drill", "тренировка"], ["test", "тесты"]], trainSel.kind, "k") +
      (trainSel.keys ? "<div class='notice'>Тренировка из выбранного вами набора (" + trainSel.keys.length + "). <a href='#/train'>сбросить</a></div>" : "") +
      "<div class='train-hub' id='modes'></div>" +
      filterPanel("Настройка тренировки",
        "уровень " + lv + " · " +
        labelOf(FOCUSES, trainSel.focus, "смешанные") + " · " +
        labelOf(COUNTS, trainSel.count, "20"),
        group("какие карточки", chips("f", FOCUSES, trainSel.focus)) +
        group("вопросов за заход", chips("c", COUNTS, trainSel.count)) +
        (trainSel.scope === "kana"
          ? group("какая азбука", chips("a", [["all", "обе азбуки"], ["hira", "только хирагана"], ["kata", "только катакана"]], trainSel.alphabet) +
              "<p class='hint'>«обе азбуки» — знаки вперемешку: так проверяют, что один и тот же звук в хирагане и " +
              "катакане вы узнаёте в обеих. Слова, записанные только каной (かばん, テレビ), идут теми же " +
              "режимами, что и раздел «Слова», и попадают в ту же очередь памяти.</p>")
          : "") +
        (trainSel.scope === "kanji" || trainSel.scope === "kana"
          ? group("подсказки в прописи", chips("g", TRACE_GUIDES, traceGuide) +
              "<p class='hint'>Для режимов «Пропись иероглифа» и «Пропись каны»: «образец целиком» — весь знак виден серым, " +
              "«только черточка» — на доске подсказана та черточка, которую нужно вести сейчас, " +
              "«по памяти» — пустая клетка. Порядок черточек проверяется по KanjiVG.</p>") +
            group("строгость прописи", chips("t", TRACE_STRICT, traceStrict) +
              "<p class='hint'>«строгая» (так по умолчанию) не засчитывает черточку, оборванную на середине: " +
              "её нужно довести до кружка в конце, непройденный хвост подсвечивается на доске. " +
              "«свободная» принимает черточку, если вы попали в неё, «очень строгая» требует вести " +
              "почти по самой линии. Выбор сохраняется.</p>")
          : "") +
        group("как это работает",
          "<p class='hint'>В тренировке ответы попадают в интервальную очередь: то, что вы путаете, " +
          "возвращается чаще. Тест идёт на точность и со звуком ответа. После любого ответа показывается " +
          "пояснение, а кнопка «↺ Показать, о чём был вопрос» возвращает карточку с иероглифом или словом.</p>"),
        false) +
      "<div id='trainer' class='section'></div></section>");

    var modesEl = document.getElementById("modes");
    function drawModes() {
      var list = JLPT.trainModes.filter(function (m) {
        return m.scope === trainSel.scope && (trainSel.kind === "all" || m.kind === trainSel.kind);
      });
      modesEl.innerHTML = list.map(function (m) {
        return "<div class='card link mode-card' data-m='" + m.id + "'><div class='emoji'>" + m.emoji + "</div>" +
          "<h3>" + esc(m.title) + "</h3><p>" + esc(m.desc) + "</p>" +
          "<div class='row' style='margin-top:12px'><span class='pill mode-kind" + (m.test ? " test" : "") + "'>" +
          (m.test ? "тест на точность" : "интервальная тренировка") + "</span>" +
          "<button class='btn pink'>Начать</button></div></div>";
      }).join("") || "<div class='empty'>Нет режимов в этой группе.</div>";
      Array.prototype.forEach.call(modesEl.querySelectorAll("[data-m]"), function (el) {
        el.onclick = function () { startTraining(el.getAttribute("data-m")); };
      });
    }
    drawModes();

    var backToModes = document.getElementById("to-modes");
    if (backToModes) {
      backToModes.onclick = function () {
        JLPT.endPlay(document.querySelector(".train-top"), document.getElementById("modes"));
      };
    }

    Array.prototype.forEach.call(document.querySelectorAll("[data-s]"), function (b) {
      b.onclick = function () {
        trainSel.scope = b.getAttribute("data-s"); trainSel.keys = null;
        pageTrain({ scope: trainSel.scope });
      };
    });
    wireLevels();
    Array.prototype.forEach.call(document.querySelectorAll("[data-a]"), function (b) {
      b.onclick = function () {
        trainSel.alphabet = b.getAttribute("data-a");
        Array.prototype.forEach.call(document.querySelectorAll("[data-a]"), function (x) { x.classList.toggle("active", x === b); });
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-k]"), function (b) {
      b.onclick = function () {
        trainSel.kind = b.getAttribute("data-k");
        Array.prototype.forEach.call(document.querySelectorAll("[data-k]"), function (x) { x.classList.toggle("active", x === b); });
        drawModes();
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-f]"), function (b) {
      b.onclick = function () {
        trainSel.focus = b.getAttribute("data-f");
        Array.prototype.forEach.call(document.querySelectorAll("[data-f]"), function (x) { x.classList.toggle("active", x === b); });
        trainHint();
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-c]"), function (b) {
      b.onclick = function () {
        trainSel.count = parseInt(b.getAttribute("data-c"), 10);
        Array.prototype.forEach.call(document.querySelectorAll("[data-c]"), function (x) { x.classList.toggle("active", x === b); });
        trainHint();
      };
    });

    Array.prototype.forEach.call(document.querySelectorAll("[data-g]"), function (b) {
      b.onclick = function () {
        traceGuide = b.getAttribute("data-g");
        if (JLPT.setTraceGuide) JLPT.setTraceGuide(traceGuide);
        rememberTrace();
        Array.prototype.forEach.call(document.querySelectorAll("[data-g]"), function (x) { x.classList.toggle("active", x === b); });
      };
    });

    Array.prototype.forEach.call(document.querySelectorAll("[data-t]"), function (b) {
      b.onclick = function () {
        traceStrict = b.getAttribute("data-t");
        if (JLPT.setTraceStrictness) traceStrict = JLPT.setTraceStrictness(traceStrict);
        rememberTrace();
        Array.prototype.forEach.call(document.querySelectorAll("[data-t]"), function (x) { x.classList.toggle("active", x === b); });
      };
    });

    if (trainSel.keys && trainSel.keys.length) startTraining(trainSel.mode || "flash");
    function modeMeta(modeId) {
      var found = null;
      (JLPT.trainModes || []).forEach(function (m) { if (m.scope === trainSel.scope && m.id === modeId) found = m; });
      return found || {};
    }
    function startTraining(modeId) {
      trainSel.mode = modeId;
      if (JLPT.setTraceGuide) JLPT.setTraceGuide(traceGuide);   // режим «Пропись иероглифа»
      if (JLPT.setTraceStrictness) traceStrict = JLPT.setTraceStrictness(traceStrict);
      var meta = modeMeta(modeId);
      var mount = document.getElementById("trainer");
      // игра — первым блоком под шапкой: режимы и настройки на время захода скрыты
      JLPT.startPlay(mount, "play-strip", "play-label",
        (meta.emoji ? meta.emoji + " " : "") + (meta.title || modeId));
      var extra = document.getElementById("play-extra");
      if (extra) {
        extra.textContent = scopeLabel + " · " + trainSel.count +
          " вопросов" + (meta.test ? " · тест на точность" : "");
      }
      mount.innerHTML = "<div class='empty'>Подбираю карточки…</div>";
      JLPT.hints().then(function () {
      JLPT.pool(trainSel.scope, lv, { mode: modeId, alphabet: trainSel.alphabet }).then(function (pool) {
        if (trainSel.scope === "vocab" && modeId === "reading") {
          pool = pool.filter(function (e) { return !e.data.kanaOnly; });
        }
        var keys = trainSel.keys;
        if (keys && keys.length) {
          pool = pool.filter(function (e) {
            return keys.indexOf(e.kind === "w" ? String(e.data.id) : e.key.split(":")[1]) >= 0;
          });
        }
        if (!pool.length) { mount.innerHTML = "<div class='empty'>В этом наборе нет материала.</div>"; return; }
        var queue = JLPT.buildQueue(pool, trainSel.count, meta.test ? "mix" : trainSel.focus);
        var cfg = {
          scope: trainSel.scope, mode: modeId, level: lv,
          scopeLabel: scopeLabel + (keys && keys.length ? " (выбранный набор)" : ""),
          test: !!meta.test,
          pool: pool, queue: queue,
          start: function (m) { JLPT.train(cfg, m); }
        };
        JLPT.train(cfg, mount);
      });
      });
    }
  }

  /* ------------------------------------------------- profile page ------- */
  /* Профиль: на одном экране видно, сколько пройдено по каждому уровню, как
     обстоят дела с памятью, какие настройки включены и куда вы дошли на карте
     пути того уровня, который открыт сейчас. */
  function pageProfile() {
    var lv = JLPT.level();
    var st = JLPT.stats();
    var settings = JLPT.store.state.settings;
    setHTML(appEl, "<div class='empty'>Считаю ваш прогресс…</div>");
    Promise.all([JLPT.vocab(), JLPT.kanji(), JLPT.grammar(), JLPT.journeyData()]).then(function (res) {
      var vocab = res[0] || [], kanjiAll = res[1] || [], gramAll = res[2] || [], journey = res[3];
      var jstore = JLPT.journeyStore ? JLPT.journeyStore() : null;
      var jstops = jstore ? (jstore.stops || {}) : {};

      function countLevel(list, kind, keyOf, level) {
        var t = { total: 0, known: 0, due: 0, weak: 0 };
        list.forEach(function (x) {
          if (x.level !== level) return;
          t.total++;
          var key = kind + ":" + keyOf(x);
          var it = JLPT.store.state.items[key];
          if (!it || !it.seen) return;
          t.known++;
          if (JLPT.isDue(key)) t.due++;
          if (JLPT.isWeak(key)) t.weak++;
        });
        return t;
      }
      function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }
      function stopsOf(level) {
        var map = ((journey && journey.maps) || []).filter(function (m) { return m.level === level; })[0];
        var list = map && map.stops ? map.stops : [];
        var done = list.filter(function (s) {
          return JLPT.journeyMath && JLPT.journeyMath.progressOf(s, jstops[s.id]) >= 100;
        }).length;
        var open = 0;
        list.forEach(function (s, i) { if (jstore && s.id === jstore.stop) open = i; });
        return { total: list.length, done: done, open: open, name: list[open] ? list[open].kanji + " " + list[open].ru : "" };
      }

      var curW = countLevel(vocab, "w", function (v) { return v.id; }, lv);
      var curK = countLevel(kanjiAll, "k", function (x) { return x.char; }, lv);
      var curG = countLevel(gramAll, "g", function (x) { return x.id; }, lv);
      var curMap = stopsOf(lv);

      function levelCard(level) {
        var w = countLevel(vocab, "w", function (v) { return v.id; }, level);
        var k = countLevel(kanjiAll, "k", function (x) { return x.char; }, level);
        var g = countLevel(gramAll, "g", function (x) { return x.id; }, level);
        var m = stopsOf(level);
        function line(label, c) {
          return "<div class='bar'><span>" + label + "</span><span class='track'><i style='width:" +
            pct(c.known, c.total) + "%'></i></span><span>" + c.known + "/" + c.total + "</span></div>" +
            (c.known ? "<p class='hint'>к повтору сейчас " + c.due + " · слабых мест " + c.weak + "</p>" : "");
        }
        return "<div class='card'>" +
          "<div class='row' style='justify-content:space-between;align-items:center'>" +
            "<h3>Уровень " + level + "</h3>" +
            (level === lv ? "<span class='pill'>открыт сейчас</span>"
                          : "<button class='btn ghost mini' data-open-level='" + level + "'>открыть уровень " + level + "</button>") +
          "</div>" +
          "<div style='margin-top:12px;display:grid;gap:8px'>" +
            line("слова", w) + line("кандзи", k) + line("грамматика", g) +
            "<div class='bar'><span>остановки пути</span><span class='track'><i style='width:" +
              pct(m.done, m.total) + "%'></i></span><span>" + m.done + "/" + m.total + "</span></div>" +
            (m.name ? "<p class='hint'>сейчас на остановке " + (m.open + 1) + ": " + esc(m.name) + "</p>" : "") +
          "</div></div>";
      }

      var max = Math.max.apply(null, st.boxes) || 1;
      var bars = st.boxes.map(function (n, i) {
        var label = ["совсем новое", "почти забыто", "нормально", "хорошо помню", "знаю", "отлично"][i] || ("уровень " + i);
        return "<div class='bar'><span>" + label + "</span><span class='track'><i style='width:" +
          Math.round((n / max) * 100) + "%'></i></span><span>" + n + "</span></div>";
      }).join("");
      var sessions = (JLPT.store.state.sessions || []).slice(-12).reverse().map(function (s) {
        return "<div class='pill'>" + new Date(s.at).toLocaleString("ru-RU") + " · " + esc(SCOPE_LABEL[s.scope] || s.scope) +
          " · " + s.right + "/" + s.asked + " (" + s.accuracy + "%)</div>";
      }).join(" ");

      var voices = JLPT.jaVoices();
      var voiceBox = voices.length
        ? "<div class='opt-row'><label for='p-voice-name'>Голос озвучки:</label> <select id='p-voice-name'>" +
          ["<option value=''>автоматически (" + voices[0].name + ")</option>"]
            .concat(voices.map(function (v) {
              return "<option value=\"" + esc(v.name) + "\"" + (v.name === (settings.voiceName || "") ? " selected" : "") + ">" +
                     esc(v.name) + " (" + esc(v.lang) + ")</option>";
            })).join("") + "</select></div>"
        : "<div class='opt-row'><span>Голос озвучки:</span> японский голос в браузере не найден</div>";

      setHTML(appEl,
        "<section class='section'><h2>Профиль · уровень " + lv + "</h2>" +
        "<p class='sub'>Прогресс и настройки хранятся в этом браузере (localStorage), ничего не отправляется на сервер. " +
        "Переключатель уровня действует на весь сайт: слова, кандзи, грамматику, тренажёр и карту пути.</p>" +
        levelTabs() +
        "<div class='hero-stats' style='margin-bottom:18px'>" +
          "<div class='stat'><b>" + curW.known + "/" + curW.total + "</b><span>слов " + lv + " изучено</span></div>" +
          "<div class='stat'><b>" + curK.known + "/" + curK.total + "</b><span>кандзи " + lv + "</span></div>" +
          "<div class='stat'><b>" + curG.known + "/" + curG.total + "</b><span>грамматика " + lv + "</span></div>" +
          "<div class='stat'><b>" + st.accuracy + "%</b><span>верных ответов</span></div>" +
          "<div class='stat'><b>" + curMap.done + "/" + curMap.total + "</b><span>остановок пути " + lv + "</span></div>" +
        "</div>" +
        "<div class='grid cols-2'>" + JLPT.LEVELS.map(levelCard).join("") + "</div>" +

        "<div class='card' style='margin-top:14px'><h3>Как запомнили: уровни памяти</h3>" +
        "<p class='hint'>Считаются все карточки, которые вы хоть раз тренировали — и на N5, и на N4. Всего элементов: " +
        st.items + ", тренировок: " + st.sessions + ", к повторению сейчас: " + st.due + ", слабых мест: " + st.weak + ".</p>" +
        "<div style='margin-top:12px;display:grid;gap:8px'>" + bars + "</div></div>" +

        "<div class='card' style='margin-top:14px'><h3>Настройки</h3>" +
        "<div class='filters' style='margin-top:12px'>" +
          "<label class='opt-row'><input type='checkbox' id='p-sound'" + (JLPT.soundOn() ? " checked" : "") + "><span>Звуки тренажёра (правильно и неправильно)</span></label>" +
          "<label class='opt-row'><input type='checkbox' id='p-voice'" + (JLPT.voiceOn() ? " checked" : "") + "><span>Озвучка по-японски (кнопки 🔊 на карточках)</span></label>" +
          "<label class='opt-row'><input type='checkbox' id='p-auto'" + (JLPT.autoSayOn() ? " checked" : "") + "><span>Озвучивать ответ в тренажёре</span></label>" +
          (JLPT.clipsBuilt()
            ? "<label class='opt-row'><input type='checkbox' id='p-speech'" + (JLPT.browserVoiceOn() ? " checked" : "") + "><span>Если записи нет — говорить голосом браузера</span></label>"
            : "") +
          voiceBox +
          "<div class='opt-row'><span>Скорость речи:</span> " + [0.6, 0.8, 1].map(function (r) {
            return "<button class='chip" + (settings.rate === r ? " active" : "") + "' data-prate='" + r + "'>" +
              String(r).replace(".", ",") + "×</button>";
          }).join(" ") + "</div>" +
          "<div class='opt-row'><span>Подсказки в прописи иероглифов:</span> " + TRACE_GUIDES.map(function (it) {
            return "<button class='chip" + (traceGuide === it[0] ? " active" : "") + "' data-pguide='" + it[0] + "'>" + esc(it[1]) + "</button>";
          }).join(" ") + "</div>" +
          "<div class='opt-row'><span>Строгость прописи:</span> " + TRACE_STRICT.map(function (it) {
            return "<button class='chip" + (traceStrict === it[0] ? " active" : "") + "' data-pstrict='" + it[0] + "'>" + esc(it[1]) + "</button>";
          }).join(" ") + "</div>" +
        "</div>" +
        "<div class='row' style='margin-top:14px'>" +
          "<a class='btn violet mini' href='#/train'>Настройки тренировки</a>" +
          "<button class='btn ghost mini' id='p-voice-test'>Прослушать 食べられる</button>" +
          "<span class='count' id='p-voice-status'>…</span>" +
        "</div></div>" +

        "<div class='card' style='margin-top:14px'><h3>Последние тренировки</h3><div class='row' style='margin-top:10px'>" +
          (sessions || "<span class='count'>пока нет тренировок</span>") + "</div></div>" +

        "<div class='row' style='margin-top:16px'>" +
          "<a class='btn pink' href='#/train'>Продолжить тренировку · " + lv + "</a>" +
          "<a class='btn ghost' href='#/journey'>Карта пути " + lv + "</a>" +
          "<button class='btn ghost' id='reset'>Сбросить прогресс</button>" +
        "</div></section>");

      Array.prototype.forEach.call(document.querySelectorAll("[data-open-level]"), function (b) {
        b.onclick = function () { JLPT.setLevel(b.getAttribute("data-open-level")); };
      });
      wireLevels();

      var soundEl = document.getElementById("p-sound");
      soundEl.onchange = function () {
        settings.sound = soundEl.checked; JLPT.store.save(); paintSound();
      };
      var voiceEl = document.getElementById("p-voice");
      voiceEl.onchange = function () {
        settings.voice = voiceEl.checked; JLPT.store.save(); paintVoiceBtn();
        if (!voiceEl.checked) JLPT.stopSay();
        if (voicePanel && !voicePanel.hidden) paintVoicePanel();
      };
      var autoEl = document.getElementById("p-auto");
      autoEl.onchange = function () { settings.autosay = autoEl.checked; JLPT.store.save(); };
      var speechEl = document.getElementById("p-speech");
      if (speechEl) speechEl.onchange = function () { settings.speech = speechEl.checked; JLPT.store.save(); };
      var voiceNameEl = document.getElementById("p-voice-name");
      if (voiceNameEl) voiceNameEl.onchange = function () {
        settings.voiceName = voiceNameEl.value || ""; JLPT.store.save();
        if (voicePanel && !voicePanel.hidden) paintVoicePanel();
      };
      Array.prototype.forEach.call(document.querySelectorAll("[data-prate]"), function (b) {
        b.onclick = function () {
          settings.rate = parseFloat(b.getAttribute("data-prate"));
          JLPT.store.save();
          Array.prototype.forEach.call(document.querySelectorAll("[data-prate]"), function (x) {
            x.classList.toggle("active", x === b);
          });
        };
      });
      Array.prototype.forEach.call(document.querySelectorAll("[data-pguide]"), function (b) {
        b.onclick = function () {
          traceGuide = b.getAttribute("data-pguide");
          if (JLPT.setTraceGuide) JLPT.setTraceGuide(traceGuide);
          rememberTrace();
          Array.prototype.forEach.call(document.querySelectorAll("[data-pguide]"), function (x) {
            x.classList.toggle("active", x === b);
          });
        };
      });
      Array.prototype.forEach.call(document.querySelectorAll("[data-pstrict]"), function (b) {
        b.onclick = function () {
          traceStrict = b.getAttribute("data-pstrict");
          if (JLPT.setTraceStrictness) traceStrict = JLPT.setTraceStrictness(traceStrict);
          rememberTrace();
          Array.prototype.forEach.call(document.querySelectorAll("[data-pstrict]"), function (x) {
            x.classList.toggle("active", x === b);
          });
        };
      });
      var testEl = document.getElementById("p-voice-test");
      if (testEl) testEl.onclick = function () {
        var out = document.getElementById("p-voice-status");
        if (out) out.textContent = "проверяю…";
        JLPT.say("食べられる").then(function (ok) {
          var now = document.getElementById("p-voice-status");
          if (now) now.textContent = ok ? "озвучка работает" : "не озвучено: в браузере нет японского голоса";
          if (!ok) sayHint();
        });
      };
      document.getElementById("reset").onclick = function () {
        if (window.confirm("Удалить весь прогресс тренировок?")) { JLPT.store.reset(); pageProfile(); }
      };
    });
  }

  /* ------------------------------------------------- router ------------- */
  var appEl = document.getElementById("app");
  function parseHash() {
    var raw = (location.hash || "#/").slice(1);
    var q = "";
    var qi = raw.indexOf("?");
    if (qi >= 0) { q = raw.slice(qi + 1); raw = raw.slice(0, qi); }
    var query = {};
    q.split("&").forEach(function (pair) {
      if (!pair) return;
      var kv = pair.split("=");
      query[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || "");
    });
    var parts = raw.split("/").filter(Boolean);
    return { path: parts.map(function (p) { return decodeURIComponent(p); }), query: query };
  }

  /* Меню разделов в шапке: кнопка «Разделы» раскрывает список, выбор раздела его
     закрывает. На телефоне это единственный путь к разделам — семь ссылок в один
     ряд не влезают и начинали ползти вбок при свайпе. */
  var menuBtn = document.getElementById("menu-btn");
  var menuPanel = document.getElementById("menu-panel");
  function openMenu() {
    if (!menuPanel || !menuBtn) return;
    menuPanel.hidden = false;
    menuBtn.setAttribute("aria-expanded", "true");
  }
  function closeMenu() {
    if (!menuPanel || !menuBtn) return;
    menuPanel.hidden = true;
    menuBtn.setAttribute("aria-expanded", "false");
  }
  if (menuBtn && menuPanel) {
    menuBtn.onclick = function (e) {
      e.stopPropagation();
      if (menuPanel.hidden) openMenu(); else closeMenu();
    };
    Array.prototype.forEach.call(menuPanel.querySelectorAll("a"), function (a) {
      a.onclick = function () { closeMenu(); };
    });
    document.addEventListener("click", function (e) {
      if (menuPanel.hidden) return;
      if (menuPanel.contains(e.target) || menuBtn.contains(e.target)) return;
      closeMenu();
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });
  }

  function route() {
    var r = parseHash();
    var top = r.path[0] || "home";
    currentTop = top;
    var href = "#/" + (top === "home" ? "" : top);
    Array.prototype.forEach.call(document.querySelectorAll("#nav a, #menu-panel a"), function (a) {
      a.classList.toggle("active", a.getAttribute("href") === href);
    });
    closeMenu();
    // при переходе между разделами «игровое» уплотнение страницы снимается
    if (document.body && document.body.classList) document.body.classList.remove("playing");
    if (top === "kana") return pageKana(r.query);
    if (top === "words") return pageWords(r.query);
    if (top === "kanji") return r.path[1] ? pageKanjiChar(r.path[1]) : pageKanji(r.query);
    if (top === "grammar") return pageGrammar(r.query);
    if (top === "train") return pageTrain(r.query);
    if (top === "journey") return window.JLPT.journeyPage ? window.JLPT.journeyPage(appEl, r.query) : pageHome();
    if (top === "profile" || top === "progress") return pageProfile();
    return pageHome();
  }
  window.addEventListener("hashchange", route);

  /* Смена уровня: перекрашиваем шапку и заново рисуем раздел. Карту пути
     перерисовывает сам раздел «Путешествие» (он подписан на смену уровня). */
  JLPT.onLevel(function () {
    paintLevel();
    if (currentTop !== "journey") route();
  });
  paintLevel();

  var soundBtn = document.getElementById("sound-btn");
  function paintSound() { soundBtn.setAttribute("aria-pressed", JLPT.soundOn() ? "true" : "false"); }
  paintSound();
  soundBtn.onclick = function () {
    JLPT.store.state.settings.sound = !JLPT.soundOn();
    JLPT.store.save(); paintSound();
  };

  /* ------------------------------------------------ ozvuchka panel ------ */
  var voiceBtn = document.getElementById("voice-btn");
  var voicePanel = document.getElementById("voice-panel");

  function paintVoiceStatus() {
    var el = document.getElementById("v-status");
    if (!el) return;
    el.textContent = "проверяю озвучку…";
    JLPT.audioStatus().then(function (s) {
      var line;
      if (s.clipsBuilt) {
        line = s.clips ? ("записей: " + s.clips + ", файлов: " + s.parts)
                       : "готовых записей нет — говорим голосом браузера";
      } else {
        line = "озвучка создаётся браузером";
      }
      line += " · голос: " + (s.voiceName ? s.voiceName
        : (s.jaVoices ? s.jaVoices + " яп." : (s.voices ? "японского нет" : "не определён")));
      var now = document.getElementById("v-status");
      if (now) now.textContent = line;
      var hint = document.getElementById("v-hint");
      if (hint) {
        hint.textContent = s.voiceName
          ? "Голос найден: " + s.voiceName + ". Записи не качаются — речь произносит сам браузер, поэтому сайт весит несколько мегабайт, а не сотен."
          : "Нужен японский голос. Windows: «Параметры → Время и язык → Язык и регион → Добавить язык → Japanese», затем «Параметры → Речь → Добавить голос» (Microsoft Haruka) и перезапустить браузер. В Chrome, Android и iPhone японский голос уже есть.";
      }
    });
  }

  function voiceSelectHTML() {
    var list = JLPT.jaVoices();
    var current = JLPT.store.state.settings.voiceName || "";
    if (!list.length) {
      return "<div class='opt-row'><span>Голос:</span> японский голос в браузере не найден</div>";
    }
    var opts = ["<option value=''>автоматически (" + JLPT.jaVoices()[0].name + ")</option>"]
      .concat(list.map(function (v) {
        return "<option value=\"" + esc(v.name) + "\"" + (v.name === current ? " selected" : "") + ">" +
               esc(v.name) + " (" + esc(v.lang) + ")</option>";
      }));
    return "<div class='opt-row'><label for='v-voice'>Голос:</label> <select id='v-voice'>" +
           opts.join("") + "</select></div>";
  }

  function paintVoicePanel() {
    if (!voicePanel) return;
    var st = JLPT.store.state.settings;
    voicePanel.innerHTML =
      "<h3>Озвучка по-японски</h3>" +
      "<label class='opt-row'><input type='checkbox' id='v-on'" + (JLPT.voiceOn() ? " checked" : "") + "><span>Включить озвучку (кнопки 🔊 на карточках)</span></label>" +
      "<label class='opt-row'><input type='checkbox' id='v-auto'" + (JLPT.autoSayOn() ? " checked" : "") + "><span>Озвучивать ответ в тренажёре</span></label>" +
      (JLPT.clipsBuilt()
        ? "<label class='opt-row'><input type='checkbox' id='v-speech'" + (JLPT.browserVoiceOn() ? " checked" : "") + "><span>Если записи нет — говорить голосом браузера</span></label>"
        : "") +
      voiceSelectHTML() +
      "<div class='opt-row'><span>Скорость:</span> " + [0.6, 0.8, 1].map(function (r) {
        return "<button class='chip" + (st.rate === r ? " active" : "") + "' data-rate='" + r + "'>" +
          String(r).replace(".", ",") + "×</button>";
      }).join(" ") + "</div>" +
      "<div class='row' style='margin-top:12px;align-items:center'>" +
        "<button class='btn violet' id='v-test'>Прослушать 食べられる</button>" +
        "<span class='count' id='v-status'>…</span>" +
      "</div>" +
      "<p class='sub' id='v-hint' style='margin-top:12px'></p>";

    var onEl = document.getElementById("v-on");
    var autoEl = document.getElementById("v-auto");
    var spEl = document.getElementById("v-speech");
    onEl.onchange = function () {
      st.voice = onEl.checked; JLPT.store.save(); paintVoiceBtn();
      if (!onEl.checked) JLPT.stopSay();
    };
    autoEl.onchange = function () { st.autosay = autoEl.checked; JLPT.store.save(); };
    if (spEl) spEl.onchange = function () { st.speech = spEl.checked; JLPT.store.save(); };
    var voiceEl = document.getElementById("v-voice");
    if (voiceEl) voiceEl.onchange = function () {
      st.voiceName = voiceEl.value || "";
      JLPT.store.save();
      paintVoiceStatus();
    };
    Array.prototype.forEach.call(voicePanel.querySelectorAll("[data-rate]"), function (b) {
      b.onclick = function () {
        st.rate = parseFloat(b.getAttribute("data-rate"));
        JLPT.store.save();
        Array.prototype.forEach.call(voicePanel.querySelectorAll("[data-rate]"), function (x) {
          x.classList.toggle("active", x === b);
        });
      };
    });
    document.getElementById("v-test").onclick = function () {
      JLPT.say("食べられる").then(function (ok) {
        var el = document.getElementById("v-status");
        if (el) el.textContent = ok ? "озвучка работает" : "не озвучено: в браузере нет японского голоса";
        if (!ok) sayHint();
      });
    };
    paintVoiceStatus();
  }

  function paintVoiceBtn() {
    if (!voiceBtn) return;
    voiceBtn.classList.toggle("off", !JLPT.voiceOn());
    voiceBtn.setAttribute("aria-pressed", JLPT.voiceOn() ? "true" : "false");
  }

  if (voiceBtn && voicePanel) {
    paintVoiceBtn();
    voiceBtn.onclick = function (e) {
      e.stopPropagation();
      var open = voicePanel.hidden;
      voicePanel.hidden = !open;
      voiceBtn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) paintVoicePanel();
    };
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !voicePanel.hidden) {
        voicePanel.hidden = true;
        voiceBtn.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("click", function (e) {
      if (voicePanel.hidden) return;
      var node = e.target;
      while (node && node !== document) {
        if (node === voicePanel || node === voiceBtn) return;
        node = node.parentNode;
      }
      voicePanel.hidden = true;
      voiceBtn.setAttribute("aria-expanded", "false");
    });
  }

  /* Для автотестов: маршрутизатор и перекраска уровня наружу (в браузере ими
     управляет hashchange). */
  JLPT.appRoute = route;
  JLPT.appPaintLevel = paintLevel;

  route();
})();
