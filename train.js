/* Тренажёр: карточки, тесты с вариантами и ввод ответа. */
(function () {
  "use strict";
  var JLPT = window.JLPT;
  var esc = JLPT.esc, fu = JLPT.furigana;

  /* kind: "drill" — интервальная тренировка (ответы идут в память),
     "test" + test:true — тест на точность, карточки памяти не меняются. */
  var MODES = [
    { scope: "vocab", id: "flash", title: "Карточки слов", emoji: "🌸", kind: "drill", desc: "Японская карточка → перевод. Отмечайте, помните вы слово или нет: сложное возвращается чаще." },
    { scope: "vocab", id: "choice-ru", title: "Слово → перевод", emoji: "🎴", kind: "drill", desc: "Показано японское слово, нужно выбрать русское значение." },
    { scope: "vocab", id: "choice-jp", title: "Перевод → слово", emoji: "🔎", kind: "drill", desc: "Показано значение, нужно найти японское слово." },
    { scope: "vocab", id: "reading", title: "Прочитай слово", emoji: "✍️", kind: "drill", desc: "Кандзи без фуриганы — введите чтение хираганой или ромадзи." },
    { scope: "vocab", id: "typing", title: "Напиши слово", emoji: "⌨️", kind: "drill", desc: "Русское значение и чтение — наберите само слово кандзи или каной." },
    { scope: "vocab", id: "example-blank", title: "Пропуск в предложении", emoji: "🧩", kind: "test", test: true, desc: "Тест: предложение с пропуском — подставьте подходящее по смыслу слово." },
    { scope: "vocab", id: "listening", title: "Слово на слух", emoji: "🎧", kind: "test", test: true, desc: "Тест: слово произносится вслух — выберите, что это. Работает с локальной озвучкой или голосом системы." },
    { scope: "vocab", id: "pos", title: "Часть речи", emoji: "🏷️", kind: "test", test: true, desc: "Тест: определите, какая это часть речи (существительное, глагол, прилагательное…)." },
    { scope: "vocab", id: "mixed-test", title: "Смешанный тест N5/N4", emoji: "📝", kind: "test", test: true, mixed: true, desc: "Тест вперемешку: значение, чтение, пропуск в предложении и часть речи. Так проверяют на экзамене." },
    { scope: "kanji", id: "flash", title: "Карточки кандзи", emoji: "🈯", kind: "drill", desc: "Иероглиф → чтения и значения." },
    { scope: "kanji", id: "kanji-reading", title: "Чтение кандзи", emoji: "🔊", kind: "drill", desc: "Выберите верное онъёме или кунъёме иероглифа." },
    { scope: "kanji", id: "kanji-meaning", title: "Значение кандзи", emoji: "💡", kind: "drill", desc: "Выберите значение иероглифа." },
    { scope: "kanji", id: "kanji-strokes", title: "Сколько черточек", emoji: "🖊️", kind: "test", test: true, desc: "Тест на зрительную память: структура иероглифа и количество черточек." },
    { scope: "kanji", id: "kanji-word", title: "Чтение в слове", emoji: "📗", kind: "test", test: true, desc: "Тест: иероглиф внутри слова — выберите, как он читается именно здесь." },
    { scope: "kanji", id: "kanji-kanatype", title: "Напиши кандзи", emoji: "🖌️", kind: "test", test: true, desc: "Тест: по чтению и значению наберите иероглиф." },
    { scope: "kanji", id: "kanji-trace", title: "Пропись иероглифа", emoji: "✍️", kind: "drill", desc: "Ведите черточки пальцем или мышью по порядку, доводя каждую до конца: тренажёр проверяет совпадение, направление и длину черточки. Над доской — перевод и чтения иероглифа с озвучкой, под доской — линия прогресса: один сектор на одну черточку, без номеров. Строгость проверки — в настройках тренировки. Порядок черточек — из KanjiVG." },
    { scope: "grammar", id: "flash", title: "Карточки грамматики", emoji: "📚", kind: "drill", desc: "Конструкция → значение, образование и пример." },
    { scope: "grammar", id: "gram-meaning", title: "Конструкция → смысл", emoji: "🧩", kind: "drill", desc: "Выберите значение грамматической конструкции." },
    { scope: "grammar", id: "gram-pattern", title: "Смысл → конструкция", emoji: "🎯", kind: "drill", desc: "По русскому значению нужно восстановить конструкцию." },
    { scope: "grammar", id: "gram-example", title: "Что за конструкция?", emoji: "🔍", kind: "test", test: true, desc: "Тест: предложение на японском — определите использованную конструкцию." },
    { scope: "grammar", id: "gram-blank", title: "Заполните пропуск", emoji: "✏️", kind: "test", test: true, desc: "Тест JLPT-формата: в предложении пропущена частица или форма — выберите подходящую." },
    { scope: "sentence", id: "build", title: "Сбор предложения на слух", emoji: "🎧", kind: "test", test: true, desc: "Тест: предложение звучит, а вы собираете его из плиток-слов в правильном порядке." },
    { scope: "sentence", id: "build-soft", title: "Предложение по переводу", emoji: "🧩", kind: "drill", desc: "Дан перевод предложения — соберите японский порядок слов из плиток. Подсказка с переводом всегда под рукой." }
  ];
  JLPT.trainModes = MODES;

  function modeById(scope, id) {
    for (var i = 0; i < MODES.length; i++) if (MODES[i].scope === scope && MODES[i].id === id) return MODES[i];
    return null;
  }

  /* Озвучка в тренажёре: q.sayAsk произносится, когда вопрос показан (там,
     где это не выдаёт ответ), q.say — после ответа. sayBtn — кнопка повтора. */
  function firstReading(k) {
    var s = k.say || [];
    if (s.length) return s[0].t;
    return (k.on || [])[0] || (k.kun || [])[0] || "";
  }
  function sayBtn(text, cls, title) {
    if (!text || !JLPT.voiceOn()) return "";
    var hint = title || "Прослушать по-японски";
    return "<button class='say" + (cls ? " " + cls : "") + "' data-say=\"" + esc(text) + "\"" +
      " title=\"" + esc(hint) + "\" aria-label=\"" + esc(hint) + "\">🔊</button>";
  }
  function autoSay(text) {
    if (!text || !JLPT.voiceOn() || !JLPT.autoSayOn()) return;
    JLPT.say(text);
  }

  /* Карточка вопроса всегда в поле зрения: поднимаем её вплотную под шапку, если
     страница прокручена (обычно после длинного пояснения к прошлому ответу).
     В автотестах нет ни окна, ни шапки — там функция просто ничего не делает. */
  function stickToTop(el) {
    if (typeof window === "undefined" || typeof window.scrollTo !== "function") return;
    if (!el || typeof el.getBoundingClientRect !== "function") return;
    /* Над карточкой стоит тонкая полоса игры (название + кнопка назад):
       выравниваем по ней, иначе она прячется под прилипающей шапкой. */
    var anchor = el, prev = el.previousElementSibling;
    while (prev && prev.classList && prev.classList.contains("play-strip")) {
      anchor = prev;
      prev = prev.previousElementSibling;
    }
    var head = document.querySelector(".topbar");
    var headH = head && head.offsetHeight ? head.offsetHeight : 0;
    var gap = anchor.getBoundingClientRect().top - headH;
    if (gap > -6 && gap < 56) return;                 // карточка уже наверху
    var y = (window.pageYOffset || 0) + gap - 8;
    // x принудительно 0: боковой сдвиг страницы после свайпа сбрасывается здесь же
    window.scrollTo(0, Math.max(0, y));
  }
  /* горизонтальная «резинка» WebView: палец тянет карточку, страница уезжает вправо */
  function lockHorizontalScroll() {
    if (typeof window === "undefined" || typeof window.scrollTo !== "function") return;
    if ((window.pageXOffset || 0) !== 0) window.scrollTo(0, window.pageYOffset || 0);
  }

  /* Ставит элемент первым внутри родителя: браузер делает это через insertBefore,
     мини-DOM автотестов — сдвигом в массиве children. */
  function moveFront(node) {
    var parent = node && node.parentNode;
    if (!parent) return;
    if (typeof parent.insertBefore === "function") {
      var first = parent.firstElementChild || parent.firstChild;
      if (first && first !== node) parent.insertBefore(node, first);
      return;
    }
    var kids = parent.children || [];
    var i = kids.indexOf(node);
    if (i > 0) { kids.splice(i, 1); kids.unshift(node); }
  }

  /* Начало захода: игра переезжает в самое начало страницы (сразу под шапку),
     а режимы, фильтры и карта опускаются вниз — их скрывает класс .playing.
     Полоса stripId остаётся над карточкой: на ней название игры и возврат назад. */
  JLPT.startPlay = function (mount, stripId, labelId, label) {
    var parent = mount && mount.parentNode;
    if (!parent) return mount;
    if (parent.classList) parent.classList.add("playing");
    if (document.body && document.body.classList) document.body.classList.add("playing");
    var strip = document.getElementById(stripId);
    if (strip) {
      var labelEl = document.getElementById(labelId);
      if (labelEl) labelEl.textContent = label;
      moveFront(mount);
      moveFront(strip);
    } else {
      moveFront(mount);
    }
    return mount;
  };
  JLPT.moveFront = moveFront;
  JLPT.stickToTop = stickToTop;
  /* Возврат к режимам/карте: играть можно дальше, просто список снова виден. */
  JLPT.endPlay = function (sectionEl, anchorEl) {
    if (sectionEl && sectionEl.classList) sectionEl.classList.remove("playing");
    if (document.body && document.body.classList) document.body.classList.remove("playing");
    if (anchorEl && typeof anchorEl.scrollIntoView === "function") {
      anchorEl.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  /* ------------------------------------------------------ pools ---------- */
  function poolFrom(list, kind) {
    return list.map(function (item) {
      var o = { kind: kind };
      if (kind === "w") { o.key = "w:" + item.id; o.data = item; }
      else if (kind === "k") { o.key = "k:" + item.char; o.data = item; }
      else { o.key = "g:" + item.id; o.data = item; }
      return o;
    });
  }
  JLPT.pool = function (scope, level) {
    if (scope === "vocab") return JLPT.vocab(level).then(poolFromFactory("w"));
    if (scope === "kanji") {
      return JLPT.kanji().then(function (list) {
        var filtered = level ? list.filter(function (k) { return k.level === level; }) : list;
        return poolFrom(filtered, "k");
      });
    }
    if (scope === "sentence") {
      // Пазлы предложений: плитки-слова собираются build_puzzles.py и лежат в data/puzzles.js.
      return JLPT.puzzles(level).then(function (list) {
        return list.map(function (p) { return { kind: "s", key: "s:" + p.id, data: p }; });
      });
    }
    return JLPT.grammar().then(function (list) {
      var filtered = level ? list.filter(function (g) { return g.level === level; }) : list;
      return poolFrom(filtered, "g");
    });
  };
  function poolFromFactory(kind) {
    return function (list) { return poolFrom(list, kind); };
  }

  /* -------------------------------------------------- distractors ------- */
  function pickOptions(correctText, pool, exclude, labeler, limit) {
    var seen = {}; seen[correctText] = true;
    var opts = [{ text: correctText, correct: true, entry: exclude }];
    var shuffled = JLPT.shuffle(pool);
    for (var i = 0; i < shuffled.length && opts.length < (limit || 4); i++) {
      var entry = shuffled[i];
      if (entry === exclude) continue;
      var label = labeler(entry);
      if (!label || seen[label]) continue;
      if (sameAnswer(correctText, label)) continue;
      seen[label] = true;
      opts.push({ text: label, correct: false, entry: entry });
    }
    return JLPT.shuffle(opts);
  }
  function sameAnswer(a, b) {
    var na = String(a).toLowerCase().replace(/[\s;,.、。]/g, "");
    var nb = String(b).toLowerCase().replace(/[\s;,.、。]/g, "");
    return na === nb;
  }

  /* Дистракторы одного «похожего» класса: та же часть речи и близкая длина, чтобы
     варианты не угадывались по форме. Если похожих не хватает — обычные варианты. */
  function similarOptions(correctText, entry, pool, labeler, limit) {
    var pos = (entry.data.pos || []).join("/");
    var level = entry.data.level || "";
    var len = String(correctText).length;
    var near = JLPT.shuffle(pool.filter(function (e) {
      if (e === entry) return false;
      if (level && e.data.level !== level) return false;
      if (pos && (e.data.pos || []).join("/") !== pos) return false;
      var label = labeler(e);
      if (!label) return false;
      return Math.abs(String(label).length - len) <= 3 && !sameAnswer(correctText, label);
    }));
    if (near.length >= (limit || 4) - 1) {
      var seen2 = {}; seen2[correctText] = true;
      var out = [{ text: correctText, correct: true, entry: entry }];
      for (var i = 0; i < near.length && out.length < (limit || 4); i++) {
        var lab = labeler(near[i]);
        if (!lab || seen2[lab]) continue;
        seen2[lab] = true;
        out.push({ text: lab, correct: false, entry: near[i] });
      }
      if (out.length >= 3) return JLPT.shuffle(out);
    }
    return pickOptions(correctText, pool, entry, labeler, limit);
  }

  /* -------------------------------------------------- примеры ----------- */
  // Самый короткий пример со словом — из него удобно делать пропуск.
  function bestExample(v) {
    var list = (v.ex || []).filter(function (e) { return e && e.ja; });
    if (!list.length) return null;
    list.sort(function (a, b) { return String(a.ja).length - String(b.ja).length; });
    for (var i = 0; i < list.length; i++) {
      var text = String(list[i].fu || list[i].ja);
      if (occurrences(text, v.word) === 1) return list[i];
    }
    return list[0];
  }
  function occurrences(hay, needle) {
    var n = 0, at = hay.indexOf(needle);
    while (at >= 0) { n++; at = hay.indexOf(needle, at + needle.length); }
    return n;
  }
  // {漢字|かんじ} → канji или кана внутри текста
  function plainText(fu) {
    return String(fu || "").replace(/\{([^|{}]*)\|([^{}]*)\}/g, function (_, a, b) { return a || b; });
  }
  // Подсветка слова в тексте примера: возвращает [до, слово, после] или null.
  function splitAround(text, word) {
    var at = String(text).indexOf(word);
    if (at < 0) return null;
    if (occurrences(text, word) !== 1) return null;
    return [String(text).slice(0, at), word, String(text).slice(at + word.length)];
  }

  /* -------------------------------------------------- parts of speech --- */
  var POS_RU = {
    n: "существительное", num: "числительное", ctr: "счётное слово", pn: "местоимение",
    adv: "наречие", "adv-n": "наречие", "adv-to": "наречие с を", "adv-wo": "наречие с を",
    adj: "прилагательное", "adj-i": "прилагательное на -い", "adj-na": "прилагательное на -な",
    "adj-no": "прилагательное на -の", "adj-f": "определение от глагола/существительного",
    "adj-ix": "прилагательное на -い", "adj-pn": "прилагательное-местоимение", nadj: "прилагательное",
    v1: "глагол на -る (ихитё) ", v5: "глагол 5 группы", "v5u": "глагол 5 группы (-у)",
    "v5k": "глагол 5 группы (-く)", "v5g": "глагол 5 группы (-ぐ)", "v5s": "глагол 5 группы (-す)",
    "v5t": "глагол 5 группы (-つ)", "v5n": "глагол 5 группы (-ぬ)", "v5b": "глагол 5 группы (-ぶ)",
    "v5m": "глагол 5 группы (-む)", "v5r": "глагол 5 группы (-る)", "v5aru": "глагол 5 группы (-aru)",
    "v5vu": "глагол 5 группы (-vu)", "v5k-s": "глагол 5 группы (-く)", "v5r-i": "глагол 5 группы (-る)",
    "v5u-s": "глагол 5 группы", v2a: "глагол 2 группы", v4: "глагол 4 группы", v6: "глагол 6 группы",
    vk: "глагол くる", vs: "глагол-существительное на -する", "vs-i": "глагол на -する",
    vt: "переходный глагол", vi: "непереходный глагол", vin: "непереходный глагол",
    vtn: "переходный глагол", vsi: "глагол на -する", vst: "глагол на -する",
    aux: "вспомогательное слово", "aux-v": "вспомогательный глагол", "aux-adj": "вспомогательное прилагательное",
    cop: "связка (です)", par: "частица", conj: "союз", pref: "приставка", suf: "суффикс",
    "n-pref": "существительное с приставкой", "n-suf": "существительное с суффиксом",
    exp: "выражение", int: "восклицание", prt: "частица", unc: "без категории"
  };
  // Русская подпись из pos.json ("глагол 5 группы (-у)") всегда понятнее кода JMdict.
  function posRuLabel(e) {
    var p = e.data.pos || [];
    return p[0] ? String(p[0]) : "";
  }
  function posQuestion(v) {
    // варианты: только названия частей речи, без японских слов
    var codes = (v.pos || []).slice();
    if (!codes.length) return null;
    var correct = POS_RU[codes[0]] || codes[0];
    var labels = [];
    Object.keys(POS_RU).forEach(function (c) {
      var label = POS_RU[c];
      if (codes.indexOf(c) >= 0) return;              // другой код той же части речи — не дистрактор
      if (labels.indexOf(label) < 0) labels.push(label);
    });
    labels = JLPT.shuffle(labels).slice(0, 3);
    var opts = JLPT.shuffle([{ text: correct, correct: true }].concat(labels.map(function (l) {
      return { text: l, correct: false };
    })));
    return {
      type: "choice", key: null,
      prompt: "<div class='big'>" + fu(v.word) + "</div>" +
              "<div class='answer-field'>" + (v.reading !== v.word ? fu(v.reading) : esc(v.romaji)) + "</div>",
      question: "Какая это часть речи?",
      options: opts, explain: v.word + " [" + v.reading + "] — " + v.ru + " · " + correct,
      ask: v.reading, askAuto: true, say: v.reading
    };
  }

  // Подсказка к материалу из vocab_hint (часть речи, пример в предложении, другие
  // чтения/записи, радикалы иероглифов) — то, что помогает понять причину ошибки.
  function entryHint(entry) {
    if (!entry) return "";
    if (entry.kind === "w") return JLPT.hintFor("vocab", entry.data.word);
    if (entry.kind === "k") return JLPT.hintFor("kanji", entry.data.char);
    var g = entry.data;
    var bits = [];
    if (g.formationRu) bits.push("образование: " + g.formationRu);
    if (g.notes) bits.push(g.notes);
    if (g.tags && g.tags.length && hintsPos) {
      var names = g.tags.map(function (t) { return hintsPos[t]; }).filter(Boolean);
      if (names.length) bits.push("тема: " + names.slice(0, 3).join(", "));
    }
    return bits.join(" · ");
  }
  function vocabExampleText(v) {
    var ex = bestExample(v);
    if (!ex) return "";
    return (ex.fu || ex.ja) + (ex.ru ? " — " + ex.ru : "");
  }

  /* ------------------------------------- пояснения к пропускам ---------- */
  // Первое значение из списка переводов — коротко, чтобы влезло в одну строку.
  function shortMeaning(ru, limit) {
    var s = String(ru || "").replace(/\s+/g, " ").trim();
    var cut = s.split(/[;・]/)[0].trim();
    var max = limit || 70;
    return cut.length > max ? cut.slice(0, max - 1) + "…" : cut;
  }
  // Что означает вариант ответа: нужно, чтобы после ошибки было видно, что именно
  // перепутали («厚い — толстый» вместо «多い — много(о)»).
  function optionMeaning(o) {
    if (!o || !o.entry) return "";
    var e = o.entry;
    if (e.kind === "w") {
      var v = e.data;
      var ru = shortMeaning(v.ru);
      if (!ru) return "";
      return (v.reading && v.reading !== v.word ? v.reading + " — " : "") + ru;
    }
    if (e.kind === "g") {
      var g = e.data;
      var gr = shortMeaning(g.ru, 50);
      if (!gr) return "";
      return gr + (g.pattern ? " (" + shortMeaning(g.pattern, 30) + ")" : "");
    }
    if (e.kind === "k") return shortMeaning(e.data.ru, 50);
    return "";
  }
  // Разрез строки с руби {кан|чтение} по слову из «плоского» текста: возвращает
  // [до, слово, после] в исходной разметке, чтобы подсветить вставку вместе с руби.
  function splitFuAround(src, word) {
    var s = String(src || "");
    var w = String(word || "");
    if (!s || !w) return null;
    var plain = "";
    var owner = [];
    var i = 0;
    while (i < s.length) {
      if (s.charAt(i) === "{") {
        var close = s.indexOf("}", i);
        if (close < 0) { plain += s.charAt(i); owner.push(i); i++; continue; }
        var inner = s.slice(i + 1, close);
        var bar = inner.indexOf("|");
        var kanji = bar >= 0 ? inner.slice(0, bar) : inner;
        var kana = bar >= 0 ? inner.slice(bar + 1) : "";
        var shown = kanji || kana;
        for (var k = 0; k < shown.length; k++) { plain += shown.charAt(k); owner.push(i + 1 + k); }
        i = close + 1;
        continue;
      }
      plain += s.charAt(i); owner.push(i); i++;
    }
    var at = plain.indexOf(w);
    if (at < 0 || occurrences(plain, w) !== 1) return null;
    var from = owner[at];
    var to = owner[at + w.length - 1] + 1;
    // Если край слова попал внутрь группы {кан|чтение} или слово захватило сразу
    // несколько групп («お{金|かね}»), разрез расширяем до целых групп: иначе в
    // куске остаётся висячая скобка и руби рассыпается прямо на экране.
    var guard = 0;
    while (guard++ < 8) {
      var changed = false;
      for (var j = 0; j < s.length; j++) {
        if (s.charAt(j) !== "{") continue;
        var cl = s.indexOf("}", j);
        if (cl < 0) break;
        if (j < to && cl >= from) {          // группа пересекается с разрезом
          if (j < from) { from = j; changed = true; }
          if (cl + 1 > to) { to = cl + 1; changed = true; }
        }
        j = cl;
      }
      if (!changed) break;
    }
    return [s.slice(0, from), s.slice(from, to), s.slice(to)];
  }

  // Пояснение к заданию с пропуском: предложение целиком со вставленным ответом,
  // перевод, значение пропущенного куска и — если ошиблись — что именно выбрали.
  function gapExplain(q, entry, ok, chosen) {
    var g = q.gap, lines = [];
    var piece = splitFuAround(g.sentence, g.fill) || [g.head, g.fill, g.tail];
    var filled = fu(piece[0]) + "<b class='gapfill'>" + fu(piece[1]) + "</b>" + fu(piece[2]);
    lines.push({ cls: "main", label: "предложение целиком", html: filled, say: g.sentence });
    if (g.ru) lines.push({ cls: "why", label: "перевод", html: esc(g.ru) });

    if (g.kind === "word" && entry && entry.kind === "w") {
      var v = entry.data;
      var reading = v.reading && v.reading !== v.word ? " · " + fu(v.reading) : "";
      lines.push({ cls: "right", label: "пропущенное слово",
        html: fu(v.word) + reading + " — " + esc(shortMeaning(v.ru)) });
    }
    if (g.kind === "gram" && entry && entry.kind === "g") {
      var gr = entry.data;
      lines.push({ cls: "right", label: "что пропущено",
        html: fu(g.fill) + " — " + esc(g.gloss || shortMeaning(gr.ru, 90)) });
      var how = [];
      if (gr.pattern) how.push("конструкция: " + gr.pattern + " — " + shortMeaning(gr.ru, 60));
      if (gr.formationRu) how.push("как образуется: " + gr.formationRu);
      if (gr.notes) how.push(gr.notes);
      if (how.length) lines.push({ cls: "why", label: "почему так", html: esc(how.join(" · ")) });
    }
    if (!ok && chosen && chosen.text) {
      var why = chosen.gloss || chosen.meaning || "";
      var what = fu(chosen.text) + (why ? " — " + esc(why) : "");
      lines.push({ cls: "pick", label: "вы выбрали", html: what });
    }
    return lines;
  }

  // Пояснение после ответа: что не так и как это запомнить. Собирается из того, что
  // уже есть в базе: перевод, чтение, подсказка по слову и пример в предложении.
  function buildExplain(q, entry, ok, chosen) {
    var lines = [];
    if (q.gap) return gapExplain(q, entry, ok, chosen);
    if (q.explain) lines.push({ cls: "main", html: fu(q.explain), say: q.say || "" });

    if (!ok && entry) {
      var hint = entryHint(entry);
      if (hint) lines.push({ cls: "why", label: "почему так", html: esc(hint) });

      if (entry.kind === "s") {
        // Пазл-предложение: показываем собранное предложение и его перевод.
        var p = entry.data;
        lines.push({ cls: "right", label: "правильное предложение",
          html: JLPT.furigana(p.fu || p.t.join("")), say: p.fu || p.t.join("") });
        if (p.ru) lines.push({ cls: "why", label: "перевод", html: esc(p.ru) });
        if (p.sw) lines.push({ cls: "why", label: "из слова", html: esc(p.sw) });
      }

      if (entry.kind === "w") {
        var v = entry.data;
        // правильный вариант и перевод слова — чтобы ошибка была видна глазами
        var right = "";
        (q.options || []).forEach(function (o) { if (o.correct) right = o.text; });
        if (right && q.type === "choice") {
          lines.push({ cls: "right", label: "правильный ответ", html: esc(right) });
        }
        var exText = vocabExampleText(v);
        var exForSay = bestExample(v);
        if (exText) lines.push({ cls: "example", label: "пример", html: fu(exText),
          say: exForSay ? (exForSay.fu || exForSay.ja) : "" });
      }
    }

    // пример к грамматике — полезен и при верном ответе
    if (entry && entry.kind === "g" && ok) {
      var g = entry.data, ex = (g.ex || [])[0];
      if (ex) lines.push({ cls: "example", label: "пример",
        html: fu(ex.fu || ex.ja) + (ex.ru ? " — " + ex.ru : ""), say: ex.fu || ex.ja });
    }

    // при любой ошибке в вариантах показываем, что именно было выбрано
    if (!ok && chosen && chosen.text && q.type === "choice") {
      var picked = chosen.gloss || chosen.meaning || "";
      lines.push({ cls: "pick", label: "вы выбрали",
        html: fu(chosen.text) + (picked ? " — " + esc(picked) : "") });
    }
    return lines;
  }

  function explainHtml(lines) {
    if (!lines.length) return "";
    return "<div class='explain'>" + lines.map(function (l) {
      /* У примера своя кнопка озвучки: звучит только по нажатию 🔊, сам пример
         молчит — иначе ответ в примере подсказывал бы себя заранее. */
      return "<div class='ex-line " + l.cls + "'>" +
        (l.label ? "<span class='ex-label'>" + esc(l.label) + "</span>" : "") +
        "<span>" + l.html + "</span>" +
        (l.say ? sayBtn(l.say, "inline", "Прослушать пример по-японски") : "") +
        "</div>";
    }).join("") + "</div>";
  }

  // После ответа под вопросом остаётся «лицевая» сторона задания: иероглиф или слово,
  // с которого всё началось. Нажимаете — снова видите его и можете рассмотреть,
  // не листая назад историю ответов.
  function keepCardBtn(q) {
    if (!q || !q.entry) return "";
    var front = flashcardFront(q);
    if (!front) return "";
    q._keepFront = front;
    return "<div class='row' style='margin-top:12px'>" +
      "<button class='btn ghost' id='keep'>↺ Показать, о чём был вопрос</button></div>" +
      "<div id='keepcard'></div>";
  }
  function wireKeepCard(q) {
    var btn = document.getElementById("keep");
    if (!btn) return;
    btn.onclick = function () {
      var holder = document.getElementById("keepcard");
      if (!holder) return;
      if (holder.innerHTML) { holder.innerHTML = ""; btn.textContent = "↺ Показать, о чём был вопрос"; return; }
      holder.innerHTML = "<div class='flashcard kept'>" + q._keepFront + "</div>";
      btn.textContent = "↺ Убрать карточку";
    };
  }
  // Лицевая сторона для возврата: то же самое, что было в начале вопроса.
  function flashcardFront(q) {
    if (q.type === "flash") return q.front;
    var e = q.entry;
    if (!e) return "";
    if (e.kind === "w") {
      var v = e.data;
      return "<div class='big'>" + fu(v.word) + "</div>" +
             "<div class='answer-field'>" + esc(v.reading !== v.word ? v.reading : v.romaji) + "</div>";
    }
    if (e.kind === "k") {
      var k = e.data;
      return "<div class='big' style='font-size:76px'>" + esc(k.char) + "</div>" +
             "<div class='kanji-meta'><span>オン: " + esc((k.on || []).join("・")) +
             "</span><span>クン: " + esc((k.kun || []).join("・")) + "</span></div>";
    }
    if (e.kind === "s") {
      var pz = e.data;
      return "<div class='big' style='font-size:24px'>" + fu(pz.fu || pz.t.join("")) + "</div>" +
             (pz.ru ? "<div class='answer-field'>" + esc(pz.ru) + "</div>" : "");
    }
    var g = e.data;
    return "<div class='big'>" + esc(g.pattern) + "</div>" +
           "<div class='prompt-sub'>как это переводится?</div>";
  }

  /* -------------------------------------------------- questions --------- */
  function vocabQuestion(mode, entry, pool) {
    var v = entry.data;
    if (mode === "flash") {
      return {
        type: "flash", key: entry.key,
        front: "<div class='big'>" + fu(v.word) + "</div>" +
               "<div class='answer-field'>" + fu(v.reading !== v.word ? v.reading : "") + "</div>",
        back: "<div class='answer-field'>" + esc(v.ru) + "</div>" +
              "<div class='kanji-meta'><span>" + esc(v.romaji) + "</span><span>" + esc((v.pos || []).join(", ")) + "</span>" +
              (v.ex[0] ? "<span>" + fu(v.ex[0].ja) + "</span>" : "") + "</div>",
        explain: v.word + " [" + v.reading + "] — " + v.ru,
        say: v.reading
      };
    }
    if (mode === "choice-ru") {
      var opts = pickOptions(v.ru, pool, entry, function (e) { return e.data.ru; });
      return {
        type: "choice", key: entry.key,
        prompt: "<div class='big'>" + fu(v.word) + "</div>" +
                "<div class='answer-field'>" + (v.reading !== v.word ? fu(v.reading) : esc(v.romaji)) + "</div>",
        question: "Что означает это слово?",
        options: opts, explain: v.ru + " · " + (v.ex[0] ? (v.ex[0].fu || v.ex[0].ja) + " — " + v.ex[0].ru : ""),
        ask: v.reading, askAuto: true, say: v.reading
      };
    }
    if (mode === "choice-jp") {
      var o2 = pickOptions(v.word, pool, entry, function (e) { return e.data.word; });
      return {
        type: "choice", key: entry.key,
        prompt: "<div class='big' style='font-size:30px'>" + esc(v.ru) + "</div>",
        question: "Какое японское слово так переводится?",
        options: o2, explain: v.word + " [" + v.reading + "] — " + v.ru,
        say: v.reading
      };
    }
    if (mode === "reading") {
      var acceptKana = JLPT.normKana(v.reading);
      var acceptRo = JLPT.normRomaji(v.romaji);
      return {
        type: "type", key: entry.key,
        prompt: "<div class='big'>" + esc(v.word) + "</div>",
        question: "Введите чтение хираганой или ромадзи" +
                  (v.ex[0] ? " · подсказка: " + esc(v.ex[0].ru) : ""),
        check: function (input) {
          var i = String(input || "");
          if (JLPT.hasKana(i)) return JLPT.normKana(i) === acceptKana;
          return JLPT.normRomaji(i) === acceptRo && acceptRo.length > 0;
        },
        expected: fu(v.reading) + " · " + esc(v.romaji),
        explain: (v.ex[0] ? (v.ex[0].fu || v.ex[0].ja) + " — " + v.ex[0].ru : ""),
        say: v.reading
      };
    }
    if (mode === "typing") {
      var acceptWord = String(v.word);
      var acceptAlt = String(v.reading);
      return {
        type: "type", key: entry.key,
        prompt: "<div class='big' style='font-size:30px'>" + esc(v.ru) + "</div>" +
                "<div class='answer-field'>" + fu(v.reading !== v.word ? v.reading : "") + "</div>",
        question: "Напишите это слово по-японски (кандзи или каною)",
        check: function (input) {
          var i = JLPT.normKana(String(input || ""));
          return i === JLPT.normKana(acceptWord) || i === JLPT.normKana(acceptAlt);
        },
        expected: "<ruby>" + esc(acceptWord) + "</ruby>",
        explain: v.word + " [" + v.reading + "] — " + v.ru,
        ask: v.reading, askAuto: true, say: v.reading
      };
    }
    if (mode === "listening") {
      var o3 = similarOptions(v.reading, entry, pool, function (e) { return e.data.reading; });
      return {
        type: "choice", key: entry.key,
        prompt: "<div class='big' style='font-size:26px'>🎧 послушайте и выберите слово</div>",
        question: "Что прозвучало?",
        options: o3.map(function (o) { return { text: o.text, html: fu(o.text), correct: o.correct }; }),
        explain: v.word + " [" + v.reading + "] — " + v.ru,
        ask: v.reading, askAuto: true, say: v.reading
      };
    }
    if (mode === "pos") {
      var q = posQuestion(v);
      if (!q) return null;
      q.key = entry.key;
      return q;
    }
    if (mode === "example-blank") {
      var ex = bestExample(v);
      if (!ex) return null;
      var parts = splitAround(plainText(ex.fu || ex.ja), v.word);
      if (!parts) return null;
      var o4 = similarOptions(v.word, entry, pool, function (e) { return e.data.word; });
      return {
        type: "choice", key: entry.key,
        gap: { kind: "word", head: parts[0], tail: parts[2], fill: v.word,
               sentence: ex.fu || ex.ja, ru: ex.ru || "" },
        prompt: "<div class='big' style='font-size:26px'>" + fu(parts[0]) +
                "<span class='blank'>＿＿＿</span>" + fu(parts[2]) + "</div>" +
                "<div class='answer-field' style='font-size:16px'>" + esc(ex.ru || "") + "</div>",
        question: "Какое слово пропущено?",
        options: o4.map(function (o) {
          return { text: o.text, html: fu(o.text), correct: o.correct, meaning: optionMeaning(o) };
        }),
        explain: (ex.fu || ex.ja) + " — " + (ex.ru || ""),
        // кнопка 🔊 озвучивает пример без пропущенного слова; само предложение молчит
        ask: parts[0] + parts[2], say: v.reading
      };
    }
    return null;
  }

  function validReading(kanji, reading) {
    var norm = JLPT.normKana(reading);
    var lists = (kanji.on || []).concat(kanji.kun || []);
    for (var i = 0; i < lists.length; i++) {
      var r = String(lists[i]).replace(/[‧．.]/g, "").replace(/[々〻]/g, "");
      if (JLPT.normKana(r) === norm) return true;
      if (JLPT.normKana(reading).length > 1 && JLPT.normKana(r).indexOf(norm) === 0) return true;
    }
    return false;
  }
  function kanjiQuestion(mode, entry, pool) {
    var k = entry.data;
    var meta = "черточек: " + (k.strokes || "?") + (k.grade ? " · класс " + k.grade : "") +
               (k.radical ? " · радикал " + k.radical : "");
    if (mode === "flash") {
      return {
        type: "flash", key: entry.key,
        front: "<div class='big' style='font-size:76px'>" + esc(k.char) + "</div><div class='kanji-meta'><span>" + meta + "</span></div>",
        back: "<div class='answer-field'>" + esc(k.ru) + "</div>" +
              "<div class='kanji-meta'><span>オン: " + esc((k.on || []).join("・")) + "</span><span>クン: " + esc((k.kun || []).join("・")) + "</span></div>",
        explain: k.char + " — " + k.ru,
        say: firstReading(k)
      };
    }
    if (mode === "kanji-reading") {
      var lists = (k.on || []).concat(k.kun || []);
      var correct = lists.length ? lists[Math.floor(Math.random() * lists.length)].replace(/[‧．.]/g, "") : (k.on[0] || "");
      // дистракторы берём так, чтобы они НЕ были чтениями этого иероглифа:
      // иначе «верных» вариантов становилось три и вопрос терял смысл
      var opts = pickOptions(correct, pool, entry, function (e) {
        var d = e.data, l = (d.on || []).concat(d.kun || []);
        for (var i = 0; i < l.length; i++) {
          var cand = String(l[i]).replace(/[‧．.]/g, "");
          if (cand && !validReading(k, cand)) return cand;
        }
        return "";
      });
      opts.forEach(function (o) { o.correct = validReading(k, o.text); });
      if (!opts.some(function (o) { return o.correct; })) opts[0] = { text: correct, correct: true };
      return {
        type: "choice", key: entry.key,
        prompt: "<div class='big' style='font-size:76px'>" + esc(k.char) + "</div>",
        question: "Выберите верное чтение этого иероглифа",
        options: opts.map(function (o) { return { text: o.text, html: fu(o.text), correct: o.correct }; }),
        explain: k.char + ": " + (k.on || []).join("・") + " / " + (k.kun || []).join("・") + " — " + k.ru,
        say: correct
      };
    }
    if (mode === "kanji-meaning") {
      var o3 = pickOptions(k.ru, pool, entry, function (e) { return e.data.ru; });
      return {
        type: "choice", key: entry.key,
        prompt: "<div class='big' style='font-size:76px'>" + esc(k.char) + "</div>",
        question: "Что означает этот иероглиф?",
        options: o3, explain: k.char + " — " + k.ru + " (" + meta + ")",
        say: firstReading(k)
      };
    }
    if (mode === "kanji-strokes") {
      var trueN = k.strokes || 0;
      var nums = [trueN];
      while (nums.length < 4) {
        var cand = Math.max(1, trueN + (Math.floor(Math.random() * 9) - 4));
        if (nums.indexOf(cand) < 0) nums.push(cand);
      }
      var opts2 = JLPT.shuffle(nums).map(function (n) { return { text: String(n), correct: n === trueN }; });
      return {
        type: "choice", key: entry.key,
        prompt: "<div class='big' style='font-size:76px'>" + esc(k.char) + "</div>",
        question: "Сколько черточек в этом иероглифе?",
        options: opts2, explain: k.char + " — " + trueN + " черточек · " + k.ru
      };
    }
    if (mode === "kanji-word") {
      // слово из базы, где этот иероглиф читается определённым образом
      var words = (k.words || []).filter(function (w) {
        return w && w.word && w.reading && String(w.word).indexOf(k.char) >= 0;
      });
      if (!words.length) return null;
      var candidatesW = JLPT.shuffle(words);
      var pair = null, parts = null, readingOfChar = "";
      for (var ci = 0; ci < candidatesW.length && !pair; ci++) {
        var cand = candidatesW[ci];
        if (occurrences(String(cand.word), k.char) !== 1) continue;
        var sp = splitAround(String(cand.word), k.char);
        var rd = cutReading(cand.reading, cand.word, k.char);
        if (!sp || !rd || rd.length > 4) continue;   // слишком длинный «хвост» — неясное чтение
        pair = cand; parts = sp; readingOfChar = rd;
      }
      if (!pair) return null;

      var others = JLPT.shuffle(words.filter(function (w) { return w !== pair; }));
      var distractors = [];
      for (var i = 0; i < others.length && distractors.length < 3; i++) {
        var r = cutReading(others[i].reading, others[i].word, k.char);
        if (!r || sameAnswer(r, readingOfChar)) continue;
        if (distractors.indexOf(r) >= 0) continue;
        distractors.push(r);
      }
      // не хватает слов с этим иероглифом — добираем чтениями других иероглифов того же уровня
      var poolReadings = [];
      JLPT.shuffle(pool).forEach(function (e) {
        if (distractors.length >= 3) return;
        var d = e.data, l = (d.on || []).concat(d.kun || []);
        if (!l.length) return;
        var cand = String(l[Math.floor(Math.random() * l.length)]).replace(/[‧．.]/g, "");
        if (!cand || sameAnswer(cand, readingOfChar) || distractors.indexOf(cand) >= 0) return;
        if (validReading(k, cand)) return;                       // не выдаём другое верное чтение
        distractors.push(cand);
      });
      var opts3 = JLPT.shuffle([{ text: readingOfChar, correct: true }].concat(
        distractors.map(function (d) { return { text: d, correct: false }; })));
      return {
        type: "choice", key: entry.key,
        prompt: "<div class='big'>" + fu(parts[0]) + "<span class='blank'>＿＿＿</span>" + fu(parts[2]) + "</div>",
        question: "Как читается выделенный иероглиф в этом слове?",
        options: opts3.map(function (o) { return { text: o.text, html: fu(o.text), correct: o.correct }; }),
        explain: pair.word + " [" + pair.reading + "]" + (pair.ru ? " — " + pair.ru : ""),
        // чтение иероглифа не звучит само — это и есть ответ; 🔊 остаётся кнопкой
        ask: pair.word, say: pair.word
      };
    }
    if (mode === "kanji-kanatype") {
      var accept = String(k.char);
      return {
        type: "type", key: entry.key,
        prompt: "<div class='answer-field'>" + fu(firstReading(k)) + "</div>" +
                "<div class='kanji-meta'><span>" + esc(k.ru) + "</span><span>черточек: " + (k.strokes || "?") + "</span></div>",
        question: "Напишите этот иероглиф",
        check: function (input) { return JLPT.normKana(String(input || "")) === JLPT.normKana(accept); },
        expected: "<ruby>" + esc(accept) + "</ruby>",
        explain: k.char + " [" + firstReading(k) + "] — " + k.ru,
        say: firstReading(k)
      };
    }
    if (mode === "kanji-trace") {
      var strokes = JLPT.traceStrokes ? JLPT.traceStrokes(k.char) : null;
      if (!strokes) return null;            // нет порядка черточек — этот иероглиф пропускается
      var order = strokes.map(function (s, i) { return (i + 1) + " " + s.label; }).join(" · ");
      return {
        type: "trace", key: entry.key, char: k.char, strokes: strokes,
        // Что за иероглиф: readings и перевод нужны прямо на доске прописи,
        // иначе непонятно, что именно человек рисует.
        ru: k.ru, on: k.on || [], kun: k.kun || [], ask: firstReading(k),
        question: "Пропишите иероглиф " + k.char + " по черточкам: начните с " +
                  (k.strokes || strokes.length) + "-черточной записи",
        tag: "пропись · " + strokes.length + " черточек",
        expected: "<ruby>" + esc(k.char) + "</ruby> — " + esc(k.ru),
        explain: k.char + ": " + (k.on || []).join("・") + " / " + (k.kun || []).join("・") +
                 " — " + k.ru + " · порядок черточек: " + order,
        say: firstReading(k)
      };
    }
    return null;
  }
  // Чтение иероглифа внутри слова: позиция символа в слове -> кусок чтения.
  // reading здесь — обычная кана слова (в экспорте kanji.words.reading уже без фуриганы),
  // поэтому числа кан перед символом считаются по кандзи-префиксу слова.
  function cutReading(reading, word, ch) {
    var w = String(word), at = w.indexOf(ch);
    if (at < 0) return "";
    var kana = stripFurigana(String(reading));
    var kanjiPrefix = 0;
    for (var i = 0; i < at; i++) if (isKanji(w[i])) kanjiPrefix++;
    var rest = kana.slice(kanjiPrefix);
    if (!rest) return "";
    var tailKanaCount = 0;
    for (var j = at + 1; j < w.length; j++) if (!isKanji(w[j])) tailKanaCount++;
    var avail = rest.length - tailKanaCount;
    if (avail <= 0) return "";
    return String(rest.slice(0, avail));
  }
  function isKanji(ch) { return (/[㐀-䶿一-鿿豈-﫿]/.test(String(ch))); }
  function stripFurigana(text) {
    return String(text || "").replace(/\{([^|{}]*)\|([^{}]*)\}/g, function (_, a, b) { return a || b; });
  }

  function grammarQuestion(mode, entry, pool) {
    var g = entry.data;
    var ex = g.ex[0];
    if (mode === "flash") {
      return {
        type: "flash", key: entry.key,
        front: "<div class='big'>" + esc(g.pattern) + "</div>" +
               "<div class='prompt-sub'>что выражает эта конструкция?</div>",
        back: "<div class='answer-field'>" + esc(g.ru) + "</div>" +
              "<div class='kanji-meta'><span>" + esc(g.formationRu || "") + "</span></div>" +
              (ex ? "<div class='example'><div class='ja'>" + fu(ex.fu) + "</div><div class='ru'>" + esc(ex.ru) + "</div></div>" : ""),
        explain: g.pattern + " — " + g.ru,
        say: ex ? ex.fu : ""
      };
    }
    if (mode === "gram-meaning") {
      var opts = pickOptions(g.ru, pool, entry, function (e) { return e.data.ru; });
      return {
        type: "choice", key: entry.key,
        prompt: "<div class='big' style='font-size:40px'>" + esc(g.pattern) + "</div>" +
                "<div class='prompt-sub'>выберите, что она значит</div>",
        question: "Что выражает эта конструкция?",
        options: opts, explain: g.pattern + " — " + g.ru + (g.formationRu ? " · " + g.formationRu : ""),
        say: ex ? ex.fu : ""
      };
    }
    if (mode === "gram-pattern") {
      var o2 = pickOptions(g.pattern, pool, entry, function (e) { return e.data.pattern; });
      return {
        type: "choice", key: entry.key,
        prompt: "<div class='big' style='font-size:30px'>" + esc(g.ru) + "</div>",
        question: "Какая конструкция так работает?",
        options: o2, explain: g.pattern + " — " + g.ru,
        say: ex ? ex.fu : ""
      };
    }
    if (mode === "gram-example") {
      var examples = g.ex.length ? g.ex : null;
      if (!examples) return grammarQuestion("gram-meaning", entry, pool);
      var e = examples[Math.floor(Math.random() * examples.length)];
      var o3 = pickOptions(g.pattern, pool, entry, function (x) { return x.data.pattern; });
      return {
        type: "choice", key: entry.key,
        prompt: "<div class='big' style='font-size:26px'>" + fu(e.fu) + "</div>" +
                "<div class='answer-field' style='font-size:16px'>" + esc(e.ru) + "</div>",
        question: "Какая конструкция здесь использована?",
        options: o3, explain: g.pattern + " — " + g.ru + (g.formationRu ? " · " + g.formationRu : ""),
        // пример в задании не звучит сам: 🔊 рядом с вопросом озвучивает его по нажатию
        ask: e.fu, say: e.fu
      };
    }
    if (mode === "gram-blank") {
      var exs = (g.ex || []).filter(function (x) { return x && plainText(x.fu || x.ja).length > 4; });
      if (!exs.length) return grammarQuestion("gram-meaning", entry, pool);
      // пропуск — кусок в конце предложения: частица или окончание, которое даёт эта конструкция
      var pieces = patternPieces(g);
      var shuffledEx = JLPT.shuffle(exs);
      var built = null, loose = null;
      for (var i = 0; i < shuffledEx.length; i++) {
        var ex = shuffledEx[i];
        var cut = findBlankCut(plainText(ex.fu || ex.ja), pieces);
        if (!cut) continue;
        if (cut.byPiece) { built = { ex: ex, head: cut.head, tail: cut.tail, byPiece: true }; break; }
        if (!loose) loose = { ex: ex, head: cut.head, tail: cut.tail, byPiece: false };
      }
      // сначала примеры, где пропуск — кусок самой конструкции; если таких нет — любой
      // знакомый хвост (окончание или частица), и объясняем именно его значение
      if (!built) built = loose;
      if (!built) return grammarQuestion("gram-meaning", entry, pool);
      var gloss = endingGloss(built.tail) || shortMeaning(g.ru, 90);

      var correct = built.tail;
      var seen4 = {}; seen4[correct] = true;
      var opts = [{ text: correct, correct: true, entry: entry }];
      // дистракторы — такие же хвосты из примеров ДРУГИХ конструкций того же уровня
      var candidates = [];
      pool.forEach(function (x) {
        if (x === entry) return;
        (x.data.ex || []).forEach(function (o) {
          var c = findBlankCut(plainText(o.fu || o.ja), patternPieces(x.data));
          if (!c) return;
          candidates.push({ text: c.tail, entry: x });
        });
      });
      candidates = JLPT.shuffle(candidates.filter(function (t) { return !seen4[t.text]; }));
      for (var j = 0; j < candidates.length && opts.length < 4; j++) {
        if (seen4[candidates[j].text]) continue;
        seen4[candidates[j].text] = true;
        opts.push(candidates[j]);
      }
      if (opts.length < 3) return grammarQuestion("gram-meaning", entry, pool);
      opts = JLPT.shuffle(opts);
      return {
        type: "choice", key: entry.key,
        gap: { kind: "gram", head: built.head, tail: "", fill: built.tail, gloss: gloss,
               sentence: built.ex.fu || built.ex.ja, ru: built.ex.ru || "" },
        prompt: "<div class='big' style='font-size:26px'>" + fu(built.head) + "<span class='blank'>＿＿＿</span></div>" +
                "<div class='answer-field' style='font-size:16px'>" + esc(built.ex.ru || "") + "</div>" +
                "<div class='prompt-sub'>" + esc(g.pattern) + " — " + shortMeaning(g.ru, 80) + "</div>",
        question: "Что пропущено в конце предложения?",
        options: opts.map(function (o) {
          return { text: o.text, html: fu(o.text), correct: o.correct,
                   gloss: endingGloss(o.text), meaning: optionMeaning(o) };
        }),
        explain: (built.ex.fu || built.ex.ja) + " — " + (built.ex.ru || "") + " · " + g.pattern + " " + g.ru,
        // 🔊 в задании озвучивает только видимую часть: предложение с ответом сам не звучит,
        // иначе пропуск подсказывал бы себя голосом. После ответа 🔊 даёт всё предложение.
        ask: built.head, say: built.ex.fu || built.ex.ja
      };
    }
    return null;
  }

  // Разрез предложения для задания с пропуском: head + tail, где tail — частица или
  // окончание, которое даёт сама конструкция. Сначала пробуем куски самой конструкции
  // (они и есть ответ), потом — обычный хвостовой ряд каны.
  var GAP_ENDINGS = [
    "ではありません", "じゃない", "ではない", "ました", "ません", "ます", "です", "でした", "でしょう",
    "ましょう", "ている", "ていた", "てある", "てくる", "ていく", "たい", "たり", "ても", "てもいい",
    "なければ", "なければなりません", "なければならない", "ことができる", "できる", "そう", "らしい",
    "みたい", "はず", "べき", "つもり", "ながら", "つつ", "たら", "ば", "こと", "もの", "ところ",
    "とき", "ため", "ほど", "より", "から", "まで", "で", "に", "を", "が", "は", "の", "へ", "と",
    "も", "や", "か", "ね", "よ", "な", "だ", "い", "る", "ている", "ある", "いる", "する", "なる",
    "ください", "下さい", "てください", "ませんか", "ましょうか", "てしまう", "ておく", "てみる",
    "ばよかった", "てほしい", "てきた", "ことか", "ことに", "ものに", "ように", "うちに", "うちに"
  ];
  // Куски, из которых состоит конструкция: частицы и окончания из паттерна и описания
  // образования («существительное + の方が + существительное + より» → 「の方が」「より」).
  function patternPieces(g) {
    var text = [g && g.pattern, g && g.formationRu].join(" ");
    var found = String(text).match(/[぀-ヿㇰ-ㇿ]{1,8}/g) || [];
    var out = [];
    GAP_ENDINGS.forEach(function (e) { if (String(text).indexOf(e) >= 0) out.push(e); });
    found.forEach(function (p) { if (out.indexOf(p) < 0) out.push(p); });
    out.sort(function (a, b) { return b.length - a.length; });
    return out;
  }
  // Что значит окончание или частица само по себе — нужно, чтобы в пояснении не
  // приходилось объяснять пропуск смыслом всей конструкции.
  var ENDING_GLOSS = {
    "ではありません": "это не … (вежливое отрицание)", "じゃない": "это не … (разговорно)",
    "ではない": "это не … (отрицание связки)", "なければなりません": "нужно, надо сделать",
    "なければならない": "нужно, надо сделать", "ことができました": "сумел, смог",
    "ことができます": "умею, могу", "ませんでした": "не делал (вежливое прошедшее)",
    "ました": "вежливое прошедшее (делал)", "ません": "вежливое отрицание (не дела)",
    "でしょう": "наверное, будет", "ましょうか": "мне сделать? давай сделаем?", "ませんか": "не …? (вежливый вопрос)",
    "ましょう": "давайте сделаем", "ている": "делает сейчас, состояние",
    "ていた": "делал прежде (описание)", "てある": "сделано и остаётся", "てくる": "начинается, приближается",
    "ていく": "продолжается впредь", "たい": "хочу сделать", "たり": "иногда делал (перечисление)",
    "てもいい": "можно сделать", "ても": "даже если", "なければ": "если не", "できる": "мочь, уметь",
    "そう": "выглядит так, будто", "らしい": "по слухам, похоже", "みたい": "похоже на",
    "はず": "должно быть", "べき": "следует", "つもり": "намерен", "ながら": "и одновременно",
    "つつ": "и одновременно", "たら": "если (после того как)", "ば": "если",
    "こと": "то, что … (глагол как существительное)", "もの": "то, что … (рассуждение)",
    "ところ": "момент, положение", "とき": "когда", "ため": "ради, из-за", "ほど": "в такой степени, что",
    "より": "чем (сравнение)", "から": "из, с, потому что", "まで": "до", "で": "в, на, чем (средство)",
    "に": "в, на, к (место, цель)", "を": "винительная частица (что делаю)", "が": "кто, что (подлежащее)",
    "は": "тема предложения", "の": "принадлежность, переход в существительное", "へ": "направление (в, к)",
    "と": "и, вместе с, что", "も": "тоже", "や": "и (неполный перечень)", "か": "вопросительная частица",
    "ね": "уточнение, согласие", "よ": "подчёркивание, совет", "な": "связка слова на -な",
    "だ": "связка «есть» (простая)", "です": "вежливая связка «есть»", "でした": "было (вежливое прошедшее)",
    "いる": "находится, есть (живое)", "ある": "есть, существует (неживое)", "する": "делать",
    "なる": "становиться", "ない": "не делаю (отрицание)", "します": "делаю (вежливо)",
    "した": "прошедшее время (сделал)", "い": "окончание прилагательного на -い", "る": "окончание глагола",
    "たいです": "хочется", "ほしい": "хочется (чего-то)",
    "ください": "пожалуйста, сделайте", "下さい": "пожалуйста, сделайте", "てください": "пожалуйста, сделайте",
    "てしまう": "случайно сделал, осталось (завершённое действие)", "ておく": "сделать заранее",
    "てみる": "попробовать сделать", "ばよかった": " следовало бы", "てほしい": "хочу, чтобы сделал",
    "てきた": "делал до сих пор, приближается", "ことか": "восклицание (сколько же!)",
    "ことに": "решил, решил так", "ものに": "сделать так, чтобы", "ように": "как, чтобы", "うちに": "пока, в течение"
  };
  function endingGloss(text) {
    var t = String(text || "");
    if (ENDING_GLOSS[t]) return ENDING_GLOSS[t];
    var keys = Object.keys(ENDING_GLOSS).filter(function (k) { return t.length >= k.length && t.slice(t.length - k.length) === k; });
    keys.sort(function (a, b) { return b.length - a.length; });
    return keys.length ? ENDING_GLOSS[keys[0]] : "";
  }
  function findBlankCut(text, pieces) {
    var t = String(text || "")
      .replace(/[「」『』（）()〈〉《》]/g, "")
      .replace(/[。！？…、,．；；:：・\s]+$/, "")
      .trim();
    if (t.length < 4) return null;
    var list = (pieces || []).filter(function (p) { return p && p.length <= t.length - 2; });
    for (var i = 0; i < list.length; i++) {
      var piece = list[i];
      if (t.slice(t.length - piece.length) !== piece) continue;      // нужен кусок в самом конце
      if (occurrences(t, piece) !== 1) continue;                     // и он должен быть единственным
      var head = t.slice(0, t.length - piece.length);
      if (head.length < 2) continue;
      return { head: head, tail: piece, byPiece: true };
    }
    // Куска конструкции в конце нет — берём самое длинное знакомое окончание или
    // частицу, чтобы пропуск не резал слово посередине.
    var keys = Object.keys(ENDING_GLOSS).filter(function (k) {
      return k.length <= t.length - 2 && t.slice(t.length - k.length) === k;
    });
    keys.sort(function (a, b) { return b.length - a.length; });
    for (var n = 0; n < keys.length; n++) {
      var tail2 = keys[n];
      var rest2 = t.slice(0, t.length - tail2.length);
      if (rest2.length < 2 || occurrences(t, tail2) !== 1) continue;
      return { head: rest2, tail: tail2, byPiece: false };
    }
    return null;
  }

  var hintsPos = null;   // русские названия тем грамматики (заполняется перед сессией)

  /* Подсказки в прописи иероглифов: "ghost" — весь иероглиф серым образцом,
     "next" — только та черточка, которую нужно вести сейчас, "none" — по памяти.
     Выбор делает страница тренажёра (чипы «подсказки в прописи»). */
  var traceGuide = "ghost";
  JLPT.setTraceGuide = function (value) {
    traceGuide = (value === "next" || value === "none") ? value : "ghost";
    return traceGuide;
  };
  JLPT.traceGuideValue = function () { return traceGuide; };

  /* Насколько строго принимается черточка: "soft" — достаточно попасть в черточку,
     "strict" (по умолчанию) — черточку нужно довести до её конца,
     "hard" — до конца и почти точно по линии. Пороги живут в trace.js (LEVELS). */
  var traceStrict = "strict";
  JLPT.setTraceStrictness = function (value) {
    var levels = (JLPT.traceMath && JLPT.traceMath.levels) || null;
    traceStrict = levels && levels[value] ? value :
      (JLPT.traceMath && JLPT.traceMath.defaultLevel) || "strict";
    return traceStrict;
  };
  JLPT.traceStrictnessValue = function () { return traceStrict; };

  /* -------------------------------------------------- смешанный тест ---- */
  // Вопросы вперемешку из нескольких режимов — как на экзамене.
  var MIX_PLAN = {
    vocab: ["choice-ru", "choice-jp", "reading", "example-blank", "pos"],
    kanji: ["kanji-reading", "kanji-meaning", "kanji-word", "kanji-strokes"],
    grammar: ["gram-meaning", "gram-pattern", "gram-example", "gram-blank"]
  };
  var MIX_LABEL = {
    "choice-ru": "значение", "choice-jp": "слово по значению", reading: "чтение",
    "example-blank": "пропуск в предложении", pos: "часть речи", typing: "написать слово",
    listening: "на слух", flash: "карточка",
    "kanji-reading": "чтение кандзи", "kanji-meaning": "значение кандзи",
    "kanji-word": "чтение в слове", "kanji-strokes": "черточки", "kanji-kanatype": "написать кандзи",
    "gram-meaning": "смысл конструкции", "gram-pattern": "конструкция",
    "gram-example": "определить конструкцию", "gram-blank": "пропуск"
  };
  /* ------------------------------------- конструктор предложения -------- */
  // Плитки-слова prepared build_puzzles.py: склейка плиток равна предложению без скобок
  // и знаков препинания, поэтому ответ проверяется по порядку плиток, а не по строке.
  function distractorTiles(answer, pool, count) {
    var taken = {};
    answer.forEach(function (t) { taken[t] = true; });
    var out = [];
    var shuffled = JLPT.shuffle(pool);
    for (var i = 0; i < shuffled.length && out.length < count; i++) {
      var other = shuffled[i].data;
      if (!other || !other.t || !other.t.length) continue;
      var candidate = other.t[Math.floor(Math.random() * other.t.length)];
      if (!candidate || taken[candidate]) continue;
      taken[candidate] = true;
      out.push(candidate);
    }
    return out;
  }

  function sentenceQuestion(mode, entry, pool) {
    var p = entry.data;
    if (!p || !p.t || p.t.length < 2) return null;
    var answer = p.t.slice();
    var soft = mode === "build-soft";
    var extra = distractorTiles(answer, pool, soft ? 2 : 3);
    var tiles = JLPT.shuffle(answer.concat(extra)).map(function (text, i) {
      return { id: "t" + i, text: text };
    });
    return {
      key: entry.key,
      type: "tiles",
      question: soft ? "Соберите предложение по переводу" : "Послушайте и соберите предложение",
      ask: p.fu,
      say: p.fu,
      tiles: tiles,
      answer: answer,
      translation: p.ru,
      source: p.sw,
      soft: soft,
      tag: "пазл · " + p.level,
      expected: JLPT.furigana(p.fu),
      prompt: soft
        ? "<div class='prompt-sub'><span class='ru'>" + esc(p.ru) + "</span></div>"
        : "<div class='prompt-sub'><span class='count'>Плитка снизу встаёт в верхний ряд; клик по плитке в ряду вернёт её обратно.</span></div>",
      check: function (sequence) {
        if (!sequence || sequence.length !== answer.length) return false;
        for (var i = 0; i < answer.length; i++) {
          if (sequence[i] !== answer[i]) return false;
        }
        return true;
      }
    };
  }

  function buildMixed(scope, mode, entry, pool) {
    var plan = MIX_PLAN[scope] || [];
    if (!plan.length) return null;
    // несколько попыток: не каждый материал подходит к каждому типу вопроса
    var start = Math.floor(Math.random() * plan.length);
    for (var i = 0; i < plan.length; i++) {
      var sub = plan[(start + i) % plan.length];
      var q = buildQuestion(scope, sub, entry, pool);
      if (q) {
        q.mode = mode; q.scope = scope; q.subMode = sub;
        q.tag = MIX_LABEL[sub] || sub;
        return q;
      }
    }
    return null;
  }

  function buildQuestion(scope, mode, entry, pool) {
    var q = null;
    if (mode === "mixed-test") q = buildMixed(scope, mode, entry, pool);
    else if (scope === "sentence") q = sentenceQuestion(mode, entry, pool);
    else if (scope === "vocab") q = vocabQuestion(mode, entry, pool);
    else if (scope === "kanji") q = kanjiQuestion(mode, entry, pool);
    else q = grammarQuestion(mode, entry, pool);
    if (q && q.key === undefined) return null;
    if (q) { q.scope = scope; q.mode = mode; }
    return q;
  }

  /* -------------------------------------------------- session ----------- */
  function startSession(cfg, mount) {
    var pool = cfg.pool, queue = cfg.queue, idx = 0;
    var right = 0, wrong = 0, streak = 0, bestStreak = 0, mistakes = [];
    var started = Date.now();
    var answered = [];
    var keyFilter = cfg.keys ? new Set(cfg.keys) : null;
    if (keyFilter) {
      queue = queue.filter(function (entry) { return keyFilter.has(entry.key); });
      var extra = pool.filter(function (entry) { return keyFilter.has(entry.key) && queue.indexOf(entry) < 0; });
      queue = queue.concat(extra);
    }
    if (!queue.length) {
      mount.innerHTML = "<div class='empty'>Нет материала для тренировки — выберите другой уровень или набор.</div>";
      return;
    }
    var levelText = cfg.level ? cfg.level : "N5 + N4";
    var mode = modeById(cfg.scope, cfg.mode);
    var isTest = !!cfg.test;

    function gradeAnswer(entry, ok) {
      // В тесте карточка памяти не двигается: тест показывает уровень, а не учит.
      if (!isTest && entry) JLPT.grade(entry.key, ok);
      // Journey-станции следят за тем, какие элементы остановки уже закрыты.
      if (cfg.onAnswer) cfg.onAnswer(entry ? entry.key : null, ok);
    }

    function clockText() {
      return Math.max(0, Math.round((Date.now() - started) / 1000)) + " с";
    }

    function tickClock() {
      var el = document.getElementById("clock");
      if (el) el.textContent = clockText();
    }

    /* Полоса над карточкой — одна строка: номер вопроса, счёт и выход. Режим,
       набор и уровень показаны выше (на полосе игры), здесь они только мешали. */
    function renderShell(body) {
      var done = right + wrong;
      var total = queue.length;
      mount.innerHTML =
        "<div class='session'>" +
          "<div class='session-strip'>" +
            "<span class='session-count'>" + (done + 1) + " / " + total + "</span>" +
            "<span class='session-score'>✓ " + right + " · ✗ " + wrong +
              (streak >= 3 ? " · серия " + streak + " 🔥" : "") + "</span>" +
            (isTest ? "<span class='session-what'>тест · <span id='clock'>" + clockText() + "</span></span>" :
                      "<span class='session-what'>" + esc(mode ? mode.title : cfg.mode) + "</span>") +
            "<button class='btn ghost mini' id='quit'>Завершить</button>" +
          "</div>" +
          "<div class='progress-line'><i style='width:" + Math.round((done / total) * 100) + "%'></i></div>" +
          body +
        "</div>";
      var quit = document.getElementById("quit");
      if (quit) quit.onclick = finish;
      stickToTop(mount);
    }

    function current() {
      var entry = queue[idx];
      var q = buildQuestion(cfg.scope, cfg.mode, entry, pool);
      if (!q) { idx++; return null; }
      q.entry = entry;
      mount._session = { q: q, total: queue.length };   // доступно автотесту логики (проверка правильности ответов и полноты захода)
      return q;
    }

    function renderQuestion() {
      if (idx >= queue.length) {
        if (!answered.length) {
          mount.innerHTML = "<div class='empty'>Для этого режима в выбранном наборе нет подходящего материала.</div>";
          return;
        }
        return finish();
      }
      var q = current();
      if (!q) return renderQuestion();
      if (q.type === "flash") {
        renderShell(
          "<div class='prompt'>Карточка " + (idx + 1) + " — нажмите, чтобы перевернуть" +
            sayBtn(q.ask, "inline") + "</div>" +
          "<div class='flashcard' id='fc'>" + q.front +
            "<div class='flip-hint'>нажмите / пробел · или свайп ← →</div></div>" +
          "<div id='fb'></div>"
        );
        var fc = document.getElementById("fc");
        var flipped = false;

        function applyGrade(grade) {
          var ok = grade === 2;
          var half = grade === 1;
          if (!isTest) JLPT.grade(q.key, ok ? true : (half && JLPT.item(q.key).box >= 2));
          if (cfg.onAnswer) cfg.onAnswer(q.key, ok);
          if (ok) { right++; streak++; } else { wrong++; mistakes.push(q); streak = 0; }
          answered.push({ key: q.key, ok: ok });
          bestStreak = Math.max(bestStreak, streak);
          JLPT.beep(ok ? "ok" : "no");
          idx++;
          renderQuestion();
        }

        function showFront() {
          flipped = false;
          fc.innerHTML = q.front + "<div class='flip-hint'>нажмите / пробел — перевернуть обратно" +
            " · свайп ← → тоже переворачивает</div>";
          var backBtn = document.getElementById("toBack");
          if (backBtn) backBtn.onclick = flip;
        }

        function flip() {
          flipped = true;
          fc.innerHTML = q.back + "<div class='flip-hint'>нажмите на карточку — снова иероглиф или слово ·" +
            " свайп → «помню», свайп ← «не помню»</div>";
          autoSay(q.say);
          var hint = entryHint(q.entry);
          document.getElementById("fb").innerHTML =
            (hint ? explainHtml([{ cls: "why", label: "подсказка", html: esc(hint) }]) : "") +
            "<div class='row' style='margin-top:16px'>" +
            "<button class='btn ghost' id='toBack'>↺ Снова показать слово</button>" +
            "<button class='btn pink' data-grade='0'>Не помню</button>" +
            "<button class='btn violet' data-grade='1'>Почти</button>" +
            "<button class='btn' data-grade='2'>Помню</button>" +
            "</div>";
          var toBack = document.getElementById("toBack");
          if (toBack) toBack.onclick = showFront;
          Array.prototype.forEach.call(document.querySelectorAll("[data-grade]"), function (b) {
            b.onclick = function () { applyGrade(parseInt(b.getAttribute("data-grade"), 10)); };
          });
        }

        // Клик по карточке переворачивает её в обе стороны: слово → перевод → снова слово.
        var swiped = false;
        fc.onclick = function () {
          if (swiped) { swiped = false; return; }
          if (flipped) showFront(); else flip();
        };

        /* Свайп пальцем. На лицевой стороне любое горизонтальное движение переворачивает
           карточку, на обороте → вправо означает «помню», ← — «не помню». Короткий сдвиг
           (меньше 45 px) считается обычным тапом и ничего не отмечает. */
        var swipe = null;
        fc.onpointerdown = function (e) {
          if (e.pointerType === "mouse") return;
          lockHorizontalScroll();
          swipe = { x: e.clientX, y: e.clientY, dx: 0, id: e.pointerId };
          fc.classList.add("dragging");
        };
        fc.onpointermove = function (e) {
          if (!swipe || e.pointerId !== swipe.id) return;
          swipe.dx = e.clientX - swipe.x;
          var dy = Math.abs(e.clientY - swipe.y);
          if (Math.abs(swipe.dx) > dy) {
            lockHorizontalScroll();
            // карточку отклоняем не больше чем на пятую часть её ширины: большой сдвиг
            // на узком экране вылезал за край и тянул вправо всю страницу
            var lim = Math.max(26, Math.min(60, (fc.clientWidth || 300) * 0.18));
            var shift = Math.max(-lim, Math.min(lim, swipe.dx * 0.4));
            fc.style.transform = "translateX(" + shift + "px) rotate(" + (shift / 26) + "deg)";
          }
        };
        function releaseSwipe(dx, byFinger) {
          var active = !!swipe;
          swipe = null;
          fc.classList.remove("dragging");
          fc.style.transform = "";
          lockHorizontalScroll();
          if (!byFinger) return;
          if (!active && Math.abs(dx) < 45) return;
          if (Math.abs(dx) < 45) return;
          swiped = true;
          if (!flipped) { flip(); }
          else if (dx > 0) { applyGrade(2); }
          else { applyGrade(0); }
        }
        fc.onpointerup = function (e) {
          if (!swipe) return;
          releaseSwipe(swipe.dx, e.pointerType !== "mouse");
        };
        fc.onpointercancel = function () {
          swipe = null;
          fc.classList.remove("dragging");
          fc.style.transform = "";
        };

        mount._flip = function () { if (flipped) showFront(); else flip(); };
        mount._grade = applyGrade;
        mount._swipe = function (dx) { releaseSwipe(dx, true); };
        mount._type = null;
        return;
      }
      if (q.type === "choice") {
        var optsHtml = q.options.map(function (o, i) {
          return "<button class='opt' data-i='" + i + "'><b>" + (i + 1) + ".</b> " + (o.html || esc(o.text)) + "</button>";
        }).join("");
        renderShell(
          "<div class='prompt'>" + (q.tag ? "<span class='qtag'>" + esc(q.tag) + "</span>" : "") +
            esc(q.question) + sayBtn(q.ask, "inline") + "</div>" + q.prompt +
          "<div class='opts' id='opts'>" + optsHtml + "</div><div id='fb'></div>"
        );
        if (q.askAuto) autoSay(q.ask);
        mount._flip = null; mount._type = null;
        var buttons = document.querySelectorAll("#opts .opt");
        Array.prototype.forEach.call(buttons, function (b) {
          b.onclick = function () { answerChoice(parseInt(b.getAttribute("data-i"), 10)); };
        });
        function answerChoice(i) {
          var chosen = q.options[i];
          if (chosen._done) return;
          Array.prototype.forEach.call(buttons, function (b) {
            var o = q.options[parseInt(b.getAttribute("data-i"), 10)];
            b.disabled = true;
            if (o.correct) b.classList.add("correct");
            else if (o === chosen) b.classList.add("wrong");
            else b.classList.add("dim");
          });
          var ok = !!chosen.correct;
          gradeAnswer(q.entry, ok);
          if (ok) { right++; streak++; } else { wrong++; mistakes.push(q); streak = 0; }
          answered.push({ key: q.key, ok: ok });
          bestStreak = Math.max(bestStreak, streak);
          JLPT.beep(ok ? "ok" : "no");
          autoSay(q.say);
          var lines = buildExplain(q, q.entry, ok, chosen);
          document.getElementById("fb").innerHTML =
            "<div class='feedback " + (ok ? "ok" : "no") + "'>" + (ok ? "Верно." : "Неверно.") + "</div>" +
            explainHtml(lines) +
            keepCardBtn(q) +
            "<div class='row' style='margin-top:14px'>" + sayBtn(q.say) +
            "<button class='btn' id='next'>Далее →</button></div>";
          wireKeepCard(q);
          var next = document.getElementById("next");
          next.onclick = function () { idx++; renderQuestion(); };
          next.focus();
        }
        mount._answer = answerChoice;
        return;
      }
      if (q.type === "tiles") {
        /* Конструктор предложения: плитки-слова вставляют в верхний ряд, ряд можно
           разобрать обратно, проверка — по порядку плиток. */
        var placed = [];
        var settled = false;
        renderShell(
          "<div class='prompt'>" + (q.tag ? "<span class='qtag'>" + esc(q.tag) + "</span>" : "") +
            esc(q.question) + sayBtn(q.ask, "inline") + "</div>" + q.prompt +
          "<div class='tiles-build'>" +
            "<div class='build-slot' id='slot'></div>" +
            "<div class='tiles' id='tiles'></div>" +
          "</div>" +
          "<div class='row' style='margin-top:14px'>" +
            "<button class='btn violet' id='resay'>🔊 ещё раз</button>" +
            "<button class='btn ghost' id='show-ru'>перевод</button>" +
            "<button class='btn' id='check'>Проверить</button>" +
          "</div><div id='fb'></div>"
        );
        // «Послушайте и соберите» — звук нужен, это условие задания.
        // «Соберите по переводу» — японский сам не звучит: есть кнопка 🔊 и «🔊 ещё раз».
        if (!q.soft) autoSay(q.ask);

        var tilesEl = document.getElementById("tiles");
        var slotEl = document.getElementById("slot");

        function drawSlot() {
          if (!placed.length) {
            slotEl.innerHTML = "<span class='slot-hint'>плитки встанут сюда по порядку</span>";
            return;
          }
          slotEl.innerHTML = placed.map(function (p, i) {
            return "<button class='tile placed' data-p='" + i + "'>" + esc(p.text) + "</button>";
          }).join("");
          Array.prototype.forEach.call(slotEl.querySelectorAll("[data-p]"), function (b) {
            b.onclick = function () {
              if (settled) return;
              placed.splice(parseInt(b.getAttribute("data-p"), 10), 1);
              drawAll();
            };
          });
        }

        function drawTiles() {
          tilesEl.innerHTML = q.tiles.map(function (t) {
            var used = placed.some(function (p) { return p.id === t.id; });
            return "<button class='tile" + (used ? " used" : "") + "' data-t='" + t.id + "'>" +
                   esc(t.text) + "</button>";
          }).join("");
          Array.prototype.forEach.call(tilesEl.querySelectorAll("[data-t]"), function (b) {
            b.onclick = function () {
              if (settled) return;
              var id = b.getAttribute("data-t");
              if (placed.some(function (p) { return p.id === id; })) return;
              var tile = q.tiles.filter(function (t) { return t.id === id; })[0];
              if (tile) placed.push({ id: tile.id, text: tile.text });
              drawAll();
            };
          });
        }
        function drawAll() { drawSlot(); drawTiles(); }
        drawAll();

        function showTranslation() {
          var fb = document.getElementById("fb");
          if (!fb || fb.getAttribute("data-ru") === "1") return;
          fb.setAttribute("data-ru", "1");
          fb.innerHTML = explainHtml([{ cls: "why", label: "перевод предложения",
            html: esc(q.translation) }]) + fb.innerHTML;
        }
        document.getElementById("resay").onclick = function () { JLPT.say(q.say); };
        document.getElementById("show-ru").onclick = showTranslation;

        function checkTiles() {
          if (settled) return;
          if (!placed.length) { showTranslation(); return; }
          settled = true;
          var sequence = placed.map(function (p) { return p.text; });
          var ok = !!q.check(sequence);
          gradeAnswer(q.entry, ok);
          if (ok) { right++; streak++; } else { wrong++; mistakes.push(q); streak = 0; }
          answered.push({ key: q.key, ok: ok });
          bestStreak = Math.max(bestStreak, streak);
          JLPT.beep(ok ? "ok" : "no");
          autoSay(q.say);
          var compare = q.answer.map(function (text, i) {
            var good = sequence[i] === text;
            return "<span class='tile small " + (good ? "ok" : "no") + "'>" + esc(text) + "</span>";
          }).join("");
          var lines = [{ cls: "right", label: "правильное предложение", html: q.expected,
                         say: q.say || q.expected },
                       { cls: "why", label: "перевод", html: esc(q.translation) }];
          if (q.source) lines.push({ cls: "why", label: "из слова", html: esc(q.source) });
          document.getElementById("fb").innerHTML =
            "<div class='feedback " + (ok ? "ok" : "no") + "'>" +
            (ok ? "Верно — порядок слов правильный." : "Порядок слов не совпал.") + "</div>" +
            explainHtml(lines) +
            "<div class='tiles-compare'><span class='count'>проверка по плиткам:</span>" + compare + "</div>" +
            keepCardBtn(q) +
            "<div class='row' style='margin-top:14px'>" + sayBtn(q.say) +
            "<button class='btn' id='next'>Далее →</button></div>";
          wireKeepCard(q);
          Array.prototype.forEach.call(document.querySelectorAll(".tiles-build .tile"), function (b) {
            b.disabled = true;
          });
          document.getElementById("check").disabled = true;
          var next = document.getElementById("next");
          next.onclick = function () { idx++; renderQuestion(); };
          next.focus();
        }
        document.getElementById("check").onclick = checkTiles;

        mount._flip = null; mount._type = null; mount._answer = null;
        mount._tilesSet = function (texts) {
          placed = [];
          var free = q.tiles.slice();
          texts.forEach(function (text) {
            for (var i = 0; i < free.length; i++) {
              if (free[i].text === text) {
                placed.push({ id: free[i].id, text: free[i].text });
                free.splice(i, 1);
                return;
              }
            }
          });
          drawAll();
        };
        mount._tilesCheck = checkTiles;
        return;
      }
      if (q.type === "trace") {
        /* Пропись иероглифа: черточки ведут по очереди пальцем по экрану или мышью.
           Как только палец оторвался, черточка проверяется по эталону KanjiVG и
           тут же становится видно, где прошло мимо. */
        var trace = { at: 0, results: {}, attempts: {}, done: [], live: null, rejected: null, show: false,
                      finished: false, pid: null, part: null, miss: null, partial: null, cont: false, last: null };
        var GRIDN = JLPT.traceMath.grid;

        function traceStatus() {
          var now = q.strokes[trace.at];
          return "<div class='trace-status'>" +
            "<span class='trace-now'>" + (trace.finished ? "иероглиф прописан" :
              "черточка " + (trace.at + 1) + " из " + q.strokes.length) + "</span>" +
            "<span class='trace-shape'>" + esc(now ? now.label : "все черточки проведены") + "</span>" +
            // Живая шкала: сколько эталонной черточки уже проведено. В режиме «по
            // памяти её нет: иначе подсказка превращается в срисовывание по цифрам.
            (traceGuide === "none" ? "" : "<span class='trace-progress' id='trace-progress'></span>") +
            JLPT.traceBar(q, trace) + "</div>";
        }
        var TRACE_LEVEL_HINT = {
          soft: "строгость свободная: важно попасть в черточку",
          strict: "строгость строгая: черточку нужно довести до самого конца",
          hard: "строгость очень строгая: до конца и по самой линии"
        };
        /* Что именно прописываем: перевод и чтения — сам иероглиф человек видит на
           доске, повторять его в карточке незачем, только место съедает. Плюс кнопка чтения. */
        function traceKanjiInfo() {
          var on = (q.on || []).slice(0, 6).join("・");
          var kun = (q.kun || []).slice(0, 6).join("・");
          var meta = [];
          if (on) meta.push("<span>オン: " + esc(on) + "</span>");
          if (kun) meta.push("<span>クン: " + esc(kun) + "</span>");
          return "<div class='trace-kanji'>" +
            "<span class='trace-kanji-body'>" +
              "<span class='trace-kanji-ru'>" + esc(String(q.ru || "").trim()) + "</span>" +
              "<span class='kanji-meta'>" + meta.join("") + "</span>" +
            "</span>" +
            sayBtn(q.ask, "", "Прослушать чтение иероглифа") +
            "</div>";
        }
        /* Пояснение «как вести черточку» длинное и нужно не всегда — свёрнуто в
           маленькую кнопку информации. */
        var traceHelp = false;
        function traceHelpBlock(lvl) {
          var tip = "ведите черточку одним движением: пальцем по экрану или мышью, " +
            "от кружка с номером до конца черточки · " + TRACE_LEVEL_HINT[lvl.key] +
            (lvl.key === "soft" ? "" : ", не дописанный хвост подсветится красным");
          return "<div class='trace-help'>" +
            "<button class='trace-help-btn' id='trace-help' title='как вести черточку' " +
            "aria-expanded=\"" + (traceHelp ? "true" : "false") + "\">i</button>" +
            (traceHelp ? "<div class='trace-foot'>" + tip + "</div>" : "") +
            "</div>";
        }
        function traceShell(finishHtml) {
          var lvl = JLPT.traceMath.levelOf(JLPT.traceStrictnessValue());
          renderShell(
            "<div class='prompt'>" + (q.tag ? "<span class='qtag'>" + esc(q.tag) + "</span>" : "") +
              esc(q.question) + "</div>" +
            traceKanjiInfo() +
            "<div class='trace-wrap'>" + JLPT.traceBoard(q, trace, traceGuide) +
            traceStatus() +
            traceHelpBlock(lvl) +
            (finishHtml || "<div class='row trace-actions'>" +
              "<button class='btn ghost' id='trace-redo'>↺ стереть</button>" +
              (trace.canContinue ? "<button class='btn violet' id='trace-cont'>➜ довести черточку до конца</button>" : "") +
              "<button class='btn ghost' id='trace-show'>покажи, как надо</button>" +
              "<button class='btn ghost' id='trace-skip'>пропустить черточку</button></div>") +
            "</div><div id='fb'></div>"
          );
        }
        function tracePaint() {
          traceShell();
          traceWireBoard();
          var redo = document.getElementById("trace-redo");
          if (redo) redo.onclick = function () {
            trace.rejected = null; trace.live = null; trace.part = null; trace.miss = null;
            trace.partial = null; trace.canContinue = false; trace.cont = false;
            tracePaint();
          };
          var cont = document.getElementById("trace-cont");
          if (cont) cont.onclick = function () {
            // Доводка той же черточки: рисунок не стирается, палец продолжает с того места,
            // где остановился, а не начатая заново черточка.
            if (!trace.partial || !trace.partial.length) return;
            trace.cont = true;
            trace.canContinue = false;
            trace.live = trace.partial.slice();
            trace.frac = traceGuide === "none" ? 0
              : JLPT.traceMath.progressOf(q.strokes[trace.at], trace.live).frac;
            trace.rejected = null; trace.miss = null; trace.show = false;
            tracePaint();
            var fb = document.getElementById("fb");
            if (fb) fb.innerHTML = explainHtml([{ cls: "why", html:
              "доводите эту же черточку: поставьте палец там, где остановились, и ведите её до конца" }]);
          };
          var showBtn = document.getElementById("trace-show");
          if (showBtn) showBtn.onclick = function () { trace.show = true; tracePaint(); };
          var skip = document.getElementById("trace-skip");
          if (skip) skip.onclick = traceSkip;
          var help = document.getElementById("trace-help");
          if (help) help.onclick = function () { traceHelp = !traceHelp; tracePaint(); };
          traceLive();
        }
        function traceLive() {
          var path = document.getElementById("trace-live");
          if (path && path.setAttribute) path.setAttribute("d", JLPT.traceMath.dFromPoints(trace.live || []));
          var part = document.getElementById("trace-part");
          if (part && part.setAttribute) part.setAttribute("d", JLPT.traceMath.dFromPoints(trace.part || []));
          // Сектор текущей черточки в линии-счётчике заполняется за тем же пальцем.
          // Пока палец не опустился, сектор не трогаем: в разметке он уже стоит либо
          // пустым, либо на пройденную долю отвергнутой черточки.
          var seg = document.getElementById("trace-seg-now");
          if (seg && seg.style && trace.live) {
            seg.style.width = Math.max(0, Math.min(100, Math.round((trace.frac || 0) * 100))) + "%";
          }
        }
        /* Точки экрана → единицы сетки иероглифа (viewBox 109×109). Поле квадратное,
           но если браузер оставил поля по бокам — учитываем их, иначе палец «мажет». */
        function tracePoint(boardEl, e) {
          var rect = typeof boardEl.getBoundingClientRect === "function" ? boardEl.getBoundingClientRect() : null;
          var w = rect && rect.width ? rect.width : 300;
          var h = rect && rect.height ? rect.height : 300;
          var left = rect ? rect.left : 0;
          var top = rect ? rect.top : 0;
          var scale = Math.min(w, h) / GRIDN;
          if (!scale) scale = 1;
          var ox = (w - GRIDN * scale) / 2, oy = (h - GRIDN * scale) / 2;
          return [((e.clientX || 0) - left - ox) / scale, ((e.clientY || 0) - top - oy) / scale];
        }
        function traceBegin(boardEl, e) {
          if (trace.finished) return;
          if (trace.cont && trace.live && trace.live.length) {
            // Доводка: продолжаем начатую черточку, а не рисуем новую.
            trace.live = trace.live.concat([tracePoint(boardEl, e)]);
            if (traceGuide !== "none") {
              trace.frac = JLPT.traceMath.progressOf(q.strokes[trace.at], trace.live).frac;
            }
          } else {
            trace.live = [tracePoint(boardEl, e)];
            trace.part = null;
            trace.frac = 0;
          }
          trace.cont = false;
          trace.rejected = null;
          trace.miss = null;
          trace.canContinue = false;
          trace.show = false;
          traceLive();
          if (e && typeof e.preventDefault === "function") e.preventDefault();
        }
        function traceMove(boardEl, e) {
          if (!trace.live || trace.finished) return;
          var p = tracePoint(boardEl, e);
          var last = trace.live[trace.live.length - 1];
          if (Math.abs(last[0] - p[0]) + Math.abs(last[1] - p[1]) < 0.8) return;
          trace.live.push(p);
          if (traceGuide !== "none") {
            // Пока палец идёт, показываем пройденную часть эталона и сколько осталось.
            var prog = JLPT.traceMath.progressOf(q.strokes[trace.at], trace.live);
            trace.part = prog.part;
            trace.frac = prog.frac;          // живая заполка сектора текущей черточки
            var label = document.getElementById("trace-progress");
            // innerHTML, а не textContent: так надпись обновляется и в том мини-DOM,
            // который используют некоторые автотесты (у него textContent только читают).
            if (label) label.innerHTML = "проведено " + Math.round(prog.frac * 100) + "%";
          }
          traceLive();
          if (e && typeof e.preventDefault === "function") e.preventDefault();
        }
        function traceEnd() {
          if (!trace.live || trace.finished) return;
          var points = trace.live;
          trace.live = null;
          traceSubmit(points);
        }
        function traceWireBoard() {
          var boardEl = document.getElementById("trace-board");
          if (!boardEl) return;
          var pointerOk = typeof window !== "undefined" && window.PointerEvent;
          if (pointerOk) {
            boardEl.onpointerdown = function (e) {
              if (trace.pid !== null && e.pointerId !== trace.pid) return;
              trace.pid = e.pointerId === undefined ? 1 : e.pointerId;
              traceBegin(boardEl, e);
            };
            boardEl.onpointermove = function (e) {
              if (trace.pid !== null && e.pointerId !== undefined && e.pointerId !== trace.pid) return;
              traceMove(boardEl, e);
            };
            boardEl.onpointerup = function () { trace.pid = null; traceEnd(); };
            boardEl.onpointercancel = function () { trace.pid = null; trace.live = null; traceLive(); };
            return;
          }
          // Старый WebView без Pointer Events: мышь и касание отдельно.
          var touch = null;
          function coords(ev) { return ev.touches && ev.touches[0] ? ev.touches[0] : ev; }
          boardEl.onmousedown = function (e) { traceBegin(boardEl, e); };
          boardEl.onmousemove = function (e) { if (trace.live) traceMove(boardEl, e); };
          boardEl.onmouseup = function () { traceEnd(); };
          boardEl.onmouseout = function () { if (trace.live) traceEnd(); };
          boardEl.ontouchstart = function (e) { touch = true; traceBegin(boardEl, coords(e)); };
          boardEl.ontouchmove = function (e) { if (touch) traceMove(boardEl, coords(e)); };
          boardEl.ontouchend = function () { touch = null; traceEnd(); };
          boardEl.ontouchcancel = function () { touch = null; trace.live = null; traceLive(); };
        }
        function traceRecord(index, res) {
          trace.attempts[index] = (trace.attempts[index] || 0) + 1;
          var prev = trace.results[index];
          var better = !prev || (res.ok && (!prev.ok || res.score > prev.score));
          if (better) {
            trace.results[index] = { i: index, ok: res.ok, score: res.score, unfinished: !!res.unfinished, reach: res.reach || 0 };
          }
          trace.done = [];
          for (var i = 0; i < q.strokes.length; i++) if (trace.results[i]) trace.done.push(trace.results[i]);
        }
        // Сброс прописи: тот же объект состояния, чтобы автотест и кнопки видели актуальное.
        function traceReset() {
          trace.at = 0; trace.results = {}; trace.attempts = {}; trace.done = [];
          trace.live = null; trace.rejected = null; trace.show = false;
          trace.finished = false; trace.pid = null;
          trace.part = null; trace.miss = null; trace.partial = null; trace.cont = false; trace.canContinue = false;
        }
        // Всё, что относится к текущей черточке: после перехода к следующей не должно
        // оставаться ни подсветки хвоста, ни начатого рисунка.
        function traceClearStroke() {
          trace.live = null; trace.rejected = null; trace.part = null; trace.miss = null;
          trace.partial = null; trace.cont = false; trace.canContinue = false; trace.show = false;
        }
        function traceSkip() {
          if (trace.finished) return;
          traceRecord(trace.at, { ok: false, score: 0, why: [] });
          traceClearStroke();
          trace.at++;
          if (trace.at >= q.strokes.length) return traceSummary();
          tracePaint();
          var fb = document.getElementById("fb");
          if (fb) fb.innerHTML = explainHtml([{ cls: "why", html: "черточка пропущена — её нужно будет повторить" }]);
        }
        function traceSubmit(points) {
          var ref = q.strokes[trace.at];
          var res = JLPT.traceMath.scoreStroke(ref, points, trace.at, JLPT.traceStrictnessValue());
          traceRecord(trace.at, res);
          trace.last = res;
          trace.rejected = res.ok ? null : points;
          trace.part = null;
          trace.miss = res.ok ? null : { head: res.missHead || "", tail: res.missTail || "" };
          // Если черточка просто не доведена, даём возможность дописать её с того же
          // места, а не начинать заново с кружка с номером.
          trace.partial = (!res.ok && res.unfinished && !res.reverse) ? points.slice() : null;
          trace.canContinue = !!trace.partial;
          var label = document.getElementById("trace-progress");
          if (label) label.innerHTML = "";
          if (res.ok) {
            JLPT.beep("ok");
            trace.at++;
            traceClearStroke();
            if (trace.at >= q.strokes.length) return traceSummary();
            tracePaint();
            var fb = document.getElementById("fb");
            if (fb) fb.innerHTML = explainHtml([{ cls: "right", label: "черточка " + trace.at,
              html: "верно, точность " + res.score + "% · ведено до конца · " + esc(ref.label) }]);
            return;
          }
          JLPT.beep("no");
          tracePaint();
          var fb2 = document.getElementById("fb");
          var detail = "совпадение " + res.coverage + "% · доведено до " + res.reach + "% черточки" +
                       (res.begin < 100 ? " · начато с " + (100 - res.begin) + "% её длины" : "");
          if (fb2) fb2.innerHTML =
            "<div class='feedback no'>Не засчитано (" + res.score + "%, " + detail + ").</div>" +
            explainHtml(res.why.map(function (w, i) {
              return { cls: i ? "why" : "main", html: esc(w) };
            }));
        }
        function traceSummary() {
          trace.finished = true;
          var total = q.strokes.length, accepted = 0, firstTry = 0, sumScore = 0, notFinished = 0, skipped = 0;
          for (var i = 0; i < total; i++) {
            var r = trace.results[i];
            if (r && r.ok) {
              accepted++; sumScore += r.score;
              if (trace.attempts[i] === 1) firstTry++;
            } else if (r && r.unfinished) notFinished++;
            else skipped++;
          }
          var avg = accepted ? Math.round(sumScore / accepted) : 0;
          // Иероглиф считается прописанным, если все черточки приняты и большинство
          // вышло с первой попытки: иначе это уже срисовывание по подсказке.
          var ok = accepted === total && firstTry >= Math.ceil(total * 0.7);
          gradeAnswer(q.entry, ok);
          if (ok) { right++; streak++; } else { wrong++; mistakes.push(q); streak = 0; }
          answered.push({ key: q.key, ok: ok });
          bestStreak = Math.max(bestStreak, streak);
          JLPT.beep(ok ? "ok" : "no");
          autoSay(q.say);
          var lvl = JLPT.traceMath.levelOf(JLPT.traceStrictnessValue());
          var lines = buildExplain(q, q.entry, ok).concat([{
            cls: "why", label: "пропись",
            html: "принято " + accepted + " из " + total + " черточек · с первой попытки " + firstTry +
                  " · средняя точность " + avg + "%" +
                  (notFinished ? " · не доведено до конца: " + notFinished : "") +
                  (skipped ? " · пропущено: " + skipped : "") +
                  " · строгость: " + lvl.name + " (меняется в настройках тренировки)"
          }]);
          traceShell(
            "<div id='fb'>" +
              "<div class='feedback " + (ok ? "ok" : "no") + "'>" +
              (ok ? "Иероглиф прописан правильно." : "Пропись не засчитана целиком.") + "</div>" +
              explainHtml([{ cls: "right", label: "правильный ответ", html: q.expected }].concat(lines)) +
              keepCardBtn(q) +
              "<div class='row' style='margin-top:14px'>" + sayBtn(q.say) +
              "<button class='btn violet' id='trace-again'>✍️ ещё раз этот иероглиф</button>" +
              "<button class='btn' id='next'>Далее →</button></div></div>"
          );
          wireKeepCard(q);
          var again = document.getElementById("trace-again");
          if (again) again.onclick = function () { traceReset(); tracePaint(); };
          var next = document.getElementById("next");
          if (next) { next.onclick = function () { idx++; renderQuestion(); }; next.focus && next.focus(); }
          mount._traceAgain = function () { if (again) again.onclick(); };
          mount._traceNext = function () { if (next) next.onclick(); };
        }

        tracePaint();
        mount._flip = null; mount._type = null; mount._answer = null;
        mount._traceStroke = function (points) { traceSubmit(points); };
        mount._traceSkip = traceSkip;
    mount._traceLive = traceLive;
        mount._traceRestart = function () { traceReset(); tracePaint(); };
        mount._traceContinue = function () {
          var cont = document.getElementById("trace-cont");
          if (cont && cont.onclick) cont.onclick();
        };
        mount._traceState = trace;
        mount._traceQuestion = q;
        return;
      }
      // typed answer
      renderShell(
        "<div class='prompt'>" + (q.tag ? "<span class='qtag'>" + esc(q.tag) + "</span>" : "") +
          esc(q.question) + sayBtn(q.ask, "inline") + "</div>" + q.prompt +
        "<div class='row' style='margin-top:18px'>" +
          "<input class='input' id='ans' autocomplete='off' autocapitalize='off' autocorrect='off'" +
          " spellcheck='false' lang='ja' placeholder='ваш ответ' style='flex:1;min-width:220px'>" +
          "<button class='btn' id='check'>Проверить</button>" +
        "</div><div id='fb'></div>"
      );
      var input = document.getElementById("ans");
      input.focus();
      var checked = false;
      function checkType() {
        if (checked) return;
        var value = input.value;
        if (!value.trim()) { input.focus(); return; }
        checked = true;
        var ok = !!q.check(value);
        gradeAnswer(q.entry, ok);
        if (ok) { right++; streak++; } else { wrong++; mistakes.push(q); streak = 0; }
        answered.push({ key: q.key, ok: ok });
        bestStreak = Math.max(bestStreak, streak);
        JLPT.beep(ok ? "ok" : "no");
        autoSay(q.say);
        input.disabled = true;
        document.getElementById("check").disabled = true;
        var lines = buildExplain(q, q.entry, ok);
        document.getElementById("fb").innerHTML =
          "<div class='feedback " + (ok ? "ok" : "no") + "'>" +
          (ok ? "Верно." : "Неверно.") + "</div>" +
          explainHtml([{ cls: "right", label: "правильный ответ", html: q.expected }].concat(lines)) +
          keepCardBtn(q) +
          "<div class='row' style='margin-top:14px'>" + sayBtn(q.say) +
          "<button class='btn' id='next'>Далее →</button></div>";
        wireKeepCard(q);
        var next = document.getElementById("next");
        next.onclick = function () { idx++; renderQuestion(); };
        next.focus();
      }
      document.getElementById("check").onclick = checkType;
      input.onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); checkType(); } };
      mount._flip = null; mount._type = input;
    }

    function finish() {
      var done = right + wrong;
      var accuracy = done ? Math.round((right / done) * 100) : 0;
      var seconds = Math.max(1, Math.round((Date.now() - started) / 1000));
      JLPT.logSession({
        at: Date.now(), scope: cfg.scope, mode: cfg.mode, level: cfg.level || "N5+N4",
        test: !!isTest, asked: done, right: right, wrong: wrong,
        accuracy: accuracy, seconds: seconds, bestStreak: bestStreak
      });
      var verdict = "";
      if (isTest && done) {
        // Порог прохождения для JLPT N5/N4 — около 60–75% правильных ответов.
        verdict = accuracy >= 80 ? "Отличный результат — материал этого уровня вы держите." :
          accuracy >= 60 ? "Уровень проходной. Закрепите ошибки ниже, и будет уверенно." :
            "Пока рано: сначала потренируйте этот материал в карточках, потом вернитесь к тесту.";
        verdict = "<div class='feedback " + (accuracy >= 60 ? "ok" : "no") + "' style='margin-top:14px'>" +
          esc(verdict) + "</div>";
      }
      // Список ошибок: то же пояснение, что было после неверного ответа — перевод,
      // подсказка по слову и пример. Кнопка под каждой строкой возвращает иероглиф
      // или слово, с которого начинался вопрос.
      var wrongHtml = mistakes.slice(0, 12).map(function (q, n) {
        var lines = buildExplain(q, q.entry, false);
        var front = flashcardFront(q);
        return "<div class='example mistake' data-keeprow='" + n + "'>" +
          (front ? "<div class='ja keep-front' data-keep='" + n + "'>" + front + "</div>" : "") +
          explainHtml(lines) +
          (q.tag ? "<div class='ru'>" + esc(q.tag) + "</div>" : "") +
          (front ? "<button class='btn ghost mini' data-show='" + n + "'>↺ показать иероглиф или слово</button>" : "") +
          "</div>";
      }).join("");
      mount.innerHTML =
        "<div class='session'>" +
          "<div class='prompt'>" + (isTest ? "Тест завершён" : "Тренировка завершена") + " · " +
            esc(mode ? mode.title : cfg.mode) + "</div>" +
          "<div class='big'>" + accuracy + "%</div>" +
          "<div class='session-stats' style='margin-top:12px'>" +
            "<span class='pill'>ответов " + done + "</span>" +
            "<span class='pill'>верных " + right + "</span>" +
            "<span class='pill'>ошибочных " + wrong + "</span>" +
            "<span class='pill'>лучшая серия " + bestStreak + "</span>" +
            "<span class='pill'>" + seconds + " с</span>" +
          "</div>" + verdict +
          (mistakes.length
            ? "<h3 style='margin-top:20px'>Ошибочные моменты</h3>" + wrongHtml +
              "<div class='row' style='margin-top:16px'><button class='btn pink' id='redo'>Потренировать ошибки</button></div>"
            : "<div class='feedback ok' style='margin-top:16px'>Ни одной ошибки — отлично! すごい！</div>") +
          "<div class='row' style='margin-top:14px'>" +
            "<button class='btn violet' id='again'>Ещё раунд</button>" +
            "<a class='btn ghost' href='#/train'>Выбрать другой режим</a>" +
          "</div>" +
        "</div>";
      var redo = document.getElementById("redo");
      if (redo) {
        redo.onclick = function () {
          JLPT.train({
            scope: cfg.scope, scopeLabel: cfg.scopeLabel, mode: cfg.mode, level: cfg.level,
            test: false, pool: pool,
            queue: queue.filter(function (e) { return mistakes.some(function (q) { return q.key === e.key; }); }),
            keys: mistakes.map(function (q) { return q.key; }),
            start: function (m) { cfg.start(m); }
          }, mount);
        };
      }
      var again = document.getElementById("again");
      if (again) again.onclick = function () { cfg.start(mount); };
      stickToTop(mount);

      // «Показать иероглиф или слово» в списке ошибок: прячет и возвращает строку.
      Array.prototype.forEach.call(document.querySelectorAll("[data-show]"), function (b) {
        var n = b.getAttribute("data-show");
        var row = document.querySelector(".mistake[data-keeprow='" + n + "']") || b.parentNode;
        b.onclick = function () {
          var front = row.querySelector(".keep-front");
          if (!front) return;
          var hidden = front.style.display === "none";
          front.style.display = hidden ? "" : "none";
          b.textContent = hidden ? "↺ спрятать иероглиф или слово" : "↺ показать иероглиф или слово";
        };
      });
      if (cfg.onFinish) {
        // planned/reached: дошёл ли заход до конца набора («Путешествие» засчитывает
        // только полный заход, прерванный «Завершить» не даёт процента).
        cfg.onFinish({ asked: done, right: right, wrong: wrong, accuracy: accuracy,
                       seconds: seconds, planned: queue.length, reached: idx });
      }
      mount._flip = null; mount._type = null; mount._answer = null;
    }

    document.onkeydown = function (e) {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === " " && mount._flip) { e.preventDefault(); mount._flip(); }
      if ((e.key === "Enter") && document.getElementById("next")) { e.preventDefault(); document.getElementById("next").click(); }
      if (/^[1-9]$/.test(e.key) && mount._answer) {
        var i = parseInt(e.key, 10) - 1;
        var btns = document.querySelectorAll("#opts .opt");
        if (btns[i]) btns[i].click();
      }
    };

    renderQuestion();
    if (isTest) setInterval(tickClock, 1000);
  }

  // Подсказки и русские названия тем загружаются до начала сессии: пояснение после
  // ответа строится из них. Если чанк недоступен — тренировка работает без подсказок.
  // Для кандзи сразу грузится и порядок черточек (режим «Пропись иероглифа»).
  JLPT.train = function (cfg, mount) {
    var loads = [Promise.resolve(JLPT.hints ? JLPT.hints() : null)];
    if (cfg.scope === "kanji" && JLPT.strokes) loads.push(JLPT.strokes());
    Promise.all(loads).then(function (parts) {
      var hintsData = parts[0];
      if (hintsData && hintsData.pos) hintsPos = hintsData.pos;
      startSession(cfg, mount);
    });
  };
})();
