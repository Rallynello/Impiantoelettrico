/* Prove automatiche: apre l'app in un browser (schermo di iPhone) e controlla che faccia quello che deve.
   Tutte: node prove/prove.js    Solo alcune: node prove/prove.js wallbox backup */
const { chromium, devices } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path"), os = require("os"), assert = require("assert");
const giraSchermate = require("./schermate.js"), piantina = require("./piantine.js");
const RADICE = path.resolve(__dirname, "..");
const TIPI = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".wasm": "application/wasm", ".webmanifest": "application/manifest+json", ".png": "image/png" };

/* come GitHub Pages: ogni file è dichiarato valido 10 minuti */
function servi(radice) {
  return new Promise(ok => {
    const s = http.createServer((q, r) => {
      const f = path.join(radice, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/\/$/, "/index.html"));
      fs.readFile(f, (e, d) => {
        if (e) { r.writeHead(404); return r.end(); }
        r.writeHead(200, { "Content-Type": TIPI[path.extname(f)] || "application/octet-stream", "Content-Length": d.length, "Cache-Control": "max-age=600" });
        r.end(d);
      });
    }).listen(0, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${s.address().port}/`, chiudi: () => { s.closeAllConnections(); s.close(); } }));
  });
}
let browser, URL_APP;
const aperti = new (require("async_hooks").AsyncLocalStorage)();   // le finestre di ogni prova, da chiudere alla fine: tenerle tutte aperte riempie la memoria
async function apriApp(url = URL_APP, lingua = "it-IT", schermo = "iPhone 13") {
  const c = await browser.newContext({ ...devices[schermo], deviceScaleFactor: 1, locale: lingua }), p = await c.newPage(); (aperti.getStore() || []).push(c);
  p.setDefaultTimeout(20000);
  p.errori = [];
  p.on("pageerror", e => p.errori.push(e.message));
  await p.goto(url);
  await p.check("#bv-ok"); await p.click("#bv-via");
  await p.waitForFunction(() => !document.querySelector("#foglio").classList.contains("aperto"));
  return p;
}
const finito = p => p.waitForFunction(() => document.querySelector("#attesa").classList.contains("nascosto"), null, { timeout: 90000 });
async function esempio(p) {
  await p.click("#b-esempio");
  await p.waitForFunction(() => App.st && document.querySelector("#editor").classList.contains("attivo") && document.querySelector("#attesa").classList.contains("nascosto"), null, { timeout: 90000 });
}
async function calcola(p) {
  await p.click("#e-calcola");
  await p.waitForFunction(() => document.querySelector("#risultati").classList.contains("attivo"), null, { timeout: 90000 });
  assert(await p.evaluate(() => App.ris.ok), "il calcolo deve riuscire: " + await p.evaluate(() => String(App.ris.errore || App.ris.log || "").slice(-900)));
}
/* mette un elemento del menu «Altro» in mezzo al soggiorno, con un tocco sul disegno */
const metti = (p, nome) => p.evaluate(nome => {
  const [t, , o] = ALTRO.find(a => a[1] === nome), ed = App.editor, r = App.st.locali.find(l => ["Soggiorno", "Living room", "Salón", "Séjour", "Wohnzimmer"].includes(l.nome)), q = ed.cv.getBoundingClientRect();
  const prima = new Set(App.st.punti.map(x => x.id));
  scegliStrumento(t, o);
  const [x, y] = ed.w2s((r.x0 + r.x1) / 2 + 50, (r.y0 + r.y1) / 2 + 40);
  for (const e of ["pointerdown", "pointerup"]) ed.cv.dispatchEvent(new PointerEvent(e, { clientX: x + q.left, clientY: y + q.top, pointerId: 1, bubbles: true }));
  scegliStrumento("sel"); chiudiFoglio();
  return App.st.punti.find(x => !prima.has(x.id)).id;
}, nome);
/* aggiunge dal menu un primo piano con gli stessi muri e ci mette luce, comando e prese */
const duePiani = async p => {
  await p.click("#e-menu"); await p.click('[data-a="piani"]'); await p.click("#pi-nuovo"); await p.click("#pn-ok");
  await p.waitForFunction(() => Piani.piu(App.st) && !document.querySelector("#foglio").classList.contains("aperto"));
  await p.evaluate(() => {
    const st = App.st, n = Piani.att(st), r = Piani.stanze(st, n).sort((a, b) => Stanza.area(b) - Stanza.area(a))[0], x = (r.x0 + r.x1) / 2, y = (r.y0 + r.y1) / 2;
    App.editor.cambia(() => { const l = Logica.nuovoPunto(st, "L", x, y), pu = Logica.nuovoPunto(st, "PU", r.x0 + 10, y); Logica.nuovoPunto(st, "P", r.x1 - 10, y); Logica.nuovoPunto(st, "P", x, r.y1 - 10); Logica.setUtenze(pu, 0, 0, [l.id]); });
  });
};
const verifiche = (p, id) => p.evaluate(id => Norme.tutte(App.ris.fogli).filter(v => (v.ogg + " " + v.det).includes(id)).map(v => `${v.esito} ${v.regola}: ${v.det}`), id);
const dammiFile = async (p, bottone, file) => { const [f] = await Promise.all([p.waitForEvent("filechooser"), p.click(bottone)]); await f.setFiles(file); };
const testoFoglio = async p => { await p.waitForSelector("#foglio.aperto"); return p.innerText("#foglio-corpo"); };
const inMemoria = (nome, testo) => ({ name: nome, mimeType: "application/octet-stream", buffer: Buffer.from(testo) });

/* i testi dell'Excel condiviso, foglio per foglio */
const { execFileSync } = require("child_process");
async function excel(p) {
  const b = await p.evaluate(async () => { const x = new Uint8Array(await App.ris.file["Computo_Impianto_PT_v2.xlsx"].arrayBuffer()); let s = ""; for (const c of x) s += String.fromCharCode(c); return btoa(s); });
  const py = `import sys, json, base64, io, zipfile, re
from xml.etree import ElementTree as E
z = zipfile.ZipFile(io.BytesIO(base64.b64decode(sys.stdin.read()))); N = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
ss = ["".join(t.text or "" for t in si.iter(N + "t")) for si in (E.fromstring(z.read("xl/sharedStrings.xml")) if "xl/sharedStrings.xml" in z.namelist() else [])]
nomi = [s.get("name") for s in E.fromstring(z.read("xl/workbook.xml")).iter(N + "sheet")]
print(json.dumps({n: [ss[int(c.find(N + "v").text)] if c.get("t") == "s" else "".join(t.text or "" for t in c.iter(N + "t")) for c in E.fromstring(z.read(f"xl/worksheets/sheet{i + 1}.xml")).iter(N + "c") if c.get("t") in ("s", "inlineStr")] for i, n in enumerate(nomi)}))`;
  return JSON.parse(execFileSync("python3", ["-c", py], { input: b, maxBuffer: 5e7 }));
}

/* la casa di esempio in un'altra lingua: niente italiano in giro, stanze riconosciute e gli stessi risultati dell'italiano */
async function altraLingua(loc, stanze) {
  const giro = async l => {
    const p = await apriApp(URL_APP, l); await p.evaluate(() => { Modo.imposta("pro"); Mem.set(CHIAVI.paese, "IT"); }); await esempio(p); await metti(p, "Ricarica auto (wallbox)"); await calcola(p);
    return [p, await p.evaluate(() => ({ circuiti: App.st.circuiti.map(c => [c.In_A, c.tipo, c.sez_d, c.sez_r].join(" ")), verifiche: CEI.verifiche().concat(Norme.tutte(App.ris.fogli)).map(v => v.esito + " " + v.regola).sort() }))];
  };
  const [p, suoi] = await giro(loc), [q, italiani] = await giro("it-IT"); assert.deepStrictEqual(suoi, italiani, "gli stessi risultati dell'italiano"); await q.context().close();
  assert.strictEqual(await p.evaluate(() => document.documentElement.lang), loc.slice(0, 2));
  assert.deepStrictEqual(await p.evaluate(nn => nn.map(nome => Dotazioni.classe({ nome })), stanze), ["cucina", "bagno", "corridoio", "camera", "esterno", "ripostiglio", "ordinaria"]);
  const nomi = ["Soggiorno", "Cucina", "Bagno", "Camera", "Cameretta", "Corridoio", "Balcone", "Terrazzo", "Studio", "Lavanderia", "Ripostiglio", "Ingresso", "Disimpegno", "Cantina", "Garage", "Esterno", "Loggia", "Portico", "Taverna", "Soffitta", "Cabina armadio", "Sala da pranzo", "Salotto", "Locale tecnico", "Antibagno", "Angolo cottura"];
  assert.deepStrictEqual(await p.evaluate(nn => nn.filter(n => Dotazioni.classe({ nome: T(n) }) !== Dotazioni.classe({ nome: n })).map(n => `${n}: ${T(n)}`), nomi), [], "stanze non riconosciute con il nome tradotto");
  assert.deepStrictEqual(await giraSchermate(p), [], "testi rimasti in italiano");
  const testi = Object.values(await excel(p)).flat(), codici = /^[a-z]\w*(_\w+)+$|^(posa|auto)$/;
  assert.deepStrictEqual(await p.evaluate(tt => tt.filter(t => italiane(t).length), testi.filter(t => !codici.test(t))), [], "Excel"); assert.deepStrictEqual(p.errori, []);
}

const PROVE = {
  /* ---- niente lavoro perso ---- */
  async memoriaPiena() {
    const p = await apriApp(); await esempio(p);
    await p.evaluate(() => { window._put = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = () => { throw new DOMException("pieno", "QuotaExceededError"); }; App.editor.cambia(() => { App.st.punti[0].descrizione = "PIENO"; }); });
    await p.waitForSelector("#avviso-salva:not(.nascosto)");
    assert.match(await p.innerText("#avviso-salva"), /memoria del telefono è piena/);
    assert(await p.evaluate(() => App.daSalvare), "le modifiche restano da salvare");
    await p.click("#e-indietro"); assert.match(await testoFoglio(p), /Uscire senza salvare/); await p.click("#foglio [data-r='0']");
    assert(await p.evaluate(() => App.st.punti[0].descrizione === "PIENO"), "annullando si resta nel progetto");
    await p.evaluate(() => { navigator.canShare = undefined; });
    const [d] = await Promise.all([p.waitForEvent("download"), p.click("[data-s=file]")]);
    assert.strictEqual(JSON.parse(fs.readFileSync(await d.path())).progetti[0].stato.punti[0].descrizione, "PIENO");
    await p.evaluate(() => { IDBObjectStore.prototype.put = window._put; });
    await p.click("[data-s=riprova]"); await p.waitForSelector("#avviso-salva", { state: "hidden" });
    assert.strictEqual(await p.evaluate(() => Archivio.leggi(App.rec.id).then(r => r.stato.punti[0].descrizione)), "PIENO");
  },
  async dueFinestre() {
    const p = await apriApp(); await esempio(p);
    const id = await p.evaluate(() => salvaOra().then(() => App.rec.id)), q = await p.context().newPage();
    const scrive = (f, i, t) => f.evaluate(([i, t]) => { App.editor.cambia(() => { App.st.punti[i].descrizione = t; }); return salvaOra(); }, [i, t]);
    const inArchivio = () => p.evaluate(id => Archivio.leggi(id).then(r => r.stato.punti.slice(0, 2).map(x => x.descrizione)), id);
    await q.goto(URL_APP); await q.waitForSelector(".scheda-progetto"); await q.evaluate(id => apri(id), id);
    assert(await scrive(q, 0, "SECONDA"));   // l'altra, senza modifiche in sospeso, si aggiorna da sola
    await p.waitForFunction(() => App.st.punti[0].descrizione === "SECONDA");
    // tutte e due cambiano qualcosa: la seconda a salvare non cancella la prima
    await p.evaluate(() => { App.editor.st.punti[1].descrizione = "PRIMA"; App.daSalvare = true; });
    assert(await scrive(q, 0, "SECONDA BIS"));
    await p.waitForSelector("#avviso-salva:not(.nascosto)");
    assert.strictEqual(await p.evaluate(() => salvaOra()), false);
    assert.strictEqual((await inArchivio())[0], "SECONDA BIS");
    await p.click("[data-s=copia]"); await p.waitForFunction(id => App.rec && App.rec.id !== id, id);
    assert.strictEqual(await p.evaluate(() => App.st.punti[1].descrizione), "PRIMA");
    assert.strictEqual(await p.evaluate(() => Archivio.tutti().then(l => l.length)), 2);
    assert.strictEqual((await inArchivio())[0], "SECONDA BIS");
  },
  async gestoIndietro() {
    const p = await apriApp(), dove = () => p.evaluate(() => document.querySelector(".schermo.attivo").id + ($("#foglio").classList.contains("aperto") ? "+foglio" : ""));
    const indietro = async atteso => { await p.goBack(); await p.waitForFunction(a => document.querySelector(".schermo.attivo").id + ($("#foglio").classList.contains("aperto") ? "+foglio" : "") === a, atteso).catch(async () => assert.fail(`atteso ${atteso}, trovato ${await dove()}`)); };
    await esempio(p); await calcola(p); await p.evaluate(() => chiudiFoglio());
    await p.click("#r-schede [data-k=ver]"); await p.click("[data-ver='0']");
    await indietro("risultati"); await indietro("editor");
    await p.click("#e-menu"); await indietro("editor"); await indietro("home");
    assert.strictEqual(await p.evaluate(() => Archivio.tutti().then(l => l.length)), 1);
    await p.goBack().catch(() => {}); await p.waitForTimeout(300);
    assert(!p.url().startsWith(URL_APP) || await p.evaluate(() => (history.state || {}).ie || 0) === 0, "dalla prima schermata si esce");
  },
  /* ---- circuiti creati da soli: mai più di 12 prese, una linea per ogni piano a induzione ---- */
  async circuitiDivisi() {
    const p = await apriApp(); await esempio(p);
    await p.evaluate(() => App.editor.cambia(() => { const s = App.st, r = s.locali[0]; for (let i = 0; i < 30; i++) Logica.nuovoPunto(s, "P", r.x0 + 10 + i * 6, r.y0 + 6, {}); for (let i = 0; i < 2; i++) Logica.nuovoPunto(s, "IND", r.x0 + 30 + i * 40, r.y0 + 20, {}); }));
    await calcola(p);
    const c = await p.evaluate(() => App.st.circuiti.map(c => ({ d: c.descrizione, n: App.st.punti.filter(x => x.circuito === c.id && ["P", "PD"].includes(x.tipo)).length, ind: App.st.punti.filter(x => x.circuito === c.id && x.tipo === "IND").length })));
    assert(c.every(x => x.n <= 12 && x.ind <= 1), JSON.stringify(c));
    assert(c.some(x => / 3$/.test(x.d)), "le prese in più vanno su «… 2» e «… 3»");
  },
  async lineeDedicate() {   // nota 8 della tabella A: gli apparecchi fissi oltre 1.000 W hanno un circuito tutto loro
    const p = await apriApp(); await esempio(p);
    await p.evaluate(() => App.editor.cambia(() => { const s = App.st, r = s.locali[0]; ["IND", "AC", "AC", "CAL"].forEach((t, i) => Logica.nuovoPunto(s, t, r.x0 + 30 + i * 40, r.y0 + 20, {})); }));
    await calcola(p);
    const voci = () => p.evaluate(() => Norme.dalVivo(App.st).filter(v => /Linea dedicata|Tubo delle dorsali/.test(v.regola)).map(v => `${v.esito} ${v.regola}`));
    const n = t => p.evaluate(t => new Set(App.st.punti.filter(x => x.tipo === t).map(x => x.circuito)).size, t);
    assert.deepStrictEqual(await voci(), [], "i circuiti creati da soli rispettano la nota 8");
    assert.strictEqual(await n("AC"), 1, "le unità del clima stanno insieme");
    assert(await p.evaluate(() => { const c = t => App.st.punti.find(x => x.tipo === t).circuito; return c("AC") !== c("CAL"); }), "clima e caldaia separati");
    assert(await p.evaluate(() => CEI.verifiche().some(v => v.esito === "OK" && v.regola === "Linea dedicata")));
    // una presa sul circuito dell'induzione è un errore, su quello del clima un avviso; Ø 20 per le dorsali è sotto il minimo
    await p.evaluate(() => App.editor.cambia(() => { const s = App.st, c = t => s.punti.find(x => x.tipo === t).circuito, [a, b] = s.punti.filter(x => x.tipo === "P"); a.circuito = c("IND"); b.circuito = c("AC"); s.d_min_dorsali = 20; }));
    assert.deepStrictEqual((await voci()).sort(), ["ATTENZIONE Linea dedicata", "ATTENZIONE Linea dedicata", "ATTENZIONE Tubo delle dorsali", "NO Linea dedicata"]);
    assert.deepStrictEqual(p.errori, []);
  },
  async normaPerIntero() {   // regole lette nei progetti CEI completi: ricarica auto, TV, esterni piccoli, camere
    const p = await apriApp(); await esempio(p);
    const id = await metti(p, "Ricarica auto (wallbox)"); await calcola(p);
    const ev = () => p.evaluate(id => CEI.verifiche().filter(v => v.regola === "Ricarica auto: differenziale dedicato" && v.ogg === id).map(v => v.esito), id);
    await p.evaluate(() => App.editor.cambia(() => { App.st.quadro = Quadro.proponi(); }));
    assert.deepStrictEqual(await ev(), ["OK"]);
    // la wallbox e un altro circuito sotto lo stesso differenziale
    await p.evaluate(id => App.editor.cambia(() => { const q = App.st.quadro, c = App.st.punti.find(x => x.id === id).circuito, altro = App.st.circuiti.find(x => x.id !== c).id;
      q.comp = q.comp.filter(x => ![c, altro].includes(x.circ)); q.comp.push(Quadro.nuovo("DIFF", { In: 63, tipo: "B" }), Quadro.nuovo("MT", { In: 32, circ: c }), Quadro.nuovo("MT", { In: 16, circ: altro })); }), id);
    assert.deepStrictEqual(await ev(), ["NO"]);
    const r = await p.evaluate(() => {
      const st = App.st, stanza = (nome, l) => ({ nome, x0: 0, y0: 0, x1: l * S_PX, y1: 3 * S_PX }), q = (n, l, liv) => Dotazioni.richieste({ ...st, livello_cei: liv }, stanza(n, l)).prese;
      const tv = { ...st, punti: [{ id: "T1", tipo: "MM", x: 0, y: 0, z: 0.3, locale: "A", frutti: [] }, { id: "P1", tipo: "P", x: 0.5 * S_PX, y: 0, z: 0.3, locale: "A" }] };
      const sola = s => Norme.dalVivo(s).some(v => v.regola === "Presa accanto a TV e rete"), vicina = sola(tv); tv.punti[1].x = 3 * S_PX;
      return [q("Balcone", 3, 1), q("Balcone", 4, 1), q("Camera", 3.5, 3), q("Studio", 3.5, 3), vicina, sola(tv)];
    });
    assert.deepStrictEqual(r, [0, 1, 4, 5, false, true]);
    assert.deepStrictEqual(p.errori, []);
  },
  async contrasto() {
    const p = await apriApp();
    const male = await p.evaluate(() => {
      const lum = c => { const v = c.map(x => x / 255).map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const rgb = s => s.match(/[\d.]+/g).slice(0, 3).map(Number), k = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
      const prove = [["esito OK"], ["esito ok"], ["esito meta"], ["co-prova si"], ["stato-app ok", "#F7F7F5"], ["g-ok", "#FFFFFF", "guida"], ["quadro-nome", "#DADAD4"]];
      return prove.map(([c, fondo, dentro]) => { const d = document.createElement("div"), e = document.createElement("div"); d.className = dentro || ""; e.className = c; d.append(e); document.body.append(d); if (fondo) e.style.backgroundColor = fondo; const s = getComputedStyle(e), r = k(rgb(s.color), rgb(s.backgroundColor)); d.remove(); return [c, +r.toFixed(2)]; }).filter(x => x[1] < 4.5);
    });
    assert.deepStrictEqual(male, []);
  },
  /* ---- leggibilità: in chiaro e in scuro ogni scritta ha contrasto 4,5 e ogni cosa da toccare è alta almeno 44 punti ---- */
  async leggibile() {
    const p = await apriApp(URL_APP, "it-IT", "iPhone SE"); await p.evaluate(() => Modo.imposta("pro")); await esempio(p); await calcola(p);
    const male = await p.evaluate(async () => {
      const lum = c => { const v = c.map(x => x / 255).map(x => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const rgba = s => { const m = s.match(/[\d.]+/g).map(Number); return m.length > 3 ? m : [...m, 1]; }, sopra = (a, b) => a.slice(0, 3).map((x, i) => x * a[3] + b[i] * (1 - a[3]));
      const fondo = el => { const pila = []; for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage !== "none") return null; const c = rgba(s.backgroundColor); if (c[3]) pila.push(c); if (c[3] === 1) break; } return pila.reverse().reduce((b, c) => sopra(c, b), [255, 255, 255]); };
      const o = new Set(), nome = e => `${e.tagName.toLowerCase()}#${e.id}.${e.className}`.slice(0, 70);
      const guarda = dove => {
        for (const e of document.querySelectorAll(".schermo.attivo *, #foglio.aperto *")) {
          if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest("svg, :disabled, .faccia")) continue;
          const s = getComputedStyle(e), q = e.getBoundingClientRect();
          if ([...e.childNodes].some(n => n.nodeType === 3 && /[A-Za-zÀ-ú0-9]/.test(n.data))) {
            const f = fondo(e); if (f) { const [a, b] = [lum(sopra(rgba(s.color), f)), lum(f)].sort((m, n) => n - m), k = (a + 0.05) / (b + 0.05); if (k < 4.5) o.add(`${dove}: contrasto ${k.toFixed(1)} ${nome(e)}`); }
            if (parseFloat(s.fontSize) < 12 && !e.closest(".modulo, sub, sup")) o.add(`${dove}: testo da ${s.fontSize} ${nome(e)}`);
          }
          if (e.matches("button:not(.link, .modulo), select, summary, input:not([type=checkbox], [type=file])") && (q.height < 43.5 || q.width < 39.5)) o.add(`${dove}: ${Math.round(q.width)}×${Math.round(q.height)} ${nome(e)}`);
          if (e.matches(".testata.barra > *, #foglio-corpo > *") && q.right > innerWidth + 1) o.add(`${dove}: esce dallo schermo ${nome(e)}`);
        }
      };
      const st = App.st, giro = { editor: () => mostra("editor"), menu: () => $("#e-menu").click(), impostazioni, circuiti, circuito: () => modificaCircuito(0), altro: () => sceltaAltro(), legenda: () => legenda(), preferenze, info, segnala: () => Segnala.apri(), cerca: cercaNelDisegno, guida: primiPassi,
        manca: () => Mancanti.mostra(), stanza: () => nomeStanza(st.locali[0], st.locali[0]), cei: () => CEI.scheda(), frutti: () => sceltaFrutto(() => {}, () => {}), quadroScatola: () => pannelloBox(st.scatole.find(b => b.tipo === "Q")), scatola: () => pannelloBox(st.scatole.find(b => b.tipo === "SD")), wago: () => Wago.mostra(),
        porta: () => Aperture.pannello(st.aperture[0]), doccia: () => CEI.pannello(st.sanitari[0]) };
      for (const t of new Set(st.punti.map(x => x.tipo))) giro["punto " + t] = () => pannelloPunto(st.punti.find(x => x.tipo === t));
      for (const t of Object.keys(VARIANTI)) giro["strumento " + t] = () => { chiudiFoglio(); scegliStrumento(t); };
      for (const [k] of schede()) giro["risultati " + k] = () => { chiudiFoglio(); schedaAttiva = k; mostraRisultati(); };
      Object.assign(giro, { verifica: () => Norme.apri(Norme.tutte(App.ris.fogli)[0]), prove: () => Norme.guida(), quadro: () => { chiudiFoglio(); apriQuadro(); }, catalogo: () => catalogoQuadro(), componente: () => modificaComponente(0) });
      for (const k of ["mappa", "tubi", "cavi", "etichette", "collaudo"]) giro["cantiere " + k] = () => { chiudiFoglio(); if (k === "mappa") apriCantiere(); schedaCantiere(k); };
      Object.assign(giro, { tubo: () => dettaglioTubo(Cantiere.dati().tubi[3].key), etichetta: () => mostraEtichetta(Cantiere.dati().tubi[3]), menuProgetto: async () => { chiudiFoglio(); await home(); menuProgetto((await Archivio.tutti())[0]); }, benvenuto, casa: () => { Mem.set(CHIAVI.avvertenze, 1); chiudiFoglio(); } });
      const ferme = document.createElement("style"); ferme.textContent = "* { transition: none !important; animation: none !important; }"; document.head.append(ferme);
      for (const [n, f] of Object.entries(giro)) { await f(); await new Promise(r => setTimeout(r, 30)); for (const t of ["chiaro", "scuro"]) { Tema.imposta(t); guarda(`${n}, ${t}`); } }
      return [...o];
    });
    assert(!male.length, `\n${male.join("\n")}`); assert.deepStrictEqual(p.errori, []);
  },
  async tema() {
    const p = await apriApp(), sfondo = () => p.evaluate(() => getComputedStyle(document.body).backgroundColor), scuro = "rgb(18, 18, 20)", chiaro = "rgb(247, 247, 245)";
    assert.strictEqual(await sfondo(), chiaro); await p.emulateMedia({ colorScheme: "dark" }); await p.waitForFunction(() => Tema.scuro); assert.strictEqual(await sfondo(), scuro, "segue il telefono");
    await p.click("#b-pref"); await p.click("#pf-tema [data-v=chiaro]"); assert.strictEqual(await sfondo(), chiaro);
    await p.click("#pf-tema [data-v=scuro]"); await p.emulateMedia({ colorScheme: "light" }); await p.reload(); assert.strictEqual(await sfondo(), scuro, "la scelta resta");
    assert.strictEqual(await p.getAttribute("meta[name=theme-color]", "content"), "#121214");
    // la piantina caricata: carta scura, muri chiari, colori uguali
    const c = await p.evaluate(() => { const c = document.createElement("canvas"); c.width = 30; c.height = 10; const x = c.getContext("2d"); ["#fff", "#000", "#d00000"].forEach((f, i) => { x.fillStyle = f; x.fillRect(i * 10, 0, 10, 10); }); const d = Tema.immagine(c).getContext("2d").getImageData(0, 5, 30, 1).data; return [5, 15, 25].map(i => [...d.slice(i * 4, i * 4 + 3)]); });
    assert(c[0].every(v => v < 50) && c[1].every(v => v > 240) && c[2][0] > c[2][1] + 60, JSON.stringify(c));
    // quello che si condivide resta su fondo bianco
    await esempio(p); await calcola(p);
    assert.deepStrictEqual(await p.evaluate(async () => { let b; condividi = x => { b = x; }; apriQuadro(); await condividiQuadro(); const i = await createImageBitmap(b), c = document.createElement("canvas"); c.width = c.height = 4; const x = c.getContext("2d"); x.drawImage(i, 0, 0); return [...x.getImageData(1, 1, 1, 1).data]; }), [255, 255, 255, 255]);
    assert.deepStrictEqual(p.errori, []);
  },
  async scritteLibere() {   // sigle, nomi e numeri dei tubi non coprono le icone né si coprono tra loro
    const p = await apriApp(); await esempio(p); await calcola(p);
    const r = await p.evaluate(() => {
      const posto = Editor.prototype.posto; let messe = []; Editor.prototype.posto = function (d, w, h) { const q = posto.call(this, d, w, h); if (q) messe.push([...q, q[0] + w, q[1] + h]); return q; };
      const conta = (v, k) => { messe = []; if (k) { v.k = k; } v.disegna(); const ic = App.st.punti.map(p => { const [x, y] = v.w2s(p.x, p.y), r = v.raggio(p); return [x - r, y - r, x + r, y + r]; }), tocca = (a, b) => a[0] < b[2] - 0.01 && a[2] > b[0] + 0.01 && a[1] < b[3] - 0.01 && a[3] > b[1] + 0.01; return { n: messe.length, sopra: messe.filter((m, i) => ic.some(q => tocca(m, q)) || messe.some((z, j) => j > i && tocca(m, z))).length }; };
      mostra("editor"); const ed = App.editor; ed.seleziona(null); ed.ridimensiona(); ed.adatta(); const o = { piccolo: conta(ed, 0.4), grande: conta(ed, 1.5) };
      apriCantiere(); const v = Cantiere.vista; v.ridimensiona(); v.adatta(); o.mappa = conta(v); o.nota = !$("#c-nota").classList.contains("nascosto"); o.nascosti = v.nascosti; o.mappaGrande = conta(v, 4); o.nascosti2 = v.nascosti;
      v.tuboSel = Cantiere.dati().tubi.at(-1).key; conta(v, 0.3); return { ...o, punti: App.st.punti.length, stanze: App.st.locali.length };
    });
    for (const k of ["piccolo", "grande", "mappa", "mappaGrande"]) assert.strictEqual(r[k].sopra, 0, JSON.stringify(r));
    assert(r.piccolo.n <= r.stanze, "da lontano solo i nomi delle stanze"); assert(r.grande.n >= (r.punti + r.stanze) * 0.9, JSON.stringify(r));
    assert.strictEqual(r.nota, r.nascosti > 0); assert(r.nascosti2 <= r.nascosti && r.nascosti2 <= 2, JSON.stringify(r)); assert.deepStrictEqual(p.errori, []);
  },
  async segnala() {
    const p = await apriApp(), fuori = []; p.on("request", r => { if (!r.url().startsWith(URL_APP) && /^http/.test(r.url())) fuori.push(r.url()); });
    await p.evaluate(() => { App.rec = null; window.aperte = []; window.open = u => { aperte.push(u); }; errore(new Error('Traceback (most recent call last):\nValore sbagliato in "Casa Rossi"')); });
    await p.click('#foglio button:has-text("Segnala")'); const dati = await p.inputValue("#sg-dati");
    assert.match(dati, /iPhone/); assert.match(dati, /Error: Traceback/); assert.doesNotMatch(dati, /Rossi/, "i nomi non escono");
    await p.click("#sg-git"); assert.deepStrictEqual(await p.evaluate(() => aperte), [], "senza descrizione non parte");
    await p.fill("#sg-testo", "Tocco & non va\nseconda riga"); await p.fill("#sg-dati", dati + "\n" + "è".repeat(9000)); await p.click("#sg-git");
    const [u] = await p.evaluate(() => aperte), x = new URL(u); assert(u.length <= 6000, u.length); assert.strictEqual(x.searchParams.get("title"), "Tocco & non va"); assert.match(x.searchParams.get("body"), /seconda riga[\s\S]*Device: /);
    assert.strictEqual(x.origin + x.pathname, "https://github.com/Rallynello/Impiantoelettrico/issues/new"); assert.deepStrictEqual(fuori, [], "non parte niente da solo"); assert.deepStrictEqual(p.errori, []);
  },
  async nomiUguale() {
    const p = await apriApp(); await esempio(p);
    await p.evaluate(() => App.editor.cambia(() => { App.st.nome = "=1+1"; App.st.punti[0].descrizione = "=1+1"; }));
    const formule = async () => JSON.parse(execFileSync("python3", ["-c", `import sys, base64, io, zipfile, re, json
z = zipfile.ZipFile(io.BytesIO(base64.b64decode(sys.stdin.read()))); t = [z.read(n).decode() for n in z.namelist() if "worksheets/sheet" in n]
print(json.dumps([sum(len(re.findall(r"<f[ >]", x)) for x in t), sum(x.count("=1+1") for x in t)]))`], { input: await p.evaluate(async () => { const x = new Uint8Array(await App.ris.file["Computo_Impianto_PT_v2.xlsx"].arrayBuffer()); let s = ""; for (const c of x) s += String.fromCharCode(c); return btoa(s); }) }));
    await calcola(p); let [f, n] = await formule(); assert.strictEqual(f, 0); assert(n > 0);
    await p.evaluate(() => { Lingua.att = "en"; mostra("editor"); }); await calcola(p); [f, n] = await formule(); assert.strictEqual(f, 0); assert(n > 0);
  },
  /* ---- calcolo ---- */
  async calcolo() {
    const p = await apriApp(); await esempio(p); await calcola(p);
    const righe = await p.evaluate(() => App.ris.fogli["Circuiti e cadute"].filter(r => r && /^C\d/.test(r[0] || "")));
    assert.strictEqual(righe.length, 9);
    const n = v => +String(v).replace(",", ".");
    for (const r of righe) {   // caduta di tensione rifatta con la formula, senza usare il motore
      const dv = 200 * 0.0225 * n(r[3]) * (n(r[7]) / n(r[4]) + n(r[8]) / n(r[5])) / 230;
      assert(Math.abs(dv - n(r[9])) < 0.03, `${r[0]}: ${r[9]} % invece di ${dv.toFixed(2)} %`);
    }
    assert.deepStrictEqual(await p.evaluate(() => Norme.tutte(App.ris.fogli).filter(v => v.esito === "NO").map(v => v.regola)), []);
    assert.deepStrictEqual(p.errori, []);
  },
  async domotico() {
    const p = await apriApp(); await esempio(p);
    await p.evaluate(() => App.editor.cambia(() => { App.st.sistema = "stella"; })); await calcola(p);
    assert(await p.evaluate(() => App.ris.fogli.Comandi.length > 3)); assert.deepStrictEqual(p.errori, []);
  },
  async wallbox() {
    const p = await apriApp(); await esempio(p);
    const id = await metti(p, "Ricarica auto (wallbox)"); await calcola(p);
    assert.strictEqual(await p.evaluate(id => App.st.circuiti.find(c => c.id === App.st.punti.find(x => x.id === id).circuito).In_A, id), 32);
    const v = (await verifiche(p, id)).filter(x => /presa 16 A|morsetti/.test(x));
    assert.deepStrictEqual(v, [], "la wallbox non è una presa");
    // una presa vera sullo stesso circuito da 32 A deve invece essere bocciata
    await p.evaluate(id => { mostra("editor"); App.editor.cambia(() => { App.st.punti.find(x => x.id === id).frutti = [{ c: "SCHUKO", f: "" }]; }); }, id);
    await calcola(p);
    assert((await verifiche(p, id)).some(x => /^NO .*presa 16 A/.test(x)), "una presa a 32 A va segnalata");
  },
  async termostato() {
    const p = await apriApp(); await esempio(p);
    const id = await metti(p, "Termostato a bus (Airzone)"); await calcola(p);
    assert(await p.evaluate(id => App.st.punti.find(x => x.id === id).box, id), "deve avere una scatola");
    assert.deepStrictEqual((await verifiche(p, id)).filter(x => x.startsWith("NO")), []);
    assert(await p.evaluate(id => App.ris.cantiere.tubi.some(t => t.b === id && /Airzone/.test(t.cavi)), id), "deve avere tubo e cavo");
  },
  async terra() {
    const p = await apriApp(); await esempio(p); await calcola(p);
    const limite = () => p.evaluate(() => Collaudo.limiteTerra().reMax);
    const prima = await limite();
    assert.strictEqual(await p.evaluate(() => ((App.st.quadro || {}).comp || []).length), 0, "la proposta non va salvata da sola");
    await p.evaluate(() => apriQuadro());
    assert.deepStrictEqual([prima, await limite()], [1666, 1666]);
  },
  /* ---- trifase ---- */
  async trifase() {
    const p = await apriApp(); await esempio(p); const id = await metti(p, "Ricarica auto (wallbox)"); await calcola(p);
    const prima = await p.evaluate(() => JSON.stringify(App.st.circuiti));
    await p.evaluate(() => apriQuadro()); await p.click("#q-forn [data-v=tri]");
    // generale e scaricatore a 4 poli, circuiti divisi: la fase più carica supera le altre al massimo di un circuito
    let r = await p.evaluate(() => ({ c: App.st.quadro.comp.map(x => x.c), k: Object.values(Quadro.carichi()), no: Quadro.verifiche().filter(v => v[0] !== "OK").map(v => v[1] + ": " + v[2]), kw: App.st.quadro.kw }));
    assert(["SEZ4", "SPD4", "RIPART"].every(c => r.c.includes(c)) && !r.c.includes("SEZ") && !r.c.includes("SPD"), r.c.join());
    assert(Math.max(...r.k) - Math.min(...r.k) <= 32, r.k.join()); assert.deepStrictEqual(r.no, []); assert.strictEqual(r.kw, 6);
    // tutti sulla stessa fase: avviso, e si rimedia con un tocco
    await p.evaluate(() => cambiaQuadro(() => App.st.quadro.comp.forEach(x => { if (x.c === "RCBO") x.fase = "L1"; })));
    assert(await p.evaluate(() => Quadro.verifiche().some(v => v[0] === "ATTENZIONE" && v[1] === "Fasi equilibrate")));
    await p.click("#q-bilancia"); assert(await p.evaluate(() => Quadro.verifiche().every(v => v[0] === "OK")));
    // wallbox a 400 V: 11 kW, cinque fili, protezione a 4 poli
    const i = await p.evaluate(id => App.st.circuiti.findIndex(c => c.id === App.st.punti.find(x => x.id === id).circuito), id);
    await p.evaluate(i => { mostra("editor"); modificaCircuito(i); }, i); await p.click("#ci-tri [data-v='1']"); assert.strictEqual(await p.inputValue("#ci-in"), "16"); await p.click("#ci-ok");
    assert(await p.evaluate(i => App.st.quadro.comp.some(x => x.c === "RCBO4" && x.circ === App.st.circuiti[i].id && x.In === 16 && x.tipo === "B"), i));
    await p.evaluate(() => { App.editor.cambia(() => { App.st.mont_l_monte = 20; }); chiudiFoglio(); }); await calcola(p);
    r = await p.evaluate(id => ({ fili: App.ris.cantiere.tubi.find(t => t.b === id).contenuto.map(x => x.ruolo + " " + x.col).sort(), dv: App.ris.fogli["Circuiti e cadute"].filter(r => r && /^C\d/.test(r[0] || "")), c: App.st.circuiti.find(c => c.tri), no: Norme.tutte(App.ris.fogli).filter(v => v.esito === "NO").map(v => v.regola + v.ogg), q: App.ris.fogli["Quadro QPT"].filter(r => r && /4P C16/.test(r[2])).length,
      icc: [CEI.icc({}), CEI.icc({}, true), CEI.icc(App.st, true)] }), id);
    assert.deepStrictEqual(r.fili, ["fase L1 marrone", "fase L2 nero", "fase L3 grigio", "neutro blu", "protezione PE giallo-verde"]);
    assert.deepStrictEqual([r.no, r.q, r.c.mono.In_A], [[], 1, 32]); assert.deepStrictEqual(r.icc.slice(0, 2).map(Math.round), [6000, 10000]); assert(r.icc[2] < 10000);
    const n = v => +String(v).replace(",", ".");
    for (const x of r.dv) {   // cadute rifatte con la formula: √3 e 400 V sulla linea trifase, 2 e 230 V sulle altre; montante da 6 kW a 400 V
      const L = n(x[7]) / n(x[4]) + n(x[8]) / n(x[5]), dv = x[0] === r.c.id ? 100 * Math.sqrt(3) * 0.0225 * n(x[3]) * L / 400 : 200 * 0.0225 * n(x[3]) * L / 230;
      assert(Math.abs(dv - n(x[9])) < 0.03, `${x[0]}: ${x[9]} % invece di ${dv.toFixed(2)} %`); assert(Math.abs(n(x[10]) - 0.0225 * 6000 * 20 / 10 / 1600) < 0.01, `montante ${x[10]}`);
    }
    // una presa a 230 V sulla linea trifase va bocciata
    await p.evaluate(id => { mostra("editor"); App.editor.cambia(() => { App.st.punti.find(x => x.id === id).frutti = [{ c: "SCHUKO", f: "" }]; }); }, id); await calcola(p);
    assert((await verifiche(p, id)).some(x => /^NO Linee trifase/.test(x))); await p.evaluate(() => { mostra("editor"); App.editor.annulla(); });
    // esportata e riaperta resta trifase; «a gruppi» resta a posto; tornando monofase i circuiti sono quelli di prima
    const giro = await p.evaluate(async () => { const z = await Motore.chiama("esporta", await datiMotore()), x = (await Motore.chiama("importa", { dati: z.zip, id: uid() })).stato; return [x.fornitura, x.circuiti.filter(c => c.tri).map(c => c.mono.In_A), x.mont_kw]; });
    assert.deepStrictEqual(giro, ["tri", [32], 6]);
    const gruppi = await p.evaluate(() => { App.editor.cambia(() => { App.st.quadro.schema = "gruppi"; App.st.quadro = Quadro.proponi(); }); return Quadro.verifiche().filter(v => v[0] !== "OK").map(v => v[1] + v[2]); });
    assert.deepStrictEqual(gruppi, []);
    await p.evaluate(() => App.editor.cambia(() => Fornitura.imposta("mono")));
    r = await p.evaluate(() => [JSON.stringify(App.st.circuiti), App.st.quadro.comp.filter(is4Q).length, Quadro.verifiche().filter(v => v[0] === "NO").map(v => v[1]), App.st.mont_kw === undefined]);
    assert.deepStrictEqual(r, [prima, 0, [], true]); assert.deepStrictEqual(p.errori, []);
  },
  /* ---- officine: prese industriali, motori, oltre 30 kW ---- */
  async officina() {
    const p = await apriApp(); await esempio(p);
    // un apparecchio a 400 V chiede la trifase, e solo dopo il sì si mette
    await p.evaluate(() => sceltaAltro()); await p.click("#foglio button:has-text('Presa industriale 400 V 16 A')"); assert.match(await testoFoglio(p), /Serve la trifase/);
    await p.click("#foglio [data-r='1']"); assert(await p.evaluate(() => Fornitura.tri()));
    await p.evaluate(() => { chiudiFoglio(); scegliStrumento("sel"); apriQuadro(); }); await p.click("#q-uso [data-v=lavoro]");
    await p.evaluate(() => { App.editor.cambia(() => Fornitura.potenza(Quadro.q(), 50)); mostra("editor"); });
    assert.deepStrictEqual(await p.evaluate(() => [App.st.mont_kw, App.st.mont_sez, App.st.quadro.parete, App.st.quadro.comp.find(x => x.c === "SEZ4").In, Officina.lavoro()]), [50, "25", true, 100, true]);
    const id = {}; for (const [k, n] of [["p16", "Presa industriale 400 V 16 A"], ["p32", "Presa industriale 400 V 32 A"], ["blu", "Presa industriale 230 V 32 A"], ["m1", "Motore o macchina trifase"], ["m2", "Motore o macchina trifase"]]) id[k] = await metti(p, n);
    const circ = k => p.evaluate(x => App.st.circuiti.findIndex(c => c.id === App.st.punti.find(q => q.id === x).circuito), id[k]);
    // ogni apparecchio ha la sua linea; secondo motore da 7,5 kW con inverter
    assert.strictEqual(new Set(await Promise.all(Object.keys(id).map(circ))).size, 5);
    await p.evaluate(i => modificaCircuito(i), await circ("m2")); await p.selectOption("#ci-mot", "7.5"); await p.selectOption("#ci-inv", "1"); assert.match(await p.innerText("#ci-mot-nota"), /10,0–16,0 A|10–16 A/); await p.click("#ci-ok");
    let r = await p.evaluate(id => { const c = k => App.st.punti.find(q => q.id === id[k]).circuito, q = App.st.quadro.comp, s = k => q.filter(x => x.circ === c(k)).map(x => [x.c, x.In]), d = k => Officina.sopra(App.st.quadro, q.find(x => x.circ === c(k)));
      return { p16: s("p16"), p32: s("p32"), blu: s("blu"), m1: s("m1"), m2: s("m2"), t: [d("m1").tipo, d("m2").tipo], no: Quadro.verifiche().filter(v => v[0] === "NO" && !/^Spazio di riserva/.test(v[1])).map(v => v[1] + ": " + v[2]) }; }, id);
    assert.deepStrictEqual(r, { p16: [["RCBO4", 16]], p32: [["RCBO4", 32]], blu: [["RCBO", 32]], m1: [["SALVAM", 6.3]], m2: [["SALVAM", 16]], t: ["A", "B"], no: [] });
    await p.evaluate(() => chiudiFoglio()); await calcola(p);
    r = await p.evaluate(() => ({ v: [...Norme.tutte(App.ris.fogli), ...CEI.verifiche()].map(v => `${v.esito} ${v.regola} ${v.ogg}: ${v.det}`), q: App.ris.fogli["Quadro QPT"].map(r => (r || []).join(" ")).filter(t => /[Ss]alvamotore/.test(t)).length }));
    assert.deepStrictEqual(r.v.filter(t => /^NO/.test(t) && !/Spazio di riserva/.test(t)), []); assert(r.q >= 3);
    for (const x of [/^ATTENZIONE Progetto di un professionista/, /^VERIFICA Denuncia/, /^OK Prese industriali/, /^OK Motori e salvamotori/, /^OK Motore con inverter/, /^VERIFICA Macchine/]) assert(r.v.some(t => x.test(t)), String(x));
    assert(!r.v.some(t => /[Dd]otazion/.test(t)), "niente dotazioni delle case");
    // sbagli: 300 mA sulle prese, salvamotore fuori campo, differenziale A sull'inverter, presa da 16 A sulla linea da 32, rossa su monofase
    const no = f => p.evaluate(([f, id]) => { const st = JSON.parse(JSON.stringify(App.st)), vero = App.st; App.st = st; try { const c = k => st.punti.find(q => q.id === id[k]).circuito, x = k => st.quadro.comp.find(y => y.circ === c(k)); new Function("st", "id", "c", "x", f)(st, id, c, x); return CEI.verifiche(st).filter(v => v.esito === "NO").map(v => v.regola).join("|"); } finally { App.st = vero; } }, [f, id]);
    assert.match(await no('x("p16").idn = "300 mA"'), /salvavita da 30 mA/); assert.match(await no('x("m1").In = 25'), /salvamotori/); assert.match(await no('Officina.sopra(st.quadro, x("m2")).tipo = "A"'), /tipo B/);
    assert.match(await no('st.punti.find(q => q.id === id.p16).circuito = c("p32")'), /industriali: protezione/); assert.match(await no('st.punti.find(q => q.id === id.p16).circuito = c("blu")'), /tensione giusta/); assert.match(await no('st.mont_sez = "10"'), /contatore al quadro/);
    // prezzi veri con link, e nessuna stima per le prese e il quadro da parete
    r = await p.evaluate(() => { const q = { marca: "generico" }, k = (c, v) => Quadro.chiave(Quadro.nuovo(c, v), q), abb = (c, v) => Quadro.chiave(Quadro.nuovo(c, v), { marca: "abb" });
      return ["frutto CEE5_16", "frutto CEE5_32", "frutto CEE3_32", "centralino parete 72", k("SALVAM", { In: 6.3 }), abb("SALVAM", { In: 16 }), k("RCBO4", { In: 32, tipo: "A" }), k("SEZ4", { In: 125 }), k("GEN4", { In: 63 }), k("RFASI", {}), k("DIFF4", { In: 40, tipo: "A" })].filter(x => !(Listino.di(x) || {}).url); });
    assert.deepStrictEqual(r, []);
    // esportata e riaperta conserva motori, uso e quadro; tornando monofase i salvamotori spariscono
    r = await p.evaluate(async () => { const z = await Motore.chiama("esporta", await datiMotore()), x = (await Motore.chiama("importa", { dati: z.zip, id: uid() })).stato; return [x.circuiti.filter(c => c.mot).map(c => c.mot), x.cei.uso, x.quadro.parete, x.mont_kw, x.mont_sez, x.punti.flatMap(q => (q.frutti || []).map(f => f.c)).filter(c => /^CEE/.test(c)).sort()]; });
    assert.deepStrictEqual(r, [[{ kw: 2.2 }, { kw: 7.5, inv: true }], "lavoro", true, 50, "25", ["CEE3_32", "CEE5_16", "CEE5_32"]]);
    r = await p.evaluate(() => { mostra("editor"); App.editor.cambia(() => Fornitura.imposta("mono")); return [App.st.circuiti.filter(c => c.mot || c.tri).length, App.st.quadro.comp.filter(x => CATQ[x.c].tri).map(x => x.c), App.st.mont_sez]; });
    assert.deepStrictEqual(r, [0, [], "16"]); assert.deepStrictEqual(p.errori, []);
  },
  async negozi() {   // si sceglie Tecnomat o Leroy Merlin; dove manca il prezzo si vede quello dell'altro
    const p = await apriApp(); await esempio(p); await calcola(p); await p.evaluate(() => { schedaAttiva = "spesa"; mostraRisultati(); });
    const voci = () => p.evaluate(() => Spesa.gruppi(App.ris.fogli).flatMap(g => g.voci).map(v => ({ k: v.k, chiave: v.chiave, col: v.colFonte, p: v.prezzo, n: v.fonte && v.fonte.negozio })));
    const r = {}; for (const n of ["", "Tecnomat", "Leroy Merlin"]) { await p.click(`[data-acq=negozio] [data-v="${n}"]`); r[n] = await voci(); }
    for (const n of ["Tecnomat", "Leroy Merlin"]) {
      assert(r[n].filter(v => v.n === n).length > 8, n); assert.match(await p.innerText("#risultati"), /articoli su/);
      for (const [i, v] of r[n].entries()) { const o = await p.evaluate(([v, n]) => Listino.offerta(v.chiave, v.col, n), [v, n]); if (o) { assert.strictEqual(v.n, n, v.k); assert.strictEqual(v.p, o.prezzo); } assert(r[""][i].p <= v.p + 1e-9, v.k); }
    }
    // il prezzo scritto a mano vince sempre; la scelta resta alla riapertura
    await p.evaluate(() => Prezzi.imposta("scatola 503 incasso", 9)); assert.strictEqual(await p.evaluate(() => JSON.parse(localStorage.getItem("ie-acquisto")).negozio), "Leroy Merlin");
    // ogni voce del listino è completa: prezzo, articolo, indirizzo del suo negozio e data
    assert.deepStrictEqual(await p.evaluate(() => [LISTINO, LISTINO2].flatMap(l => Object.entries(l)).filter(([, v]) => !(v[0] > 0 && v[1] > 0 && v[2] && ({ [T_]: /^https:\/\/www\.tecnomat\.it\//, [L_]: /^https:\/\/www\.leroymerlin\.it\//, Shelly: /^https:\/\/www\.shelly\.com\// })[v[3]].test(v[4]) && /^\d\d\/\d\d\/202\d$/.test(v[5]))).map(x => x[0])), []);
    assert.deepStrictEqual(await p.evaluate(() => Object.keys(LISTINO2).filter(k => LISTINO[k] && LISTINO[k][3] === LISTINO2[k][3])), [], "la stessa voce due volte nello stesso negozio"); assert.deepStrictEqual(p.errori, []);
  },
  /* ---- primo utilizzo ---- */
  async modelli() {
    const p = await apriApp();
    for (const [m, stanze] of [["mono", 2], ["bi", 4], ["tri", 6]]) {
      await p.evaluate(() => home()); await p.click("#b-nuovo"); await p.click(`#foglio [data-v="${m}"]`); await p.click("#n-ok");
      await p.waitForFunction(() => document.querySelector("#editor").classList.contains("attivo") && !document.querySelector("#foglio").classList.contains("aperto"));
      assert(await p.evaluate(() => App.st.locali.length) >= stanze, m);
      await calcola(p);
      assert.deepStrictEqual(await p.evaluate(() => Norme.tutte(App.ris.fogli).filter(v => ["NO", "ATTENZIONE"].includes(v.esito)).map(v => `${v.regola}: ${v.ogg} ${v.det}`)), [], `${m}: una casa pronta non deve avere avvisi`);
    }
    assert.deepStrictEqual(p.errori, []);
  },
  /* ---- porte e finestre ---- */
  async porteFinestre() {
    const p = await apriApp();
    await p.click("#b-nuovo"); await p.click('#foglio [data-v="bi"]'); await p.click("#n-ok");
    await p.waitForFunction(() => document.querySelector("#editor").classList.contains("attivo") && !document.querySelector("#foglio").classList.contains("aperto"));
    const tocca = (tipo, x, y) => p.evaluate(([tipo, x, y]) => {
      const ed = App.editor, q = ed.cv.getBoundingClientRect(), [X, Y] = ed.w2s(M + x * S_PX, M + y * S_PX); scegliStrumento(tipo);
      for (const e of ["pointerdown", "pointerup"]) ed.cv.dispatchEvent(new PointerEvent(e, { clientX: X + q.left, clientY: Y + q.top, pointerId: 1, bubbles: true }));
      return (App.st.aperture || []).length;
    }, [tipo, x, y]);
    // ogni interruttore delle case pronte è a meno di mezzo metro dalla maniglia di una porta
    assert.deepStrictEqual(await p.evaluate(() => App.st.punti.filter(u => u.tipo === "PU" && !Aperture.porte(App.st).some(a => { const [x, v] = Aperture.locale(a, u.x, u.y), e = -x * a.cer - a.l / 2; return e > 0 && e < 0.6 && Math.abs(v) < 0.6; })).map(u => u.id)), []);
    const n = await p.evaluate(() => App.st.aperture.length);
    assert.strictEqual(await tocca("PORTA", 2.4, 2), n, "lontano dai muri non si mette niente");
    assert.strictEqual(await tocca("FINESTRA", 6.9, 0.1), n + 1);
    const f = await p.evaluate(() => App.st.aperture.at(-1));
    assert.deepStrictEqual([f.tipo, f.y, f.rot], ["FINESTRA", 40, 0], "si aggancia al muro");
    // pannello, spostamento lungo il muro, annulla
    await p.evaluate(id => { scegliStrumento("sel"); App.editor.seleziona({ t: "a", id }); }, f.id);
    await p.fill("#ap-l", "200"); await p.press("#ap-l", "Tab"); assert.strictEqual(await p.evaluate(() => App.st.aperture.at(-1).l), 2);
    await p.click("#ap-x");
    const dopo = await p.evaluate(() => {
      const ed = App.editor, a = App.st.aperture.at(-1), q = ed.cv.getBoundingClientRect(), [X, Y] = ed.w2s(a.x, a.y), ev = (t, x, y) => ed.cv.dispatchEvent(new PointerEvent(t, { clientX: x + q.left, clientY: y + q.top, pointerId: 1, bubbles: true }));
      ev("pointerdown", X, Y); for (let i = 1; i <= 5; i++) ev("pointermove", X + i * 6, Y + i * 2); ev("pointerup", X + 30, Y + 10);
      const b = App.st.aperture.at(-1), r = [b.x, b.y, b.rot]; ed.annulla(); return [r[0] > App.st.aperture.at(-1).x, r[1], r[2]];
    });
    assert.deepStrictEqual(dopo, [true, 40, 0], "trascinata resta sul muro");
    // il muro si sposta: la finestra lo segue; la stanza sparisce: anche la sua finestra
    assert.deepStrictEqual(await p.evaluate(() => { const r = App.st.locali.find(r => r.nome === "Camera"), g = () => App.st.aperture.filter(a => Math.abs(a.x - r.x1) < 1).length, a = g(); App.editor.cambia(() => { r.x1 += 60; }); const b = g(); App.editor.cambia(() => { App.st.locali = App.st.locali.filter(q => q !== r); }); return [a, b, App.st.aperture.filter(a => a.y === 40 && a.x > M + 4.9 * S_PX).length]; }), [1, 1, 0]);
    await p.evaluate(() => { App.editor.annulla(); App.editor.annulla(); });
    // avvisi, e rimedio con un tocco
    const id = await p.evaluate(() => { const a = Aperture.porte(App.st).find(a => Math.abs(a.x - M - 7 * S_PX) < 2), u = App.st.punti.find(q => q.id === "PU-CA1"), [c, s] = Aperture.assi(a), U = a.cer * (a.l / 2 + 0.15) * S_PX, V = a.lato * 0.1 * S_PX;
      App.editor.cambia(() => { u.x = a.x + c * U - s * V; u.y = a.y + s * U + c * V; const q = App.st.punti.find(q => q.tipo === "P"); q.x = a.x; q.y = a.y + 5; q.z = 0.3; }); return u.id; });
    const regole = () => p.evaluate(() => Norme.dalVivo(App.st).filter(v => /porta/.test(v.regola)).map(v => v.regola + " " + v.ogg));
    let r = await regole(); assert.strictEqual(r.length, 2, r.join()); assert(r.includes("Interruttore dietro la porta " + id));
    await calcola(p); await p.evaluate(() => { schedaAttiva = "ver"; mostraRisultati(); }); await p.click(".voce:has-text('Interruttore dietro la porta')"); await p.click("text=Spostalo accanto alla porta");
    r = await regole(); assert(!r.some(x => x.includes(id)), r.join());
    // esportate e reimportate restano uguali; le tavole le disegnano
    const [prima, poi, bianchi] = await p.evaluate(async () => {
      const a = JSON.stringify(App.st.aperture), z = await Motore.chiama("esporta", await datiMotore()), x = await Motore.chiama("importa", { dati: z.zip, id: uid() });
      const firma1 = firma(App.st); App.st.aperture[0].l = 0.7; const f2 = firma(App.st); return [a, JSON.stringify(x.stato.aperture), firma1 !== f2];
    });
    assert.strictEqual(poi, prima); assert(bianchi, "cambiando le porte le tavole vanno rifatte"); assert.deepStrictEqual(p.errori, []);
  },
  async interruttoreAutomatico() {   // l'interruttore creato da «Calcola» va accanto alla porta
    const p = await apriApp(); await esempio(p);
    await p.evaluate(() => App.editor.cambia(() => { App.st.punti = App.st.punti.filter(q => !(q.tipo === "PU" && q.locale === "Bagno")); }));
    await calcola(p);
    assert(await p.evaluate(() => { const u = App.st.punti.find(q => q.tipo === "PU" && q.locale === "Bagno"), a = App.st.aperture.find(a => a.id === "A6"), [x] = Aperture.locale(a, u.x, u.y), e = -x * a.cer - a.l / 2; return e > 0 && e < 0.6; }));
    assert.match(await p.evaluate(() => App.ris.report.join("; ")), /accanto alla porta/);
  },
  async mancanti() {
    const p = await apriApp(); await esempio(p);
    assert.strictEqual(await p.evaluate(() => Mancanti.elenco(App.st).length), 0, "alla casa di esempio non manca niente");
    await p.evaluate(() => App.editor.cambia(() => { App.st.punti = App.st.punti.filter(x => !["P", "MM", "EM"].includes(x.tipo)); }));
    assert(await p.evaluate(() => Mancanti.elenco(App.st).length) > 3);
    await p.evaluate(() => App.editor.cambia(() => { Mancanti.applica(App.st); })); await finito(p);
    assert.strictEqual(await p.evaluate(() => Mancanti.elenco(App.st).length), 0, "dopo «Aggiungi» non deve mancare più niente");
    await calcola(p);
    assert.deepStrictEqual(await p.evaluate(() => Norme.tutte(App.ris.fogli).filter(v => v.esito === "NO").map(v => v.regola + v.ogg)), []);
  },
  async modo() {
    const p = await apriApp(); await esempio(p); await calcola(p);
    const n = () => p.locator("#r-schede button").count();
    const semplice = await n(); await p.evaluate(() => { Modo.imposta("pro"); mostraRisultati(); });
    assert.deepStrictEqual([semplice, await n()], [4, 6]);
  },
  async paese() {
    const p = await apriApp(); await esempio(p);
    const id = await p.evaluate(() => { App.editor.cambia(() => { App.st.paese = "DE"; }); Paese.applica(); return App.st.id; });
    await calcola(p);
    assert.match(await p.innerText("#r-contenuto"), /Verifiche locali non disponibili/);
    await p.evaluate(() => { schedaAttiva = "ver"; mostraRisultati(); });
    assert.doesNotMatch(await p.innerText("#r-contenuto"), /✔ Nessun problema/, "senza regole locali non si promuove niente");
    await p.evaluate(() => { schedaAttiva = "spesa"; mostraRisultati(); });
    const spesa = await p.innerText("#r-contenuto"); assert.doesNotMatch(spesa, /FS17|Tecnomat/); assert.match(spesa, /H07V-K/);
    const fogli = Object.keys(await excel(p)); assert(!fogli.some(f => /Standard|Dotazioni|QPT|cadute/.test(f)), fogli.join()); assert.strictEqual(fogli[0], "Avvertenze");
    await p.evaluate(id => apri(id), id); assert.strictEqual(await p.evaluate(() => Paese.codice()), "DE", "il Paese resta nel progetto");
  },
  /* ---- parte legale ---- */
  async legale() {
    const c = await browser.newContext({ ...devices["iPhone 13"], deviceScaleFactor: 1, locale: "it-IT" }), p = await c.newPage(); p.setDefaultTimeout(20000);
    const titolo = t => p.waitForFunction(t => document.querySelector("#foglio").classList.contains("aperto") && document.querySelector("#foglio-corpo h3").textContent === t, t);
    await p.goto(URL_APP); await p.click('[data-legale="condizioni"]'); await titolo("Condizioni d'uso");
    assert.strictEqual(await p.evaluate(() => Legale.VERSIONE), await p.getAttribute(".legale time", "datetime"), "la data delle condizioni e quella accettata devono coincidere");
    await p.click('.legale a[href="privacy.html"]'); await titolo("Privacy"); await p.evaluate(() => chiudiFoglio()); await titolo("Benvenuto 👋");   // chiudere non vale come accettare
    assert(await p.isDisabled("#bv-via")); await p.check("#bv-ok"); await p.click("#bv-via");
    assert(await p.evaluate(() => Legale.accettate())); assert.strictEqual(await p.locator("#av-legale").count(), 0);
    // chi usava già l'app vede un avviso e può continuare
    await p.evaluate(() => localStorage.removeItem("ie-condizioni")); await p.reload(); await p.waitForSelector("#av-legale");
    await p.click("#av-legale [data-av]"); assert(await p.evaluate(() => Legale.accettate() && !document.querySelector("#av-legale")));
    await p.click("#b-info"); await p.click('[data-legale="licenze"]'); await titolo("Licenze"); await p.click("#lg-ok"); await titolo("Info, avvertenze e privacy");
    // collegamenti delle pagine: nessuno rotto, e tutte le lingue hanno le stesse parti
    const dir = path.join(RADICE, "legale"), leggi = f => fs.readFileSync(path.join(dir, f), "utf8");
    for (const l of ["en", "es", "fr", "de"]) for (const q of ["condizioni", "privacy", "licenze"]) {
      const [a, b] = [leggi(q + ".html"), leggi(`${q}-${l}.html`)], conta = s => ["<h2>", "<li>", "<p", "<a "].map(x => s.split(x).length);
      assert.deepStrictEqual(conta(a), conta(b), `${q} ${l}`);
      for (const [, h] of (a + b).matchAll(/(?:href|src)="([^"]+)"/g)) if (!/^https:/.test(h)) assert(fs.existsSync(path.resolve(dir, h)), h);
    }
    await c.close();
  },
  async nessunContatto() {   // quello che promette la pagina sulla privacy: niente richieste ad altri siti, salvo la vista «Foto»
    const p = await apriApp(), fuori = []; p.context().on("request", r => { if (/^(https?|wss?):/.test(r.url()) && !r.url().startsWith(URL_APP)) fuori.push(r.url()); });
    await p.context().route(u => !u.href.startsWith(URL_APP), r => r.abort());
    await p.reload(); await esempio(p); await calcola(p); await p.evaluate(() => { schedaAttiva = "spesa"; mostraRisultati(); apriQuadro(); }); await p.waitForTimeout(500);
    await p.evaluate(() => Lettore.avvia().then(() => Lettore.chiudi())); assert.deepStrictEqual(fuori, []); assert.deepStrictEqual(await p.context().cookies(), []);
    await p.evaluate(() => { Quadro.q().marca = "bticino"; Quadro.q().vista = "foto"; apriQuadro(); }); await p.waitForTimeout(500);
    assert(fuori.length, "la vista «Foto» deve chiedere le immagini ai produttori");
    assert.deepStrictEqual([...new Set(fuori.map(u => new URL(u).host))].filter(h => !["dar.bticino.it", "www.shelly.com"].includes(h)), []);
  },
  async inglese() {
    const p = await apriApp(URL_APP, "en-GB"); await p.evaluate(() => { Modo.imposta("pro"); Mem.set(CHIAVI.paese, "IT"); });
    await esempio(p); await calcola(p);
    assert.deepStrictEqual(await giraSchermate(p), [], "testi rimasti in italiano");
    const testi = Object.values(await excel(p)).flat(), codici = /^[a-z]\w*(_\w+)+$|^(posa|auto)$/;   // le impostazioni del motore si chiamano con il loro codice
    assert.deepStrictEqual(await p.evaluate(tt => tt.filter(t => italiane(t).length), testi.filter(t => !codici.test(t))), [], "Excel");
    assert.deepStrictEqual(p.errori, []);
  },
  async ingleseDomotico() {   // impianto domotico con un elemento di ogni tipo del menu «Altro»
    const p = await apriApp(URL_APP, "en-GB"); await p.evaluate(() => { Modo.imposta("pro"); Mem.set(CHIAVI.paese, "IT"); });
    await esempio(p);
    await p.evaluate(() => App.editor.cambia(() => { App.st.sistema = "stella"; const L = App.st.locali; ALTRO.forEach(([t, , o], i) => { if (!TIPI[t]) return; const r = L[i % L.length]; Logica.nuovoPunto(App.st, t, r.x0 + 30 + (i * 37) % (r.x1 - r.x0 - 60), r.y0 + 30 + (i * 53) % (r.y1 - r.y0 - 60), o); }); }));
    await calcola(p);
    assert.deepStrictEqual(await giraSchermate(p), []);
    assert.deepStrictEqual(await p.evaluate(() => Object.keys(App.ris.cantiere.colori).filter(c => T(c) === c)), []);
    assert.deepStrictEqual(await p.evaluate(() => [...Object.values(Salvataggio.TESTI), "Prese zona giorno 2"].filter(t => italiane(T(t)).length)), []);
    assert.deepStrictEqual(p.errori, []);
  },
  async ingleseTrifase() {
    const p = await apriApp(URL_APP, "en-GB"); await p.evaluate(() => { Modo.imposta("pro"); Mem.set(CHIAVI.paese, "IT"); });
    await esempio(p); await metti(p, "Ricarica auto (wallbox)"); await calcola(p);
    await p.evaluate(() => App.editor.cambia(() => { Fornitura.imposta("tri"); Fornitura.linea(App.st.circuiti.find(c => +c.In_A === 32 && /charg/i.test(c.descrizione)), true); App.st.quadro = Quadro.proponi(); mostra("editor"); })); await calcola(p);
    assert(await p.evaluate(() => App.st.quadro.comp.some(x => x.c === "RCBO4"))); assert.deepStrictEqual(await giraSchermate(p), []);
    const testi = Object.values(await excel(p)).flat(), codici = /^[a-z]\w*(_\w+)+$|^(posa|auto)$/;
    assert.deepStrictEqual(await p.evaluate(tt => tt.filter(t => italiane(t).length), testi.filter(t => !codici.test(t))), [], "Excel");
    assert.deepStrictEqual(await p.evaluate(() => CAT_QUADRO.filter(x => x.tri).flatMap(x => [x.n, x.info]).filter(t => italiane(T(t)).length)), []); assert.deepStrictEqual(p.errori, []);
  },
  async ingleseOfficina() {
    const p = await apriApp(URL_APP, "en-GB"); await p.evaluate(() => { Modo.imposta("pro"); Mem.set(CHIAVI.paese, "IT"); }); await esempio(p);
    await p.evaluate(() => { App.editor.cambia(() => { Fornitura.imposta("tri"); Officina.imposta("lavoro"); App.st.quadro = Quadro.proponi(); Fornitura.potenza(App.st.quadro, 40); }); mostra("editor"); });
    for (const n of await p.evaluate(() => ALTRO.filter(a => a[2].linea).map(a => a[1]))) await metti(p, n);
    await metti(p, "Motore o macchina trifase"); await p.evaluate(() => App.editor.cambia(() => { Officina.motore(App.st.circuiti.at(-1), 4, true); for (const c of ["RFASI", "BOBINA", "MT4D", "CONTM"]) App.st.quadro.comp.push(Quadro.nuovo(c)); Quadro.adegua(); }));
    await calcola(p); await p.evaluate(() => { window.copiaSt = JSON.parse(JSON.stringify(App.st)); window.copiaRis = App.ris; window.copiaRec = App.rec; }); assert.deepStrictEqual(await giraSchermate(p), []);
    const testi = Object.values(await excel(p)).flat(), codici = /^[a-z]\w*(_\w+)+$|^(posa|auto)$/;
    assert.deepStrictEqual(await p.evaluate(tt => tt.filter(t => italiane(t).length), testi.filter(t => !codici.test(t))), [], "Excel");
    // anche gli avvisi degli sbagli, che nel progetto giusto non si vedono
    assert.deepStrictEqual(await p.evaluate(() => { App.st = window.copiaSt; App.ris = window.copiaRis; App.rec = window.copiaRec; const st = App.st, q = st.quadro, o = []; const giu = f => { f(); for (const v of CEI.verifiche().concat(Norme.tutte(App.ris.fogli))) for (const t of [v.regola, v.det, v.cosa, v.come]) if (t && italiane(T(t)).length) o.push(T(t)); };
      giu(() => { q.comp.forEach(x => { if (x.idn) x.idn = "300 mA"; if (x.c === "SALVAM") x.In = 40; if (x.mot) x.tipo = "A"; if (x.c === "SEZ4") x.In = 63; }); st.mont_sez = "6"; });
      giu(() => { const ind = st.punti.filter(z => Officina.prese(z).length), m = st.circuiti.find(c => c.mot); ind.forEach((z, i) => { z.circuito = ind[(i + 1) % ind.length].circuito; }); ind[0].circuito = ind[1].circuito = m.id; });
      giu(() => { Fornitura.potenza(q, 6); }); return [...new Set(o)]; }), []);
    assert.deepStrictEqual(await p.evaluate(() => CAT_QUADRO.filter(x => x.tri || x.c === "BOBINA").flatMap(x => [x.n, x.info]).filter(t => italiane(T(t)).length)), []); assert.deepStrictEqual(p.errori, []);
  },
  async ingleseEstero() {
    const p = await apriApp(URL_APP, "en-GB"); assert.strictEqual(await p.evaluate(() => Paese.predefinito()), "GB");
    await p.evaluate(() => Modo.imposta("pro")); await esempio(p); await calcola(p);
    assert.deepStrictEqual(await giraSchermate(p), []); assert.deepStrictEqual(p.errori, []);
    const csv = await p.evaluate(async id => { await apri(id); let b; condividi = x => { b = x; }; schedaAttiva = "spesa"; mostraRisultati(); document.querySelector("#sp-csv").click(); return b.text(); }, await p.evaluate(() => Archivio.tutti().then(l => l[0].id)));
    assert.deepStrictEqual(await p.evaluate(t => italiane(t), csv), []); assert.match(csv, /Cable H07V-K/); assert.match(csv, /,m,,,/, "senza prezzo resta vuoto, non zero");
  },
  async nomiInglesi() {   // stanze e apparecchi con il nome inglese valgono come quelli italiani; i circuiti non si doppiano
    const p = await apriApp(URL_APP, "en-GB"); await p.evaluate(() => Mem.set(CHIAVI.paese, "IT")); await esempio(p);
    assert.deepStrictEqual(await p.evaluate(() => ["Kitchen", "Bathroom", "Hallway", "Bedroom 2", "Balcony", "Storage"].map(nome => Dotazioni.classe({ nome }))), ["cucina", "bagno", "corridoio", "camera", "esterno", "ripostiglio"]);
    await metti(p, "Ricarica auto (wallbox)"); await calcola(p); await p.evaluate(() => mostra("editor")); await calcola(p);
    const c = await p.evaluate(() => App.st.circuiti.map(x => x.descrizione)); assert.strictEqual(new Set(c).size, c.length); assert.strictEqual(c.length, 10);
  },
  async cambioLingua() {
    const p = await apriApp(); await esempio(p); await calcola(p); const id = await p.evaluate(() => App.st.id);
    const carica = p.waitForEvent("load"); await p.evaluate(() => { setTimeout(() => Lingua.imposta("en")); }); await carica;
    await p.evaluate(async id => { await apri(id); mostraRisultati(); }, id);
    assert.match(await p.innerText("#r-contenuto"), /previous language/, "l'Excel vecchio va rifatto"); await p.click("[data-azione=ricalcola]"); await finito(p);
    assert.doesNotMatch(await p.innerText("#r-contenuto"), /previous language/); assert((await excel(p)).Conduits);
  },
  /* ---- spagnolo, francese e tedesco ---- */
  async dizionari() {   // stesse chiavi dell'inglese, gli stessi pezzi variabili, e nomi dei circuiti uguali a quelli dei dizionari
    const leggi = (f, n) => new Function(fs.readFileSync(path.join(RADICE, "js", f), "utf8") + `;return ${n}`)(), en = leggi("en.js", "DIZ_EN"), D = { en };
    for (const l of ["es", "fr", "de"]) D[l] = leggi(l + ".js", "DIZ_" + l.toUpperCase());
    const buchi = s => (s.match(/\{\d?\}/g) || []).length;
    for (const l in D) {
      assert.deepStrictEqual(Object.keys(en).filter(k => !D[l][k]), [], `${l}: testi da tradurre in js/${l}.js`);
      assert.deepStrictEqual(Object.entries(D[l]).filter(([k, v]) => buchi(k) !== buchi(v)).map(([k]) => k), [], `${l}: pezzi variabili «{}» diversi`);
    }
    const p = await apriApp(), tutti = await p.evaluate(() => [CIRCUITI_LINGUE, [...CIRC_PRONTI, ...CIRC_PRONTI3, ...CIRC_PRONTI_ES].map(c => c[0])]);
    for (const n of tutti[1]) assert.deepStrictEqual(tutti[0][n], ["en", "es", "fr", "de"].map(l => D[l][n]), `CIRCUITI_LINGUE in js/lingua.js: ${n}`);
  },
  async spagnolo() { await altraLingua("es-ES", ["Cocina", "Baño", "Pasillo", "Dormitorio 2", "Balcón", "Trastero", "Salón"]); },
  async francese() { await altraLingua("fr-FR", ["Cuisine", "Salle de bain", "Couloir", "Chambre 2", "Balcon", "Débarras", "Séjour"]); },
  async tedesco() { await altraLingua("de-DE", ["Küche", "Gästebad", "Flur", "Schlafzimmer 2", "Balkon", "Abstellraum", "Wohnzimmer"]); },
  /* ---- Spagna: regolamento REBT ---- */
  async spagna(loc = "es-ES") {
    const p = await apriApp(URL_APP, loc); if (loc !== "es-ES") await p.evaluate(() => Mem.set(CHIAVI.paese, "ES")); await p.evaluate(() => Modo.imposta("pro")); assert.strictEqual(await p.evaluate(() => Paese.predefinito()), "ES");
    await esempio(p); await calcola(p);
    const c = await p.evaluate(() => App.st.circuiti.map(x => x.descrizione)); for (const n of await p.evaluate(() => ["Luci (C1)", "Prese e frigorifero (C2)", "Cucina e forno (C3)", "Prese bagno e piano cucina (C5)"].map(T))) assert(c.includes(n), n + " in " + c);
    const q = await p.evaluate(() => { App.st.quadro = Quadro.proponi(); return Quadro.q().comp.map(x => [x.c, +x.In || 0]); });
    assert(q.some(([t, a]) => t === "GEN" && a >= 25), "interruttore generale automatico: " + JSON.stringify(q)); await p.evaluate(() => mostra("editor")); await calcola(p);
    const cei = /\bCEI\b|DM 37|D\.Lgs|FS17|Tecnomat|art\. 37/;
    assert.deepStrictEqual(await giraSchermate(p, cei.source), []);
    const fogli = await excel(p), testi = Object.values(fogli).flat(), codici = /^[a-z]\w*(_\w+)+$|^(posa|auto)$/;
    assert.deepStrictEqual(await p.evaluate(tt => tt.filter(t => italiane(t).length), testi.filter(t => !codici.test(t))), [], "Excel"); assert.deepStrictEqual(testi.filter(t => cei.test(t)), []);
    assert.deepStrictEqual(p.errori, []);
  },
  async spagnaInInglese() { await PROVE.spagna("en-GB"); },
  async spagnaPiani() {   // tutte le novità insieme: casa spagnola su due piani, tema scuro
    const p = await apriApp(URL_APP, "es-ES"); await p.evaluate(() => { Modo.imposta("pro"); Tema.imposta("scuro"); }); await esempio(p); await duePiani(p);
    if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO + "1.png" });
    await calcola(p); if (process.env.FOTO) await p.screenshot({ path: process.env.FOTO + "2.png" });
    assert(await p.evaluate(() => App.st.punti.filter(x => Piani.di(x.x) === 1 && x.tipo !== "PU").every(x => /\(C\d+\)/.test(App.st.circuiti.find(c => c.id === x.circuito).descrizione))), "anche sopra i circuiti del REBT");
    assert.deepStrictEqual(await giraSchermate(p, "\\bCEI\\b|DM 37|D\\.Lgs|FS17|Tecnomat|art\\. 37"), []);
    const testi = Object.values(await excel(p)).flat(), codici = /^[a-z]\w*(_\w+)+$|^(posa|auto)$/;
    assert.deepStrictEqual(await p.evaluate(tt => tt.filter(t => italiane(t).length), testi.filter(t => !codici.test(t))), [], "Excel"); assert.deepStrictEqual(p.errori, []);
  },
  async spagnaVerifiche() {   // gli sbagli si vedono, con l'articolo spagnolo; in trifase le prese di una stanza stanno sulla stessa fase
    const p = await apriApp(); await p.evaluate(() => { Modo.imposta("pro"); Mem.set(CHIAVI.paese, "ES"); }); await esempio(p); await calcola(p);
    const esiti = () => p.evaluate(() => Object.fromEntries(CEI.verifiche().concat(Norme.tutte(App.ris.fogli)).map(v => [v.regola, v.esito])));
    await p.evaluate(() => { App.st.quadro = Quadro.proponi(); const c = App.st.circuiti.find(x => /\(C2\)/.test(x.descrizione)); c.In_A = 20; c.sez_d = c.sez_r = "1,5"; });
    const a = await esiti(); assert.strictEqual(a["Protezione del circuito"], "ATTENZIONE"); assert.strictEqual(a["Sezione minima del circuito"], "ATTENZIONE");
    await p.evaluate(() => { const c = App.st.circuiti.find(x => /\(C2\)/.test(x.descrizione)); c.In_A = 16; c.sez_d = c.sez_r = "2,5"; Fornitura.imposta("tri"); App.st.quadro = Quadro.proponi(); });
    const b = await esiti(); assert(!("Protezione del circuito" in b) && !("Prese della stessa stanza sulla stessa fase" in b), JSON.stringify(b));
    await p.evaluate(() => { const q = App.st.quadro.comp, c5 = App.st.circuiti.find(c => /\(C5\)/.test(c.descrizione)).id, [x] = q.splice(q.findIndex(x => x.circ === c5), 1); q.splice(q.findLastIndex(x => x.c === "DIFF") + 1, 0, x); });
    assert.strictEqual((await esiti())["Prese della stessa stanza sulla stessa fase"], "NO"); assert.deepStrictEqual(p.errori, []);
  },
  /* ---- stanze dalla piantina ---- */
  async stanzeAutomatiche() {   // la stessa casa disegnata in modi diversi: quante stanze giuste (e con il nome) sulle 9 vere
    const p = await apriApp();
    const stili = { pieni: [{}, 9, 8], doppi: [{ muri: "doppi", quote: 1 }, 9, 8], arredata: [{ mobili: "pieni", colori: 1 }, 9, 6], fotoStorta: [{ foto: { gradi: 3 } }, 9, 6], schizzo: [{ muri: "linea", porte: false }, 9, 7] };
    for (const [nome, [stile, stanze, nomi]] of Object.entries(stili)) {
      const r = await p.evaluate(async d => {
        const da = await caricaImmagine(await (await fetch(d.url)).blob()), img = await caricaImmagine((await immagineInScala(da, S_PX / d.pxm)).blob), m = await Riconoscimento.analisi(img);
        const g = -d.gradi * Math.PI / 180, W = img.width / 2, H = img.height / 2;   // le stanze trovate, raddrizzate e in centimetri
        const tt = m.a.stanze.map(s => ({ nomi: NomiStanze.insieme(s.parole).join(), x0: -1e5, y0: -1e5, x1: 1e5, y1: 1e5, pt: m.a.stanze && s.pt.map(q => m.a.dietro(q).map(v => v / m.f)).map(([x, y]) => [(x - W) * Math.cos(g) - (y - H) * Math.sin(g) + W, (x - W) * Math.sin(g) + (y - H) * Math.cos(g) + H].map(v => 100 * (v / S_PX - d.margine))) }));
        let buone = 0, nomi = 0;
        for (const { n, q: [x0, y0, x1, y1] } of d.stanze) for (const t of tt) {
          let I = 0, U = 0;
          for (let x = -50; x < d.larg * 100 + 50; x += 10) for (let y = -50; y < d.alt * 100 + 50; y += 10) { const a = x > x0 * 100 + 5 && x < x1 * 100 - 5 && y > y0 * 100 + 5 && y < y1 * 100 - 5, b = Stanza.contiene(t, x, y); I += a && b; U += a || b; }
          if (I / U > 0.7) { buone++; nomi += t.nomi === n.replace(/ 2$/, ""); }
        }
        return { buone, nomi, trovate: tt.length };
      }, await p.evaluate(`(${piantina})(${JSON.stringify(stile)})`));
      assert(r.buone >= stanze && r.nomi >= nomi && r.trovate <= stanze + 1, `${nome}: ${JSON.stringify(r)}`);
    }
    assert.deepStrictEqual(p.errori, []);
  },
  async correggiStanze() {   // dal caricamento alla correzione a mano, come la fa chi usa l'app
    const p = await apriApp(), fuori = []; p.on("request", r => { if (!r.url().startsWith(URL_APP) && /^http/.test(r.url())) fuori.push(r.url()); });
    const d = await p.evaluate(`(${piantina})({ muri: "#999", quote: 1 }, "mono")`);
    await p.evaluate(async d => { await nuovoDaPiantina(await caricaImmagine(await (await fetch(d.url)).blob()), d.pxm, "Prova", "tradizionale"); }, d);
    await p.waitForSelector(".ric-nome", { timeout: 60000 });
    const nomi = () => p.evaluate(() => App.st.locali.map(r => r.nome).sort()), casa = ["Angolo cottura", "Bagno", "Ingresso", "Soggiorno"];
    assert.deepStrictEqual(await nomi(), casa); assert.match(await testoFoglio(p), /Ho trovato 4 stanze/);
    // nome cambiato e stanza tolta dal riepilogo; un nome già usato prende il numero
    const riga = n => p.locator(`.voce:has(input[value="${n}"])`);
    await riga("Ingresso").locator("input").fill("Bagno"); await riga("Ingresso").locator("input").blur();
    assert.deepStrictEqual(await nomi(), ["Angolo cottura", "Bagno", "Bagno 2", "Soggiorno"]);
    await p.click("#e-annulla"); await p.evaluate(() => { chiudiFoglio(); Riconoscimento.riepilogo(App.st.locali.map(r => ({ nome: r.nome, letto: true }))); });
    await riga("Bagno").locator("[data-via]").click(); assert.deepStrictEqual(await nomi(), ["Angolo cottura", "Ingresso", "Soggiorno"]);
    // tocco dentro la stanza tolta: torna, con il suo nome
    const tocca = async (x, y) => { const [X, Y] = await p.evaluate(([x, y]) => { const q = App.editor.cv.getBoundingClientRect(), [a, b] = App.editor.w2s(x * S_PX, y * S_PX); return [a + q.left, b + q.top]; }, [x + d.margine, y + d.margine]); return [X, Y]; };
    await p.evaluate(() => { chiudiFoglio(); scegliStrumento("stanza"); }); await p.mouse.click(...await tocca(5.3, 3.6));
    assert.strictEqual(await p.inputValue("#s-nome"), "Bagno"); await p.click("#s-ok"); assert.deepStrictEqual(await nomi(), casa);
    // unire: l'area è la somma più il muro
    const mq = n => p.evaluate(n => Stanza.area(App.st.locali.find(r => r.nome === n)) / S_PX / S_PX, n), prima = await mq("Bagno") + await mq("Ingresso");
    await p.evaluate(() => { scegliStrumento("sel"); App.editor.seleziona({ t: "r", id: "Bagno" }); }); await p.click('[data-unisci]:text-is("Ingresso")');
    assert.deepStrictEqual(await nomi(), ["Angolo cottura", "Bagno", "Soggiorno"]); const una = await mq("Bagno"); assert(una > prima && una < prima + 0.6, `${prima} → ${una}`);
    // dividere con il dito
    await p.click("#s-dividi"); await p.mouse.move(...await tocca(4.7, 4.1)); await p.mouse.down(); await p.mouse.move(...await tocca(5.8, 4.1)); await p.mouse.move(...await tocca(6.8, 4.12)); await p.mouse.up();
    assert.deepStrictEqual(await nomi(), ["Angolo cottura", "Bagno", "Soggiorno", "Stanza"]); assert(Math.abs(await mq("Bagno") + await mq("Stanza") - una) < 0.5);
    for (let i = 0; i < 2; i++) await p.click("#e-annulla"); assert.deepStrictEqual(await nomi(), casa);
    // rifatto a progetto già disegnato non doppia niente
    await p.evaluate(() => Riconoscimento.avvia()); assert.deepStrictEqual(await nomi(), casa);
    assert.deepStrictEqual(p.errori, []); assert.deepStrictEqual(fuori, [], "la piantina non deve uscire dal telefono");
  },
  /* ---- file ---- */
  async backup() {
    const p = await apriApp(); await esempio(p); await calcola(p);
    await p.evaluate(() => { navigator.canShare = undefined; return salvaOra().then(home); });
    const [d] = await Promise.all([p.waitForEvent("download"), p.click("#b-backup")]), f = await d.path();
    const stato = q => q.evaluate(() => Archivio.tutti().then(l => JSON.stringify(l[0].stato)));
    const q = await apriApp(); await dammiFile(q, "#b-ripristina", inMemoria("b.json", fs.readFileSync(f)));
    assert.match(await testoFoglio(q), /1 progetto aggiunto/);
    assert.strictEqual(await stato(q), await stato(p));

    // lo stesso backup, preparato per far eseguire codice: ogni testo e ogni numero porta con sé un pezzo di pagina
    const b = JSON.parse(fs.readFileSync(f)), X = "\"><img src=x data-ostile onerror=\"window.ostile=1\">";
    const chiave = /^(id|c|key|tipo|t|__b64|fase|cat|da|a|box|circuito|ruolo|firma)$/;
    const guasta = v => { for (const k in v) { if (v[k] && typeof v[k] === "object") { if (!v[k].__b64) guasta(v[k]); } else if (["string", "number"].includes(typeof v[k]) && !chiave.test(k) && !/^(x|y|z|x0|y0|x1|y1|aggiornato|larg|alt|sistema|posa)$/.test(k) && !(Array.isArray(v) && typeof v[k] === "number")) v[k] = v[k] + X; } };
    const s = b.progetti[0], r = b.risultati[0]; s.id = s.stato.id = r.id = "ostile";
    for (const l of s.stato.locali) l.nome += X;
    for (const x of [...s.stato.punti, ...s.stato.scatole]) { x.descrizione += X; x.modello = X; if (x.locale) x.locale += X; }
    guasta(s.stato.circuiti); s.nome += X; guasta(r.cantiere); r.report = [X];
    for (const k in r.fogli) for (const riga of r.fogli[k]) if (Array.isArray(riga)) riga.forEach((c, i) => { if (i && typeof c === "string") riga[i] = c + X; });
    const o = await apriApp(); await dammiFile(o, "#b-ripristina", inMemoria("o.json", JSON.stringify(b))); await testoFoglio(o);
    const trovati = await o.evaluate(async () => {
      const dove = [], prova = async (n, f) => {
        try { await f(); } catch (e) { /* un dato assurdo può fermare una schermata: conta solo che non esegua niente */ }
        await new Promise(r => setTimeout(r, 40));
        if (window.ostile || document.querySelector("[data-ostile]")) dove.push(n);
        window.ostile = 0; document.querySelectorAll("[data-ostile]").forEach(x => x.remove());
      };
      await prova("home", home); await prova("apri", () => apri("ostile"));
      await prova("circuiti", circuiti); await prova("circuito", () => modificaCircuito(0)); await prova("cerca", cercaNelDisegno); await prova("impostazioni", impostazioni);
      for (const t of new Set(App.st.punti.map(x => x.tipo))) await prova("punto " + t, () => pannelloPunto(App.st.punti.find(x => x.tipo === t)));
      await prova("scatola", () => pannelloBox(App.st.scatole[2])); await prova("stanza", () => nomeStanza(App.st.locali[0], App.st.locali[0]));
      for (const [k] of SCHEDE) await prova("risultati " + k, () => { schedaAttiva = k; mostraRisultati(); });
      await prova("quadro", apriQuadro); await prova("cantiere", apriCantiere);
      for (const k of ["mappa", "tubi", "cavi", "etichette", "collaudo"]) await prova("cantiere " + k, () => schedaCantiere(k));
      for (const t of Cantiere.dati().tubi.slice(0, 3)) await prova("tubo", () => document.querySelector("[data-tubo]") || schedaCantiere("tubi"));
      return dove;
    });
    assert.deepStrictEqual(trovati, [], "schermate che eseguono codice arrivato da un file");
  },
  async fileSbagliati() {
    const p = await apriApp();
    for (const [nome, testo, atteso] of [["foto.zip", "ciao", /non è un progetto/], ["vuoto.zip", "", /non è un progetto/], ["rotto.zip", "PK\x03\x04 rotto", /rovinato o incompleto/]]) {
      await p.setInputFiles("#file-importa", inMemoria(nome, testo));
      await p.waitForSelector("#foglio.aperto", { timeout: 90000 }); await finito(p);
      const t = await testoFoglio(p);
      assert.match(t, atteso, nome); assert.doesNotMatch(t, /Traceback|File "/, nome);
      await p.click("#foglio .bottone.primario");
    }
    await dammiFile(p, "#b-ripristina", inMemoria("x.json", "{}")); assert.match(await testoFoglio(p), /non è un backup/);
    assert.strictEqual(await p.evaluate(() => Archivio.tutti().then(l => l.length)), 0);
  },
  /* ---- salvataggio e aggiornamenti ---- */
  async chiusura() {
    const p = await apriApp(); await esempio(p);
    // la ricarica parte subito dopo la modifica, ma fuori da evaluate: altrimenti la pagina sparisce prima della risposta
    const ricaricata = () => p.waitForEvent("load");
    let carica = ricaricata();
    await p.evaluate(() => { App.editor.cambia(() => { App.st.punti[0].descrizione = "ULTIMA"; }); setTimeout(() => location.reload()); });
    await carica;
    await p.waitForSelector(".scheda-progetto");
    assert.strictEqual(await p.evaluate(() => Archivio.tutti().then(l => l[0].stato.punti[0].descrizione)), "ULTIMA");
    // una bozza più vecchia dell'archivio non deve cancellare il lavoro nuovo
    carica = ricaricata();
    await p.evaluate(async () => { const [r] = await Archivio.tutti(); localStorage.setItem("ie-bozza", JSON.stringify({ id: r.id, nome: "vecchio", aggiornato: r.aggiornato - 1, stato: {} })); setTimeout(() => location.reload()); });
    await carica;
    await p.waitForSelector(".scheda-progetto");
    assert.notStrictEqual(await p.evaluate(() => Archivio.tutti().then(l => l[0].nome)), "vecchio");
  },
  async aggiornamento() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "impianto-"));
    fs.cpSync(RADICE, dir, { recursive: true, filter: f => !/node_modules|\.git$/.test(f) });
    const s = await servi(dir);
    try {
      const p = await apriApp(s.url);
      await p.waitForFunction(() => Motore.pronto, null, { timeout: 90000 });
      await p.reload(); await p.waitForFunction(() => navigator.serviceWorker.controller);
      fs.appendFileSync(path.join(dir, "js/aiuto.js"), "\nwindow.NUOVA = 1;");
      const sw = path.join(dir, "sw.js"); fs.writeFileSync(sw, fs.readFileSync(sw, "utf8").replace(/VERSIONE = "\w+"/, 'VERSIONE = "aaaaaaaaaa"'));
      await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()));
      for (let i = 0; ; i++) {   // la cache vecchia sparisce quando la versione nuova è attiva
        const k = await p.evaluate(() => caches.keys());
        if (k.filter(x => /^impianto-[0-9a-f]{10}$/.test(x)).join() === "impianto-aaaaaaaaaa") break;
        assert(i < 100, "la versione nuova non si è attivata"); await p.waitForTimeout(100);
      }
      await p.reload();
      assert.strictEqual(await p.evaluate(() => window.NUOVA), 1, "dopo l'aggiornamento devono arrivare i file nuovi");
    } finally { s.chiudi(); fs.rmSync(dir, { recursive: true, force: true }); }
  },
  async senzaRete() {
    const p = await apriApp();
    await p.waitForFunction(() => /senza rete/.test(document.querySelector("#stato-app").textContent), null, { timeout: 90000 });
    await p.context().setOffline(true); await p.reload(); await esempio(p); await calcola(p);
  },
  /* ---- tocco su iPad ---- */
  async tocco() {
    await Promise.all(["iPad (gen 7)", "iPad Pro 11 landscape"].map(async d => {
      const p = await apriApp(URL_APP, "it-IT", d); await esempio(p);
      const cdp = await p.context().newCDPSession(p), dita = (type, ...q) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: q.map(([x, y, id = 1]) => ({ x, y, id })) });
      const daCapo = () => p.evaluate(() => { const e = App.editor; e.interrompi(); e.puntatori.clear(); chiudiFoglio(); e.sel = App.inquadrato = null; App.giroVista = (App.giroVista || 0) + 1; e.adatta(); });
      const punti = await p.evaluate(() => App.st.punti.map(q => q.id));
      const dove = id => p.evaluate(id => { const e = App.editor, q = App.st.punti.find(x => x.id === id), r = e.cv.getBoundingClientRect(), [x, y] = e.w2s(q.x, q.y); return [x + r.left, y + r.top]; }, id);
      const stato = () => p.evaluate(() => ({ sel: App.editor.sel && App.editor.sel.id, aperto: document.querySelector("#foglio").classList.contains("aperto"), pos: JSON.stringify(App.st.punti.map(q => [q.id, q.x, q.y])), dita: App.editor.puntatori.size }));
      // la piantina scorre per mostrare l'elemento scelto: si aspetta che sia ferma da 6 fotogrammi, non un tempo fisso
      const ferma = () => p.evaluate(() => new Promise(ok => {
        const e = App.editor; let prima = "", n = 0;
        const guarda = () => { const v = [e.k, e.ox, e.oy].join(); n = v === prima ? n + 1 : 0; prima = v; n >= 6 ? ok() : requestAnimationFrame(guarda); };
        guarda();
      }));
      const fermi = (await stato()).pos;
      for (const scivola of [0, 9, 13]) for (const id of punti) {   // il polpastrello scivola: resta un tocco
        await daCapo(); const [x, y] = await dove(id);
        await dita("touchStart", [x, y]); if (scivola) await dita("touchMove", [x + scivola, y]); await dita("touchEnd");
        let s = await stato();
        if (s.sel !== id) {   // ammesso solo se un altro elemento gli sta sopra: allora si sceglie con un secondo tocco
          assert(await p.evaluate(([a, b]) => { const e = App.editor, t = x => [...App.st.punti, ...App.st.scatole].find(q => q.id === x), u = t(a), v = t(b); return u && v && Math.hypot(u.x - v.x, u.y - v.y) * e.k < 6; }, [s.sel, id]), `${d}: toccando ${id} si sceglie ${s.sel}`);
          await ferma(); await dita("touchStart", await dove(id)); await dita("touchEnd"); s = await stato();
        }
        assert.deepStrictEqual([s.sel, s.aperto], [id, true], `${d}: tocco su ${id} con il dito che scivola di ${scivola} px`);
        assert.strictEqual(s.pos, fermi, `${d}: toccando ${id} non si deve spostare niente`);
      }
      // scelto e subito chiuso: la piantina non deve scorrere verso un elemento che non è più scelto
      const vista = await p.evaluate(() => { const e = App.editor, v = () => [e.k, e.ox, e.oy].join(); chiudiFoglio(); e.adatta(); e.zoomA(0, 0, 3); const a = v(); App.inquadrato = null;
        e.seleziona({ t: "p", id: App.st.punti[App.st.punti.length - 1].id }); e.seleziona(null); return new Promise(ok => setTimeout(() => ok([a, v()]), 400)); });
      assert.strictEqual(vista[1], vista[0], "la piantina si muove da sola");
      // trascinamento vero: segue il dito di quanto si è mosso, e un secondo dito non lo lascia a metà
      const id = punti[0]; await daCapo(); let [x, y] = await dove(id); const n = await p.evaluate(() => App.modifiche || 0);
      await dita("touchStart", [x + 10, y]); await dita("touchMove", [x + 50, y + 40]);
      const [x1, y1] = await dove(id); assert(Math.abs(x1 - x - 40) < 2 && Math.abs(y1 - y - 40) < 2, "l'elemento segue il dito senza saltare");
      await dita("touchStart", [x + 50, y + 40], [x + 250, y + 40, 2]); await dita("touchEnd");
      assert(await p.evaluate(n => App.modifiche > n, n), "lo spostamento interrotto va salvato");
      await p.evaluate(() => App.editor.annulla()); assert.strictEqual((await stato()).pos, fermi, "e si può annullare");
      // gesto interrotto da iPadOS, poi un tocco normale
      await daCapo(); [x, y] = await dove(id); await dita("touchStart", [x, y]); await dita("touchCancel");
      assert.deepStrictEqual([(await stato()).dita, (await stato()).sel], [0, null], "un tocco annullato non lascia dita né apre pannelli");
      await dita("touchStart", [x, y]); await dita("touchEnd"); assert.strictEqual((await stato()).sel, id);
      // dito rimasto in memoria, e Apple Pencil con la mano appoggiata
      const finto = (tipo, pointerType, pointerId, x, y, isPrimary) => p.evaluate(a => App.editor.cv.dispatchEvent(new PointerEvent(a[0], { pointerType: a[1], pointerId: a[2], clientX: a[3], clientY: a[4], isPrimary: a[5], bubbles: true })), [tipo, pointerType, pointerId, x, y, isPrimary]);
      await daCapo(); await p.evaluate(() => App.editor.puntatori.set(999, { x: 5, y: 5 })); [x, y] = await dove(id);
      await dita("touchStart", [x, y]); await dita("touchEnd"); assert.strictEqual((await stato()).sel, id, "un dito fantasma non deve bloccare i tocchi");
      await daCapo(); [x, y] = await dove(id);
      await finto("pointerdown", "touch", 70, 300, 600, true); await finto("pointerdown", "pen", 71, x, y, true); await finto("pointerdown", "touch", 72, 320, 640, false);
      await finto("pointermove", "touch", 70, 310, 620, true); await finto("pointerup", "pen", 71, x, y, true);
      assert.strictEqual((await stato()).sel, id, "con la mano appoggiata la Pencil deve selezionare");
      // tre dita, una si alza: niente scatti di zoom
      await daCapo(); await dita("touchStart", [200, 300]); await dita("touchStart", [200, 300], [400, 300, 2]); await dita("touchStart", [200, 300], [400, 300, 2], [600, 700, 3]);
      const k = await p.evaluate(() => App.editor.k); await dita("touchEnd", [400, 300, 2], [600, 700, 3]); await dita("touchMove", [402, 300, 2], [600, 700, 3]);
      const k2 = await p.evaluate(() => App.editor.k); assert(Math.abs(k2 / k - 1) < 0.05, `zoom a scatti: ${k} → ${k2}`); await dita("touchEnd");
      assert.deepStrictEqual(p.errori, []); await p.context().close();
    }));
  },
  async scorrimentoPannelli() {   // una scelta dentro un pannello non deve riportarlo all'inizio
    await Promise.all(["iPhone 13", "iPad (gen 7)", "iPad Pro 11 landscape"].map(async d => {
      const p = await apriApp(URL_APP, "it-IT", d); await esempio(p); await p.evaluate(() => Modo.imposta("pro"));
      const giu = () => p.evaluate(() => { const c = document.querySelector("#foglio-corpo"); c.scrollTop = 60; return c.scrollTop; }), ora = () => p.evaluate(() => document.querySelector("#foglio-corpo").scrollTop);
      const apri = tipo => p.evaluate(t => { chiudiFoglio(); App.editor.seleziona({ t: "p", id: App.st.punti.find(x => x.tipo === t).id }); }, tipo);
      let provati = 0;
      const premi = async (nome, sel) => {
        const y = await giu(); if (!y) return;
        await p.evaluate(s => document.querySelector("#foglio-corpo " + s).click(), sel);
        const max = await p.evaluate(() => { const c = document.querySelector("#foglio-corpo"); return c.scrollHeight - c.clientHeight; });
        assert.strictEqual(await ora(), Math.min(y, max), `${d}: ${nome}`); provati++;
      };
      for (const [t, n] of [["P", 3], ["PU", 3], ["L", 2]]) for (let i = 0; i < n; i++) { await apri(t); await premi(`${t}, altezza ${i}`, `[data-z]:nth-child(${i + 1})`); }
      await apri("P"); await premi("quante prese", '#pp-n [data-v="3"]'); await premi("togli frutto", '[data-fx="0"]');
      await apri("L"); await premi("a parete", '#pp-l [data-v="APPL"]'); await apri("PD"); await premi("presa dedicata", "[data-d]");
      // aggiungere un frutto passa da un altro pannello e torna
      await apri("P"); const y = await giu(); await p.evaluate(() => { document.querySelector("#pp-fadd").click(); document.querySelector("#fr-no").click(); }); assert.strictEqual(await ora(), y, `${d}: ritorno dalla scelta del frutto`);
      // un altro elemento, o lo stesso riaperto, parte dall'inizio
      await giu(); await p.evaluate(() => App.editor.seleziona({ t: "p", id: App.st.punti.filter(x => x.tipo === "P")[1].id })); assert.strictEqual(await ora(), 0);
      await giu(); await apri("P"); assert.strictEqual(await ora(), 0);
      // elenco dei tubi in cantiere e verifiche nei risultati
      await p.evaluate(() => { chiudiFoglio(); }); await calcola(p);
      const resta = async (cosa, sel, fai) => {
        const y = await p.evaluate(s => { const c = document.querySelector(s); c.scrollTop = 200; return c.scrollTop; }, sel); assert(y > 0, cosa);
        await p.evaluate(fai); await p.waitForTimeout(150); assert.strictEqual(await p.evaluate(s => document.querySelector(s).scrollTop, sel), y, `${d}: ${cosa}`);
      };
      await p.evaluate(() => { schedaAttiva = "ver"; mostraRisultati(); });
      await resta("verifica confermata", "#r-contenuto", () => { const v = Norme.tutte(App.ris.fogli).find(v => v.conferma && !v.fatta); CEI.conferma(v); mostraRisultati(true); });
      await p.evaluate(() => { apriCantiere(); schedaCantiere("tubi"); });
      await resta("tubo posato", "#c-contenuto", () => document.querySelectorAll("#c-contenuto [data-stato]")[4].click());
      await p.evaluate(() => schedaCantiere("cavi")); assert.strictEqual(await p.evaluate(() => document.querySelector("#c-contenuto").scrollTop), 0, "un'altra scheda parte dall'inizio");
      assert(provati >= 5, `${d}: solo ${provati} scelte provate`); assert.deepStrictEqual(p.errori, []); await p.context().close();
    }));
  },
  /* ---- case su più piani ---- */
  async piani() {
    const p = await apriApp(); await esempio(p);
    const prima = await p.evaluate(() => ({ vecchio: JSON.stringify(Piani.puro(App.st)), firma: firma(App.st), barra: $("#piani").offsetHeight, punti: App.st.punti.length, stanze: App.st.locali.length }));
    assert(!prima.vecchio.includes('"piani"') && prima.barra === 0, "con un piano solo non cambia niente");
    await duePiani(p);
    const dopo = await p.evaluate(() => ({ attivi: [...document.querySelectorAll("#piani .attivo")].map(b => b.textContent), n: Piani.att(App.st), qui: Piani.vista(App.st).punti.length, stanze: Piani.stanze(App.st, 1).length, doppie: App.st.locali.length - new Set(App.st.locali.map(r => r.nome)).size }));
    assert.deepStrictEqual(dopo, { attivi: ["Primo piano"], n: 1, qui: 4, stanze: prima.stanze, doppie: 0 });
    // luce delle scale: si comanda dai due piani, toccando la luce sull'altro
    const scale = await p.evaluate(() => {
      const ed = App.editor, pu = App.st.punti.find(x => x.tipo === "PU" && Piani.di(x.x) === 1), luce = App.st.punti.find(x => x.tipo === "L" && Piani.di(x.x) === 0);
      const c = Logica.canali(pu)[0]; ed.iniziaCollega(pu.id, c.i, c.ch);
      Piani.vai(0); if (!ed.collega) return "collegamento perso cambiando piano";
      const [x, y] = ed.w2s(luce.x, luce.y); ed.tap(x, y, ed.trova(x, y));
      return Logica.comandiDi(App.st, luce.id).map(q => Piani.di(App.st.punti.find(z => z.id === q.pu).x)).sort().join();
    });
    assert(/0.*1/.test(scale), scale + ": " + "la luce deve avere un comando per piano");
    await p.evaluate(() => { App.editor.fineCollega && App.editor.fineCollega(); App.editor.collega = null; App.editor.seleziona(null); chiudiFoglio(); });
    // annulla torna al piano della modifica
    const undo = await p.evaluate(() => {
      Piani.vai(1); const q = App.st.punti.find(x => Piani.di(x.x) === 1), id = q.id, n = App.st.punti.length, id0 = () => App.st.punti.some(x => x.id === id);
      App.editor.cambia(() => { App.st.punti = App.st.punti.filter(x => x.id !== id); }); Piani.vai(0);
      App.editor.annulla(); const r = [Piani.att(App.st), id0()]; Piani.vai(0); App.editor.ripeti(); r.push(Piani.att(App.st), id0()); App.editor.annulla(); return [...r, App.st.punti.length === n];
    });
    assert.deepStrictEqual(undo, [1, true, 1, false, true]);
    await calcola(p);
    const r = await p.evaluate(async () => {
      const st = App.st, f = App.ris.fogli, fam = new Map(st.punti.map(q => [q.id, q])), box = new Map(st.scatole.map(b => [b.id, b])), A = Piani.salita(st, 0), B = Piani.salita(st, 1);
      const senza = st.punti.filter(q => !box.has(q.box)).length, incroci = st.punti.filter(q => box.has(q.box) && Piani.di(box.get(q.box).x) !== Piani.di(q.x)).length;
      const tra = st.dorsali.map(d => [box.get(d.da), box.get(d.a)]).filter(([a, b]) => Piani.di(a.x) !== Piani.di(b.x));
      // a mano: fino alla salita del piano terra, 3 m di dislivello, dalla salita alla scatola di sopra
      const mano = ([a, b]) => { const [g, s] = Piani.di(a.x) ? [b, a] : [a, b]; return (Math.abs(g.x - A.x) + Math.abs(g.y - A.y) + Math.abs(s.x - B.x) + Math.abs(s.y - B.y)) / S_PX + 3; };
      const tt = App.ris.cantiere.tubi, sale = tt.filter(t => t.path && Piani.pezzi(t.path, 0).length && Piani.pezzi(t.path, 1).length);
      const L = t => t.L - Piani.dist(st, ...[t.a, t.b].map(k => { const b = k === "QPT" ? st.scatole.find(q => q.tipo === "Q") : box.get(k); return [b.x, b.y]; })) / S_PX;   // metri oltre alla distanza (calata al quadro)
      const qui = tt.find(t => t.a === "QPT" && t.dorsale && !sale.includes(t) && box.has(t.b));
      return { quadri: st.scatole.filter(b => b.tipo === "Q").length, senza, incroci, tra: tra.map(mano), dist: tra.map(([a, b]) => Piani.dist(st, [a.x, a.y], [b.x, b.y]) / S_PX), calata: L(qui), sale: sale.map(t => [L(t), t.posa]),
        circ: st.circuiti.map(c => c.descrizione).filter(x => x.includes(" · ")).sort(), tavole: Object.keys(App.ris.file).filter(n => /^Tavola/.test(n)).sort(), no: Norme.tutte(f).filter(v => v.esito === "NO").map(v => v.regola) };
    });
    assert.deepStrictEqual([r.quadri, r.senza, r.incroci, r.no], [1, 0, 0, []], "un quadro solo, ogni punto sulla scatola del suo piano");
    assert(r.tra.length && r.sale.length, "ci devono essere tubi che salgono");
    r.tra.forEach((m, i) => assert(Math.abs(m - r.dist[i]) < 0.01, `${m} m a mano, ${r.dist[i]} nell'app`));
    for (const [piu, posa] of r.sale) { assert(Math.abs(piu - r.calata) < 0.02, `tubo che sale: ${piu} invece di ${r.calata}`); assert(/con salita da Piano terra a Primo piano/.test(posa), posa); }
    assert.deepStrictEqual(r.circ, ["Luci zona giorno · Primo piano", "Prese zona giorno · Primo piano"]); assert((await excel(p)).Punti.includes("Primo piano"), "il foglio Punti dice il piano");
    assert.deepStrictEqual(r.tavole.filter(n => n.includes("_P1")).map(n => n.replace("_P1", "")), r.tavole.filter(n => !n.includes("_P1")), "le stesse tavole per ogni piano");
    for (const k of await p.evaluate(() => schede().map(s => s[0]))) await p.evaluate(k => { schedaAttiva = k; mostraRisultati(); }, k);
    // mappa di cantiere: un tubo che sale si vede su tutti e due i piani
    const mappa = await p.evaluate(() => { apriCantiere(); schedaCantiere("mappa"); const v = Cantiere.vista, n = () => v.tubiVisibili().filter(t => t.tratto.startsWith("QPT->SD") && t.posa.includes("con salita")).length, o = []; for (const b of ["0", "1"]) { document.querySelector(`#c-piani [data-piano="${b}"]`).click(); o.push(n()); } return o; });
    assert(mappa[0] > 0 && mappa[0] === mappa[1], String(mappa));
    // chiudere e riaprire, esportare e importare: stessi piani, stesse piantine
    const foto = await p.evaluate(async () => {
      const c = document.createElement("canvas"); c.width = 900; c.height = 700; c.getContext("2d").fillRect(50, 50, 300, 200);
      const blob = await new Promise(ok => c.toBlob(ok, "image/jpeg")), da = App.st;
      await Piani.aggiungi({ nome: "Mansarda", h: 2.7, come: "foto", W: 900, H: 700, blob }); await salvaOra();
      const id = App.rec.id, prima = JSON.stringify(Piani.puro(App.st));
      await apri(id); const uguale = JSON.stringify(Piani.puro(App.st)) === prima, img = Object.keys(App.st._imgs).join(), vista = [App.st._img && App.st._img.width, Logica.dimensioni(App.st).join()];
      const z = await Motore.chiama("esporta", await datiMotore()), r = await Motore.chiama("importa", { dati: z.zip, nome: "x.zip" });
      return { uguale, img, vista, piani: r.stato.piani.map(q => [q.nome, q.h]), tutte: Object.keys(r.piantineDati).join(), larg: r.stato.piani[2].larg, punti: r.stato.punti.length - App.st.punti.length };
    });
    assert.deepStrictEqual(foto, { uguale: true, img: "2", vista: [900, "900,700"], piani: [["Piano terra", 3], ["Primo piano", 2.7], ["Mansarda", 2.7]], tutte: "0,1,2", larg: 11.11, punti: 0 });
    // quadro portato su un altro piano, piano tolto, annulla
    const via = await p.evaluate(async () => {
      const st = App.st, q = st.scatole.find(b => b.tipo === "Q"); Piani.sposta(q, 1); const o = [Piani.att(st), Piani.di(st.scatole.find(b => b.tipo === "Q").x)];
      App.editor.annulla(); window.conferma = async () => true; const n = st.punti.length; await Piani.togli(1);
      o.push(st.piani.map(x => x.nome).join(), n - st.punti.length, st.dorsali.every(d => [d.da, d.a].every(k => st.scatole.some(b => b.id === k))), st.punti.every(x => Piani.di(x.x) === 0)); App.editor.annulla(); o.push(st.piani.length, st.punti.length === n); chiudiFoglio(); return o;
    });
    assert.deepStrictEqual(via, [1, 1, "Piano terra,Mansarda", 4, true, true, 3, true]);
    assert.deepStrictEqual(p.errori, []);
  },
  async pianiDaFoto() {   // le stanze riconosciute sulla piantina di sopra finiscono al piano di sopra
    const p = await apriApp(), d = await p.evaluate(`(${piantina})({ muri: "#999", quote: 1 }, "mono")`);
    const nuovo = () => p.evaluate(async d => { const x = await immagineInScala(await caricaImmagine(await (await fetch(d.url)).blob()), S_PX / d.pxm); await Piani.aggiungi({ base: "Piano terra", nome: "Primo piano", h: 3, come: "foto", ...x }); Riconoscimento.avvia(); }, d);
    await p.evaluate(async d => { await nuovoDaPiantina(await caricaImmagine(await (await fetch(d.url)).blob()), d.pxm, "Prova", "tradizionale"); }, d); await p.waitForSelector(".ric-nome", { timeout: 60000 });
    await p.evaluate(() => chiudiFoglio()); await nuovo(); await p.waitForFunction(() => Piani.stanze(App.st, 1).length, null, { timeout: 60000 }); await finito(p);
    const piani = () => p.evaluate(() => [0, 1].map(n => Piani.stanze(App.st, n).map(r => r.nome).sort().join())), giusti = ["Angolo cottura,Bagno,Ingresso,Soggiorno", "Angolo cottura 2,Bagno 2,Ingresso 2,Soggiorno 2"];
    assert.deepStrictEqual(await piani(), giusti);
    const scarto = await p.evaluate(() => Math.max(...Piani.stanze(App.st, 0).map(r => { const s = App.st.locali.find(q => q.nome === r.nome + " 2"); return Math.abs(s.x0 - Piani.PASSO - r.x0) + Math.abs(s.y1 - r.y1); }))); assert(scarto < 2, `stanze spostate di ${scarto}`);
    // stanza tolta e rimessa con un tocco, al piano giusto
    await p.evaluate(() => { chiudiFoglio(); App.editor.cambia(() => { App.st.locali = App.st.locali.filter(r => r.nome !== "Bagno 2"); }); scegliStrumento("stanza"); });
    const q = await p.evaluate(([x, y]) => { const q = App.editor.cv.getBoundingClientRect(), [a, b] = App.editor.w2s(Piani.PASSO + x * S_PX, y * S_PX); return [a + q.left, b + q.top]; }, [5.3 + d.margine, 3.6 + d.margine]);
    await p.mouse.click(...q); assert.strictEqual(await p.inputValue("#s-nome"), "Bagno 2"); await p.click("#s-ok"); assert.deepStrictEqual(await piani(), giusti);
    // la scala corretta sopra non tocca il piano di sotto
    const lati = () => p.evaluate(() => ["Soggiorno", "Soggiorno 2"].map(n => App.st.locali.find(r => r.nome === n)).map(r => (r.x1 - r.x0) / S_PX)), prima = await lati();
    await p.evaluate(() => riscala(1.1)); const dopo = await lati(); assert(Math.abs(dopo[0] - prima[0]) < 0.001 && Math.abs(dopo[1] / prima[1] - 1.1) < 0.01, `${prima} → ${dopo}`);
    assert.deepStrictEqual(p.errori, []);
  },
  async inglesePiani() {
    const p = await apriApp(URL_APP, "en-GB"); await p.evaluate(() => { Modo.imposta("pro"); Mem.set(CHIAVI.paese, "IT"); }); await esempio(p); await duePiani(p); await p.evaluate(() => Piani.gestisci()); const t = [await p.innerText("#foglio-corpo")];
    await p.click("#pi-nuovo"); t.push(await p.innerText("#foglio-corpo")); await p.evaluate(() => { chiudiFoglio(); App.editor.seleziona({ t: "s", id: 1 }); }); t.push(await p.innerText("#foglio-corpo"));
    await p.evaluate(() => { App.editor.seleziona(null); chiudiFoglio(); }); await calcola(p);
    assert.deepStrictEqual(await p.evaluate(() => App.st.piani.map(x => x.nome)), ["Ground floor", "First floor"]);
    assert.deepStrictEqual(await giraSchermate(p), [], "testi rimasti in italiano");
    assert.deepStrictEqual(await p.evaluate(t => t.filter(x => italiane(x).length), t), []);
    assert.strictEqual(await p.evaluate(() => T("TAVOLA 1 - ENERGIA - PRIMO PIANO")), "DRAWING 1 - POWER - FIRST FLOOR");
    const testi = Object.values(await excel(p)).flat(), codici = /^[a-z]\w*(_\w+)+$|^posa$/;
    assert.deepStrictEqual(await p.evaluate(tt => [...new Set(tt.filter(t => italiane(t).length))], testi.filter(t => !codici.test(t))), [], "Excel");
    assert.deepStrictEqual(p.errori, []);
  },
  /* ---- VoiceOver ---- */
  async nomi() {
    const p = await apriApp();
    assert(!/user-scalable=no|maximum-scale/.test(await p.getAttribute("meta[name=viewport]", "content")), "lo zoom deve essere permesso");
    const senza = () => p.evaluate(() => [...document.querySelectorAll("input:not([hidden]), select, textarea")]
      .filter(x => x.offsetParent && !(x.labels && x.labels.length) && !x.getAttribute("aria-label")).map(x => x.id || x.outerHTML.slice(0, 80)));
    const foglio = async n => { await p.waitForTimeout(60); assert.deepStrictEqual(await senza(), [], n); if (await p.evaluate(() => document.querySelector("#foglio").classList.contains("aperto"))) assert(await p.getAttribute("#foglio", "aria-label"), n); };
    await p.click("#b-nuovo"); await foglio("nuovo progetto"); await p.evaluate(() => chiudiFoglio());
    assert(await p.evaluate(() => document.querySelector("#foglio").inert), "un pannello chiuso non si deve leggere");
    await esempio(p); await calcola(p);
    await p.evaluate(() => mostra("editor"));
    for (const f of ["impostazioni()", "modificaCircuito(0)", "cercaNelDisegno()", "sceltaAltro()", "CEI.scheda()", "pannelloPunto(App.st.punti[0])", "pannelloBox(App.st.scatole[2])", "nomeStanza(App.st.locali[0], App.st.locali[0])"]) { await p.evaluate(f); await foglio(f); }
    for (const k of ["spesa", "com", "ver"]) { await p.evaluate(k => { schedaAttiva = k; mostraRisultati(); }, k); await foglio(k); }
    await p.evaluate(() => apriQuadro()); await foglio("quadro");
    await p.evaluate(() => { apriCantiere(); schedaCantiere("tubi"); }); await foglio("tubi");
    await p.evaluate(() => schedaCantiere("collaudo")); await foglio("collaudo");
    assert.deepStrictEqual(p.errori, []);
  },
};

(async () => {
  const chieste = process.argv.slice(2), nomi = Object.keys(PROVE).filter(n => !chieste.length || chieste.includes(n));
  if (!nomi.length) { console.error("Prove disponibili:", Object.keys(PROVE).join(", ")); process.exit(1); }
  const s = await servi(RADICE); URL_APP = s.url;
  browser = await chromium.launch();
  let male = 0; const coda = [...nomi];
  await Promise.all(Array.from({ length: 3 }, async () => {   // tre alla volta
    for (let n; (n = coda.shift());) {
      const t = Date.now(), finestre = [];
      try { await aperti.run(finestre, () => PROVE[n]()); console.log(`✓ ${n} (${((Date.now() - t) / 1000).toFixed(1)} s)`); }
      catch (e) { male++; console.log(`✗ ${n}\n${String(e.stack || e).split("\n").slice(0, 25).join("\n")}`); }
      for (const c of finestre) await c.close().catch(() => {});
    }
  }));
  await browser.close(); s.chiudi();
  console.log(male ? `${male} prove su ${nomi.length} non riuscite` : `Tutte le ${nomi.length} prove riuscite`);
  process.exit(male ? 1 : 0);
})();
