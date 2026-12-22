/* Voisin: views, routing and actions. No framework, no build step. */
(function () {
  var app = document.getElementById('app');
  var toastEl = document.getElementById('toast');
  var ui = { type: 'all', cat: 'all', tab: 'mine', draftType: 'need' };
  var CATS = ['errands', 'tools', 'rides', 'care', 'skills', 'other'];
  var CAT_ICON = { errands: '\uD83D\uDED2', tools: '\uD83D\uDD27', rides: '\uD83D\uDE97', care: '\u2615', skills: '\uD83D\uDCA1', other: '\u2728' };

  /* ---------- helpers ---------- */
  function lang() {
    var u = Store.user();
    if (u && u.lang) return u.lang;
    return ui.lang || ((navigator.language || 'en').slice(0, 2) === 'fr' ? 'fr' : 'en');
  }
  function t(key, vars) {
    var s = (I18N[lang()] && I18N[lang()][key]) || I18N.en[key] || key;
    if (vars) for (var k in vars) s = s.replace('{' + k + '}', vars[k]);
    return s;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function txt(v) { return v && typeof v === 'object' ? (v[lang()] || v.en) : v; }
  function ago(ts) {
    var m = Math.floor((Date.now() - ts) / 60000);
    if (m < 1) return t('now');
    if (m < 60) return t('min', { n: m });
    var h = Math.floor(m / 60);
    if (h < 24) return t('hour', { n: h });
    var d = Math.floor(h / 24);
    return d === 1 ? t('day1') : t('dayN', { n: d });
  }
  function count(n, zero, one, many) {
    return n === 0 ? t(zero) : n === 1 ? t(one) : t(many, { n: n });
  }
  function nameOf(id) {
    var p = Store.person(id);
    return p.isMe ? p.name + ' (' + t('you') + ')' : p.name;
  }
  var toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2800);
  }
  function go(hash) { location.hash = hash; }

  var ICON = {
    board: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h6M7 13h10"/></svg>',
    activity: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M9 12l2 2 4-4"/></svg>',
    me: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/></svg>',
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>'
  };

  /* ---------- shared pieces ---------- */
  function nav(active) {
    function item(route, key) {
      return '<a href="#' + route + '" class="nav-item"' + (active === key ? ' aria-current="page"' : '') + '>' +
        ICON[key] + '<span>' + t(key) + '</span></a>';
    }
    return '<nav class="nav" aria-label="Main">' +
      item('', 'board') +
      '<a href="#new" class="nav-post">' + ICON.plus + '<span>' + t('post') + '</span></a>' +
      item('activity', 'activity') + item('me', 'me') + '</nav>';
  }

  function note(p) {
    var cls = 'note note-' + p.type + (p.done ? ' note-done' : '');
    var tags = '<span class="tag">' + t(p.type) + '</span>';
    if (p.done) tags += '<span class="tag tag-done">' + t('done') + '</span>';
    else if (p.urgent) tags += '<span class="tag tag-urgent">' + t('urgent') + '</span>';
    var meta = count(p.helpers.length, 'helpers0', 'helpers1', 'helpersN');
    if (p.replies.length) meta += ', ' + count(p.replies.length, 'replies1', 'replies1', 'repliesN');
    return '<li><a class="' + cls + '" href="#p/' + p.id + '">' +
      '<span class="note-top">' + tags + '<span class="note-cat"><span aria-hidden="true">' + CAT_ICON[p.cat] + '</span> ' + t('cat_' + p.cat) + '</span></span>' +
      '<span class="note-title">' + esc(txt(p.title)) + '</span>' +
      '<span class="note-foot"><span>' + esc(Store.person(p.authorId).name) + ', ' + ago(p.createdAt) + '</span><span>' + meta + '</span></span>' +
      '</a></li>';
  }

  function chip(act, value, label, on) {
    return '<button type="button" class="chip" data-act="' + act + '" data-v="' + value + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + label + '</button>';
  }

  function empty(msg, ctaLabel, attrs) {
    return '<div class="empty"><p>' + msg + '</p><a class="btn btn-quiet" ' + attrs + '>' + ctaLabel + '</a></div>';
  }

  /* ---------- views ---------- */
  function viewWelcome() {
    var l = lang();
    return '<main id="main" class="welcome">' +
      '<div class="brand"><span class="brand-mark" aria-hidden="true"></span>Voisin</div>' +
      '<h1 tabindex="-1">' + t('tagline') + '</h1>' +
      '<p class="lead">' + t('welcomeLead') + '</p>' +
      '<form data-form="join" novalidate>' +
      '<label for="w-name">' + t('yourName') + '</label>' +
      '<input id="w-name" name="name" autocomplete="given-name" maxlength="24" required>' +
      '<label for="w-area">' + t('yourArea') + '</label>' +
      '<input id="w-area" name="area" maxlength="40" required aria-describedby="w-hint">' +
      '<p class="hint" id="w-hint">' + t('areaHint') + '</p>' +
      '<button class="btn btn-main" type="submit">' + t('join') + '</button>' +
      '</form>' +
      '<div class="lang-row" role="group" aria-label="' + t('language') + '">' +
      chip('lang', 'en', 'English', l === 'en') + chip('lang', 'fr', 'Fran\u00e7ais', l === 'fr') +
      '</div></main>';
  }

  function viewBoard() {
    var u = Store.user();
    var all = Store.posts();
    var open = all.filter(function (p) { return !p.done; }).length;
    var list = all.filter(function (p) {
      return (ui.type === 'all' || p.type === ui.type) && (ui.cat === 'all' || p.cat === ui.cat);
    });
    var cats = chip('cat', 'all', t('anyCat'), ui.cat === 'all') + CATS.map(function (c) {
      return chip('cat', c, '<span aria-hidden="true">' + CAT_ICON[c] + '</span> ' + t('cat_' + c), ui.cat === c);
    }).join('');
    return '<main id="main">' +
      '<header class="head"><h1 tabindex="-1">' + t('hello', { name: esc(u.name) }) + '</h1>' +
      '<p>' + t('boardSub', { n: open, area: esc(u.area) }) + '</p></header>' +
      '<div class="seg" role="group" aria-label="' + t('board') + '">' +
      chip('type', 'all', t('all'), ui.type === 'all') + chip('type', 'need', t('needs'), ui.type === 'need') + chip('type', 'offer', t('offers'), ui.type === 'offer') +
      '</div>' +
      '<div class="scroller" role="group" aria-label="' + t('topic') + '">' + cats + '</div>' +
      (list.length ? '<ul class="notes">' + list.map(note).join('') + '</ul>'
        : !Store.ready() ? '<p class="empty">' + t('loading') + '</p>'
        : empty(t('emptyBoard'), t('emptyBoardCta'), 'href="#" data-act="clear"')) +
      '</main>' + nav('board');
  }

  function viewNew() {
    var need = ui.draftType === 'need';
    var cats = CATS.map(function (c, i) {
      return '<label class="pick"><input type="radio" name="cat" value="' + c + '"' + (i === 0 ? ' checked' : '') + '>' +
        '<span><span aria-hidden="true">' + CAT_ICON[c] + '</span> ' + t('cat_' + c) + '</span></label>';
    }).join('');
    return '<main id="main" class="page">' +
      '<header class="bar"><a class="icon-btn" href="#" aria-label="' + t('back') + '">' + ICON.back + '</a>' +
      '<h1 tabindex="-1">' + t('newTitle') + '</h1></header>' +
      '<form data-form="post" novalidate>' +
      '<div class="seg seg-big" role="group">' +
      chip('draft', 'need', t('iNeed'), need) + chip('draft', 'offer', t('iOffer'), !need) + '</div>' +
      '<label for="n-title">' + t('titleLabel') + '</label>' +
      '<input id="n-title" name="title" maxlength="80" placeholder="' + t(need ? 'titlePhNeed' : 'titlePhOffer') + '" aria-describedby="n-err">' +
      '<p class="error" id="n-err" hidden>' + t('titleMissing') + '</p>' +
      '<label for="n-body">' + t('bodyLabel') + '</label>' +
      '<textarea id="n-body" name="body" rows="3" maxlength="400" placeholder="' + t('bodyPh') + '"></textarea>' +
      '<fieldset><legend>' + t('topic') + '</legend><div class="picks">' + cats + '</div></fieldset>' +
      (need ? '<label class="check"><input type="checkbox" name="urgent"><span>' + t('urgentLabel') + '</span></label>' : '') +
      '<div class="dock"><button class="btn btn-main" type="submit">' + t('publish') + '</button></div>' +
      '</form></main>';
  }

  function viewDetail(id) {
    var p = Store.post(id);
    if (!p) {
      return '<main id="main" class="page"><header class="bar"><a class="icon-btn" href="#" aria-label="' + t('back') + '">' + ICON.back + '</a><h1 tabindex="-1">Voisin</h1></header>' +
        empty(t('notFound'), t('emptyHelpingCta'), 'href="#"') + '</main>';
    }
    var me = Store.user().id, mine = p.authorId === me, inIt = p.helpers.indexOf(me) >= 0;
    var author = Store.person(p.authorId);
    var tags = '<span class="tag">' + t(p.type) + '</span>' +
      (p.done ? '<span class="tag tag-done">' + t('done') + '</span>' : p.urgent ? '<span class="tag tag-urgent">' + t('urgent') + '</span>' : '');
    var helpers = p.helpers.length
      ? '<ul class="people">' + p.helpers.map(function (h) { return '<li>' + esc(nameOf(h)) + '</li>'; }).join('') + '</ul>'
      : '<p class="muted">' + t('helpers0') + '</p>';
    var replies = p.replies.length
      ? '<ul class="replies">' + p.replies.map(function (r) {
        return '<li' + (r.authorId === me ? ' class="own"' : '') + '><span class="who">' + esc(Store.person(r.authorId).name) + ', ' + ago(r.at) + '</span>' + esc(txt(r.text)) + '</li>';
      }).join('') + '</ul>'
      : '<p class="muted">' + t('noReplies') + '</p>';
    var action = '';
    if (p.done) action = '<p class="closed">' + t('closedNote') + '</p>';
    else if (mine) action = '<button class="btn btn-main" data-act="done" data-v="' + p.id + '">' + t('markDone') + '</button>';
    else action = '<button class="btn ' + (inIt ? 'btn-on' : 'btn-main') + '" data-act="help" data-v="' + p.id + '" aria-pressed="' + inIt + '">' +
      (inIt ? t('withdraw') : t(p.type === 'need' ? 'canHelp' : 'interested')) + '</button>';

    return '<main id="main" class="page">' +
      '<header class="bar"><a class="icon-btn" href="#" aria-label="' + t('back') + '">' + ICON.back + '</a><span class="bar-title">' + t('cat_' + p.cat) + '</span></header>' +
      '<article class="sheet note-' + p.type + (p.done ? ' note-done' : '') + '">' +
      '<div class="note-top">' + tags + '<span class="note-cat"><span aria-hidden="true">' + CAT_ICON[p.cat] + '</span></span></div>' +
      '<h1 tabindex="-1">' + esc(txt(p.title)) + '</h1>' +
      (txt(p.body) ? '<p class="body">' + esc(txt(p.body)) + '</p>' : '') +
      '<p class="signed">' + t('by', { name: esc(nameOf(p.authorId)) }) + ', ' + ago(p.createdAt) +
      (author.thanks ? ' <span class="thanks-pill">\u2665 ' + author.thanks + '</span>' : '') + '</p>' +
      '</article>' +
      '<section><h2>' + t('whoIsIn') + '</h2>' + helpers + '</section>' +
      '<section><h2>' + t('replies') + '</h2>' + replies +
      (p.done ? '' : '<form class="reply" data-form="reply" data-v="' + p.id + '"><label class="sr" for="r-text">' + t('replyPh') + '</label>' +
        '<input id="r-text" name="text" maxlength="240" placeholder="' + t('replyPh') + '" autocomplete="off"><button class="btn btn-quiet" type="submit">' + t('send') + '</button></form>') +
      '</section>' +
      (mine ? '<button class="link-danger" data-act="remove" data-v="' + p.id + '">' + t('remove') + '</button>' : '') +
      '<div class="dock">' + action + '</div></main>';
  }

  function viewActivity() {
    var me = Store.user().id;
    var list = Store.posts().filter(function (p) {
      return ui.tab === 'mine' ? p.authorId === me : p.helpers.indexOf(me) >= 0;
    });
    var body = list.length ? '<ul class="notes">' + list.map(note).join('') + '</ul>'
      : ui.tab === 'mine' ? empty(t('emptyMine'), t('emptyMineCta'), 'href="#new"')
        : empty(t('emptyHelping'), t('emptyHelpingCta'), 'href="#"');
    return '<main id="main"><header class="head"><h1 tabindex="-1">' + t('activity') + '</h1></header>' +
      '<div class="seg" role="group">' + chip('tab', 'mine', t('mine'), ui.tab === 'mine') + chip('tab', 'helping', t('helping'), ui.tab === 'helping') + '</div>' +
      body + '</main>' + nav('activity');
  }

  function viewMe() {
    var u = Store.user(), posts = Store.posts();
    var posted = posts.filter(function (p) { return p.authorId === u.id; }).length;
    var joined = posts.filter(function (p) { return p.helpers.indexOf(u.id) >= 0; }).length;
    function stat(n, label) { return '<li><strong>' + n + '</strong><span>' + label + '</span></li>'; }
    return '<main id="main"><header class="head"><h1 tabindex="-1">' + esc(u.name) + '</h1><p>' + esc(u.area) + '</p></header>' +
      '<ul class="stats">' + stat(Store.person(u.id).thanks, t('thanks')) + stat(posted, t('notesPosted')) + stat(joined, t('timesIn')) + '</ul>' +
      '<form data-form="profile" novalidate>' +
      '<label for="m-name">' + t('yourName') + '</label><input id="m-name" name="name" maxlength="24" value="' + esc(u.name) + '">' +
      '<label for="m-area">' + t('yourArea') + '</label><input id="m-area" name="area" maxlength="40" value="' + esc(u.area) + '">' +
      '<button class="btn btn-quiet" type="submit">' + t('save') + '</button></form>' +
      '<section><h2>' + t('language') + '</h2><div class="seg" role="group">' +
      chip('lang', 'en', 'English', u.lang === 'en') + chip('lang', 'fr', 'Fran\u00e7ais', u.lang === 'fr') + '</div></section>' +
      '<section><h2>' + t('textSize') + '</h2><div class="seg" role="group">' +
      chip('size', 'normal', t('sizeNormal'), !u.large) + chip('size', 'large', t('sizeLarge'), !!u.large) + '</div></section>' +
      '<p class="muted small">' + t(Store.shared ? 'sharedNote' : 'demoNote') + '</p>' +
      '<button class="link-danger" data-act="reset">' + t('reset') + '</button>' +
      '</main>' + nav('me');
  }

  /* ---------- render and routing ---------- */
  function render(keepFocus) {
    var u = Store.user();
    document.documentElement.lang = lang();
    document.documentElement.classList.toggle('large', !!(u && u.large));
    var route = location.hash.replace(/^#/, '');
    var html;
    if (!u) html = viewWelcome();
    else if (route === 'new') html = viewNew();
    else if (route === 'activity') html = viewActivity();
    else if (route === 'me') html = viewMe();
    else if (route.indexOf('p/') === 0) html = viewDetail(route.slice(2));
    else html = viewBoard();
    app.innerHTML = html;
    if (!keepFocus) {
      window.scrollTo(0, 0);
      var h = app.querySelector('h1');
      if (h) h.focus({ preventScroll: true });
    }
  }
  /* Re-render after an action and put focus back on the control that was used. */
  function refresh(act, v) {
    render(true);
    var el = app.querySelector('[data-act="' + act + '"]' + (v ? '[data-v="' + v + '"]' : ''));
    if (el) el.focus({ preventScroll: true });
  }

  window.addEventListener('hashchange', function () { render(false); });

  /* ---------- actions ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act'), v = el.getAttribute('data-v');
    if (act === 'type') { ui.type = v; refresh(act, v); }
    else if (act === 'cat') {
      var sc = app.querySelector('.scroller'), x = sc ? sc.scrollLeft : 0;
      ui.cat = v; refresh(act, v);
      sc = app.querySelector('.scroller'); if (sc) sc.scrollLeft = x;
    }
    else if (act === 'clear') { e.preventDefault(); ui.type = 'all'; ui.cat = 'all'; render(false); }
    else if (act === 'tab') { ui.tab = v; refresh(act, v); }
    else if (act === 'draft') {
      var f = app.querySelector('[data-form="post"]');
      var keep = { title: f.elements.title.value, body: f.elements.body.value, cat: f.elements.cat.value };
      ui.draftType = v; refresh(act, v);
      f = app.querySelector('[data-form="post"]');
      f.elements.title.value = keep.title; f.elements.body.value = keep.body; f.elements.cat.value = keep.cat;
    }
    else if (act === 'lang') {
      if (Store.user()) Store.setUser({ lang: v }); else {
        var wf = app.querySelector('[data-form="join"]');
        var kept = wf ? { name: wf.elements.name.value, area: wf.elements.area.value } : null;
        ui.lang = v; refresh(act, v);
        wf = app.querySelector('[data-form="join"]');
        if (wf && kept) { wf.elements.name.value = kept.name; wf.elements.area.value = kept.area; }
        return;
      }
      refresh(act, v);
    }
    else if (act === 'size') { Store.setUser({ large: v === 'large' }); refresh(act, v); }
    else if (act === 'help') {
      var p = Store.post(v), joined = Store.toggleHelper(v);
      toast(joined ? t('joined', { name: Store.person(p.authorId).name }) : t('withdrawn'));
      refresh(act, v);
    }
    else if (act === 'done') {
      var n = Store.markDone(v);
      toast(n === 0 ? t('markedDone') : n === 1 ? t('thanksSent1') : t('thanksSentN', { n: n }));
      render(false);
    }
    else if (act === 'remove') {
      if (confirm(t('removeConfirm'))) { Store.removePost(v); toast(t('removed')); go(''); }
    }
    else if (act === 'reset') {
      if (confirm(t('resetConfirm'))) { Store.reset(); ui = { type: 'all', cat: 'all', tab: 'mine', draftType: 'need' }; if (location.hash) go(''); else render(false); }
    }
  });

  document.addEventListener('submit', function (e) {
    var f = e.target, kind = f.getAttribute('data-form');
    if (!kind) return;
    e.preventDefault();
    if (kind === 'join' || kind === 'profile') {
      var name = f.elements.name.value.trim(), area = f.elements.area.value.trim();
      if (!name) { f.elements.name.focus(); return; }
      if (!area) { f.elements.area.focus(); return; }
      if (kind === 'join') { Store.setUser({ name: name, area: area, lang: lang() }); render(false); }
      else { Store.setUser({ name: name, area: area }); toast(t('saved')); render(true); }
    }
    else if (kind === 'post') {
      var title = f.elements.title.value.trim();
      if (!title) {
        f.querySelector('.error').hidden = false;
        f.elements.title.setAttribute('aria-invalid', 'true'); f.elements.title.focus(); return;
      }
      var p = Store.addPost({
        type: ui.draftType, title: title, body: f.elements.body.value.trim(), cat: f.elements.cat.value,
        urgent: !!(f.elements.urgent && f.elements.urgent.checked)
      });
      ui.draftType = 'need';
      toast(t('published'));
      history.replaceState(null, '', '#');
      go('p/' + p.id);
    }
    else if (kind === 'reply') {
      var text = f.elements.text.value.trim();
      if (!text) { f.elements.text.focus(); return; }
      Store.addReply(f.getAttribute('data-v'), text);
      render(true);
      var input = app.querySelector('#r-text'); if (input) input.focus();
    }
  });

  /* Shared board: redraw when neighbors change something, without disturbing someone who is typing. */
  Store.on('change', function () {
    var a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) return;
    if (location.hash === '#new' || !Store.user()) return;
    var y = window.scrollY, sc = app.querySelector('.scroller'), x = sc ? sc.scrollLeft : 0;
    render(true);
    sc = app.querySelector('.scroller'); if (sc) sc.scrollLeft = x;
    window.scrollTo(0, y);
  });
  var lastError = 0;
  Store.on('error', function () {
    if (Date.now() - lastError < 30000) return;
    lastError = Date.now(); toast(t('offline'));
  });

  render(false);
  Store.sync();
})();
