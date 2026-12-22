/* Data layer. Everything the app reads or writes goes through Store.
   Two modes:
   - shared: config.js holds a Supabase URL and key, so every phone sees the same board.
   - local:  config.js is empty, notes stay on the device with sample neighbors.
   The app always reads from an in-memory copy, so the interface never waits on the network. */
(function () {
  var cfg = window.VOISIN_CONFIG || {};
  var URL_ = (cfg.supabaseUrl || '').replace(/\/+$/, '');
  var API_KEY = cfg.supabaseKey || '';
  var SHARED = !!(URL_ && API_KEY);
  var KEY = SHARED ? 'voisin.shared.v1' : 'voisin.v1';
  var MIN = 60 * 1000, HOUR = 60 * MIN, DAY = 24 * HOUR;
  var POLL_MS = 6000;

  function seed() {
    var now = Date.now();
    return {
      user: null,
      people: {
        p1: { name: 'Amina', thanks: 12 },
        p2: { name: 'Jean-Marc', thanks: 7 },
        p3: { name: 'Sofia', thanks: 4 },
        p4: { name: 'Kenji', thanks: 9 },
        p5: { name: 'Mrs. Okafor', thanks: 15 },
        p6: { name: 'Lucas', thanks: 2 }
      },
      posts: [
        {
          id: 's1', type: 'need', cat: 'errands', urgent: true, done: false, authorId: 'p5',
          createdAt: now - 40 * MIN,
          title: { en: 'Could someone pick up my prescription?', fr: 'Quelqu\u2019un peut-il r\u00e9cup\u00e9rer mon ordonnance ?' },
          body: { en: 'The pharmacy on the corner closes at 7 pm and my knee is bad today. It is already paid for.', fr: 'La pharmacie du coin ferme \u00e0 19 h et mon genou me fait mal aujourd\u2019hui. C\u2019est d\u00e9j\u00e0 pay\u00e9.' },
          helpers: ['p1'],
          replies: [{ id: 'r1', authorId: 'p1', at: now - 25 * MIN, text: { en: 'I walk past at 6. I will bring it up to you.', fr: 'Je passe devant \u00e0 18 h. Je vous la monte.' } }]
        },
        {
          id: 's2', type: 'offer', cat: 'tools', urgent: false, done: false, authorId: 'p2',
          createdAt: now - 3 * HOUR,
          title: { en: 'Drill and ladder to lend', fr: 'Perceuse et \u00e9chelle \u00e0 pr\u00eater' },
          body: { en: 'Free all week. Ring at number 14, ground floor.', fr: 'Disponibles toute la semaine. Sonnez au 14, rez-de-chauss\u00e9e.' },
          helpers: [], replies: []
        },
        {
          id: 's3', type: 'need', cat: 'skills', urgent: false, done: false, authorId: 'p4',
          createdAt: now - 5 * HOUR,
          title: { en: 'Help filling in an online form', fr: 'Aide pour remplir un formulaire en ligne' },
          body: { en: 'It is a housing form and I am not sure about two pages. Twenty minutes with someone patient would do it.', fr: 'C\u2019est un formulaire de logement et deux pages me posent probl\u00e8me. Vingt minutes avec quelqu\u2019un de patient suffiraient.' },
          helpers: [], replies: []
        },
        {
          id: 's4', type: 'offer', cat: 'rides', urgent: false, done: false, authorId: 'p3',
          createdAt: now - 1 * DAY,
          title: { en: 'Driving to the market on Saturday, 2 seats free', fr: 'Je vais au march\u00e9 samedi en voiture, 2 places libres' },
          body: { en: 'Leaving at 9, back before noon. Room in the boot for bags.', fr: 'D\u00e9part \u00e0 9 h, retour avant midi. De la place dans le coffre pour les sacs.' },
          helpers: ['p5'],
          replies: [{ id: 'r2', authorId: 'p5', at: now - 20 * HOUR, text: { en: 'I would love a seat, thank you Sofia.', fr: 'Je prends volontiers une place, merci Sofia.' } }]
        },
        {
          id: 's5', type: 'need', cat: 'care', urgent: false, done: false, authorId: 'p6',
          createdAt: now - 1 * DAY - 4 * HOUR,
          title: { en: 'Someone to water my plants for a week', fr: 'Quelqu\u2019un pour arroser mes plantes une semaine' },
          body: { en: 'Away from the 2nd to the 9th. Six plants, twice in the week is enough.', fr: 'Absent du 2 au 9. Six plantes, deux arrosages dans la semaine suffisent.' },
          helpers: ['p2', 'p3'], replies: []
        },
        {
          id: 's6', type: 'offer', cat: 'care', urgent: false, done: false, authorId: 'p1',
          createdAt: now - 2 * DAY,
          title: { en: 'Coffee and a chat on Thursday afternoons', fr: 'Caf\u00e9 et discussion le jeudi apr\u00e8s-midi' },
          body: { en: 'New here or just fancy company? My door is open from 3 pm.', fr: 'Nouveau dans le quartier ou envie de compagnie ? Ma porte est ouverte d\u00e8s 15 h.' },
          helpers: [], replies: []
        },
        {
          id: 's7', type: 'need', cat: 'tools', urgent: false, done: true, authorId: 'p3',
          createdAt: now - 3 * DAY,
          title: { en: 'Borrow a bike pump', fr: 'Emprunter une pompe \u00e0 v\u00e9lo' },
          body: { en: 'Flat tyre before work tomorrow.', fr: 'Pneu \u00e0 plat avant le travail demain.' },
          helpers: ['p2'], replies: []
        }
      ]
    };
  }

  var db;
  var ready = !SHARED;          // shared mode is ready after the first successful pull
  var listeners = { change: [], error: [] };
  function emit(kind) { listeners[kind].forEach(function (fn) { fn(); }); }

  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
    if (!db || !db.posts) db = SHARED ? { user: null, people: {}, posts: [] } : seed();
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* private mode: keep in memory */ }
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---------- shared backend (Supabase REST) ---------- */
  var pending = 0, writeVersion = 0;

  function api(method, path, body, prefer) {
    return fetch(URL_ + '/rest/v1/' + path, {
      method: method,
      headers: {
        apikey: API_KEY, Authorization: 'Bearer ' + API_KEY,
        'Content-Type': 'application/json', Prefer: prefer || 'return=minimal'
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text().then(function (s) { return s ? JSON.parse(s) : null; });
    });
  }

  /* Send a change to the server. The in-memory copy is already updated. */
  function push(method, path, body, prefer) {
    if (!SHARED) return;
    pending++; writeVersion++;
    api(method, path, body, prefer)
      .catch(function () { emit('error'); })
      .then(function () { pending--; if (!pending) pull(); });
  }

  function pull() {
    if (!SHARED) return Promise.resolve();
    var startedAt = writeVersion;
    return Promise.all([
      api('GET', 'people?select=id,name,thanks'),
      api('GET', 'posts?select=*,helpers(person_id),replies(*)&order=created_at.desc&limit=200')
    ]).then(function (res) {
      if (pending || startedAt !== writeVersion) return;   // a newer local change is on its way
      var people = {};
      res[0].forEach(function (p) { people[p.id] = { name: p.name, thanks: p.thanks }; });
      var posts = res[1].map(function (p) {
        return {
          id: p.id, type: p.type, cat: p.cat, title: p.title, body: p.body,
          urgent: p.urgent, done: p.done, authorId: p.author_id,
          createdAt: Date.parse(p.created_at),
          helpers: (p.helpers || []).map(function (h) { return h.person_id; }),
          replies: (p.replies || []).map(function (r) {
            return { id: r.id, authorId: r.author_id, at: Date.parse(r.created_at), text: r.text };
          }).sort(function (a, b) { return a.at - b.at; })
        };
      });
      var before = JSON.stringify([db.people, db.posts]);
      db.people = people; db.posts = posts;
      var wasReady = ready; ready = true;
      if (!wasReady || before !== JSON.stringify([people, posts])) { save(); emit('change'); }
    }).catch(function () {
      if (!ready) { ready = true; emit('change'); }
      emit('error');
    });
  }

  load();

  if (SHARED) {
    /* Make sure this device's profile exists online, even if the first attempt failed. */
    if (db.user && db.user.name) {
      push('POST', 'people?on_conflict=id', { id: db.user.id, name: db.user.name, area: db.user.area },
        'resolution=merge-duplicates,return=minimal');
    }
    setInterval(function () { if (!document.hidden) pull(); }, POLL_MS);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) pull(); });
  }

  window.Store = {
    shared: SHARED,
    ready: function () { return ready; },
    on: function (kind, fn) { listeners[kind].push(fn); },
    sync: pull,

    user: function () { return db.user; },
    setUser: function (patch) {
      if (!db.user) db.user = { id: 'u' + uid(), lang: 'en', large: false };
      for (var k in patch) db.user[k] = patch[k];
      var me = db.people[db.user.id] || { thanks: 0 };
      me.name = db.user.name;
      db.people[db.user.id] = me;
      save();
      if ('name' in patch || 'area' in patch) {
        push('POST', 'people?on_conflict=id',
          { id: db.user.id, name: db.user.name, area: db.user.area },
          'resolution=merge-duplicates,return=minimal');
      }
    },
    person: function (id) {
      var p = db.people[id] || { name: '?', thanks: 0 };
      return { name: p.name, thanks: p.thanks || 0, isMe: !!(db.user && id === db.user.id) };
    },
    posts: function () {
      return db.posts.slice().sort(function (a, b) {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return b.createdAt - a.createdAt;
      });
    },
    post: function (id) {
      for (var i = 0; i < db.posts.length; i++) if (db.posts[i].id === id) return db.posts[i];
      return null;
    },
    addPost: function (p) {
      p.id = uid(); p.authorId = db.user.id; p.createdAt = Date.now();
      p.done = false; p.helpers = []; p.replies = [];
      db.posts.push(p); save();
      push('POST', 'posts', {
        id: p.id, type: p.type, cat: p.cat, title: p.title, body: p.body,
        urgent: p.urgent, author_id: p.authorId
      });
      return p;
    },
    toggleHelper: function (id) {
      var p = this.post(id), me = db.user.id, i = p.helpers.indexOf(me);
      if (i >= 0) {
        p.helpers.splice(i, 1);
        push('DELETE', 'helpers?post_id=eq.' + encodeURIComponent(id) + '&person_id=eq.' + encodeURIComponent(me));
      } else {
        p.helpers.push(me);
        push('POST', 'helpers?on_conflict=post_id,person_id', { post_id: id, person_id: me },
          'resolution=ignore-duplicates,return=minimal');
      }
      save(); return i < 0;
    },
    addReply: function (id, text) {
      var r = { id: uid(), authorId: db.user.id, at: Date.now(), text: text };
      this.post(id).replies.push(r); save();
      push('POST', 'replies', { id: r.id, post_id: id, author_id: r.authorId, text: text });
    },
    markDone: function (id) {
      var p = this.post(id); p.done = true;
      p.helpers.forEach(function (h) { if (db.people[h]) db.people[h].thanks = (db.people[h].thanks || 0) + 1; });
      save();
      push('POST', 'rpc/mark_done', { p_id: id });
      return p.helpers.length;
    },
    removePost: function (id) {
      db.posts = db.posts.filter(function (p) { return p.id !== id; }); save();
      push('DELETE', 'posts?id=eq.' + encodeURIComponent(id));
    },
    /* Forget this device. On a shared board the notes themselves stay online. */
    reset: function () {
      try { localStorage.removeItem(KEY); } catch (e) {}
      db = SHARED ? { user: null, people: db.people, posts: db.posts } : seed();
    }
  };
})();
