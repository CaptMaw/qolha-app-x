(function () {
  'use strict';

  var KEY = 'qbe_state_v1';
  var app = document.getElementById('app');
  var ui = { route: 'home', level: 1, quiz: null, game: null };
  var deferredPrompt = null;

  /* ---------------- state ---------------- */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function daysBetween(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000); }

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
  function doneCount() { var n = 0; LEVELS.forEach(function (l) { if (starsFor(l.id) >= 1) n++; }); return n; }
  function isUnlocked(i) { return i === 0 || starsFor(LEVELS[i - 1].id) >= 1; }
  function levelById(id) { for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i]; return LEVELS[0]; }
  function levelIndex(id) { for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return i; return 0; }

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
  if (window.speechSynthesis) {
    pickVoice();
    speechSynthesis.onvoiceschanged = pickVoice;
  }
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

  /* ---------------- helpers ---------------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function starRow(n) { var out = ''; for (var i = 0; i < 3; i++) out += i < n ? '★' : '☆'; return out; }

  /* ---------------- questions ---------------- */
  function buildQuiz(level) {
    var pool = level.words.slice();
    shuffle(pool);
    var qs = [];
    for (var i = 0; i < 5; i++) {
      var w = pool[i % pool.length];
      var listen = i % 2 === 1;
      var others = level.words.filter(function (x) { return x.en !== w.en; });
      shuffle(others);
      var opts = others.slice(0, 3).map(function (x) { return listen ? { label: x.en, ltr: true, ok: false } : { label: x.ar, ok: false }; });
      opts.push(listen ? { label: w.en, ltr: true, ok: true } : { label: w.ar, ok: true });
      qs.push({ mode: listen ? 'listen' : 'meaning', word: w, options: shuffle(opts) });
    }
    return qs;
  }

  function buildGame() {
    var all = [];
    LEVELS.forEach(function (l) { l.words.forEach(function (w) { all.push(w); }); });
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
      var unlocked = isUnlocked(i);
      var st = starsFor(l.id);
      return '' +
        '<button class="lvl' + (unlocked ? '' : ' locked') + (st > 0 ? ' done' : '') + '" data-action="open" data-level="' + l.id + '"' + (unlocked ? '' : ' disabled') + '>' +
          '<span class="num">' + (unlocked ? l.id : I.lock) + '</span>' +
          '<span class="lvtxt"><b>' + esc(l.title) + '</b><small>' + esc(l.sub) + ' · ' + l.words.length + ' كلمة</small></span>' +
          '<span class="stars">' + starRow(st) + '</span>' +
        '</button>';
    }).join('<span class="link"></span>');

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
        '<div class="prog-card"><div class="prog-top"><span>تقدمك</span><b>' + doneCount() + ' من ' + LEVELS.length + ' مستويات</b></div>' +
        '<div class="prog"><i style="width:' + Math.round((doneCount() / LEVELS.length) * 100) + '%"></i></div></div>' +
        '<p class="hint">خلص أي مستوى واجمع نجمة، والمستوى اللي بعده بيفتح.</p>' +
      '</main>';
  }

  function viewLevel() {
    var l = levelById(ui.level);
    var cards = l.words.map(function (w) {
      return '<div class="word">' +
        '<span class="emoji">' + w.emoji + '</span>' +
        '<span class="wtxt"><b dir="ltr">' + esc(w.en) + '</b><small>' + esc(w.ar) + ' · ' + esc(w.say) + '</small></span>' +
        '<button class="speak" data-action="say" data-say="' + esc(w.en) + '" aria-label="اسمع ' + esc(w.en) + '">' + I.speak + '</button>' +
      '</div>';
    }).join('');
    return '<main>' +
      '<div class="bar"><button class="back" data-action="nav" data-route="home">› الرئيسية</button>' +
        '<span class="badge">' + starRow(starsFor(l.id)) + '</span></div>' +
      '<h2 class="sec">' + esc(l.title) + '</h2>' +
      '<p class="sub">' + esc(l.sub) + ' — دوس على 🔊 تسمع النطق.</p>' +
      '<div class="words">' + cards + '</div>' +
      '<button class="cta" data-action="quiz" data-level="' + l.id + '">ابدأ الاختبار</button>' +
    '</main>';
  }

  function viewQuiz() {
    var q = ui.quiz;
    if (!q) { ui.route = 'home'; return viewHome(); }
    if (q.done) {
      var l = levelById(q.levelId);
      var next = LEVELS[levelIndex(q.levelId) + 1];
      return '<main class="center">' +
        '<div class="result">' +
          '<div class="big">' + starRow(q.stars) + '</div>' +
          '<h2>' + (q.stars >= 1 ? 'برافو عليك!' : 'قربت خالص') + '</h2>' +
          '<p>' + q.correct + ' من ' + q.qs.length + ' صح في «' + esc(l.title) + '».</p>' +
          (q.stars >= 1 && next ? '<p class="good">المستوى اللي بعده اتفتح 🎉</p>' : '') +
          (q.stars === 0 ? '<p>جرّب تاني، بسيطة.</p>' : '') +
        '</div>' +
        '<button class="cta" data-action="retry" data-level="' + q.levelId + '">جرّب تاني</button>' +
        '<button class="ghost" data-action="nav" data-route="home">رجوع للمستويات</button>' +
      '</main>';
    }
    var cur = q.qs[q.i];
    var prompt = cur.mode === 'listen'
      ? '<button class="big-speak" data-action="say" data-say="' + esc(cur.word.en) + '">🔊 اسمع الكلمة</button><p class="q">اختار الكلمة اللي سمعتها</p>'
      : '<div class="qword"><span class="emoji big">' + cur.word.emoji + '</span><b dir="ltr">' + esc(cur.word.en) + '</b></div><p class="q">إيه معناها بالعربي؟</p>';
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
      '<div class="bar"><button class="back" data-action="quit">› خروج</button><span class="counter">' + 'سؤال ' + (q.i + 1) + ' من ' + q.qs.length + '</span></div>' +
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
      var rows = l.words.map(function (w) {
        return '<div class="word"><span class="emoji">' + w.emoji + '</span>' +
          '<span class="wtxt"><b dir="ltr">' + esc(w.en) + '</b><small>' + esc(w.ar) + ' · ' + esc(w.say) + '</small></span>' +
          '<button class="speak" data-action="say" data-say="' + esc(w.en) + '">' + I.speak + '</button></div>';
      }).join('');
      return '<h2 class="sec">' + esc(l.title) + '</h2><div class="words">' + rows + '</div>';
    }).join('');
    return '<main><h2 class="sec first">كل الكلمات</h2>' + blocks + '</main>';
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
    else if (ui.route === 'quiz') v = viewQuiz();
    else if (ui.route === 'game') v = viewGame();
    else if (ui.route === 'words') v = viewWords();
    else v = viewHome();
    app.innerHTML = v + nav(ui.route);
    var h = '#' + ui.route + (ui.route === 'level' || ui.route === 'quiz' ? '/' + ui.level : '');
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
    } else if (a === 'open') {
      ui.level = parseInt(b.getAttribute('data-level'), 10);
      ui.route = 'level'; render();
    } else if (a === 'say') {
      say(b.getAttribute('data-say'));
    } else if (a === 'quiz') {
      var id = parseInt(b.getAttribute('data-level'), 10);
      ui.quiz = { levelId: id, qs: buildQuiz(levelById(id)), i: 0, correct: 0, answered: false, picked: -1, done: false, stars: 0 };
      ui.route = 'quiz'; render();
    } else if (a === 'answer') {
      var qq = ui.quiz; if (!qq || qq.answered) return;
      var idx = parseInt(b.getAttribute('data-i'), 10);
      qq.picked = idx; qq.answered = true;
      if (qq.qs[qq.i].options[idx].ok) qq.correct++;
      render();
    } else if (a === 'next') {
      var q2 = ui.quiz;
      q2.i++; q2.answered = false; q2.picked = -1;
      if (q2.i >= q2.qs.length) {
        q2.done = true;
        var ratio = q2.correct / q2.qs.length;
        q2.stars = ratio >= 1 ? 3 : ratio >= 0.8 ? 2 : ratio >= 0.6 ? 1 : 0;
        if (q2.stars > starsFor(q2.levelId)) { S.stars[q2.levelId] = q2.stars; persist(); }
        if (q2.stars >= 1) say('');
      }
      render();
    } else if (a === 'retry') {
      var id2 = parseInt(b.getAttribute('data-level'), 10);
      ui.quiz = { levelId: id2, qs: buildQuiz(levelById(id2)), i: 0, correct: 0, answered: false, picked: -1, done: false, stars: 0 };
      render();
    } else if (a === 'quit') {
      ui.quiz = null; ui.route = 'home'; render();
    } else if (a === 'ganswer') {
      var g = ui.game; if (!g || g.answered) return;
      var gi = parseInt(b.getAttribute('data-i'), 10);
      g.picked = gi; g.answered = true;
      if (g.qs[g.i].options[gi].ok) g.score++;
      render();
    } else if (a === 'gnext') {
      var g2 = ui.game;
      g2.i++; g2.answered = false; g2.picked = -1;
      if (g2.i >= g2.qs.length) {
        g2.done = true;
        if (g2.score > S.best) { S.best = g2.score; persist(); }
      }
      render();
    } else if (a === 'quitgame') {
      ui.game = null; ui.route = 'home'; render();
    } else if (a === 'install') {
      if (deferredPrompt) { deferredPrompt.prompt(); deferredPrompt = null; }
    }
  });

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); deferredPrompt = e;
    if (ui.route === 'home') render();
  });

  /* ---------------- routing ---------------- */
  function applyHash() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    var parts = h.split('/');
    var r = parts[0] || 'home';
    if (r === 'level' || r === 'quiz') {
      ui.level = parseInt(parts[1] || '1', 10) || 1;
      ui.route = r;
      ui.quiz = r === 'quiz' ? { levelId: ui.level, qs: buildQuiz(levelById(ui.level)), i: 0, correct: 0, answered: false, picked: -1, done: false, stars: 0 } : null;
    } else if (r === 'game') {
      ui.route = 'game';
      ui.quiz = null;
      if (!ui.game) ui.game = { qs: buildGame(), i: 0, score: 0, answered: false, picked: -1, done: false };
    } else if (r === 'words') {
      ui.route = 'words'; ui.quiz = null;
    } else {
      ui.route = 'home'; ui.quiz = null;
    }
  }
  window.addEventListener('hashchange', function () { applyHash(); render(); });

  /* ---------------- boot ---------------- */
  S = load();
  applyHash();
  window.__qbe = { get state() { return S; }, get ui() { return ui; } };
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
  render();
})();
