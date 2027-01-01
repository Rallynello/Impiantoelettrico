/* Funzionamento senza rete: l'app e il motore di calcolo restano nel telefono dopo la prima apertura. */
const VERSIONE = "b8153d88e0";
const CACHE = "impianto-" + VERSIONE;
// librerie grandi che cambiano di rado: cache separata, sopravvive agli aggiornamenti dell'app (si scaricano una volta sola)
const CACHE_LIB = "impianto-lib-pyodide-0.26.4-pdfjs-3.11.174-tesseract-7.0.0";
const FILE = [
  "./", "index.html", "css/stile.css", "js/tema.js", "js/lingua.js", "js/en.js", "js/es.js", "js/fr.js", "js/de.js", "js/paesi.js", "js/archivio.js", "js/editor.js", "js/piani.js", "js/icone.js", "js/prezzi.js", "js/listino.js", "js/cei.js", "js/officina.js", "js/spagna.js", "js/aperture.js", "js/norme.js", "js/dispositivi.js", "js/accessori.js", "js/inizio.js", "js/stanze.js", "js/riconosci.js", "js/app.js", "js/quadro.js", "js/cantiere.js", "js/legale.js", "js/aiuto.js", "js/segnala.js", "js/motore.js", "legale/legale.css", "legale/condizioni.html", "legale/condizioni-en.html", "legale/privacy.html", "legale/privacy-en.html", "legale/licenze.html", "legale/licenze-en.html", "legale/condizioni-es.html", "legale/privacy-es.html", "legale/licenze-es.html", "legale/condizioni-fr.html", "legale/privacy-fr.html", "legale/licenze-fr.html", "legale/condizioni-de.html", "legale/privacy-de.html", "legale/licenze-de.html",
  "manifest.webmanifest", "icone/icona-180.png", "icone/icona-192.png", "icone/icona-512.png", "esempio.zip",
  "py/generatore_impianto.py", "py/modello.py", "py/proposta.py", "py/stampe_cantiere.py", "py/bridge.py", "py/lingua.py", "py/spagna.py",
  "py/wheels/et_xmlfile-2.0.0-py3-none-any.whl", "py/wheels/openpyxl-3.1.5-py2.py3-none-any.whl",
  "fonts/LiberationSans-Regular.ttf", "fonts/LiberationSans-Bold.ttf",
];
const LIB = [
  "pyodide/pyodide.js", "pyodide/pyodide.asm.js", "pyodide/pyodide.asm.wasm", "pyodide/python_stdlib.zip",
  "pyodide/pyodide-lock.json", "pyodide/sqlite3-1.0.0.zip", "pyodide/pillow-10.2.0-cp312-cp312-pyodide_2024_0_wasm32.whl",
  "pdfjs/pdf.min.js", "pdfjs/pdf.worker.min.js",
  "ocr/tesseract.min.js", "ocr/worker.min.js", "ocr/tesseract-core-lstm.wasm.js", "ocr/ita.traineddata.gz",
];
const url = f => new URL(f, self.registration.scope).href;
const libreria = u => /\/(pyodide|pdfjs|ocr)\//.test(new URL(u).pathname);

/* librerie mancanti: prima da una cache vecchia (aggiornamento senza riscaricare), poi dalla rete */
async function completaLib(daRete) {
  const lib = await caches.open(CACHE_LIB);
  for (const f of LIB) {
    const u = url(f);
    if (await lib.match(u)) continue;
    const vecchia = await caches.match(u, { ignoreSearch: true });
    if (vecchia) { await lib.put(u, vecchia); continue; }
    if (daRete) { try { const r = await fetch(u); if (r.ok) await lib.put(u, r); } catch (e) { /* senza rete: riprova la prossima volta */ } }
  }
}
// «reload»: i file nuovi arrivano dalla rete. Senza, il browser darebbe quelli tenuti in memoria (il sito li dichiara validi 10
// minuti) e la versione nuova resterebbe con dentro i file vecchi
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(completaLib(false)
    .then(() => caches.keys())
    .then(ks => Promise.all(ks.filter(k => k.startsWith("impianto-") && k !== CACHE && k !== CACHE_LIB).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
let completando = null;   // una sola richiesta alla volta (la pagina può chiederlo più volte)
self.addEventListener("message", e => {
  if (e.data !== "completa-offline") return;
  if (!completando) completando = completaLib(true).finally(() => { completando = null; });
  e.waitUntil(completando);
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  if (libreria(e.request.url)) {
    e.respondWith(caches.open(CACHE_LIB).then(async lib => {
      const r = await lib.match(e.request, { ignoreSearch: true });
      if (r) return r;
      const n = await fetch(e.request);
      if (n.ok) lib.put(e.request, n.clone()).catch(() => {});
      return n;
    }));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
