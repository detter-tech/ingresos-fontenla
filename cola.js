/* Cola de fichadas: la usan la pantalla y el service worker. Nada se borra del celular hasta que el servidor confirma. */
var API = 'https://script.google.com/macros/s/AKfycbyIKBx6g4H6Hv1yuskY4QwlSpA84l6STvF9OYCX7CfGJew-haBIRP2Qi3dgqbhLJgRe/exec';
function db_() {
  return new Promise(function (ok, no) {
    var r = indexedDB.open('fichadas', 1);
    r.onupgradeneeded = function () { ['cola', 'pasos', 'kv'].forEach(function (n) { r.result.createObjectStore(n, { keyPath: 'id' }); }); };
    r.onsuccess = function () { ok(r.result); }; r.onerror = function () { no(r.error); };
  });
}
function tx_(store, modo, f) {
  return db_().then(function (d) {
    return new Promise(function (ok, no) {
      var t = d.transaction(store, modo), q = f(t.objectStore(store));
      t.oncomplete = function () { d.close(); ok(q && q.result); }; t.onerror = t.onabort = function () { d.close(); no(t.error); };
    });
  });
}
function poner(s, o) { return tx_(s, 'readwrite', function (x) { return x.put(o); }); }
function sacar(s, id) { return tx_(s, 'readwrite', function (x) { return x.delete(id); }); }
function traer(s, id) { return tx_(s, 'readonly', function (x) { return x.get(id); }); }
function todos(s) { return tx_(s, 'readonly', function (x) { return x.getAll(); }); }
function pedir(fn, args, ms) {
  var c = new AbortController(), t = setTimeout(function () { c.abort(); }, ms || 20000);
  return fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: fn, args: args }), signal: c.signal })
    .then(function (r) { return r.json(); })
    .then(function (r) { clearTimeout(t); if (!r || r.error) throw new Error('servidor'); return r; }, function (e) { clearTimeout(t); throw e; });
}
var enviando_ = null;
/** Envía todo lo pendiente en orden. Repetir no duplica: cada fichada lleva un número único. Si queda algo sin mandar, falla (así el sistema reintenta). */
function enviarTodo() {
  return enviando_ || (enviando_ = todos('cola').then(function (l) {
    return l.filter(function (x) { return !x.rechazo; }).sort(function (a, b) { return a.t - b.t; }).reduce(function (p, x) {
      return p.then(function () {
        var d = Object.assign({}, x.d, { id: x.id, capMs: x.t, envMs: Date.now() });
        return pedir('registrar', [d], 25000).then(function (r) { return r.ok ? sacar('cola', x.id) : poner('cola', Object.assign(x, { rechazo: r.message || 'Rechazada' })); });
      });
    }, Promise.resolve());
  }).then(function () { return todos('pasos'); }).then(function (l) {
    return l.filter(function (x) { return Date.now() - x.t > 120000; }).reduce(function (p, x) {
      return p.then(function () { return x.dni || /falló|fuera/.test(x.txt) ? pedir('logPasos', [x]) : null; }).then(function () { return sacar('pasos', x.id); });
    }, Promise.resolve());
  }).then(function () { enviando_ = null; }, function (e) { enviando_ = null; throw e; }));
}
