(function () {
  'use strict';

  var KEY = 'qbe_state_v2';
  var app = document.getElementById('app');
  var ui = { route: 'home', level: 1, unit: null, lesson: null, conv: null, quiz: null, game: null };
  var deferredPrompt = null;

  /* ---------------- i18n ---------------- */
  var STR = {
    ar: {
      app: 'قولها بالإنجليزي', tag: 'اتعلم إنجليزي في دقايق',
      streak: 'يوم متتالي', stars: 'نجمة', install: 'ثبّت التطبيق على الشاشة',
      levels: 'المستويات', always: 'دايم متاح', progress: 'تقدمك',
      wordsInApp: 'كلمة في التطبيق', hint: 'كل وحدة فيها اختبار قصير. خلص أي مستوى واجمع نجمة، والمستوى اللي بعده بيفتح.',
      word: 'كلمة', of: 'من', tap: 'دوس على 🔊 تسمع النطق.', startQuiz: 'ابدأ الاختبار',
      question: 'سؤال', questionOf: 'من', whatMeans: 'إيه معناها بالعربي؟', chooseHeard: 'اختار الكلمة اللي سمعتها',
      listen: 'اسمع الكلمة', next: 'التالي', done: 'خلصت', exit: 'خروج', tryAgain: 'جرّب تاني',
      backToWords: 'رجوع للكلمات', wellDone: 'برافو عليك!', soClose: 'قربت خالص',
      correctIn: 'صح في', nextUnlocked: 'المستوى اللي بعده اتفتح 🎉', tryAgainHint: 'جرّب تاني، بسيطة.',
      playAgain: 'العب تاني', back: 'رجوع', best: 'أحسن نتيجة عندك', correct: 'صح',
      home: 'الرئيسية', words: 'المفردات', game: 'لعبة', allWords: 'كل المفردات', grammar: 'قواعد', lessons: 'دروس', convs: 'محادثات', switchLang: 'English', theme: 'الوضع الليلي', noVoice: 'جهازك مفيهوش صوت إنجليزي، فزرار النطق 🔊 مش هيشتغّل. تقدر تنزّل حزمة صوت إنجليزي من إعدادات اللغة في جهازك.'
    },
    en: {
      app: 'Say it in English', tag: 'Learn English in minutes',
      streak: 'day streak', stars: 'stars', install: 'Install the app',
      levels: 'Levels', always: 'Always available', progress: 'Your progress',
      wordsInApp: 'words in the app', hint: 'Each unit has a short quiz. Finish a level to unlock the next one.',
      word: 'words', of: 'of', tap: 'Tap 🔊 to hear it.', startQuiz: 'Start the quiz',
      question: 'Question', questionOf: 'of', whatMeans: 'What does it mean in Arabic?', chooseHeard: 'Choose the word you heard',
      listen: 'Listen', next: 'Next', done: 'Done', exit: 'Exit', tryAgain: 'Try again',
      backToWords: 'Back to words', wellDone: 'Well done!', soClose: 'So close',
      correctIn: 'correct in', nextUnlocked: 'Next level unlocked 🎉', tryAgainHint: 'Try again, you can do it.',
      playAgain: 'Play again', back: 'Back', best: 'Your best score', correct: 'correct',
      home: 'Home', words: 'Vocabulary', game: 'Game', allWords: 'All vocabulary', grammar: 'Grammar', lessons: 'lessons', convs: 'Conversations', switchLang: 'عربي', theme: 'Dark mode', noVoice: 'Your device has no English voice, so the 🔊 button can’t speak. Add an English voice in your device language settings.'
    }
  };
  var LANG = 'ar';
  function T(k) { return (STR[LANG] && STR[LANG][k]) || (STR.ar[k] || k); }
  function tt(o, base) { return LANG === 'en' ? (o[base + '_en'] || o[base]) : o[base]; }
  function applyDir() {
    document.documentElement.lang = LANG;
    document.documentElement.dir = LANG === 'en' ? 'ltr' : 'rtl';
    document.body.dir = LANG === 'en' ? 'ltr' : 'rtl';
  }

  function isDark() { return document.documentElement.classList.contains('dark'); }
  function applyTheme() {
    var d = (S && S.theme === 'dark');
    document.documentElement.classList.toggle('dark', d);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', d ? '#0F1622' : '#0E7C86');
  }

  /* ---------------- helpers ---------------- */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function daysBetween(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function starRow(n) { var out = ''; for (var i = 0; i < 3; i++) out += i < n ? '★' : '☆'; return out; }
  function initial(w) { var m = String(w).match(/[A-Za-z]/); return m ? m[0].toUpperCase() : '•'; }
  function arrow() { return LANG === 'en' ? '‹' : '›'; }

  /* ---------------- data helpers ---------------- */
  function allUnits() {
    var out = [];
    LEVELS.forEach(function (l) { l.units.forEach(function (u) { out.push({ unit: u, level: l }); }); });
    return out;
  }
  function unitById(id) {
    var found = null;
    LEVELS.forEach(function (l) { l.units.forEach(function (u) { if (u.id === id) found = { unit: u, level: l }; }); });
    if (!found) SECTIONS.forEach(function (s) { if (s.id === id) found = { unit: s, level: null }; });
    return found;
  }
  function levelWords(l) { var n = 0; l.units.forEach(function (u) { n += u.words.length; }); return n; }
  function sectionWords() { var n = 0; SECTIONS.forEach(function (s) { n += s.words.length; }); return n; }
  function totalWords() { var n = 0; LEVELS.forEach(function (l) { n += levelWords(l); }); return n + sectionWords(); }

  /* ---------------- state ---------------- */
  var S;
  function persist(s) { S = s || S; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!s || typeof s !== 'object') s = { streak: 0, lastDay: '', stars: {}, best: 0 };
    if (!s.stars || typeof s.stars !== 'object') s.stars = {};
    if (typeof s.best !== 'number') s.best = 0;
    if (s.lang !== 'en' && s.lang !== 'ar') s.lang = 'ar';
    if (s.theme !== 'dark' && s.theme !== 'light') s.theme = 'light';
    var t = dayKey();
    if (s.lastDay !== t) {
      if (!s.lastDay) s.streak = 1;
      else {
        var d = daysBetween(s.lastDay, t);
        if (d === 1) s.streak = (s.streak || 0) + 1;
        else if (d > 1) s.streak = 1;
      }
      s.lastDay = t;
    }
    if (!s.streak) s.streak = 1;
    persist(s);
    return s;
  }
  function starsFor(id) { return S.stars[id] || 0; }
  function totalStars() { var t = 0; for (var k in S.stars) t += S.stars[k] || 0; return t; }
  function levelStars(l) { var n = 0; l.units.forEach(function (u) { n += starsFor(u.id); }); return n; }
  function unitsDone(l) { var n = 0; l.units.forEach(function (u) { if (starsFor(u.id) >= 1) n++; }); return n; }
  function levelUnlocked(i) {
    if (i === 0) return true;
    return levelStars(LEVELS[i - 1]) >= 1;
  }

  /* ---------------- audio ---------------- */
  var voice = null;
  var ttsState = window.speechSynthesis ? 'unknown' : 'none';
  function pickVoice() {
    try {
      var vs = window.speechSynthesis ? (speechSynthesis.getVoices() || []) : [];
      voice = null;
      for (var i = 0; i < vs.length; i++) { if (/en[-_]US/i.test(vs[i].lang)) { voice = vs[i]; break; } }
      if (!voice) for (var j = 0; j < vs.length; j++) { if (/^en/i.test(vs[j].lang)) { voice = vs[j]; break; } }
      if (vs.length) {
        var ns = voice ? 'ok' : 'none';
        if (ns !== ttsState) { ttsState = ns; if (typeof S !== 'undefined' && S && (ui.route === 'unit' || ui.route === 'home')) render(); }
      }
    } catch (e) {}
  }
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
  function ttsNote() { return ttsState === 'none' ? '<p class="ttsnote">🔇 ' + esc(T('noVoice')) + '</p>' : ''; }
  function say(text) {
    if (!window.speechSynthesis || !text) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 0.85;
      if (voice) u.voice = voice;
      speechSynthesis.speak(u);
    } catch (e) {}
  }

  /* ---------------- icons ---------------- */
  var I = {
    flame: '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path fill="#F2793C" d="M12 22c-4.4 0-7-2.9-7-6.6 0-2.6 1.4-4.6 2.8-6.1.5-.5 1-.9 1.4-1.4.5 1.3 1.1 2 1.9 2 .9 0 1.4-.9 1.5-2.4.1-1.6-.1-3.2-.1-4.5 2.9 2.6 6.5 6.3 6.5 12.4C19 19.1 16.4 22 12 22z"/></svg>',
    lock: '<svg class="lockico" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10.5" width="14" height="9.5" rx="2.6" fill="currentColor"/><path d="M8.6 10.5V8a3.4 3.4 0 0 1 6.8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>',
    speak: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 9.4h3.3L12 5.5v13L7.3 14.6H4z"/><path d="M15.4 9.2a3.8 3.8 0 0 1 0 5.6M18 6.6a7.4 7.4 0 0 1 0 10.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
  };

  /* ---------------- quizzes ---------------- */
  function buildQuiz(unit) {
    var pool = shuffle(unit.words.slice());
    var n = Math.min(6, Math.max(4, Math.round(unit.words.length / 8)));
    var qs = [];
    for (var i = 0; i < n; i++) {
      var w = pool[i % pool.length];
      var listen = i % 3 === 2;
      var others = unit.words.filter(function (x) { return x.en !== w.en && x.ar !== w.ar; });
      shuffle(others);
      var opts = others.slice(0, 3).map(function (x) { return listen ? { label: x.en, ltr: true, ok: false } : { label: x.ar, ok: false }; });
      opts.push(listen ? { label: w.en, ltr: true, ok: true } : { label: w.ar, ok: true });
      qs.push({ mode: listen ? 'listen' : 'meaning', word: w, options: shuffle(opts) });
    }
    return qs;
  }
  function buildGame() {
    var all = [];
    LEVELS.forEach(function (l) { l.units.forEach(function (u) { u.words.forEach(function (w) { all.push(w); }); }); });
    SECTIONS.forEach(function (s) { s.words.forEach(function (w) { all.push(w); }); });
    shuffle(all);
    var qs = [];
    for (var i = 0; i < 8; i++) {
      var w = all[i % all.length];
      var others = all.filter(function (x) { return x.en !== w.en; });
      shuffle(others);
      var opts = others.slice(0, 3).map(function (x) { return { label: x.en, ltr: true, ok: false }; });
      opts.push({ label: w.en, ltr: true, ok: true });
      qs.push({ word: w, options: shuffle(opts) });
    }
    return qs;
  }

  /* ---------------- views ---------------- */
  function header() {
    return '<header class="top">' +
      '<div class="brand">' +
        '<span class="mark">' + (LANG === 'en' ? 'Q' : 'ق') + '</span>' +
        '<div><h1>' + esc(T('app')) + '</h1><p>' + esc(T('tag')) + '</p></div>' +
      '</div>' +
      '<div class="stats">' +
        '<button class="themebtn" data-action="theme" aria-label="' + esc(T('theme')) + '" title="' + esc(T('theme')) + '">' + (isDark() ? '☀️' : '🌙') + '</button>' +
        '<button class="langbtn" data-action="lang">' + esc(T('switchLang')) + '</button>' +
        '<div class="pill">' + I.flame + '<b>' + S.streak + '</b><small>' + esc(T('streak')) + '</small></div>' +
        '<div class="pill"><span class="ico starico">★</span><b>' + totalStars() + '</b><small>' + esc(T('stars')) + '</small></div>' +
      '</div>' +
    '</header>';
  }

  function viewHome() {
    var path = LEVELS.map(function (l, i) {
      var unlocked = levelUnlocked(i);
      var st = levelStars(l);
      return '' +
        '<button class="lvl' + (unlocked ? '' : ' locked') + (st > 0 ? ' done' : '') + '" data-action="openlevel" data-level="' + l.id + '"' + (unlocked ? '' : ' disabled') + '>' +
          '<span class="num">' + (unlocked ? l.id : I.lock) + '</span>' +
          '<span class="lvtxt"><b>' + esc(tt(l, 'title')) + '</b><small>' + (tt(l, 'sub') ? esc(tt(l, 'sub')) + ' · ' : '') + levelWords(l) + ' ' + esc(T('word')) + '</small></span>' +
          '<span class="stars">' + (st > 0 ? st + '★' : '☆☆☆') + '</span>' +
        '</button>';
    }).join('<span class="link"></span>');

    var secs = SECTIONS.map(function (s) {
      return '<button class="lvl sec" data-action="openunit" data-unit="' + s.id + '">' +
        '<span class="num">★</span>' +
        '<span class="lvtxt"><b>' + esc(tt(s, 'title')) + '</b><small>' + esc(tt(s, 'sub')) + ' · ' + s.words.length + ' ' + esc(T('word')) + '</small></span>' +
        '<span class="stars">' + (starsFor(s.id) > 0 ? starsFor(s.id) + '★' : '') + '</span>' +
      '</button>';
    }).join('');

    return header() +
      '<main>' +
        (deferredPrompt ? '<button class="install" data-action="install">' + esc(T('install')) + '</button>' : '') +
        '<h2 class="sec">' + esc(T('levels')) + '</h2>' +
        '<div class="path">' + path + '</div>' +
        '<h2 class="sec">' + esc(T('always')) + '</h2>' +
        '<div class="path">' + secs + '</div>' +
        (CONVERSATIONS.length ? '<h2 class="sec">' + esc(T('convs')) + '</h2>' +
        '<div class="path"><button class="lvl sec" data-action="convs">' +
          '<span class="num">💬</span>' +
          '<span class="lvtxt"><b>' + esc(T('convs')) + '</b><small>' + CONVERSATIONS.length + ' ' + esc(T('lessons')) + '</small></span>' +
          '<span class="stars">' + arrow() + '</span></button></div>' : '') +
        '<h2 class="sec">' + esc(T('grammar')) + '</h2>' +
        '<div class="path"><button class="lvl sec" data-action="grammar">' +
          '<span class="num">✎</span>' +
          '<span class="lvtxt"><b>' + esc(T('grammar')) + '</b><small>' + GRAMMAR.length + ' ' + esc(T('lessons')) + '</small></span>' +
          '<span class="stars">' + arrow() + '</span></button></div>' +
        '<div class="prog-card"><div class="prog-top"><span>' + esc(T('progress')) + '</span><b>' + totalWords() + ' ' + esc(T('wordsInApp')) + '</b></div>' +
        '<div class="prog"><i style="width:' + Math.min(100, Math.round((totalStars() / ((allUnits().length + SECTIONS.length) * 3)) * 100)) + '%"></i></div></div>' +
        '<p class="hint">' + esc(T('hint')) + '</p>' +
      '</main>';
  }

  function viewLevel() {
    var l = null;
    LEVELS.forEach(function (x) { if (x.id === ui.level) l = x; });
    if (!l) { ui.route = 'home'; return viewHome(); }
    var rows = l.units.map(function (u, i) {
      var st = starsFor(u.id);
      return '<button class="lvl unit' + (st > 0 ? ' done' : '') + '" data-action="openunit" data-unit="' + u.id + '">' +
        '<span class="num">' + (i + 1) + '</span>' +
        '<span class="lvtxt"><b>' + esc(tt(u, 'title')) + '</b><small>' + esc(tt(u, 'sub')) + ' · ' + u.words.length + ' ' + esc(T('word')) + '</small></span>' +
        '<span class="stars">' + starRow(st) + '</span>' +
      '</button>';
    }).join('<span class="link"></span>');
    return '<main>' +
      '<div class="bar"><button class="back" data-action="nav" data-route="home">' + arrow() + ' ' + esc(T('home')) + '</button>' +
        '<span class="badge">' + unitsDone(l) + ' ' + esc(T('of')) + ' ' + l.units.length + '</span></div>' +
      '<h2 class="sec first">' + esc(tt(l, 'title')) + '</h2>' +
      '<p class="sub">' + esc(tt(l, 'sub')) + ' — ' + levelWords(l) + ' ' + esc(T('word')) + '.</p>' +
      '<div class="path">' + rows + '</div>' +
    '</main>';
  }

  function wordCard(w) {
    return '<div class="word">' +
      '<span class="badge-letter">' + esc(initial(w.en)) + '</span>' +
      '<span class="wtxt"><b dir="ltr">' + esc(w.en) + '</b><small>' + esc(w.ar) + '</small>' +
        (w.ex ? '<small class="wex" dir="ltr">' + esc(w.ex) + '</small>' : '') +
      '</span>' +
      '<button class="speak" data-action="say" data-say="' + esc(w.en) + '" aria-label="' + esc(w.en) + '">' + I.speak + '</button>' +
    '</div>';
  }

  function viewUnit() {
    var rec = unitById(ui.unit);
    if (!rec) { ui.route = 'home'; return viewHome(); }
    var u = rec.unit, l = rec.level;
    var cards = u.words.map(wordCard).join('');
    var back = l ? '<button class="back" data-action="openlevel" data-level="' + l.id + '">' + arrow() + ' ' + esc(tt(l, 'title')) + '</button>'
                 : '<button class="back" data-action="nav" data-route="home">' + arrow() + ' ' + esc(T('home')) + '</button>';
    return '<main>' +
      '<div class="bar">' + back + '<span class="badge">' + starRow(starsFor(u.id)) + '</span></div>' +
      '<h2 class="sec first">' + esc(tt(u, 'title')) + '</h2>' +
      '<p class="sub">' + esc(tt(u, 'sub')) + ' — ' + u.words.length + ' ' + esc(T('word')) + '. ' + esc(T('tap')) + '</p>' +
      ttsNote() +
      '<div class="words">' + cards + '</div>' +
      '<button class="cta" data-action="quiz" data-unit="' + u.id + '">' + esc(T('startQuiz')) + '</button>' +
    '</main>';
  }

  function viewQuiz() {
    var q = ui.quiz;
    if (!q) { ui.route = 'home'; return viewHome(); }
    var rec = unitById(q.unitId);
    var u = rec ? rec.unit : { title: '', words: [] };
    if (q.done) {
      var nextLevel = rec && rec.level ? LEVELS[LEVELS.indexOf(rec.level) + 1] : null;
      var justUnlocked = nextLevel && levelUnlocked(LEVELS.indexOf(nextLevel)) && q.stars >= 1;
      return '<main class="center">' +
        '<div class="result">' +
          '<div class="big">' + starRow(q.stars) + '</div>' +
          '<h2>' + esc(q.stars >= 1 ? T('wellDone') : T('soClose')) + '</h2>' +
          '<p>' + q.correct + ' ' + esc(T('of')) + ' ' + q.qs.length + ' ' + esc(T('correctIn')) + ' «' + esc(tt(u, 'title')) + '».</p>' +
          (justUnlocked ? '<p class="good">' + esc(T('nextUnlocked')) + '</p>' : '') +
          (q.stars === 0 ? '<p>' + esc(T('tryAgainHint')) + '</p>' : '') +
        '</div>' +
        '<button class="cta" data-action="retry" data-unit="' + q.unitId + '">' + esc(T('tryAgain')) + '</button>' +
        '<button class="ghost" data-action="openunit" data-unit="' + q.unitId + '">' + esc(T('backToWords')) + '</button>' +
      '</main>';
    }
    var cur = q.qs[q.i];
    var prompt = cur.mode === 'listen'
      ? '<button class="big-speak" data-action="say" data-say="' + esc(cur.word.en) + '">🔊 ' + esc(T('listen')) + '</button><p class="q">' + esc(T('chooseHeard')) + '</p>'
      : '<div class="qword"><span class="badge-letter big">' + esc(initial(cur.word.en)) + '</span><b dir="ltr">' + esc(cur.word.en) + '</b></div><p class="q">' + esc(T('whatMeans')) + '</p>';
    var opts = cur.options.map(function (o, i) {
      var cls = 'opt';
      if (q.answered) {
        if (o.ok) cls += ' right';
        else if (i === q.picked) cls += ' wrong';
      }
      return '<button class="' + cls + '" data-action="answer" data-i="' + i + '"' + (q.answered ? ' disabled' : '') + '>' +
        (o.ltr ? '<span dir="ltr">' + esc(o.label) + '</span>' : esc(o.label)) + '</button>';
    }).join('');
    return '<main>' +
      '<div class="bar"><button class="back" data-action="quit">' + arrow() + ' ' + esc(T('exit')) + '</button><span class="counter">' + esc(T('question')) + ' ' + (q.i + 1) + ' ' + esc(T('of')) + ' ' + q.qs.length + '</span></div>' +
      '<div class="prog"><i style="width:' + Math.round((q.i / q.qs.length) * 100) + '%"></i></div>' +
      prompt +
      '<div class="opts">' + opts + '</div>' +
      (q.answered ? '<button class="cta" data-action="next">' + esc(q.i + 1 < q.qs.length ? T('next') : T('done')) + '</button>' : '') +
    '</main>';
  }

  function viewGame() {
    var g = ui.game;
    if (!g) { ui.route = 'home'; return viewHome(); }
    if (g.done) {
      return '<main class="center">' +
        '<div class="result"><div class="big">🎮</div>' +
          '<h2>' + g.score + ' ' + esc(T('of')) + ' ' + g.qs.length + '</h2>' +
          '<p>' + esc(T('best')) + ': ' + Math.max(S.best, g.score) + '</p>' +
        '</div>' +
        '<button class="cta" data-action="game">' + esc(T('playAgain')) + '</button>' +
        '<button class="ghost" data-action="nav" data-route="home">' + esc(T('back')) + '</button>' +
      '</main>';
    }
    var cur = g.qs[g.i];
    var opts = cur.options.map(function (o, i) {
      var cls = 'opt';
      if (g.answered) {
        if (o.ok) cls += ' right';
        else if (i === g.picked) cls += ' wrong';
      }
      return '<button class="' + cls + '" data-action="ganswer" data-i="' + i + '"' + (g.answered ? ' disabled' : '') + '>' +
        '<span dir="ltr">' + esc(o.label) + '</span></button>';
    }).join('');
    return '<main>' +
      '<div class="bar"><button class="back" data-action="quitgame">' + arrow() + ' ' + esc(T('exit')) + '</button><span class="counter">' + g.score + ' ' + esc(T('correct')) + ' · ' + esc(T('question')) + ' ' + (g.i + 1) + ' ' + esc(T('of')) + ' ' + g.qs.length + '</span></div>' +
      '<button class="big-speak" data-action="say" data-say="' + esc(cur.word.en) + '">🔊 ' + esc(T('listen')) + '</button>' +
      '<p class="q">' + esc(T('chooseHeard')) + '</p>' +
      '<div class="opts">' + opts + '</div>' +
      (g.answered ? '<button class="cta" data-action="gnext">' + esc(g.i + 1 < g.qs.length ? T('next') : T('done')) + '</button>' : '') +
    '</main>';
  }


  /* ---------------- grammar ---------------- */
  function lessonById(id) {
    for (var i = 0; i < GRAMMAR.length; i++) if (GRAMMAR[i].id === id) return GRAMMAR[i];
    return null;
  }
  function viewGrammar() {
    var cards = GRAMMAR.map(function (g) {
      return '<button class="lvl unit" data-action="openlesson" data-lesson="' + g.id + '">' +
        '<span class="num">' + lessonSections(g).length + '</span>' +
        '<span class="lvtxt"><b>' + esc(LANG === 'en' ? g.title_en : g.title) + '</b></span>' +
        '<span class="stars">' + arrow() + '</span></button>';
    }).join('<span class="link"></span>');
    return '<main>' +
      '<div class="bar"><button class="back" data-action="nav" data-route="home">' + arrow() + ' ' + esc(T('home')) + '</button>' +
        '<span class="badge">' + GRAMMAR.length + ' ' + esc(T('lessons')) + '</span></div>' +
      '<h2 class="sec first">' + esc(T('grammar')) + '</h2>' +
      '<div class="path">' + cards + '</div>' +
    '</main>';
  }

  /* ---------- lesson rendering (structured) ---------- */
  function lessonSections(g) {
    if (g && g.sections) return g.sections;
    var items = ((g && g.blocks) || []).map(function (b) {
      return b.k === 'h' ? { t: 'sub', x: b.x } : { t: 'p', x: b.x };
    });
    return [{ h: '', items: items }];
  }
  function renderTable(it) {
    var head = it.head
      ? '<thead><tr>' + it.head.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead>'
      : '';
    var rows = (it.rows || []).map(function (r, i) {
      var tds = r.map(function (c, ci) {
        if (ci === 0 && it.head && it.head[0] === '#' && !c) return '<td class="lnumcell">' + (i + 1) + '</td>';
        return '<td>' + esc(c) + '</td>';
      }).join('');
      return '<tr>' + tds + '</tr>';
    }).join('');
    return '<div class="ltwrap"><table class="ltab">' + head + '<tbody>' + rows + '</tbody></table></div>';
  }
  function renderItems(items) {
    return (items || []).map(function (it) {
      if (it.t === 'p') return '<p class="lp" dir="auto">' + esc(it.x) + '</p>';
      if (it.t === 'ar') return '<p class="lar" dir="rtl">' + esc(it.x) + '</p>';
      if (it.t === 'ex') return '<div class="lex" dir="auto"><span class="lic">→</span><span>' + esc(it.x.replace(/^→\s*/, '')) + '</span></div>';
      if (it.t === 'sub') return '<h4 class="lsub" dir="auto">' + esc(it.x) + '</h4>';
      if (it.t === 'b') return '<div class="lb" dir="auto"><i class="ldot"></i><span>' + esc(it.x) + '</span></div>';
      if (it.t === 'table') return renderTable(it);
      return '';
    }).join('');
  }
  function renderLessonBody(g) {
    var secs = lessonSections(g);
    return secs.map(function (s, i) {
      var head = s.h
        ? '<div class="lsh"><span class="lnum">' + (i + 1) + '</span><h3 dir="auto">' + esc(s.h) + '</h3></div>'
        : '';
      return '<section class="lsec">' + head + renderItems(s.items) + '</section>';
    }).join('');
  }

  function viewLesson() {
    var g = lessonById(ui.lesson);
    if (!g) { ui.route = 'home'; return viewHome(); }
    return '<main>' +
      '<div class="bar"><button class="back" data-action="grammar">' + arrow() + ' ' + esc(T('grammar')) + '</button>' +
        '<span class="counter">' + lessonSections(g).length + '</span></div>' +
      '<h2 class="sec first">' + esc(LANG === 'en' ? g.title_en : g.title) + '</h2>' +
      '<div class="lesson">' + renderLessonBody(g) + '</div>' +
    '</main>';
  }


  function convById(id) {
    for (var i = 0; i < CONVERSATIONS.length; i++) if (CONVERSATIONS[i].id === id) return CONVERSATIONS[i];
    return null;
  }
  function viewConvs() {
    var cards = CONVERSATIONS.map(function (g) {
      return '<button class="lvl unit" data-action="openconv" data-conv="' + g.id + '">' +
        '<span class="num">' + lessonSections(g).length + '</span>' +
        '<span class="lvtxt"><b>' + esc(LANG === 'en' ? g.title_en : g.title) + '</b></span>' +
        '<span class="stars">' + arrow() + '</span></button>';
    }).join('<span class="link"></span>');
    return '<main>' +
      '<div class="bar"><button class="back" data-action="nav" data-route="home">' + arrow() + ' ' + esc(T('home')) + '</button>' +
        '<span class="badge">' + CONVERSATIONS.length + ' ' + esc(T('lessons')) + '</span></div>' +
      '<h2 class="sec first">' + esc(T('convs')) + '</h2>' +
      '<div class="path">' + cards + '</div>' +
    '</main>';
  }
  function viewConv() {
    var g = convById(ui.conv);
    if (!g) { ui.route = 'home'; return viewHome(); }
    return '<main>' +
      '<div class="bar"><button class="back" data-action="convs">' + arrow() + ' ' + esc(T('convs')) + '</button>' +
        '<span class="counter">' + lessonSections(g).length + '</span></div>' +
      '<h2 class="sec first">' + esc(LANG === 'en' ? g.title_en : g.title) + '</h2>' +
      '<div class="lesson">' + renderLessonBody(g) + '</div>' +
    '</main>';
  }

  function viewWords() {
    var blocks = LEVELS.map(function (l) {
      var rows = l.units.map(function (u) {
        return '<button class="lvl unit" data-action="openunit" data-unit="' + u.id + '">' +
          '<span class="num">' + u.words.length + '</span>' +
          '<span class="lvtxt"><b>' + esc(tt(u, 'title')) + '</b></span>' +
          '<span class="stars">' + starRow(starsFor(u.id)) + '</span></button>';
      }).join('');
      return '<h2 class="sec">' + esc(tt(l, 'title')) + ' · ' + levelWords(l) + ' ' + esc(T('word')) + '</h2><div class="path">' + rows + '</div>';
    }).join('');
    var secs = SECTIONS.map(function (s) {
      return '<button class="lvl unit sec" data-action="openunit" data-unit="' + s.id + '">' +
        '<span class="num">' + s.words.length + '</span>' +
        '<span class="lvtxt"><b>' + esc(tt(s, 'title')) + '</b></span>' +
        '<span class="stars">' + starRow(starsFor(s.id)) + '</span></button>';
    }).join('');
    return '<main><h2 class="sec first">' + esc(T('allWords')) + '</h2>' + blocks +
      '<h2 class="sec">' + esc(T('always')) + ' · ' + sectionWords() + ' ' + esc(T('word')) + '</h2><div class="path">' + secs + '</div></main>';
  }

  var NAVICON = {
    home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    words: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5h9a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M17 7.5h1.5a1 1 0 0 1 1 1v12h-9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    grammar: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4.5h9a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 9h6M8.5 12h6M8.5 15h3.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    convs: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16v9H9l-4 3.5v-3.5H4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8 11h8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    game: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7.5" width="18" height="9.5" rx="4.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 10.5v3.5M6.2 12.2h3.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="16" cy="11.4" r="1.1" fill="currentColor"/><circle cx="17.8" cy="13.4" r="1.1" fill="currentColor"/></svg>'
  };
  function nav(route) {
    var items = [['home', T('home')], ['words', T('words')], ['grammar', T('grammar')]];
    if (CONVERSATIONS.length) items.push(['convs', T('convs')]);
    items.push(['game', T('game')]);
    var active = { lesson: 'grammar', grammar: 'grammar', conv: 'convs', convs: 'convs', level: 'home', unit: 'home' }[ui.route] || ui.route;
    return '<nav class="nav">' + items.map(function (it) {
      return '<button class="' + (active === it[0] ? 'on' : '') + '" data-action="nav" data-route="' + it[0] + '">' +
        '<span class="ni">' + NAVICON[it[0]] + '</span><span class="nl">' + esc(it[1]) + '</span></button>';
    }).join('') + '</nav>';
  }

  function render() {
    applyDir();
    var v;
    if (ui.route === 'convs') v = viewConvs();
    else if (ui.route === 'conv') v = viewConv();
    else if (ui.route === 'grammar') v = viewGrammar();
    else if (ui.route === 'lesson') v = viewLesson();
    else if (ui.route === 'level') v = viewLevel();
    else if (ui.route === 'unit') v = viewUnit();
    else if (ui.route === 'quiz') v = viewQuiz();
    else if (ui.route === 'game') v = viewGame();
    else if (ui.route === 'words') v = viewWords();
    else v = viewHome();
    app.innerHTML = v + nav(ui.route);
    var h = '#/' + ui.route + (ui.route === 'level' ? '/' + ui.level : '') + (ui.route === 'unit' ? '/' + ui.unit : '');
    if (location.hash !== h) { try { history.replaceState(null, '', h); } catch (e) {} }
    var q = ui.quiz, g = ui.game;
    if (ui.route === 'quiz' && q && !q.done && !q.answered && q.qs[q.i].mode === 'listen') say(q.qs[q.i].word.en);
    if (ui.route === 'game' && g && !g.done && !g.answered) say(g.qs[g.i].word.en);
  }

  /* ---------------- actions ---------------- */
  app.addEventListener('click', function (e) {
    var b = e.target.closest('[data-action]');
    if (!b) return;
    var a = b.getAttribute('data-action');
    if (a === 'theme') {
      S.theme = isDark() ? 'light' : 'dark';
      persist(); applyTheme(); render();
    } else if (a === 'lang') {
      LANG = LANG === 'ar' ? 'en' : 'ar';
      S.lang = LANG; persist();
      render();
    } else if (a === 'nav') {
      ui.route = b.getAttribute('data-route');
      if (ui.route === 'game' && !ui.game) ui.game = { qs: buildGame(), i: 0, score: 0, answered: false, picked: -1, done: false };
      if (ui.route !== 'quiz') ui.quiz = null;
      render();
    } else if (a === 'openlevel') {
      ui.level = parseInt(b.getAttribute('data-level'), 10);
      ui.route = 'level'; render();
    } else if (a === 'grammar') {
      ui.route = 'grammar'; render();
    } else if (a === 'convs') {
      ui.route = 'convs'; render();
    } else if (a === 'openconv') {
      ui.conv = b.getAttribute('data-conv');
      ui.route = 'conv'; render();
    } else if (a === 'openlesson') {
      ui.lesson = b.getAttribute('data-lesson');
      ui.route = 'lesson'; render();
    } else if (a === 'openunit') {
      ui.unit = b.getAttribute('data-unit');
      ui.route = 'unit'; render();
    } else if (a === 'say') {
      say(b.getAttribute('data-say'));
    } else if (a === 'quiz') {
      var uid = b.getAttribute('data-unit');
      var rec = unitById(uid);
      if (!rec) return;
      ui.quiz = { unitId: uid, qs: buildQuiz(rec.unit), i: 0, correct: 0, answered: false, picked: -1, done: false, stars: 0 };
      ui.route = 'quiz'; render();
    } else if (a === 'retry') {
      var uid2 = b.getAttribute('data-unit');
      var rec2 = unitById(uid2);
      ui.quiz = { unitId: uid2, qs: buildQuiz(rec2.unit), i: 0, correct: 0, answered: false, picked: -1, done: false, stars: 0 };
      ui.route = 'quiz'; render();
    } else if (a === 'answer') {
      var qq = ui.quiz; if (!qq || qq.answered) return;
      var idx = parseInt(b.getAttribute('data-i'), 10);
      qq.picked = idx; qq.answered = true;
      if (qq.qs[qq.i].options[idx].ok) qq.correct++;
      render();
    } else if (a === 'next') {
      var qn = ui.quiz;
      qn.answered = false; qn.picked = -1; qn.i++;
      if (qn.i >= qn.qs.length) {
        qn.done = true;
        var ratio = qn.correct / qn.qs.length;
        qn.stars = ratio >= 0.8 ? 3 : ratio >= 0.6 ? 2 : ratio >= 0.4 ? 1 : 0;
        var cur = S.stars[qn.unitId] || 0;
        if (qn.stars > cur) { S.stars[qn.unitId] = qn.stars; persist(); }
      }
      render();
    } else if (a === 'quit') {
      ui.quiz = null; ui.route = 'home'; render();
    } else if (a === 'game') {
      ui.game = { qs: buildGame(), i: 0, score: 0, answered: false, picked: -1, done: false };
      render();
    } else if (a === 'ganswer') {
      var g = ui.game; if (!g || g.answered) return;
      var i2 = parseInt(b.getAttribute('data-i'), 10);
      g.picked = i2; g.answered = true;
      if (g.qs[g.i].options[i2].ok) g.score++;
      render();
    } else if (a === 'gnext') {
      var g2 = ui.game;
      g2.answered = false; g2.picked = -1; g2.i++;
      if (g2.i >= g2.qs.length) { g2.done = true; if (g2.score > (S.best || 0)) { S.best = g2.score; persist(); } }
      render();
    } else if (a === 'quitgame') {
      ui.game = null; ui.route = 'home'; render();
    } else if (a === 'install') {
      if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; }
    }
  });

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; render(); });
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }

  load();
  LANG = S.lang || 'ar';
  applyTheme();
  render();
})();
