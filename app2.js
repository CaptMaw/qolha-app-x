(function () {
  'use strict';

  var KEY = 'qbe_state_v2';
  var app = document.getElementById('app');
  var ui = { route: 'home', level: 1, unit: null, quiz: null, game: null };
  var deferredPrompt = null;

  /* ---------------- helpers ---------------- */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function daysBetween(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function starRow(n) { var out = ''; for (var i = 0; i < 3; i++) out += i < n ? '★' : '☆'; return out; }
  function initial(w) { var m = String(w).match(/[A-Za-z]/); return m ? m[0].toUpperCase() : '•'; }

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
  function totalWords() {
    var n = 0;
    LEVELS.forEach(function (l) { n += levelWords(l); });
    SECTIONS.forEach(function (s) { n += s.words.length; });
    return n;
  }

  /* ---------------- state ---------------- */
  var S;
  function persist(s) { S = s || S; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function load() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!s || typeof s !== 'object') s = { streak: 0, lastDay: '', stars: {}, best: 0 };
    if (!s.stars || typeof s.stars !== 'object') s.stars = {};
    if (typeof s.best !== 'number') s.best = 0;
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
    var prev = LEVELS[i - 1];
    return levelStars(prev) >= 1;
  }

  /* ---------------- audio ---------------- */
  var voice = null;
  function pickVoice() {
    try {
      var vs = window.speechSynthesis ? (speechSynthesis.getVoices() || []) : [];
      voice = null;
      for (var i = 0; i < vs.length; i++) { if (/en[-_]US/i.test(vs[i].lang)) { voice = vs[i]; break; } }
      if (!voice) for (var j = 0; j < vs.length; j++) { if (/^en/i.test(vs[j].lang)) { voice = vs[j]; break; } }
    } catch (e) {}
  }
  if (window.speechSynthesis) { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; }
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
  function viewHome() {
    var path = LEVELS.map(function (l, i) {
      var unlocked = levelUnlocked(i);
      var st = levelStars(l);
      return '' +
        '<button class="lvl' + (unlocked ? '' : ' locked') + (st > 0 ? ' done' : '') + '" data-action="openlevel" data-level="' + l.id + '"' + (unlocked ? '' : ' disabled') + '>' +
          '<span class="num">' + (unlocked ? l.id : I.lock) + '</span>' +
          '<span class="lvtxt"><b>' + esc(l.title) + '</b><small>' + esc(l.sub) + ' · ' + levelWords(l) + ' كلمة</small></span>' +
          '<span class="stars">' + (st > 0 ? st + '★' : '☆☆☆') + '</span>' +
        '</button>';
    }).join('<span class="link"></span>');

    var secs = SECTIONS.map(function (s) {
      return '<button class="lvl sec" data-action="openunit" data-unit="' + s.id + '">' +
        '<span class="num">★</span>' +
        '<span class="lvtxt"><b>' + esc(s.title) + '</b><small>' + esc(s.sub) + ' · ' + s.words.length + ' كلمة</small></span>' +
        '<span class="stars">' + (starsFor(s.id) > 0 ? starsFor(s.id) + '★' : '') + '</span>' +
      '</button>';
    }).join('');

    return '' +
      '<header class="top">' +
        '<div class="brand">' +
          '<span class="mark">ق</span>' +
          '<div><h1>قولها بالإنجليزي</h1><p>اتعلم إنجليزي في دقايق</p></div>' +
        '</div>' +
        '<div class="stats">' +
          '<div class="pill">' + I.flame + '<b>' + S.streak + '</b><small>يوم متتالي</small></div>' +
          '<div class="pill"><span class="ico starico">★</span><b>' + totalStars() + '</b><small>نجمة</small></div>' +
        '</div>' +
      '</header>' +
      '<main>' +
        (deferredPrompt ? '<button class="install" data-action="install">ثبّت التطبيق على الشاشة</button>' : '') +
        '<h2 class="sec">المستويات</h2>' +
        '<div class="path">' + path + '</div>' +
        '<h2 class="sec">دايم متاح</h2>' +
        '<div class="path">' + secs + '</div>' +
        '<div class="prog-card"><div class="prog-top"><span>تقدمك</span><b>' + totalWords() + ' كلمة في التطبيق</b></div>' +
        '<div class="prog"><i style="width:' + Math.round((totalStars() / (allUnits().length + SECTIONS.length)) * 100) + '%"></i></div></div>' +
        '<p class="hint">كل وحدة فيها اختبار قصير. خلص أي مستوى واجمع نجمة، والمستوى اللي بعده بيفتح.</p>' +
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
        '<span class="lvtxt"><b>' + esc(u.title) + '</b><small>' + esc(u.sub) + ' · ' + u.words.length + ' كلمة</small></span>' +
        '<span class="stars">' + starRow(st) + '</span>' +
      '</button>';
    }).join('<span class="link"></span>');
    return '<main>' +
      '<div class="bar"><button class="back" data-action="nav" data-route="home">› الرئيسية</button>' +
        '<span class="badge">' + unitsDone(l) + ' من ' + l.units.length + '</span></div>' +
      '<h2 class="sec first">' + esc(l.title) + '</h2>' +
      '<p class="sub">' + esc(l.sub) + ' — ' + levelWords(l) + ' كلمة.</p>' +
      '<div class="path">' + rows + '</div>' +
    '</main>';
  }

  function wordCard(w) {
    return '<div class="word">' +
      '<span class="badge-letter">' + esc(initial(w.en)) + '</span>' +
      '<span class="wtxt"><b dir="ltr">' + esc(w.en) + '</b><small>' + esc(w.ar) + '</small></span>' +
      '<button class="speak" data-action="say" data-say="' + esc(w.en) + '" aria-label="اسمع ' + esc(w.en) + '">' + I.speak + '</button>' +
    '</div>';
  }

  function viewUnit() {
    var rec = unitById(ui.unit);
    if (!rec) { ui.route = 'home'; return viewHome(); }
    var u = rec.unit, l = rec.level;
    var cards = u.words.map(wordCard).join('');
    var back = l ? '<button class="back" data-action="openlevel" data-level="' + l.id + '">› ' + esc(l.title) + '</button>'
                 : '<button class="back" data-action="nav" data-route="home">› الرئيسية</button>';
    return '<main>' +
      '<div class="bar">' + back + '<span class="badge">' + starRow(starsFor(u.id)) + '</span></div>' +
      '<h2 class="sec first">' + esc(u.title) + '</h2>' +
      '<p class="sub">' + esc(u.sub) + ' — ' + u.words.length + ' كلمة. دوس على 🔊 تسمع النطق.</p>' +
      '<div class="words">' + cards + '</div>' +
      '<button class="cta" data-action="quiz" data-unit="' + u.id + '">ابدأ الاختبار</button>' +
    '</main>';
  }

  function viewQuiz() {
    var q = ui.quiz;
    if (!q) { ui.route = 'home'; return viewHome(); }
    var rec = unitById(q.unitId);
    var u = rec ? rec.unit : { title: '', words: [] };
    if (q.done) {
      var nextLevel = rec && rec.level ? LEVELS[LEVELS.indexOf(rec.level) + 1] : null;
      var justUnlocked = nextLevel && levelUnlocked(LEVELS.indexOf(nextLevel)) && levelStars(LEVELS[LEVELS.indexOf(nextLevel) - 1]) === q.stars && q.stars >= 1;
      return '<main class="center">' +
        '<div class="result">' +
          '<div class="big">' + starRow(q.stars) + '</div>' +
          '<h2>' + (q.stars >= 1 ? 'برافو عليك!' : 'قربت خالص') + '</h2>' +
          '<p>' + q.correct + ' من ' + q.qs.length + ' صح في «' + esc(u.title) + '».</p>' +
          (justUnlocked ? '<p class="good">المستوى اللي بعده اتفتح 🎉</p>' : '') +
          (q.stars === 0 ? '<p>جرّب تاني، بسيطة.</p>' : '') +
        '</div>' +
        '<button class="cta" data-action="retry" data-unit="' + q.unitId + '">جرّب تاني</button>' +
        '<button class="ghost" data-action="openunit" data-unit="' + q.unitId + '">رجوع للكلمات</button>' +
      '</main>';
    }
    var cur = q.qs[q.i];
    var prompt = cur.mode === 'listen'
      ? '<button class="big-speak" data-action="say" data-say="' + esc(cur.word.en) + '">🔊 اسمع الكلمة</button><p class="q">اختار الكلمة اللي سمعتها</p>'
      : '<div class="qword"><span class="badge-letter big">' + esc(initial(cur.word.en)) + '</span><b dir="ltr">' + esc(cur.word.en) + '</b></div><p class="q">إيه معناها بالعربي؟</p>';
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
      '<div class="bar"><button class="back" data-action="quit">› خروج</button><span class="counter">سؤال ' + (q.i + 1) + ' من ' + q.qs.length + '</span></div>' +
      '<div class="prog"><i style="width:' + Math.round((q.i / q.qs.length) * 100) + '%"></i></div>' +
      prompt +
      '<div class="opts">' + opts + '</div>' +
      (q.answered ? '<button class="cta" data-action="next">' + (q.i + 1 < q.qs.length ? 'التالي' : 'خلصت') + '</button>' : '') +
    '</main>';
  }

  function viewGame() {
    var g = ui.game;
    if (!g) { ui.route = 'home'; return viewHome(); }
    if (g.done) {
      return '<main class="center">' +
        '<div class="result"><div class="big">🎮</div>' +
          '<h2>' + g.score + ' من ' + g.qs.length + '</h2>' +
          '<p>أحسن نتيجة عندك: ' + Math.max(S.best, g.score) + '</p>' +
        '</div>' +
        '<button class="cta" data-action="game">العب تاني</button>' +
        '<button class="ghost" data-action="nav" data-route="home">رجوع</button>' +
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
      '<div class="bar"><button class="back" data-action="quitgame">› خروج</button><span class="counter">' + g.score + ' صح · سؤال ' + (g.i + 1) + ' من ' + g.qs.length + '</span></div>' +
      '<button class="big-speak" data-action="say" data-say="' + esc(cur.word.en) + '">🔊 اسمع الكلمة</button>' +
      '<p class="q">اختار الكلمة اللي سمعتها</p>' +
      '<div class="opts">' + opts + '</div>' +
      (g.answered ? '<button class="cta" data-action="gnext">' + (g.i + 1 < g.qs.length ? 'التالي' : 'خلصت') + '</button>' : '') +
    '</main>';
  }

  function viewWords() {
    var blocks = LEVELS.map(function (l) {
      var rows = l.units.map(function (u) {
        return '<button class="lvl unit" data-action="openunit" data-unit="' + u.id + '">' +
          '<span class="num">' + u.words.length + '</span>' +
          '<span class="lvtxt"><b>' + esc(u.title) + '</b></span>' +
          '<span class="stars">' + starRow(starsFor(u.id)) + '</span></button>';
      }).join('');
      return '<h2 class="sec">' + esc(l.title) + ' · ' + levelWords(l) + ' كلمة</h2><div class="path">' + rows + '</div>';
    }).join('');
    var secs = SECTIONS.map(function (s) {
      return '<button class="lvl unit sec" data-action="openunit" data-unit="' + s.id + '">' +
        '<span class="num">' + s.words.length + '</span>' +
        '<span class="lvtxt"><b>' + esc(s.title) + '</b></span>' +
        '<span class="stars">' + starRow(starsFor(s.id)) + '</span></button>';
    }).join('');
    return '<main><h2 class="sec first">كل الكلمات</h2>' + blocks + '<h2 class="sec">دايم متاح · ' + (SECTIONS.reduce(function (n, s) { return n + s.words.length; }, 0)) + ' كلمة</h2><div class="path">' + secs + '</div></main>';
  }

  function nav(route) {
    var items = [['home', '🏠', 'الرئيسية'], ['words', '📚', 'الكلمات'], ['game', '🎮', 'لعبة']];
    return '<nav class="nav">' + items.map(function (it) {
      return '<button class="' + (ui.route === it[0] ? 'on' : '') + '" data-action="nav" data-route="' + it[0] + '">' +
        '<span class="ni">' + it[1] + '</span><span class="nl">' + it[2] + '</span></button>';
    }).join('') + '</nav>';
  }

  function render() {
    var v;
    if (ui.route === 'level') v = viewLevel();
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
    if (a === 'nav') {
      ui.route = b.getAttribute('data-route');
      if (ui.route === 'game' && !ui.game) ui.game = { qs: buildGame(), i: 0, score: 0, answered: false, picked: -1, done: false };
      if (ui.route !== 'quiz') ui.quiz = null;
      render();
    } else if (a === 'openlevel') {
      ui.level = parseInt(b.getAttribute('data-level'), 10);
      ui.route = 'level'; render();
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
  render();
})();
