/* Stand-in for supabase-js in tests: the same calls the site makes, answered by the test server. */
(function () {
  function api(op, body) { return fetch('/__db/' + op, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) { return r.json(); }); }
  function sess() { try { return JSON.parse(localStorage.getItem('stub_session')); } catch (e) { return null; } }
  function who() { var s = sess(); return s && s.user; }
  function client() {
    return {
      auth: {
        getSession: function () { return Promise.resolve({ data: { session: sess() } }); },
        signInWithPassword: function (c) { return api('signin', c).then(function (r) { if (r.error) return { data: null, error: r.error }; localStorage.setItem('stub_session', JSON.stringify(r.session)); return { data: { session: r.session }, error: null }; }); },
        signOut: function () { localStorage.removeItem('stub_session'); return Promise.resolve({ error: null }); }
      },
      rpc: function (name) { return api('rpc', { name: name, user: who() }).then(function (r) { return { data: r.data === undefined ? null : r.data, error: r.error || null }; }); },
      from: function (table) {
        var q = { table: table, filters: [] };
        var th = {
          select: function () { return th; },
          like: function (col, pat) { q.filters.push(['like', col, pat]); return th; },
          not: function (col, op, pat) { q.filters.push(['notlike', col, pat]); return th; },
          upsert: function (row) { return api('upsert', { row: row, user: who() }).then(function (r) { return { error: r.error || null }; }); },
          then: function (res, rej) { return api('select', { q: q, user: who() }).then(function (r) { return { data: r.data || null, error: r.error || null }; }).then(res, rej); }
        };
        return th;
      }
    };
  }
  window.supabase = { createClient: function () { return client(); } };
})();
