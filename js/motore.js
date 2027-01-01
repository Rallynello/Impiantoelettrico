/* Motore di calcolo: Python (Pyodide) in un Web Worker, così l'interfaccia resta fluida durante il calcolo.
   Usa gli stessi file Python del programma per PC (copiati in ../py da prepara.py). */
const BASE = new URL("../", self.location).href;
importScripts(BASE + "pyodide/pyodide.js");

const FILE_PY = ["generatore_impianto.py", "modello.py", "proposta.py", "stampe_cantiere.py", "bridge.py", "lingua.py", "spagna.py"];
const FONT = ["LiberationSans-Regular.ttf", "LiberationSans-Bold.ttf"];
const RUOTE = ["et_xmlfile-2.0.0-py3-none-any.whl", "openpyxl-3.1.5-py2.py3-none-any.whl"];
let py = null, bridge = null, pronto = null;

async function scarica(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error("download non riuscito: " + url);
  return new Uint8Array(await r.arrayBuffer());
}

function stato(testo, perc) { self.postMessage({ tipo: "avanzamento", testo, perc }); }

/* i file grandi si scaricano prima, mostrando i MB: su rete lenta la barra avanza invece di restare ferma.
   Poi Pyodide li ritrova nella memoria dell'app (service worker), senza riscaricarli. */
const GRANDI = ["pyodide/pyodide.asm.wasm", "pyodide/python_stdlib.zip", "pyodide/pillow-10.2.0-cp312-cp312-pyodide_2024_0_wasm32.whl",
  "pyodide/sqlite3-1.0.0.zip", "pyodide/pyodide.asm.js"];
async function scaricaGrandi() {
  const mancano = [];
  for (const f of GRANDI) if (!(self.caches && await caches.match(BASE + f, { ignoreSearch: true }))) mancano.push(BASE + f);
  if (!mancano.length) return;
  const risposte = await Promise.all(mancano.map(u => fetch(u).then(r => { if (!r.ok) throw new Error("download non riuscito: " + u); return r; })));
  const totale = risposte.reduce((s, r) => s + (+r.headers.get("Content-Length") || 0), 0) || 18e6;
  let preso = 0, ultimo = 0;
  await Promise.all(risposte.map(async r => {
    if (!r.body) { preso += (await r.arrayBuffer()).byteLength; return; }
    const rd = r.body.getReader();
    for (;;) {
      const { done, value } = await rd.read();
      if (done) break;
      preso += value.byteLength;
      if (Date.now() - ultimo > 300) { ultimo = Date.now(); stato(`Scarico il motore di calcolo: ${(preso / 1048576).toFixed(1)} di ${(totale / 1048576).toFixed(0)} MB`, 2 + 58 * Math.min(1, preso / totale)); }
    }
  }));
}

async function avvia() {
  stato("Preparo il motore di calcolo…", 2);
  await scaricaGrandi();
  stato("Avvio Python…", 62);
  py = await loadPyodide({ indexURL: BASE + "pyodide/" });
  stato("Carico le librerie…", 75);
  await py.loadPackage(["sqlite3", "pillow"]);
  py.FS.mkdirTree("/app/fonts");
  py.FS.mkdirTree("/tmp/ruote");
  stato("Carico il motore di calcolo…", 85);
  const tutti = [
    ...FILE_PY.map(f => [BASE + "py/" + f, "/app/" + f]),
    ...FONT.map(f => [BASE + "fonts/" + f, "/app/fonts/" + f]),
    ...RUOTE.map(f => [BASE + "py/wheels/" + f, "/tmp/ruote/" + f]),
  ];
  const dati = await Promise.all(tutti.map(([u]) => scarica(u)));
  tutti.forEach(([, dest], i) => py.FS.writeFile(dest, dati[i]));
  stato("Preparo il calcolo…", 93);
  // openpyxl è puro Python: basta estrarre le ruote in site-packages (niente download da internet)
  py.runPython(`
import sys, os, zipfile, glob, site
dest = site.getsitepackages()[0]
for w in glob.glob("/tmp/ruote/*.whl"):
    zipfile.ZipFile(w).extractall(dest)
sys.path.insert(0, "/app")
os.environ["IMPIANTO_FONT_DIR"] = "/app/fonts"
os.makedirs("/progetti", exist_ok=True)
import bridge
`);
  bridge = py.pyimport("bridge");
  stato("Pronto", 100);
}

function file(path) { return py.FS.readFile(path); }

function scriviTmp(nome, bytes) {
  if (!bytes) return null;
  const p = "/tmp/" + nome;
  py.FS.writeFile(p, bytes);
  return p;
}
/* piantine {piano: immagine} → testo JSON {piano: percorso}, come le vuole bridge.py */
const scriviPiantine = pp => JSON.stringify(Object.fromEntries(Object.entries(pp || {}).map(([n, b]) => [n, scriviTmp(`piantina_${n}.bin`, b)])));

const COMANDI = {
  async calcola({ stato, piantina, lingua }) {
    bridge.imposta_lingua(lingua || "{}");
    const res = JSON.parse(bridge.calcola(stato, scriviPiantine(piantina)));
    res.dati = {};
    for (const f of res.file) res.dati[f.split("/").pop()] = file(f);
    return res;
  },
  async completa({ stato, piantina, lingua }) {
    bridge.imposta_lingua(lingua || "{}");
    return JSON.parse(bridge.completa(stato, scriviPiantine(piantina)));
  },
  async esporta({ stato, piantina }) {
    return { zip: file(bridge.esporta_zip(stato, scriviPiantine(piantina))) };
  },
  async etichette({ stato, piantina, tipo, chiavi, lingua }) {
    bridge.imposta_lingua(lingua || "{}");
    return { pdf: file(bridge.etichette(stato, tipo, chiavi || "[]", scriviPiantine(piantina))) };
  },
  async importa({ dati, id }) {
    const res = JSON.parse(bridge.importa(scriviTmp("import.bin", dati), id));
    res.piantineDati = Object.fromEntries(Object.entries(res.piantine).map(([n, p]) => [n, file(p)]));
    return res;
  },
};

self.onmessage = async (e) => {
  const { id, cmd, args } = e.data;
  try {
    if (!pronto) pronto = avvia();
    await pronto;
    if (cmd === "avvia") return self.postMessage({ id, ok: true, res: true });
    const res = await COMANDI[cmd](args || {});
    const trasf = [];
    if (res && res.dati) Object.values(res.dati).forEach(b => trasf.push(b.buffer));
    self.postMessage({ id, ok: true, res }, trasf);
  } catch (err) {
    pronto = pronto && py ? pronto : null;
    self.postMessage({ id, ok: false, errore: String(err && err.message || err) });
  }
};
