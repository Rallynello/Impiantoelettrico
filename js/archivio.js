/* Archivio sul telefono (IndexedDB) e collegamento al motore di calcolo (Web Worker). */
const Archivio = (() => {
  let dbp = null;
  function db() {
    if (!dbp) dbp = new Promise((ok, ko) => {
      const r = indexedDB.open("impianto-elettrico", 1);
      r.onupgradeneeded = () => {
        const d = r.result;
        d.createObjectStore("progetti", { keyPath: "id" });
        d.createObjectStore("risultati", { keyPath: "id" });
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
    return dbp;
  }
  async function op(store, modo, fn) {
    const d = await db();
    return new Promise((ok, ko) => {
      const tx = d.transaction(store, modo);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => ok(req && req.result);
      tx.onerror = tx.onabort = () => ko(tx.error || new DOMException("scrittura annullata", "AbortError"));   // la memoria piena arriva come abort
    });
  }
  /* scrive il progetto solo se nell'archivio c'è ancora la versione da cui si è partiti; false = l'ha cambiato un'altra finestra */
  async function salvaSe(p, vista) {
    const x = await impacchetta(p), d = await db();
    return new Promise((ok, ko) => {
      const tx = d.transaction("progetti", "readwrite"), s = tx.objectStore("progetti"), r = s.get(p.id);
      let fatto = false, guasto = null;
      r.onsuccess = () => {
        if (!r.result || r.result.aggiornato !== vista) return;
        try { s.put(x); fatto = true; } catch (e) { guasto = e; tx.abort(); }
      };
      tx.oncomplete = () => ok(fatto);
      tx.onerror = tx.onabort = () => ko(guasto || tx.error || new DOMException("scrittura annullata", "AbortError"));
    });
  }
  // Safari (WebKit) in alcune versioni non salva i Blob in IndexedDB: li converto in byte e ritorno.
  async function impacchetta(v) {
    if (v instanceof Blob) return { __blob: await v.arrayBuffer(), tipo: v.type };
    if (Array.isArray(v)) return Promise.all(v.map(impacchetta));
    if (v && typeof v === "object" && v.constructor === Object) {
      const o = {};
      for (const [k, x] of Object.entries(v)) o[k] = await impacchetta(x);
      return o;
    }
    return v;
  }
  function spacchetta(v) {
    if (Array.isArray(v)) return v.map(spacchetta);
    if (v && typeof v === "object" && v.constructor === Object) {
      if (v.__blob) return new Blob([v.__blob], { type: v.tipo || "" });
      const o = {};
      for (const [k, x] of Object.entries(v)) o[k] = spacchetta(x);
      return o;
    }
    return v;
  }
  const scrivi = (store, v) => impacchetta(v).then(x => op(store, "readwrite", s => s.put(x)));
  return {
    tutti: () => op("progetti", "readonly", s => s.getAll()).then(spacchetta),
    leggi: id => op("progetti", "readonly", s => s.get(id)).then(spacchetta),
    salva: p => scrivi("progetti", p),
    salvaSe,
    elimina: async id => { await op("progetti", "readwrite", s => s.delete(id)); await op("risultati", "readwrite", s => s.delete(id)); },
    leggiRisultati: id => op("risultati", "readonly", s => s.get(id)).then(spacchetta),
    salvaRisultati: r => scrivi("risultati", r),
  };
})();

const Motore = (() => {
  let w = null, n = 0, pronto = false;
  const attese = new Map();
  let suAvanzamento = () => {};
  function worker() {
    if (w) return w;
    w = new Worker("js/motore.js");
    w.onmessage = (e) => {
      const m = e.data;
      if (m.tipo === "avanzamento") { if (m.perc >= 100) pronto = true; return suAvanzamento(m.testo, m.perc); }
      const a = attese.get(m.id);
      if (!a) return;
      attese.delete(m.id);
      m.ok ? a.ok(m.res) : a.ko(new Error(m.errore));
    };
    w.onerror = (e) => { for (const a of attese.values()) a.ko(new Error(e.message || "errore del motore")); attese.clear(); };
    return w;
  }
  function chiama(cmd, args, trasf) {
    return new Promise((ok, ko) => {
      const id = ++n;
      attese.set(id, { ok, ko });
      worker().postMessage({ id, cmd, args }, trasf || []);
    });
  }
  return {
    chiama,
    avvia: () => chiama("avvia"),
    get pronto() { return pronto; },
    set avanzamento(f) { suAvanzamento = f; },
  };
})();
