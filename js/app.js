/* App mobile «Impianto elettrico»: schermate, fogli, calcolo e risultati. */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const num = (v, d = 0) => (v == null || v === "" ? "" : Number(v).toLocaleString(Lingua.loc(), { maximumFractionDigits: d }));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const App = {
  rec: null,          // record del progetto aperto {id, nome, aggiornato, stato, piantina}
  st: null,           // stato in modifica (con _img)
  ris: null,          // risultati dell'ultimo calcolo
  timerSalva: null,
};

Traduttore.avvia();

/* ===================== utilità interfaccia ===================== */
function mostra(id) {
  Paese.applica();
  // un pannello dell'editor rimasto aperto coprirebbe la schermata nuova (e i suoi tocchi)
  if (!$("#" + id).classList.contains("attivo")) { chiudiFoglio(); nascondiMossa(); }
  document.querySelectorAll(".schermo").forEach(s => s.classList.toggle("attivo", s.id === id));
  if (id !== "home") Indietro.copri();
  if (id === "editor" && App.editor) setTimeout(() => App.editor.ridimensiona(), 0);
}
/* gesto o tasto «indietro» del telefono: chiude quello che è aperto o torna alla schermata prima, invece di uscire dall'app.
   Davanti alla pagina si tengono alcune voci di cronologia; ogni «indietro» ne consuma una e fa un passo */
const Indietro = {
  n: (history.state && history.state.ie) || 0,
  inCima() { return $("#home").classList.contains("attivo") && !$("#foglio").classList.contains("aperto") && $("#visore").classList.contains("nascosto"); },
  copri() { while (this.n < 4) history.pushState({ ie: ++this.n }, ""); },
  passo() {
    if (!$("#attesa").classList.contains("nascosto")) return;   // calcolo in corso: si aspetta
    if (!$("#visore").classList.contains("nascosto")) return $("#visore-chiudi").click();
    if ($("#foglio").classList.contains("aperto")) return chiudiFoglioUtente();
    if ($("#editor").classList.contains("attivo") && App.editor.collega) return App.editor.fineCollega();
    const b = $(".schermo.attivo .testata .icona[id$='indietro']"); if (b) b.click();
  },
};
addEventListener("popstate", e => {
  const n = (e.state && e.state.ie) || 0, avanti = n > Indietro.n;
  Indietro.n = n;
  if (avanti) return;
  if (Indietro.inCima()) return n ? history.go(-n) : history.back();   // dalla prima schermata si esce davvero
  Indietro.passo(); Indietro.copri();
});
document.addEventListener("click", () => { if (!Indietro.inCima()) Indietro.copri(); });
let tToast = null;
function toast(t, ms = 2600) {
  const el = $("#toast"); el.textContent = t; el.classList.add("visibile");
  $("#suggerimento").textContent = "";
  el.classList.toggle("in-alto", $("#foglio").classList.contains("aperto"));
  posToast();
  clearTimeout(tToast); tToast = setTimeout(() => el.classList.remove("visibile"), ms);
}
function posToast() {   // con la guida aperta in alto, il messaggio in alto va sotto la guida
  const el = $("#toast"), g = $("#guida");
  el.style.top = el.classList.contains("in-alto") && g && !g.classList.contains("nascosto") && $("#editor").classList.contains("attivo")
    ? g.getBoundingClientRect().bottom + 8 + "px" : "";
}
let suChiudiFoglio = null;
/* a che altezza era ogni pannello: una scelta lo ridisegna, ma chi lo usa deve restare dov'era. Si dimentica alla chiusura o scegliendo un altro elemento */
const altezzaFoglio = new Map();
function foglio(html, { modale = true, dopo, chiusura, chiave } = {}) {
  const f = $("#foglio");
  if (f.classList.contains("aperto")) altezzaFoglio.set(f.dataset.nome, $("#foglio-corpo").scrollTop);
  $("#foglio-corpo").innerHTML = html;
  const h = f.querySelector("h3"), nome = h ? [...h.childNodes].filter(n => !(n.classList && n.classList.contains("esito"))).map(n => n.textContent).join("").replace("✕", "").trim() : "Pannello";
  f.dataset.nome = chiave || nome;
  f.inert = false; f.setAttribute("aria-label", nome); f.setAttribute("aria-modal", modale);
  f.classList.add("aperto");
  $("#foglio").classList.remove("mini");
  $("#velo").classList.toggle("aperto", modale);
  Indietro.copri();
  // pannelli non modali dell'editor: sopra la barra degli strumenti, lasciando visibile la piantina
  const sopra = !modale && $("#editor").classList.contains("attivo");
  $("#foglio").classList.toggle("sopra-barra", sopra);
  $("#foglio").style.bottom = sopra ? $("#strumenti").offsetHeight + "px" : "";
  $("#toast").classList.add("in-alto"); posToast();
  $("#foglio-corpo").scrollTop = altezzaFoglio.get(chiave || nome) || 0;
  suChiudiFoglio = chiusura || null;
  if (dopo) dopo($("#foglio-corpo"));
}
function chiudiFoglio() {
  altezzaFoglio.clear();
  $("#foglio").classList.remove("aperto", "mini"); $("#foglio").inert = true; $("#velo").classList.remove("aperto");
  const f = suChiudiFoglio; suChiudiFoglio = null; if (f) f();
}
$("#velo").onclick = chiudiFoglio;
/* trascinare il foglio verso il basso lo chiude (dalla maniglia, dal titolo, o dal contenuto quando è già in cima) */
function chiudiFoglioUtente() {
  const x = $("#foglio-corpo").querySelector("h3 .icona[id$='chiudi']");   // pannelli con ✕: chiude anche la selezione
  if (x) x.click(); else chiudiFoglio();
}
(function trascinaFoglio() {
  const f = $("#foglio"), corpo = $("#foglio-corpo");
  let g = null;
  const inizio = (y, target) => {
    if (!f.classList.contains("aperto") || target.closest("input, select, textarea, canvas, .no-trascina")) return;
    const presa = target.closest(".maniglia, h3");
    if (!presa && corpo.scrollTop > 0) return;
    if (!presa && f.classList.contains("mini")) return;
    g = { y0: y, dy: 0, t0: Date.now(), attivo: false, presa: !!presa, bottone: !!target.closest("button") };
  };
  const muovi = (y, e) => {
    if (!g) return;
    g.dy = y - g.y0;
    if (!g.attivo) {
      if (g.dy > 6 && (g.presa || corpo.scrollTop <= 0)) { g.attivo = true; f.classList.add("trascina"); }
      else if (g.dy < -6) { g = null; return; }   // verso l'alto: scorre il contenuto
      else return;
    }
    if (e.cancelable) e.preventDefault();
    f.style.translate = `0 ${Math.max(0, g.dy)}px`;
  };
  const fine = () => {
    if (!g) return;
    const { attivo, dy, t0, presa, bottone } = g; g = null;
    f.classList.remove("trascina"); f.style.translate = "";
    const mini = f.classList.contains("mini");
    if (!attivo) { if (mini && presa && !bottone) f.classList.remove("mini"); return; }   // tocco sul titolo: riapre
    if (dy > Math.min(140, f.offsetHeight * 0.3) || dy / Math.max(1, Date.now() - t0) > 0.5) {
      // pannelli dell'editor: prima si riducono a una riga (la piantina resta tutta visibile), poi si chiudono
      if (f.classList.contains("sopra-barra") && !mini) { f.classList.add("mini"); corpo.scrollTop = 0; }
      else chiudiFoglioUtente();
    }
  };
  f.addEventListener("touchstart", e => { if (e.touches.length === 1) inizio(e.touches[0].clientY, e.target); else g = null; }, { passive: true });
  f.addEventListener("touchmove", e => { if (e.touches.length === 1) muovi(e.touches[0].clientY, e); }, { passive: false });
  f.addEventListener("touchend", fine); f.addEventListener("touchcancel", () => { if (g) { g.attivo = false; fine(); } });
  // con il mouse (PC): solo dalla maniglia o dal titolo
  f.addEventListener("mousedown", e => { if (e.target.closest(".maniglia, h3") && !e.target.closest("button")) inizio(e.clientY, e.target); });
  addEventListener("mousemove", e => muovi(e.clientY, e));
  addEventListener("mouseup", fine);
})();
function attesa(on, testo, perc, nota) {
  $("#attesa").classList.toggle("nascosto", !on);
  if (testo) $("#attesa-testo").textContent = testo;
  if (perc != null) $("#attesa-barra").style.width = perc + "%";
  $("#attesa-nota").textContent = nota || "";
}
Motore.avanzamento = (t, p) => {
  if (!$("#attesa").classList.contains("nascosto")) attesa(true, t, p, "Solo la prima volta: preparo il motore di calcolo");
  if (typeof StatoApp !== "undefined") StatoApp.avanzamento(t, p);
};
function conferma(titolo, testo, siTesto = "Conferma", pericolo = false) {
  return new Promise(ok => {
    foglio(`<h3>${esc(titolo)}</h3><p class="descr">${esc(testo)}</p>
      <div class="azioni"><button class="bottone" data-r="0">Annulla</button>
      <button class="bottone ${pericolo ? "pericolo" : "primario"}" data-r="1">${esc(siTesto)}</button></div>`,
    { chiusura: () => ok(false), dopo: el => el.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { suChiudiFoglio = null; chiudiFoglio(); ok(b.dataset.r === "1"); }) });
  });
}
function scarica(blob, nome) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = nome;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
async function condividi(blob, nome, titolo) {
  const f = new File([blob], nome, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f], title: titolo }); return true; } catch (e) { if (e.name === "AbortError") return false; }
  }
  scarica(blob, nome);
  return true;
}
/* ---------- ricerca negli elenchi: filtra le voci per testo (senza accenti, tutte le parole); se una parola è nel
   titolo di un gruppo, il gruppo resta intero. Gruppi senza voci visibili spariscono. ---------- */
const normalizza = s => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const campoCerca = segnaposto => `<input class="cerca" type="search" placeholder="🔎 ${esc(segnaposto)}" autocomplete="off" enterkeyhint="search">`;
function attivaCerca(el, voci, gruppi, titolo = "h4, .titolo-gruppo") {
  const inp = el.querySelector("input.cerca");
  if (!inp) return;
  let vuoto = el.querySelector(".cerca-vuoto");
  if (!vuoto) { vuoto = document.createElement("p"); vuoto.className = "vuoto cerca-vuoto nascosto"; vuoto.textContent = "Niente trovato"; inp.after(vuoto); }
  inp.oninput = () => {
    const parole = normalizza(inp.value).split(/\s+/).filter(Boolean);
    const ok = t => parole.every(p => normalizza(t).includes(p));
    const gg = gruppi ? [...el.querySelectorAll(gruppi)] : [];
    const gruppoOk = new Set(gg.filter(g => { const h = g.querySelector(titolo); return parole.length && h && ok(h.textContent); }));
    let n = 0;
    el.querySelectorAll(voci).forEach(v => {
      const g = gg.find(x => x.contains(v));
      const vis = !parole.length || (g && gruppoOk.has(g)) || ok(v.textContent + " " + (v.dataset.cerca || ""));
      v.classList.toggle("nascosto", !vis); if (vis) n++;
    });
    gg.forEach(g => g.classList.toggle("nascosto", !g.querySelector(voci.split(",").map(s => s.trim() + ":not(.nascosto)").join(","))));
    vuoto.classList.toggle("nascosto", n > 0);
  };
}
const nomeFile = s => (s || "Progetto").replace(/[^\p{L}\p{N}_\- ]/gu, "").trim().replace(/\s+/g, "_") || "Progetto";

/* VoiceOver: ogni campo prende il nome dall'etichetta che ha accanto, la ricerca dal suo segnaposto */
let nEtichette = 0;
function nominaCampi(el) {
  el.querySelectorAll(".campo").forEach(c => {
    const l = c.querySelector("label"), x = c.querySelector("input, select, textarea");
    if (l && x && !l.contains(x) && !l.htmlFor) l.htmlFor = x.id || (x.id = "campo-" + ++nEtichette);
  });
  el.querySelectorAll("input[placeholder]:not([aria-label])").forEach(x => {
    if (!x.labels || !x.labels.length) x.setAttribute("aria-label", x.placeholder.replace("🔎", "").trim());
  });
}
new MutationObserver(ms => { for (const p of new Set(ms.filter(m => m.addedNodes.length).map(m => m.target))) nominaCampi(p); }).observe(document.body, { childList: true, subtree: true });
nominaCampi(document.body);

/* ===================== HOME ===================== */
async function home() {
  App.rec = null; App.st = null;
  mostra("home");
  const lista = (await Archivio.tutti()).sort((a, b) => b.aggiornato - a.aggiornato);
  $("#vuoto-progetti").classList.toggle("nascosto", lista.length > 0);
  const cp = $("#cerca-progetti");
  cp.classList.toggle("nascosto", lista.length < 4); cp.value = "";
  cp.oninput = () => { const q = normalizza(cp.value); $("#lista-progetti").querySelectorAll(".scheda-progetto").forEach(b => b.classList.toggle("nascosto", !normalizza(b.textContent).includes(q))); };
  const el = $("#lista-progetti"); el.innerHTML = "";
  for (const r of lista) {
    const b = document.createElement("button");
    b.className = "scheda-progetto";
    const n = r.stato.punti.length, s = r.stato.locali.length;
    const data = new Date(r.aggiornato).toLocaleDateString(Lingua.loc(), { day: "numeric", month: "short" });
    b.innerHTML = `<div class="anteprima">${r.anteprima ? "" : "🏠"}</div>
      <div class="info"><b data-originale>${esc(r.nome)}</b><small>${Piani.piu(r.stato) ? `${r.stato.piani.length} piani · ` : ""}${s} stanze · ${n} punti ·${Paese.italia(r.stato) ? "" : ` ${esc(Paese.dati(r.stato).nome)} ·`} ${r.stato.sistema === "stella" ? "domotico" : "tradizionale"} · ${data}</small></div>
      <span class="altro" data-menu>⋯</span>`;
    if (r.anteprima) b.querySelector(".anteprima").style.backgroundImage = `url(${URL.createObjectURL(r.anteprima)})`;
    b.onclick = e => (e.target.dataset.menu !== undefined ? menuProgetto(r) : apri(r.id));
    el.appendChild(b);
  }
  if (typeof dopoHome === "function") dopoHome(lista);
}
function menuProgetto(r) {
  foglio(`<h3>${esc(r.nome)}</h3>
    <div class="lista">
      <button class="bottone" data-a="apri">Apri</button>
      <button class="bottone" data-a="dup">⧉ Duplica</button>
      <button class="bottone" data-a="ren">✎ Rinomina</button>
      <button class="bottone pericolo" data-a="del">🗑 Elimina</button>
    </div>`, { dopo: el => el.querySelectorAll("[data-a]").forEach(b => b.onclick = async () => {
    const a = b.dataset.a; chiudiFoglio();
    if (a === "apri") return apri(r.id);
    if (a === "dup") { const c = { ...r, id: uid(), nome: r.nome + " (copia)", aggiornato: Date.now(), stato: { ...copia(r.stato) } }; c.stato.id = c.id; await Archivio.salva(c); return home(); }
    if (a === "ren") {
      const n = prompt(T("Nuovo nome"), r.nome), ora = n && await Archivio.leggi(r.id);   // l'elenco può essere vecchio: si rinomina la versione di adesso
      if (ora) { ora.nome = n.trim(); ora.stato.nome = ora.nome; ora.aggiornato = Date.now(); await Archivio.salva(ora); Finestre.avvisa(ora); home(); }
      return;
    }
    if (a === "del" && await conferma("Eliminare il progetto?", `«${r.nome}» verrà cancellato da questo telefono.`, "Elimina", true)) { await Archivio.elimina(r.id); home(); }
  }) });
}

/* ===================== NUOVO PROGETTO ===================== */
function statoVuoto(id, nome, sistema, larg, alt) {
  const W = larg * S_PX + 2 * M, H = alt * S_PX + 2 * M;
  return { id, nome, sistema, paese: Paese.predefinito(), comandi_multipli: "rele", posa: "controsoffitto", percorso_tubi: "breve", neutro_comandi: "no", collegamenti_auto: true, larg, alt, locali: [], punti: [], dorsali: [], circuiti: [],
    scatole: [{ id: "QPT", x: Math.round(W / 2), y: Math.round(H / 2), tipo: "Q", descrizione: T("Quadro elettrico"), modello: "" },
      { id: "CM", x: Math.round(W / 2), y: Math.round(H / 2 + S_PX * 0.8), tipo: "CM", descrizione: T("Centralino rete e TV"), modello: "" }] };
}
$("#b-nuovo").onclick = () => {
  const s = { sistema: "tradizionale", piantina: "modello", modello: "bi" };
  foglio(`<h3>Nuovo progetto</h3>
    <div class="campo"><label>Nome</label><input type="text" id="n-nome" placeholder="Es. Casa Rossi" value=""></div>
    <p class="descr" style="margin-top:14px">Che impianto vuoi?</p>
    <div class="segmenti" id="n-sis"><button data-v="tradizionale" class="attivo">Tradizionale</button><button data-v="stella">Domotico</button></div>
    <p class="descr" id="n-sis-d">Interruttori e deviatori in casa: l'impianto classico.</p>
    <p class="descr" style="margin-top:14px">Piantina</p>
    <div class="segmenti" id="n-pl"><button data-v="modello" class="attivo">Casa modello</button><button data-v="foglio">Foglio a quadretti</button><button data-v="foto">Foto / immagine</button></div>
    <div id="n-mod"><div class="segmenti" id="n-casa">${Object.entries(MODELLI).map(([k, m]) => `<button data-v="${k}" class="${k === s.modello ? "attivo" : ""}">${m.nome}</button>`).join("")}</div>
      <p class="descr" id="n-mod-d"></p></div>
    <div id="n-dim" class="nascosto"><div class="campo"><label>Larghezza casa (m)</label><input id="n-l" type="number" inputmode="decimal" value="12" min="3" max="60"></div>
    <div class="campo"><label>Profondità casa (m)</label><input id="n-a" type="number" inputmode="decimal" value="9" min="3" max="60"></div></div>
    <p class="descr nascosto" id="n-foto-d">Scegli la foto e indichi una misura che conosci (es. un muro): le stanze provo a disegnarle io.</p>
    <div class="campo"><label>Paese</label><select id="n-paese">${Paese.opzioni(Paese.predefinito())}</select></div>
    <p class="descr" id="n-paese-d"></p>
    <div class="azioni"><button class="bottone primario" id="n-ok">Crea</button></div>`, {
    dopo: el => {
      const dirPaese = () => { const st = { paese: $("#n-paese").value }; $("#n-paese-d").textContent = Paese.italia(st) ? "" : "⚠ " + Paese.nota(st); };
      $("#n-paese").onchange = dirPaese; dirPaese();
      const dirModello = () => { const m = MODELLI[s.modello]; $("#n-mod-d").textContent = `Stanze, luci e prese già messe (${num(m.larg, 1)} × ${num(m.alt, 1)} m): sposti i muri e i punti come vuoi.`; };
      dirModello();
      const seg = (id, k, f) => el.querySelectorAll(`#${id} button`).forEach(b => b.onclick = () => {
        el.querySelectorAll(`#${id} button`).forEach(x => x.classList.toggle("attivo", x === b)); s[k] = b.dataset.v; f && f(); });
      seg("n-sis", "sistema", () => $("#n-sis-d").textContent = s.sistema === "stella"
        ? "Tutti i comandi portati al quadro, dove ci sono i moduli domotici (es. Shelly, KNX)."
        : "Interruttori e deviatori in casa: l'impianto classico.");
      seg("n-casa", "modello", dirModello);
      seg("n-pl", "piantina", () => { $("#n-dim").classList.toggle("nascosto", s.piantina !== "foglio"); $("#n-mod").classList.toggle("nascosto", s.piantina !== "modello"); $("#n-foto-d").classList.toggle("nascosto", s.piantina !== "foto"); });
      $("#n-ok").onclick = async () => {
        const nome = $("#n-nome").value.trim() || T("La mia casa"), paese = $("#n-paese").value;
        Mem.set(CHIAVI.paese, paese);   // la scelta vale anche per i prossimi progetti
        if (s.piantina === "foto") { chiudiFoglio(); return sceltaFoto(nome, s.sistema); }
        if (s.piantina === "modello") {
          chiudiFoglio();
          const id = uid();
          await Archivio.salva({ id, nome, aggiornato: Date.now(), stato: Modelli.crea(s.modello, id, nome, s.sistema), piantina: null });
          await apri(id);
          return toast("Sposta muri, luci e prese come vuoi, poi premi Calcola", 5000);
        }
        const l = Math.max(3, Math.min(60, parseFloat($("#n-l").value.replace(",", ".")) || 12));
        const a = Math.max(3, Math.min(60, parseFloat($("#n-a").value.replace(",", ".")) || 9));
        chiudiFoglio();
        const id = uid();
        await Archivio.salva({ id, nome, aggiornato: Date.now(), stato: statoVuoto(id, nome, s.sistema, l, a), piantina: null });
        await apri(id);
        offriGuida();
      };
    } });
};
function sceltaFoto(nome, sistema) {
  scegliPiantina(img => calibra(img, pxm => nuovoDaPiantina(img, pxm, nome, sistema)));
}
/* foto, immagine o PDF (una pagina a scelta) → Image */
function scegliPiantina(fatto) {
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = "image/*,application/pdf,.pdf";
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const pdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name);
      const img = pdf ? await pdfInImmagine(f) : await caricaImmagine(f);
      if (img) fatto(img);
    } catch (e) { attesa(false); errore(new Error("Non riesco ad aprire il file: " + (e.message || e))); }
  };
  inp.click();
}
function caricaScript(src) {
  return new Promise((ok, ko) => {
    if (document.querySelector(`script[src="${src}"]`)) return ok();
    const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); ko(new Error("serve la connessione per aprire i PDF la prima volta")); };
    document.head.appendChild(s);
  });
}
async function pdfInImmagine(file) {
  attesa(true, "Apro il PDF…", 20);
  await caricaScript("pdfjs/pdf.min.js");
  pdfjsLib.GlobalWorkerOptions.workerSrc = "pdfjs/pdf.worker.min.js";
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()), isEvalSupported: false }).promise;
  const disegna = async (n, lato) => {
    const pg = await pdf.getPage(n), v1 = pg.getViewport({ scale: 1 });
    const vp = pg.getViewport({ scale: Math.min(5, lato / Math.max(v1.width, v1.height)) });
    const c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    const cx = c.getContext("2d"); cx.fillStyle = "#fff"; cx.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: cx, viewport: vp }).promise;
    return c;
  };
  let n = 1;
  if (pdf.numPages > 1) {
    const prime = Math.min(pdf.numPages, 12), anteprime = [];
    for (let i = 1; i <= prime; i++) { attesa(true, "Apro il PDF…", 20 + 70 * i / prime); anteprime.push((await disegna(i, 240)).toDataURL("image/jpeg", 0.7)); }
    attesa(false);
    n = await new Promise(ok => foglio(`<h3>Quale pagina?</h3><p class="descr">Il PDF ha ${pdf.numPages} pagine: tocca quella con la pianta.</p>
      <div class="pagine-pdf">${anteprime.map((u, i) => `<button data-n="${i + 1}"><img src="${u}" alt=""><span>${i + 1}</span></button>`).join("")}</div>
      ${pdf.numPages > prime ? `<p class="descr">Mostro le prime ${prime}.</p>` : ""}`, {
      chiusura: () => ok(0),
      dopo: el => el.querySelectorAll("[data-n]").forEach(b => b.onclick = () => { suChiudiFoglio = null; chiudiFoglio(); ok(+b.dataset.n); }) }));
    if (!n) return null;
    attesa(true, "Preparo la pagina…", 60);
  }
  const c = await disegna(n, 3000);
  const blob = await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.9));
  attesa(false);
  return caricaImmagine(blob);
}
function caricaImmagine(blob) {
  return new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = URL.createObjectURL(blob); });
}
/* taratura: due punti (trascinabili, con lente d'ingrandimento) e la loro distanza reale → pixel per metro */
function calibra(img, fatto, titolo = "Indica una misura") {
  const pts = [];
  foglio(`<h3>${esc(titolo)}</h3>
    <p class="descr">Tocca i due estremi di qualcosa di cui conosci la lunghezza (un muro lungo, una quota scritta), poi scrivi i metri.
      Puoi trascinare i punti: la lente ti aiuta a metterli precisi. Più la misura è lunga, più la scala è giusta.</p>
    <canvas id="cal" class="no-trascina" style="width:100%;border-radius:12px;background:#eee;touch-action:none"></canvas>
    <div class="campo"><label>Distanza reale (m)</label><input id="cal-m" type="number" inputmode="decimal" placeholder="es. 4,20"></div>
    <div class="azioni"><button class="bottone" id="cal-rif">Ricomincia</button><button class="bottone primario" id="cal-ok">Usa la piantina</button></div>`, {
    dopo: () => {
      const cv = $("#cal"), w = cv.clientWidth, k = w / img.width, h = img.height * k;
      const dpr = window.devicePixelRatio || 1;
      cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + "px";
      const cx = cv.getContext("2d"); cx.scale(dpr, dpr);
      let presa = -1;
      const dis = () => {
        cx.drawImage(img, 0, 0, w, h);
        cx.strokeStyle = cx.fillStyle = "#F2A516"; cx.lineWidth = 3;
        if (pts.length === 2) { cx.beginPath(); cx.moveTo(pts[0][0] * k, pts[0][1] * k); cx.lineTo(pts[1][0] * k, pts[1][1] * k); cx.stroke(); }
        pts.forEach(([x, y]) => { cx.beginPath(); cx.arc(x * k, y * k, 7, 0, 7); cx.stroke(); });
        if (presa >= 0) {   // lente: 4x la zona sotto il dito, nell'angolo opposto
          const [x, y] = pts[presa], R = Math.min(64, w / 5), z = 4;
          const lx = x * k < w / 2 ? w - R - 8 : R + 8, ly = R + 8;
          cx.save(); cx.beginPath(); cx.arc(lx, ly, R, 0, 7); cx.clip();
          cx.fillStyle = "#fff"; cx.fillRect(lx - R, ly - R, 2 * R, 2 * R);
          cx.drawImage(img, x - R / (k * z), y - R / (k * z), 2 * R / (k * z), 2 * R / (k * z), lx - R, ly - R, 2 * R, 2 * R);
          cx.strokeStyle = "#D93A3A"; cx.lineWidth = 1.5;
          cx.beginPath(); cx.moveTo(lx - R, ly); cx.lineTo(lx + R, ly); cx.moveTo(lx, ly - R); cx.lineTo(lx, ly + R); cx.stroke();
          cx.restore(); cx.strokeStyle = "#1C1C1E"; cx.lineWidth = 2; cx.beginPath(); cx.arc(lx, ly, R, 0, 7); cx.stroke();
        }
      };
      dis();
      const pos = e => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(w, e.clientX - r.left)) / k, Math.max(0, Math.min(h, e.clientY - r.top)) / k]; };
      cv.onpointerdown = e => {
        e.preventDefault(); cv.setPointerCapture(e.pointerId);
        const p = pos(e), vicino = pts.findIndex(q => Math.hypot((q[0] - p[0]) * k, (q[1] - p[1]) * k) < 28);
        if (vicino >= 0) presa = vicino;
        else { if (pts.length >= 2) pts.length = 0; pts.push(p); presa = pts.length - 1; }
        dis();
      };
      cv.onpointermove = e => { if (presa < 0) return; pts[presa] = pos(e); dis(); };
      cv.onpointerup = cv.onpointercancel = () => { if (presa < 0) return; presa = -1; dis(); if (pts.length === 2 && !$("#cal-m").value) $("#cal-m").focus(); };
      $("#cal-rif").onclick = () => { pts.length = 0; presa = -1; dis(); };
      $("#cal-ok").onclick = async () => {
        const m = parseFloat(($("#cal-m").value || "").replace(",", "."));
        if (pts.length !== 2 || !(m > 0)) return toast("Tocca due punti e scrivi la distanza in metri");
        const px = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
        if (px < 10) return toast("I due punti sono troppo vicini");
        const f = S_PX / (px / m), W = Math.round(img.width * f), H = Math.round(img.height * f);
        if (W > 6000 || H > 6000 || W < 200 || H < 150) return toast("Misura poco credibile: controlla i metri");
        chiudiFoglio();
        await fatto(px / m);
      };
    } });
}
/* immagine portata alla scala dell'app (S_PX pixel per metro), su fondo bianco */
async function immagineInScala(img, f) {
  const W = Math.round(img.width * f), H = Math.round(img.height * f);
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const cc = c.getContext("2d"); cc.fillStyle = "#fff"; cc.fillRect(0, 0, W, H); cc.drawImage(img, 0, 0, W, H);
  return { W, H, blob: await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.85)) };
}
async function nuovoDaPiantina(img, pxm, nome, sistema) {
  const { W, H, blob } = await immagineInScala(img, S_PX / pxm);
  const id = uid();
  const st = statoVuoto(id, nome, sistema, (W - 2 * M) / S_PX, (H - 2 * M) / S_PX);
  st.scatole[0].x = st.scatole[1].x = Math.round(W / 2); st.scatole[0].y = Math.round(H / 2); st.scatole[1].y = Math.round(H / 2 + S_PX * 0.8);
  await Archivio.salva({ id, nome, aggiornato: Date.now(), stato: st, piantina: blob });
  await apri(id);
  Riconoscimento.avvia();
}
/* ---------- piantina di un progetto già aperto: scala da correggere, sostituzione o aggiunta ---------- */
function menuPiantina() {
  const st = App.st, qui = Piani.vista(st), vuoto = !qui.locali.length && !qui.punti.length;
  foglio(`<h3>🖼 Piantina</h3><div class="lista">
    ${st._img ? `<button class="bottone" data-a="stanze">✨ Riconosci le stanze</button><button class="bottone" data-a="scala">📏 Correggi la scala</button>` : ""}
    <button class="bottone" data-a="nuova" ${vuoto ? "" : "disabled"}>${st._img ? "🔄 Cambia piantina" : "🖼 Usa una foto o un PDF"}</button></div>
    ${st._img ? `<p class="descr" style="margin-top:12px">«Correggi la scala» serve se le misure non tornano: rimisuri un muro e tutto il disegno (stanze, punti, scatole) si adatta.</p>` : ""}
    ${vuoto ? "" : `<p class="descr">La piantina si cambia solo quando il foglio è vuoto, per non spostare quello che hai già disegnato.</p>`}`, {
    dopo: el => el.querySelectorAll("[data-a]").forEach(b => b.onclick = () => {
      chiudiFoglio();
      if (b.dataset.a === "stanze") Riconoscimento.avvia();
      else if (b.dataset.a === "scala") calibra(st._img, pxm => riscala(S_PX / pxm), "Rimisura un muro");
      else scegliPiantina(img => calibra(img, pxm => sostituisciPiantina(img, pxm)));
    }) });
}
async function sostituisciPiantina(img, pxm) {
  const { W, H, blob } = await immagineInScala(img, S_PX / pxm);
  const st = App.st;
  const n = Piani.att(st), X = Piani.off(n) + Math.round(W / 2);
  Object.assign(Piani.foglio(st, n), { larg: (W - 2 * M) / S_PX, alt: (H - 2 * M) / S_PX });
  Piani.vista(st).scatole.forEach((q, i) => { q.x = X; q.y = Math.round(H / 2 + i * S_PX * 0.8); });
  if (Piani.piu(st)) { Object.assign(Piani.salita(st, n), { x: X - Math.round(S_PX / 2), y: Math.round(H / 2) }); Piani.rifaiSalite(st); }
  await cambiaImmagine(blob);
  Riconoscimento.avvia();
}
async function riscala(f) {
  if (Math.abs(f - 1) < 0.01) return toast("La scala era già giusta");
  const st = App.st, { W, H, blob } = await immagineInScala(st._img, f);
  const n = Piani.att(st), x0 = Piani.off(n), qui = Piani.vista(st);   // cambia solo il piano mostrato
  const r = v => Math.round(v * f * 10) / 10, rx = v => (Piani.di(v) === n ? +(x0 + r(v - x0)).toFixed(1) : v), rq = q => (Piani.di(q[0]) === n ? [rx(q[0]), r(q[1])] : q);
  for (const l of qui.locali) { for (const k of ["x0", "x1"]) l[k] = rx(l[k]); for (const k of ["y0", "y1"]) l[k] = r(l[k]); if (l.pt) l.pt = l.pt.map(rq); }
  for (const o of [...qui.punti, ...qui.scatole, ...(qui.sanitari || []), ...(qui.aperture || []), ...(Piani.piu(st) ? [Piani.salita(st, n)] : [])]) { o.x = rx(o.x); o.y = r(o.y); }
  for (const d of st.dorsali) if (Array.isArray(d.mid)) d.mid = d.mid.map(q => (Array.isArray(q) ? rq(q) : q && typeof q === "object" ? { ...q, x: rx(q.x), y: r(q.y) } : q));
  Object.assign(Piani.foglio(st, n), { larg: (W - 2 * M) / S_PX, alt: (H - 2 * M) / S_PX });
  await cambiaImmagine(blob);
  toast(`Scala corretta (${f > 1 ? "+" : ""}${num((f - 1) * 100, 1)}%): rifai Calcola`, 3500);
}
async function cambiaImmagine(blob) {
  const n = Piani.att(App.st);
  if (n) App.rec.piantine = { ...(App.rec.piantine || {}), [n]: blob }; else App.rec.piantina = blob;
  App.st._img = (App.st._imgs ||= {})[n] = await caricaImmagine(blob);
  App.rec.anteprima = null;
  await salvaOra();
  App.editor.carica(App.st);   // ricomincia anche annulla/ripeti: l'immagine non si annulla
  aggiornaBarra();
}
function primiPassi() {
  foglio(`<h3>Come si fa</h3>
    <ol class="elenco-report" style="font-size:15px;line-height:1.7">
      <li><b>▭ Stanza</b>: trascina col dito per ogni stanza e dagli il nome (o scegli <b>⬠ Per punti</b> e tocca gli angoli, per le stanze non rettangolari).</li>
      <li><b>Porte e finestre</b> sono in <b>＋ Altro</b>: tocca il muro dove stanno, così metto gli interruttori dal lato giusto.</li>
      <li><b>Sposta il quadro</b> (rettangolo giallo) dove sarà davvero.</li>
      <li>Metti <b>luci</b> e <b>prese</b> toccando la piantina.</li>
      <li><b>Interruttore</b>: mettilo vicino alla porta, poi tocca le luci che accende.</li>
      <li>Casa su <b>più piani</b>? Aggiungili da <b>⋯</b>, <b>Piani della casa</b>.</li>
      <li>Premi <b>Calcola</b>: aggiungo io scatole, circuiti e ciò che manca, poi calcolo tubi, cavi e materiali.</li>
    </ol>
    <div class="azioni"><button class="bottone" onclick="chiudiFoglio();Guida.inizia()">Guidami passo passo</button><button class="bottone primario" onclick="chiudiFoglio()">Iniziamo</button></div>`);
}

/* ===================== EDITOR ===================== */
const STRUMENTI = [
  ["sel", "☝", "Seleziona"], ["stanza", "▭", "Stanza"], ["L", "", "Luce"], ["P", "", "Presa"],
  ["PU", "", "Interruttore"], ["T", "", "Tapparella"], ["altro", "＋", "Altro"],
];
// [tipo, nome, opzioni, gruppo]: gli utilizzatori sono punti del motore con descrizione, frutti e quota tipici
const ALTRO = [
  ["PORTA", "Porta", {}, "Porte e finestre"], ["PORTAF", "Porta-finestra", {}, "Porte e finestre"], ["FINESTRA", "Finestra", {}, "Porte e finestre"],
  ["L", "Applique (a parete)", { z: 2.0, applique: true, descrizione: "Applique" }, "Luci"],
  ["L", "Luce esterna", { z: 2.2, applique: true, descrizione: "Luce esterna" }, "Luci"],
  ["L", "Segnapasso", { z: 0.3, applique: true, descrizione: "Segnapasso" }, "Luci"],
  ["LED", "Striscia LED", {}, "Luci"], ["LC", "Presa comandata (lampada)", {}, "Luci"], ["EM", "Luce di emergenza", {}, "Luci"],
  ["VASCA", "Vasca da bagno", {}, "Bagno (per le zone di sicurezza)"], ["DOCCIA", "Doccia con piatto", {}, "Bagno (per le zone di sicurezza)"], ["DOCCIAF", "Doccia a filo pavimento", {}, "Bagno (per le zone di sicurezza)"],
  ["PRS", "Sensore di presenza", {}, "Luci"], ["FAN", "Aspiratore bagno", {}, "Luci"],
  ["FAN", "Ventilatore a soffitto", { z: 2.7, descrizione: "Ventilatore a soffitto" }, "Luci"],
  ["PD", "Presa dedicata", {}, "Cucina ed elettrodomestici"], ["PD", "Forno", { descrizione: "Forno" }, "Cucina ed elettrodomestici"],
  ["PD", "Lavastoviglie", { descrizione: "Lavastoviglie" }, "Cucina ed elettrodomestici"],
  ["PD", "Frigorifero", { descrizione: "Frigorifero" }, "Cucina ed elettrodomestici"],
  ["PD", "Lavatrice", { descrizione: "Lavatrice" }, "Cucina ed elettrodomestici"],
  ["PD", "Asciugatrice", { descrizione: "Asciugatrice" }, "Cucina ed elettrodomestici"],
  ["IND", "Piano induzione", {}, "Cucina ed elettrodomestici"],
  ["AUX", "Cappa cucina", { z: 2.0, descrizione: "Cappa cucina" }, "Cucina ed elettrodomestici"],
  ["AC", "Climatizzatore", {}, "Clima e acqua calda"], ["CAL", "Caldaia / pompa di calore", {}, "Clima e acqua calda"],
  ["AUX", "Boiler elettrico", { z: 1.8, descrizione: "Boiler elettrico", frutti: ["INT_SPIA", "USCITA"] }, "Clima e acqua calda"],
  ["AUX", "Scaldasalviette", { z: 0.6, descrizione: "Scaldasalviette", frutti: ["INT_SPIA", "USCITA"] }, "Clima e acqua calda"],
  ["AUX", "Ventilazione VMC", { z: 2.4, descrizione: "Ventilazione VMC" }, "Clima e acqua calda"],
  ["AUX", "Termostato 230 V", { z: 1.5, descrizione: "Termostato ambiente", frutti: ["TERMOST_G"] }, "Clima e acqua calda"],
  ["TZ", "Termostato a bus (Airzone)", {}, "Clima e acqua calda"],
  ["P", "Presa esterna IP55", { n: 1, descrizione: "Presa esterna", cont: "IP55" }, "Esterno e garage"],
  ["PD", "Ricarica auto (wallbox)", { z: 1.2, descrizione: "Ricarica auto (wallbox)", frutti: ["USCITA"] }, "Esterno e garage"],
  ["AUX", "Cancello automatico", { z: 1.0, descrizione: "Cancello automatico", cont: "IP55" }, "Esterno e garage"],
  ["AUX", "Basculante garage", { z: 2.4, descrizione: "Basculante garage" }, "Esterno e garage"],
  ["AUX", "Irrigazione", { z: 1.0, descrizione: "Centralina irrigazione", cont: "IP55" }, "Esterno e garage"],
  ["AUX", "Pompa (pozzo, autoclave)", { z: 1.0, descrizione: "Pompa sommersa / autoclave", cont: "IP55" }, "Esterno e garage"],
  ["PD", "Presa industriale 400 V 16 A", { z: 1.2, descrizione: "Presa industriale 400 V 16 A", frutti: ["CEE5_16"], cont: "CEE", linea: "CEE5_16", tri: true }, "Officina e laboratorio"],
  ["PD", "Presa industriale 400 V 32 A", { z: 1.2, descrizione: "Presa industriale 400 V 32 A", frutti: ["CEE5_32"], cont: "CEE", linea: "CEE5_32", tri: true }, "Officina e laboratorio"],
  ["PD", "Presa industriale 230 V 16 A", { z: 1.2, descrizione: "Presa industriale 230 V 16 A", frutti: ["CEE3_16"], cont: "CEE", linea: "CEE3_16" }, "Officina e laboratorio"],
  ["PD", "Presa industriale 230 V 32 A", { z: 1.2, descrizione: "Presa industriale 230 V 32 A", frutti: ["CEE3_32"], cont: "CEE", linea: "CEE3_32" }, "Officina e laboratorio"],
  ["PD", "Motore o macchina trifase", { z: 1.0, descrizione: "Motore trifase", frutti: ["USCITA"], cont: "IP55", linea: "MOT", tri: true }, "Officina e laboratorio"],
  ["CAMP", "Campanello esterno", {}, "Esterno e garage"], ["CAM", "Telecamera", {}, "Esterno e garage"],
  ["MM", "Presa TV + rete", {}, "Rete, TV e citofono"], ["LAN", "Presa di rete", {}, "Rete, TV e citofono"],
  ["AP", "Access point Wi-Fi", {}, "Rete, TV e citofono"], ["VCI", "Videocitofono", {}, "Rete, TV e citofono"],
  ["SPK", "Cassa audio", {}, "Rete, TV e citofono"], ["PRJ", "Proiettore", {}, "Rete, TV e citofono"],
  ["PIR", "Sensore allarme", {}, "Sicurezza"], ["ALC", "Contatto porta/finestra", {}, "Sicurezza"],
  ["TAS", "Tastiera allarme", {}, "Sicurezza"], ["SIR", "Sirena allarme", {}, "Sicurezza"],
  ["TIR", "Tirante allarme bagno", {}, "Sicurezza"],
  ["AUX", "Rivelatore gas", { z: 2.0, descrizione: "Rivelatore gas", frutti: ["RIVEL_GAS"] }, "Sicurezza"],
  ["PU", "Comando tapparella", { tapparella: true }, "Comandi e scatole"],
  ["SD", "Scatola di derivazione", {}, "Comandi e scatole"], ["SS", "Scatola segnali (rete/TV)", {}, "Comandi e scatole"],
];
/* scelte rapide sopra la barra: altezze tipiche già pronte (si cambiano poi nel pannello del punto) */
const VARIANTI = {
  L: [["A soffitto", {}, "2,7 m"], ["A parete", { z: 2.0, applique: true, descrizione: "Applique" }, "2 m"], ["Specchio bagno", { z: 1.9, applique: true, descrizione: "Luce specchio" }, "1,9 m"],
    ["Comodino", { z: 1.3, applique: true, descrizione: "Luce comodino" }, "1,3 m"], ["Segnapasso", { z: 0.3, applique: true, descrizione: "Segnapasso" }, "30 cm"], ["Esterna", { z: 2.2, applique: true, descrizione: "Luce esterna" }, "2,2 m"]],
  P: [["Doppia", {}, "30 cm"], ["Singola", { n: 1 }, "30 cm"], ["Tripla", { n: 3 }, "30 cm"], ["Piano lavoro", { z: 1.1, descrizione: "Presa piano lavoro" }, "1,1 m"],
    ["Comodino", { z: 0.7, descrizione: "Presa comodino" }, "70 cm"], ["Dietro TV", { n: 3, z: 1.1, descrizione: "Prese dietro TV" }, "1,1 m"]],
  PU: [["Luce", {}, "1,1 m"], ["Comodino", { z: 0.7, descrizione: "Comando comodino" }, "70 cm"], ["Tapparella", { tapparella: true }, "1,1 m"]],
};
function barraVarianti() {
  const ed = App.editor, t = ed.strumento, vv = VARIANTI[t], el = $("#varianti"), sel = JSON.stringify(ed.opzStrumento || {});
  el.classList.toggle("nascosto", !vv);
  if (!vv) return;
  el.innerHTML = vv.map(([n, o, h], i) => `<button data-i="${i}" class="${JSON.stringify(o) === sel ? "attivo" : ""}">${esc(n)}<small>${h}</small></button>`).join("");
  el.querySelectorAll("button").forEach(b => b.onclick = () => scegliStrumento(t, vv[+b.dataset.i][1]));
}
let altroScelto = null;
function costruisciStrumenti() {
  const nav = $("#strumenti"); nav.innerHTML = "";
  for (const [id, sim, lab] of STRUMENTI) {
    const b = document.createElement("button");
    b.className = "strumento"; b.dataset.t = id;
    const nome = id === "PU" && App.st && App.st.sistema === "stella" ? "Pulsante" : lab;
    b.innerHTML = `<span class="sim">${sim || Icone.html(id)}</span><span>${id === "altro" && altroScelto ? esc(altroScelto[1].split(" (")[0]) : nome}</span>`;
    b.onclick = () => (id === "altro" ? sceltaAltro() : scegliStrumento(id));
    nav.appendChild(b);
  }
  evidenziaStrumento();
}
function evidenziaStrumento() {
  const t = App.editor.strumento;
  const inAltro = altroScelto && t === altroScelto[0] && JSON.stringify(App.editor.opzStrumento) === JSON.stringify(altroScelto[2] || {});
  document.querySelectorAll(".strumento").forEach(b => b.classList.toggle("attivo",
    b.dataset.t === "altro" ? !!inAltro : b.dataset.t === t && !inAltro));
  barraStanza(); barraVarianti();
}
/* con lo strumento Stanza: rettangolo o per punti; mentre si disegna per punti: togli, annulla, chiudi */
function barraStanza() {
  const ed = App.editor, on = ed.strumento === "stanza";
  $("#barra-stanza").classList.toggle("nascosto", !on);
  if (!on) return;
  $("#bs-tocca").classList.toggle("nascosto", !App.st._img);
  document.querySelectorAll("#bs-modo button").forEach(b => b.classList.toggle("attivo", b.dataset.m === ed.modoStanza));
  const n = ed.poli ? ed.poli.length : 0;
  $("#bs-poli").classList.toggle("nascosto", !ed.poli);
  $("#bs-n").textContent = n ? `${n} ${n === 1 ? "angolo" : "angoli"}` : "Tocca il primo angolo";
  $("#bs-togli").disabled = !n; $("#bs-chiudi").disabled = n < 3;
}
document.querySelectorAll("#bs-modo button").forEach(b => b.onclick = () => {
  App.editor.impostaModoStanza(b.dataset.m);
  if (b.dataset.m === "punti") { App.editor.poli = App.editor.poli || []; barraStanza(); }
});
$("#bs-togli").onclick = () => App.editor.poliTogli();
$("#bs-annulla").onclick = () => { App.editor.poliAnnulla(); App.editor.poli = []; barraStanza(); };
$("#bs-chiudi").onclick = () => App.editor.poliChiudi();
function scegliStrumento(t, opz) {
  App.editor.impostaStrumento(t, opz || {});
  if (t !== "sel") App.editor.seleziona(null), chiudiFoglio();
  evidenziaStrumento();
}
function sceltaAltro() {
  const gruppi = [...new Set(ALTRO.map(a => a[3]))];
  foglio(`<h3>Altri elementi</h3>${campoCerca("Cerca: forno, wallbox, sensore…")}${gruppi.map(g => `<div class="gruppo-altro"><p class="descr titolo-gruppo" style="margin:14px 0 6px;font-weight:600">${esc(g)}</p><div class="griglia-tipi">${ALTRO.map(([t, n, o, gg], i) => gg !== g ? "" :
    `<button data-i="${i}" data-cerca="${esc([(TIPI[t] || [""])[0], (o && o.descrizione) || ""].join(" "))}"><span class="sim">${Aperture.TIPI[t] ? Aperture.TIPI[t][2] : SANITARI[t] ? (t === "VASCA" ? "🛁" : "🚿") : Icone.html(t, { parete: !!(o && o.applique), descr: (o && o.descrizione) || "" }, 30)}</span>${esc(n)}</button>`).join("")}</div></div>`).join("")}`, {
    dopo: el => {
      attivaCerca(el, "[data-i]", ".gruppo-altro");
      el.querySelectorAll("[data-i]").forEach(b => b.onclick = async () => {
        if (!await Officina.pronta(ALTRO[+b.dataset.i][2])) return;
        altroScelto = ALTRO[+b.dataset.i]; chiudiFoglio(); costruisciStrumenti(); scegliStrumento(altroScelto[0], altroScelto[2]);
      });
    } });
}

async function apri(id) {
  const rec = await Archivio.leggi(id);
  if (!rec) return home();
  App.rec = rec; App.vista = rec.aggiornato; App.daSalvare = false;
  Salvataggio.nascondi();
  const st = copia(rec.stato);
  st.id = rec.id;
  await Piani.carica(rec, st);
  App.st = st;
  $("#e-nome").textContent = rec.nome;
  mostra("editor");
  if (!App.editor) {
    App.editor = new Editor($("#tela"), {
      cambiato: () => { salvaPresto(); aggiornaBarra(); if (typeof Guida !== "undefined") Guida.aggiorna(); },
      seleziona: s => pannello(s),
      stanzaDisegnata: r => nomeStanza(r),
      puntoAggiunto: (p, box) => { toast(box ? `${p.id} aggiunta: si collega al quadro con una dorsale` : Aperture.consiglio(App.st, p) || (App.editor.opzStrumento.linea === "MOT" ? `${p.id} aggiunto con la linea ${p.circuito}: scegli la potenza del motore in Circuiti` : "") || `${p.id} aggiunto · tocca ancora per aggiungerne un altro`); aggiornaBarra(); },
      suggerisci: t => { $("#suggerimento").textContent = t; clearTimeout(App.tSugg); App.tSugg = setTimeout(() => $("#suggerimento").textContent = "", 4500); },
      collegamento: c => bannerCollega(c),
      avviso: t => toast(t),
      poligono: () => barraStanza(),
      mossa: m => barraMossa(m),
      toccaStanza: (x, y) => Riconoscimento.tocca(x, y),
      taglio: (a, b) => Riconoscimento.taglia(a, b),
      sanitario: s => { scegliStrumento("sel"); App.editor.seleziona(s); if (s.t === "z") toast("Trascinala nella posizione giusta"); },
    });
  }
  App.editor.modoStanza = st._img ? "tocca" : "rett";
  App.editor.carica(st);
  nascondiMossa();
  altroScelto = null;
  costruisciStrumenti();
  scegliStrumento("sel");
  aggiornaBarra(); Piani.barra();
  App.ris = await Archivio.leggiRisultati(id);
  if (typeof Guida !== "undefined") Guida.aggiorna();
}
function aggiornaBarra() {
  $("#e-annulla").disabled = !App.editor.undo.length;
  $("#e-ripeti").disabled = !App.editor.redo.length;
  Piani.barra();
}
function salvaPresto() {
  App.daSalvare = true; App.modifiche = (App.modifiche || 0) + 1;
  clearTimeout(App.timerSalva);
  App.timerSalva = setTimeout(salvaOra, 400);
}
/* false = non salvato: il lavoro resta aperto, con un avviso fisso finché non si risolve */
async function salvaOra() {
  clearTimeout(App.timerSalva);
  if (!App.rec || !App.st) return true;
  const dati = Piani.puro(App.st);
  App.rec.stato = copia(dati);
  return salvaRec();
}
/* ogni scrittura del progetto aperto passa da qui, una alla volta */
let codaSalva = Promise.resolve();
function salvaRec() {
  const rec = App.rec;
  return codaSalva = codaSalva.then(async () => {
    if (rec !== App.rec || Salvataggio.problema === "altrove") return false;
    const n = App.modifiche, vista = App.vista, quando = Math.max(Date.now(), (vista || 0) + 1);
    try {
      if (!await Archivio.salvaSe({ ...rec, aggiornato: quando }, vista)) { if (rec === App.rec) Salvataggio.avviso("altrove"); return false; }
    } catch (e) {
      if (rec === App.rec) { App.daSalvare = true; Salvataggio.avviso(e && e.name === "QuotaExceededError" ? "piena" : "guasto"); }
      return false;
    }
    rec.aggiornato = quando;
    Finestre.avvisa(rec);
    if (rec !== App.rec) return true;
    App.vista = quando;
    if (n === App.modifiche) App.daSalvare = false;   // solo a scrittura finita, e se nel frattempo non è cambiato altro
    Salvataggio.nascondi();
    return true;
  });
}
/* avviso fisso quando il progetto aperto non si salva */
const Salvataggio = {
  problema: null,
  TESTI: {
    piena: "La memoria del telefono è piena: le ultime modifiche non sono salvate. Libera spazio e riprova, oppure salva questo progetto in un file.",
    guasto: "Le ultime modifiche non sono salvate. Riprova, oppure salva questo progetto in un file.",
    altrove: "Questo progetto è stato cambiato in un'altra finestra: qui le modifiche non vengono più salvate, per non cancellare le altre.",
  },
  avviso(tipo) {
    if (this.problema === tipo) return;
    this.problema = tipo;
    const el = $("#avviso-salva");
    el.innerHTML = `<p>${this.TESTI[tipo]}</p><div class="riga-bottoni">${tipo === "altrove"
      ? `<button class="bottone piccolo" data-s="apri">Apri l'altra versione</button><button class="bottone primario piccolo" data-s="copia">Tieni questa come copia</button>`
      : `<button class="bottone piccolo" data-s="file">Salva in un file</button><button class="bottone primario piccolo" data-s="riprova">Riprova</button>`}</div>`;
    el.classList.remove("nascosto");
    el.querySelectorAll("[data-s]").forEach(b => b.onclick = () => this[b.dataset.s]());
  },
  nascondi() { this.problema = null; $("#avviso-salva").classList.add("nascosto"); },
  async riprova() { this.problema = null; if (await salvaOra()) toast("Salvato"); },
  file() { return Backup.uno(); },
  async apri() {
    if (App.daSalvare && !(await conferma("Aprire l'altra versione?", "Le modifiche fatte in questa finestra dopo l'altra andranno perse.", "Apri l'altra", true))) return;
    dimenticaBozza(); apri(App.rec.id);
  },
  async copia() {
    const dati = Piani.puro(App.st), id = uid(), nome = App.rec.nome + T(" (copia)");
    try {
      await Archivio.salva({ ...App.rec, id, nome, aggiornato: Date.now(), stato: { ...copia(dati), id, nome } });
      if (App.ris) await Archivio.salvaRisultati({ ...App.ris, id });
      dimenticaBozza(); await apri(id); toast("Ora lavori sulla copia");
    } catch (e) { this.problema = null; this.avviso("piena"); }
  },
};
/* più finestre sullo stesso progetto: chi salva lo dice alle altre. Chi non ha niente in sospeso si aggiorna da solo */
const Finestre = (() => {
  const canale = "BroadcastChannel" in window ? new BroadcastChannel("impianto-elettrico") : null;
  if (canale) canale.onmessage = ({ data }) => {
    if (!App.rec || !data || data.id !== App.rec.id || data.aggiornato === App.vista) return;
    const libera = !App.daSalvare && $("#editor").classList.contains("attivo") && !$("#foglio").classList.contains("aperto") && $("#attesa").classList.contains("nascosto") && !App.editor.gesto && !App.editor.collega && !App.editor.poli;
    if (libera) { clearTimeout(Finestre.t); Finestre.t = setTimeout(() => { if (App.rec && App.rec.id === data.id && !App.daSalvare) apri(data.id).then(() => toast("Aggiornato con le modifiche dell'altra finestra")); }, 600); }
    else Salvataggio.avviso("altrove");
  };
  return { avvisa(rec) { if (canale) canale.postMessage({ id: rec.id, aggiornato: rec.aggiornato }); } };
})();
/* spazio finito mentre si crea, si copia o si importa qualcosa */
addEventListener("unhandledrejection", e => { if (e.reason && e.reason.name === "QuotaExceededError") { attesa(false); errore(e.reason); } });
/* L'app può essere chiusa prima che l'archivio (asincrono) abbia finito: alla chiusura il disegno va anche in localStorage,
   che scrive subito. Alla riapertura, se è più recente dell'archivio, si recupera da lì. */
const CHIAVE_BOZZA = "ie-bozza";
function dimenticaBozza() { try { localStorage.removeItem(CHIAVE_BOZZA); } catch (e) { /* modalità privata */ } }
function salvaChiusura() {
  if (!App.rec || !App.st || !App.daSalvare) return;
  const stato = Piani.puro(App.st);
  try { localStorage.setItem(CHIAVE_BOZZA, JSON.stringify({ id: App.rec.id, nome: App.rec.nome, aggiornato: Date.now(), base: App.vista, stato })); } catch (e) { /* memoria piena: resta il salvataggio normale */ }
  salvaOra();
}
async function recuperaBozza() {
  try {
    const b = JSON.parse(localStorage.getItem(CHIAVE_BOZZA) || "null");
    if (!b) return;
    const rec = await Archivio.leggi(b.id);
    if (rec && b.stato && b.aggiornato > (rec.aggiornato || 0)) {
      if (b.base === undefined || b.base === rec.aggiornato) await Archivio.salva({ ...rec, nome: b.nome, stato: b.stato, aggiornato: b.aggiornato });
      else {   // nel frattempo l'ha cambiato un'altra finestra: si tengono tutte e due
        const id = uid(), nome = b.nome + T(" (copia)");
        await Archivio.salva({ ...rec, id, nome, stato: { ...b.stato, id, nome }, aggiornato: b.aggiornato });
      }
    }
    localStorage.removeItem(CHIAVE_BOZZA);
  } catch (e) { /* bozza illeggibile: resta la versione dell'archivio */ }
}
$("#e-indietro").onclick = async () => {
  if (!(await salvaOra()) && App.daSalvare && !(await conferma("Uscire senza salvare?", "Le ultime modifiche a questo progetto non sono salvate e andranno perse.", "Esci lo stesso", true))) return;
  if (App.daSalvare) dimenticaBozza();
  App.daSalvare = false; Salvataggio.nascondi(); chiudiFoglio(); home();
};
$("#e-annulla").onclick = () => { App.editor.annulla(); aggiornaBarra(); };
$("#e-ripeti").onclick = () => { App.editor.ripeti(); aggiornaBarra(); };
$("#z-piu").onclick = () => App.editor.zoomA(App.editor.W / 2, App.editor.H / 2, 1.4);
$("#z-meno").onclick = () => App.editor.zoomA(App.editor.W / 2, App.editor.H / 2, 1 / 1.4);
$("#z-adatta").onclick = () => App.editor.adatta();
$("#z-cerca").onclick = () => cercaNelDisegno();
$("#z-legenda").onclick = () => legenda();
/* ---------- spostamento di una scatola o di un punto: metri che cambiano, collegamenti rifatti, scatola in più ---------- */
let tMossa = null;
function nascondiMossa() { clearTimeout(tMossa); $("#mossa").classList.add("nascosto"); }
const conSegno = v => (Math.abs(v) < 0.05 ? "uguale" : `${v > 0 ? "+" : "−"}${num(Math.abs(v), 1)} m`);
function testoMossa(prima, dopo) {
  const v = (n, d) => `<span>${n} <b class="${d > 0.05 ? "su" : d < -0.05 ? "giu" : ""}">${conSegno(d)}</b></span>`;
  return `<div class="m-metri">${v("Tubi", dopo.tubo - prima.tubo)}${v("Fili", dopo.cavo - prima.cavo)}</div>`;
}
function barraMossa(m) {
  const el = $("#mossa"), ed = App.editor;
  clearTimeout(tMossa);
  if (m.fase === "inizio") { chiudiFoglio(); el.classList.add("nascosto"); return; }
  if (m.fase === "fine" && m.t !== "b" && !(m.cambi.punti.length || m.cambi.dorsali.length)) return el.classList.add("nascosto");
  el.classList.remove("nascosto");
  if (m.fase === "muove") { el.innerHTML = `<b>${esc(m.id)}</b>${testoMossa(m.prima, m.dopo)}`; return; }
  mostraMossa(m, `${m.id} spostata`);
  tMossa = setTimeout(nascondiMossa, 15000);
}
function mostraMossa(m, titolo) {
  const el = $("#mossa"), ed = App.editor, st = App.st, c = m.cambi, auto = Logica.auto(st);
  const per = {};
  for (const p of c.punti) (per[p.a] ||= []).push(p.id);
  const righe = [...Object.entries(per).map(([a, ids]) => `${ids.length > 3 ? `${ids.length} punti` : ids.join(", ")} ora ${ids.length > 1 ? "vanno" : "va"} a <b>${esc(a)}</b>`),
    ...c.dorsali.map(d => `${esc(d.id)} ora arriva da <b>${esc(d.a)}</b>`)];
  const prop = auto && m.t === "b" ? Logica.propostaScatola(st) : null;
  el.classList.remove("nascosto");
  el.innerHTML = `<div class="m-testa"><b>${esc(titolo)}</b><button class="icona" id="mo-x" aria-label="Chiudi">✕</button></div>${testoMossa(m.prima, m.dopo)}
    ${righe.length ? `<p>${righe.join("<br>")}</p>` : auto ? `<p>I collegamenti restano gli stessi: sono ancora i più corti.</p>` : `<p>I collegamenti automatici sono spenti: i punti restano dove li hai messi.</p>`}
    <div class="m-azioni"><button class="bottone piccolo" id="mo-no">↶ Annulla</button>
      ${auto ? "" : `<button class="bottone primario piccolo" id="mo-auto">Ricollega</button>`}
      ${prop ? `<button class="bottone primario piccolo" id="mo-nuova">＋ Scatola in ${esc(prop.stanza)}: ${conSegno(prop.tubo)}</button>` : ""}</div>`;
  $("#mo-x").onclick = nascondiMossa;
  $("#mo-no").onclick = () => { nascondiMossa(); ed.annulla(); aggiornaBarra(); };
  const rifai = (fn, tit) => {
    const prima = Logica.clona(st), metri = Logica.metri(st);
    ed.cambia(fn);
    mostraMossa({ t: "x", id: m.id, prima: metri, dopo: Logica.metri(App.st), cambi: Logica.differenze(prima, App.st) }, tit);
    clearTimeout(tMossa); tMossa = setTimeout(nascondiMossa, 15000);
  };
  if ($("#mo-auto")) $("#mo-auto").onclick = () => rifai(() => { st.collegamenti_auto = true; Logica.ottimizza(st); }, "Collegamenti rifatti");
  if ($("#mo-nuova")) $("#mo-nuova").onclick = () => rifai(() => { Logica.nuovaScatola(st, "SD", prop.x, prop.y); Logica.ottimizza(st); }, `Nuova scatola in ${prop.stanza}`);
}
/* trova una stanza, un punto o una scatola: la centra sulla piantina e la seleziona */
function cercaNelDisegno() {
  const st = App.st;
  const voce = (k, id, sim, titolo, sotto, cerca = "") => `<button class="voce voce-bottone" data-k="${k}" data-id="${esc(id)}" data-cerca="${esc(cerca)}">
    <span class="et-icona">${sim}</span><div class="testo"><b>${esc(titolo)}</b><small>${esc(sotto)}</small></div></button>`;
  const ordina = (a, b) => String(a.id).localeCompare(String(b.id), "it", { numeric: true });
  foglio(`<h3>🔎 Cerca nel disegno</h3>${campoCerca("Nome, codice (es. L-SO1), stanza, tipo…")}
    ${st.locali.length ? `<div class="riquadro"><h4>Stanze (${st.locali.length})</h4>${st.locali.map(r => voce("r", r.nome, "▭", r.nome, `${num(Stanza.area(r) / S_PX / S_PX, 1)} m² · ${st.punti.filter(p => p.locale === r.nome).length} punti${Piani.piu(st) ? ` · ${Piani.nomeDi(st, r.x0)}` : ""}`)).join("")}</div>` : ""}
    <div class="riquadro"><h4>Punti (${st.punti.length})</h4>${[...st.punti].sort(ordina).map(p => voce("p", p.id, Icone.html(p.tipo, opzIcona(p)), p.id,
      [(TIPI[p.tipo] || [p.tipo])[0], p.descrizione, p.locale, Piani.nomeDi(st, p.x)].filter(Boolean).join(" · "), [p.tipo, p.circuito].join(" "))).join("") || `<div class="voce"><div class="testo"><small>Ancora nessun punto</small></div></div>`}</div>
    <div class="riquadro"><h4>Quadro e scatole (${st.scatole.length})</h4>${[...st.scatole].sort(ordina).map(b => voce("b", b.id, b.tipo === "Q" ? "⚡" : b.tipo === "CM" ? "📶" : Icone.html(b.tipo), b.id, [b.descrizione, Piani.nomeDi(st, b.x)].filter(Boolean).join(" · "))).join("")}</div>`, {
    dopo: el => {
      attivaCerca(el, ".riquadro .voce-bottone", ".riquadro");
      el.querySelectorAll("[data-k]").forEach(b => b.onclick = () => {
        vaiA(b.dataset.k, b.dataset.id);
      });
    } });
}
$("#e-nome").onclick = () => rinomina();
$("#banner-ok").onclick = () => App.editor.fineCollega();
function rinomina() {
  const n = prompt(T("Nome del progetto"), App.rec.nome);
  if (!n || !n.trim()) return;
  App.rec.nome = App.st.nome = n.trim(); $("#e-nome").textContent = App.rec.nome; salvaPresto();
}

function bannerCollega(c) {
  const b = $("#banner");
  if (!c) { b.classList.add("nascosto"); if (App.editor.sel) pannello(App.editor.sel); return; }
  chiudiFoglio();
  if (c.luce) $("#banner-testo").textContent = `Tocca l'interruttore che accende ${c.luce}`;
  else {
    const pu = App.st.punti.find(p => p.id === c.pu);
    const ch = Logica.canali(pu).find(x => x.i === c.i && x.ch === c.ch);
    const n = ch ? ch.ut.length : 0;
    $("#banner-testo").textContent = (c.kind === "L" ? "Tocca le luci che accende" : "Tocca la tapparella che comanda") +
      (n ? ` · collegate: ${ch.ut.join(", ")}` : "");
  }
  b.classList.remove("nascosto");
}

const NOMI_STANZE = ["Soggiorno", "Cucina", "Camera", "Cameretta", "Bagno", "Disimpegno", "Ingresso", "Studio", "Lavanderia", "Ripostiglio", "Balcone"];
function testoDotazione(r) {
  const x = Dotazioni.righe(App.st).find(y => y.r === r);
  return !x ? "Questa stanza non viene controllata." : x.ok ? "✔ Prese e luci bastano per la norma." : "⚠ " + esc(Dotazioni.testoManca(x));
}
function nomeStanza(r, vecchio) {
  const st = App.st, vicine = vecchio ? Riconoscimento.vicine(vecchio) : [];
  foglio(`<h3>${vecchio ? "Stanza" : "Nuova stanza"}</h3>
    <div class="campo"><label>Nome</label><input type="text" id="s-nome" value="${esc(vecchio ? vecchio.nome : r.nome || "")}" placeholder="Es. Soggiorno"></div>
    <div class="gruppo-scelte">${NOMI_STANZE.map(n => `<button class="scelta" data-n="${T(n)}">${n}</button>`).join("")}</div>
    ${vecchio ? `<div class="campo"><label>Tipo di stanza</label><select id="s-tipo">${opzioni(Object.entries(CLASSI_STANZA), vecchio.classe || "")}</select></div>
      <p class="descr" style="margin-top:8px">${testoDotazione(vecchio)}</p>` : ""}
    ${vecchio && vecchio.pt ? `<p class="descr" style="margin-top:12px">Stanza di forma libera · <b>${num(Stanza.area(vecchio) / S_PX / S_PX, 1)} m²</b><br>
      Trascina i pallini blu per spostare gli angoli, i <b>+</b> a metà muro per aggiungerne uno; porta un angolo sopra quello vicino per toglierlo.</p>` : ""}
    ${vecchio && !vecchio.pt ? `<div class="campo"><label>Larghezza (m)</label><input id="s-l" type="number" inputmode="decimal" value="${((r.x1 - r.x0) / S_PX).toFixed(2)}"></div>
    <div class="campo"><label>Profondità (m)</label><input id="s-a" type="number" inputmode="decimal" value="${((r.y1 - r.y0) / S_PX).toFixed(2)}"></div>
    <p class="descr" style="margin-top:8px">Puoi anche trascinare gli angoli della stanza selezionata, o i <b>+</b> a metà muro per darle un'altra forma (a L, con un angolo smussato…).</p>` : ""}
    ${vecchio ? `<div class="riga-bottoni" style="margin-top:12px"><button class="bottone piccolo" id="s-dividi">✂ Dividi in due</button></div>
      ${vicine.length ? `<p class="descr" style="margin-top:10px">Unisci con la stanza accanto</p><div class="gruppo-scelte">${vicine.map((l, i) => `<button class="scelta" data-unisci="${i}" data-originale>${esc(l.nome)}</button>`).join("")}</div>` : ""}` : ""}
    <div class="azioni">${vecchio ? `<button class="bottone pericolo" id="s-del">Elimina</button>` : ""}<button class="bottone primario" id="s-ok">${vecchio ? "Salva" : "Aggiungi"}</button></div>`, {
    modale: !vecchio,
    dopo: el => {
      el.querySelectorAll("[data-n]").forEach(b => b.onclick = () => {
        let n = b.dataset.n, i = 2;
        while (st.locali.some(x => x.nome === n && x !== vecchio)) n = `${b.dataset.n} ${i++}`;
        $("#s-nome").value = n;
        if (!vecchio) $("#s-ok").click();
      });
      if (!vecchio && !r.nome) setTimeout(() => $("#s-nome") && $("#s-nome").focus(), 250);
      if (vecchio) $("#s-dividi").onclick = () => { chiudiFoglio(); Riconoscimento.iniziaTaglio(vecchio); };
      el.querySelectorAll("[data-unisci]").forEach(b => b.onclick = () => Riconoscimento.unisci(vecchio, vicine[+b.dataset.unisci]));
      $("#s-ok").onclick = () => {
        let n = $("#s-nome").value.trim();
        if (!n) return toast("Scrivi il nome della stanza");
        if (st.locali.some(x => x.nome === n && x !== vecchio)) return toast("C'è già una stanza con questo nome");
        App.editor.cambia(() => {
          if (vecchio) {
            const old = vecchio.nome;
            vecchio.nome = n;
            const l = parseFloat((($("#s-l") || {}).value || "").replace(",", ".")), a = parseFloat((($("#s-a") || {}).value || "").replace(",", "."));
            if (l > 0.5) vecchio.x1 = +(vecchio.x0 + l * S_PX).toFixed(1);
            if (a > 0.5) vecchio.y1 = +(vecchio.y0 + a * S_PX).toFixed(1);
            st.punti.forEach(p => { if (p.locale === old) p.locale = n; });
          } else st.locali.push({ nome: n, x0: +r.x0.toFixed(1), y0: +r.y0.toFixed(1), x1: +r.x1.toFixed(1), y1: +r.y1.toFixed(1), ...(r.pt ? { pt: r.pt } : {}) });
          Logica.aggiornaLocali(st);
        });
        chiudiFoglio();
        if (vecchio) App.editor.seleziona({ t: "r", id: n });
        else toast(`${n} aggiunta · disegna la prossima stanza o scegli un altro strumento`);
      };
      if (vecchio) $("#s-tipo").onchange = e => { impostaClasse(vecchio, e.target.value); nomeStanza(vecchio, vecchio); };
      if (vecchio) $("#s-del").onclick = () => {
        App.editor.cambia(() => { st.locali = st.locali.filter(x => x !== vecchio); App.editor.st.locali = st.locali; });
        App.editor.seleziona(null); chiudiFoglio();
      };
    } });
}

/* ---------- pannello dell'elemento selezionato ---------- */
function pannello(s) {
  if (!s) App.inquadrato = null;
  if (!s) { if ($("#foglio").classList.contains("aperto") && !$("#velo").classList.contains("aperto")) chiudiFoglio(); return; }
  const o = App.editor.oggetto(s);
  if (!o) return chiudiFoglio();
  const quale = s.t + ":" + s.id;
  if (App.pannelloDi !== quale) { App.pannelloDi = quale; altezzaFoglio.clear(); $("#foglio").dataset.nome = ""; }   // un altro elemento: dall'inizio
  if (s.t === "r") return nomeStanza(o, o);
  if (s.t === "z") return CEI.pannello(o);
  if (s.t === "s") return Piani.pannelloSalita(s.id);
  if (s.t === "a") Aperture.pannello(o); else if (s.t === "b") pannelloBox(o); else pannelloPunto(o);
  const chiave = s.t + ":" + s.id;
  if (chiave !== App.inquadrato) { App.inquadrato = chiave; requestAnimationFrame(() => { if (App.inquadrato === chiave) inquadra(s); }); }
}
/* l'elemento scelto e quello che gli è collegato (punti della scatola, luci dell'interruttore…) restano visibili
   sopra il pannello: la piantina scorre (e, se serve, si allontana) con una breve animazione */
function inquadra(s) {
  const ed = App.editor, st = App.st, o = ed.oggetto(s), f = $("#foglio");
  if (!o || (ed.gesto && ed.gesto.tipo !== "forse")) return;
  const pts = [[o.x, o.y]], trova = id => st.punti.find(q => q.id === id);
  if (s.t === "b") st.punti.filter(p => p.box === o.id).forEach(p => pts.push([p.x, p.y]));
  else if (o.tipo === "PU") Logica.canali(o).forEach(c => c.ut.forEach(u => { const q = trova(u); if (q) pts.push([q.x, q.y]); }));
  else Logica.comandiDi(st, o.id).forEach(c => { const q = trova(c.pu); if (q) pts.push([q.x, q.y]); });
  const cv = ed.cv.getBoundingClientRect();
  const alto = f.classList.contains("aperto") ? (f.classList.contains("mini") ? 64 : f.offsetHeight) : 0;
  const fondo = Math.min(ed.H, innerHeight - (parseFloat(f.style.bottom) || 0) - alto - cv.top);
  const L = 36, R = ed.W - 64, T = Piani.piu(st) ? 30 : 70, B = fondo - 30;   // con la barra dei piani lo spazio è meno
  if (B - T < 80) return;
  const quiX = pts.filter(p => Piani.di(p[0]) === Piani.di(o.x)), xs = quiX.map(p => p[0] - ed.fx), ys = quiX.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const dentro = (k, ox, oy) => x0 * k + ox >= L && x1 * k + ox <= R && y0 * k + oy >= T && y1 * k + oy <= B;
  if (dentro(ed.k, ed.ox, ed.oy)) return;
  const k = Math.min(ed.k, (R - L) / Math.max(1, x1 - x0), (B - T) / Math.max(1, y1 - y0));
  const ox = (L + R) / 2 - (x0 + x1) / 2 * k, oy = (T + B) / 2 - (y0 + y1) / 2 * k;
  const da = [ed.k, ed.ox, ed.oy], t0 = performance.now();
  // un nuovo tocco, lo zoom, «Adatta» o la chiusura del pannello fermano lo scorrimento in corso
  const giro = App.giroVista = (App.giroVista || 0) + 1, scelto = App.inquadrato, vista = () => [ed.k, ed.ox, ed.oy].join();
  let ultima = vista();
  const passo = t => {
    if (giro !== App.giroVista || ed.gesto || scelto !== App.inquadrato || vista() !== ultima) return;
    const u = Math.min(1, (t - t0) / 220), e = 1 - (1 - u) ** 3;
    ed.k = da[0] + (k - da[0]) * e; ed.ox = da[1] + (ox - da[1]) * e; ed.oy = da[2] + (oy - da[2]) * e;
    ultima = vista(); ed.disegna();
    if (u < 1) requestAnimationFrame(passo);
  };
  requestAnimationFrame(passo);
}
function opzioni(valori, sel) { return valori.map(([v, t]) => `<option value="${esc(v)}" ${v === sel ? "selected" : ""}>${esc(t)}</option>`).join(""); }
const ALTEZZE = { P: [[0.3, "Normale"], [0.7, "Comodino"], [1.1, "Piano"]], PU: [[1.1, "Normale"], [0.7, "Comodino"], [0.9, "Bassa"]],
  L: [[[2.7, "Soffitto"], [2.4, "Ribassato"]], [[2.0, "Applique"], [1.9, "Specchio"], [1.3, "Comodino"], [0.3, "Segnapasso"]]] };
function pannelloPunto(p) {
  const st = App.st, ed = App.editor;
  const def = p.tipo === "PU" && st.sistema === "stella" ? ["Pulsanti", (TIPI.PU || [])[1] || "•"] : TIPI[p.tipo] || [p.tipo, "•"];
  const circ = [["", "Automatico (lo scelgo io)"], ...st.circuiti.map(c => [c.id, `${c.id} · ${c.descrizione}`])];
  const stanze = [...new Set([...st.locali.map(r => r.nome), p.locale])].map(n => [n, n]);
  let extra = "";
  if (p.tipo === "P") {
    const n = Array.isArray(p.extra) ? p.extra[0] : 1;
    extra = `<p class="descr" style="margin:12px 0 0">Quante prese in questo punto?</p>
      <div class="segmenti" id="pp-n">${[1, 2, 3, 4].map(i => `<button data-v="${i}" class="${i === n ? "attivo" : ""}">${i}</button>`).join("")}</div>`;
  } else if (p.tipo === "L") {
    extra = `<div class="segmenti" id="pp-l"><button data-v="SOFF" class="${p.contenitore !== "APPL" ? "attivo" : ""}">A soffitto</button><button data-v="APPL" class="${p.contenitore === "APPL" ? "attivo" : ""}">A parete</button></div>`;
  } else if (p.tipo === "PD") {
    extra = `<p class="descr" style="margin:12px 0 0">Per cosa è? Sceglilo per avere il circuito giusto (se non lo scegli va sulle prese della stanza).</p>
      <div class="gruppo-scelte">${["Forno", "Lavastoviglie", "Frigorifero", "Lavatrice", "Asciugatrice", "Boiler"].map(n => `<button class="scelta" data-d="${T(n)}">${n}</button>`).join("")}</div>`;
  }
  let com = "";
  if (p.tipo === "PU") {
    const can = Logica.canali(p);
    com = `<div class="collegamenti"><b>Cosa comanda</b>${can.map(c => `<div class="riga"><span>${c.kind === "L" ? "💡" : "⇅"} ${c.ut.length ? esc(c.ut.join(", ")) : "<i>nessuna</i>"}<br>
      <span class="etichetta-dispositivo">${esc(Logica.dispositivo(st, p.id, c.i, c.ch))}</span></span>
      <button class="bottone piccolo" data-c="${c.i},${c.ch}">Scegli</button>${can.length > 1 ? `<button class="icona" data-x="${c.i}" aria-label="Togli">✕</button>` : ""}</div>`).join("")}
      <div class="riga-bottoni"><button class="bottone piccolo" id="pp-addl">＋ luce</button><button class="bottone piccolo" id="pp-addt">＋ tapparella</button></div></div>`;
  } else if (CARICHI_LUCE.includes(p.tipo) || p.tipo === "T") {
    const cmd = Logica.comandiDi(st, p.id);
    com = `<div class="collegamenti"><b>Comandata da</b>
      ${cmd.map((c, i) => `<div class="riga"><span>${esc(c.pu)} <span class="etichetta-dispositivo">${esc(Logica.dispositivo(st, c.pu, c.i, c.ch))}</span></span><button class="icona" data-via="${i}" aria-label="Togli ${esc(c.pu)}">✕</button></div>`).join("")
        || `<div class="riga"><small>${st.sistema === "stella" ? "nessun pulsante (solo app/scenari)" : "⚠ nessun interruttore: se non lo scegli, lo aggiungo io col calcolo"}</small></div>`}
      <div class="riga-bottoni"><button class="bottone piccolo" id="pp-sc">${cmd.length ? "Cambia comando" : "Scegli comando"}</button>${cmd.length ? `<button class="bottone piccolo" id="pp-scp">＋ Un altro comando</button>` : ""}</div></div>`;
  }
  const conFrutti = ["P", "PD", "LC", "MM", "LAN", "IND", "AC", "CAL", "AUX", "EM", "TZ", "CAMP", "VCI", "PRJ"].includes(p.tipo);
  if (conFrutti) {
    const cont = p.contenitore && p.contenitore !== "-" ? p.contenitore : "503";
    extra += `<div class="solo-pro"><div class="collegamenti"><b>Nella scatola</b>${(p.frutti || []).map((f, i) => `<div class="riga"><span>${esc((CAT_FR[f.c] || [f.c])[0])}
      <small style="color:var(--testo2)"> · ${(CAT_FR[f.c] || [0, 1])[1]} mod.</small></span><button class="icona" data-fx="${i}" aria-label="Togli">✕</button></div>`).join("")
      || `<div class="riga"><small>vuota</small></div>`}
      <div class="riga-bottoni"><button class="bottone piccolo" id="pp-fadd">＋ Aggiungi frutto</button></div></div>
      <div class="campo"><label>Scatola</label><select id="pp-cont"><option value="">Automatica (${esc(contenitoreModuli(p.frutti))})</option>
        ${opzioni(CONT_SCELTE, p.cont_fisso ? cont : "")}</select></div></div>`;
  }
  foglio(`<h3>${Icone.html(p.tipo, opzIcona(p), 30) || `<span>${def[1]}</span>`}${esc(def[0])} <small style="color:var(--testo2);font-weight:500;font-size:14px">${esc(p.id)}</small>
      <button class="icona" style="margin-left:auto" id="pp-chiudi" aria-label="Chiudi">✕</button></h3>
    ${com}${extra}
    <div class="campo"><label>Descrizione</label><input type="text" id="pp-d" value="${esc(p.descrizione)}"></div>
    <div class="campo"><label>Stanza</label><select id="pp-loc">${opzioni(stanze, p.locale)}</select></div>
    <div class="campo"><label>Altezza da terra (cm)</label><input id="pp-z" type="number" inputmode="numeric" value="${Math.round((p.z || 0) * 100)}"></div>
    ${ALTEZZE[p.tipo] ? `<div class="gruppo-scelte altezze">${(p.tipo === "L" ? ALTEZZE.L[p.contenitore === "APPL" ? 1 : 0] : ALTEZZE[p.tipo]).map(([z, t]) => `<button class="scelta ${Math.abs(p.z - z) < 0.005 ? "attiva" : ""}" data-z="${z}">${t} ${num(z * 100)}</button>`).join("")}</div>` : ""}
    <div class="campo solo-pro"><label>Scatola di derivazione</label><select id="pp-box">${opzioni([["", `Automatica (la migliore${p.box && !p.box_fisso ? ": " + p.box : ""})`],
      ...st.scatole.filter(b => Logica.famiglia(p.tipo, st).includes(b.tipo) && Piani.di(b.x) === Piani.di(p.x)).map(b => [b.id, b.id])], p.box_fisso ? p.box : "")}</select></div>
    ${categoria(p.tipo) !== "S" && p.tipo !== "PU" ? `<div class="campo solo-pro"><label>Circuito</label><select id="pp-c">${opzioni(circ, st.circuiti.some(c => c.id === p.circuito) ? p.circuito : "")}</select></div>` : ""}
    <div class="azioni"><button class="bottone" id="pp-dup">⧉ Duplica</button><button class="bottone pericolo" id="pp-del">🗑 Elimina</button></div>`, {
    modale: false,
    dopo: el => {
      const mod = fn => ed.cambia(fn);
      $("#pp-chiudi").onclick = () => { ed.seleziona(null); chiudiFoglio(); };
      $("#pp-d").onchange = e => mod(() => p.descrizione = e.target.value);
      $("#pp-loc").onchange = e => mod(() => { p.locale = e.target.value; p.box = ""; });
      $("#pp-z").onchange = e => { const v = parseFloat(e.target.value); if (v >= 0 && v < 600) mod(() => p.z = Math.round(v) / 100); };
      if ($("#pp-c")) $("#pp-c").onchange = e => mod(() => p.circuito = e.target.value);
      $("#pp-box").onchange = e => mod(() => {
        if (e.target.value) { p.box = e.target.value; p.box_fisso = true; }
        else { delete p.box_fisso; p.box = Logica.boxMigliore(st, p); }
      });
      el.querySelectorAll("#pp-n button").forEach(b => b.onclick = () => { mod(() => {
        const n = +b.dataset.v; p.frutti = Array.from({ length: n }, () => ({ c: "SCHUKO", f: "" }));
        if (!p.cont_fisso) p.contenitore = Logica.contenitorePresa(n); p.extra = Logica.extra(p); }); pannelloPunto(p); });
      const rifaiScatola = () => { if (!p.cont_fisso) p.contenitore = contenitoreModuli(p.frutti); p.extra = Logica.extra(p); };
      el.querySelectorAll("[data-fx]").forEach(b => b.onclick = () => { mod(() => { p.frutti.splice(+b.dataset.fx, 1); rifaiScatola(); }); pannelloPunto(p); });
      if ($("#pp-fadd")) $("#pp-fadd").onclick = () => sceltaFrutto(c => { mod(() => { (p.frutti = p.frutti || []).push({ c, f: "" }); rifaiScatola(); }); pannelloPunto(p); }, () => pannelloPunto(p), categoria(p.tipo) === "S");
      if ($("#pp-cont")) $("#pp-cont").onchange = e => mod(() => {
        if (e.target.value) { p.contenitore = e.target.value; p.cont_fisso = true; } else { delete p.cont_fisso; rifaiScatola(); }
      });
      el.querySelectorAll("#pp-l button").forEach(b => b.onclick = () => { mod(() => {
        p.contenitore = b.dataset.v; p.z = b.dataset.v === "APPL" ? 2.0 : 2.7; }); pannelloPunto(p); });
      el.querySelectorAll("[data-d]").forEach(b => b.onclick = () => { mod(() => p.descrizione = `${b.dataset.d} ${p.locale.toLowerCase()}`); pannelloPunto(p); });
      el.querySelectorAll("[data-c]").forEach(b => b.onclick = () => { const [i, ch] = b.dataset.c.split(",").map(Number); ed.iniziaCollega(p.id, i, ch); });
      el.querySelectorAll("[data-x]").forEach(b => b.onclick = () => { mod(() => { p.frutti.splice(+b.dataset.x, 1); p.extra = Logica.extra(p); }); pannelloPunto(p); });
      if ($("#pp-addl")) {
        const agg = kind => { mod(() => { p.frutti.push({ c: kind === "L" ? "CMD_L" : "CMD_T", f: kind === "L" ? "luce" : "tapparella" });
          p.extra = Logica.extra(p); p.contenitore = Logica.contenitoreComandi(Logica.canali(p).length); });
          const c = Logica.canali(p).pop(); ed.iniziaCollega(p.id, c.i, c.ch); };
        $("#pp-addl").onclick = () => agg("L"); $("#pp-addt").onclick = () => agg("T");
      }
      if ($("#pp-sc")) $("#pp-sc").onclick = () => {
        if (!st.punti.some(q => q.tipo === "PU")) return toast("Prima metti un interruttore vicino alla porta");
        ed.iniziaSceltaComando(p.id, true);
      };
      if ($("#pp-scp")) $("#pp-scp").onclick = () => ed.iniziaSceltaComando(p.id);
      el.querySelectorAll("[data-via]").forEach(b => b.onclick = () => {
        const c = Logica.comandiDi(st, p.id)[+b.dataset.via], pu = st.punti.find(q => q.id === c.pu), ch = Logica.canali(pu).find(x => x.i === c.i && x.ch === c.ch);
        mod(() => Logica.setUtenze(pu, c.i, c.ch, ch.ut.filter(u => u !== p.id))); pannelloPunto(p);
      });
      el.querySelectorAll("[data-z]").forEach(b => b.onclick = () => { mod(() => p.z = +b.dataset.z); pannelloPunto(p); });
      $("#pp-dup").onclick = () => { let q; mod(() => { q = Logica.nuovoPunto(st, p.tipo, p.x + S_PX * 0.5, p.y, {}); Object.assign(q, copia({ ...p, id: q.id, x: q.x, frutti: p.frutti.map(f => ({ c: f.c, f: f.f })) })); q.extra = Logica.extra(q); }); ed.seleziona({ t: "p", id: q.id }); };
      $("#pp-del").onclick = () => { mod(() => { st.punti.splice(st.punti.indexOf(p), 1); Logica.togliUtenza(st, p.id, null); }); ed.seleziona(null); chiudiFoglio(); };
    } });
}
function sceltaFrutto(fatto, annulla, segnali = false) {
  // energia e segnali in scatole separate (CEI 64-8 528.1): una scatola di prese non prende RJ45/TV e viceversa
  const gruppi = [...new Set(Object.values(CAT_FR).map(v => v[2]))].filter(g => (g === "Rete, TV e telefono") === segnali);
  foglio(`<h3>Cosa metti nella scatola?</h3>${segnali ? "" : `<p class="descr">Prese di rete e TV vanno in una scatola separata: usa «Presa di rete» o «Presa TV + rete».</p>`}${campoCerca("Cerca: USB, Schuko, termostato…")}${gruppi.map(g => `<div class="riquadro"><h4>${esc(g)}</h4>${Object.entries(CAT_FR).filter(([, v]) => v[2] === g)
    .map(([c, v]) => `<button class="voce voce-bottone" data-fc="${c}"><div class="testo">${esc(v[0])}</div><span class="qta">${v[1]} mod.</span></button>`).join("")}</div>`).join("")}
    <div class="azioni"><button class="bottone" id="fr-no">Annulla</button></div>`, {
    dopo: el => {
      attivaCerca(el, "[data-fc]", ".riquadro");
      el.querySelectorAll("[data-fc]").forEach(b => b.onclick = () => fatto(b.dataset.fc));
      $("#fr-no").onclick = annulla;
    } });
}
function pannelloBox(b) {
  const st = App.st, ed = App.editor;
  const fisso = b.tipo === "Q" || b.tipo === "CM";
  const dors = st.dorsali.find(d => d.a === b.id) || {}, padre = dors.da || "";
  const padri = st.scatole.filter(q => q.id !== b.id && (b.tipo === "SS" ? ["SS", "CM"] : ["SD", "Q"]).includes(q.tipo)).map(q => [q.id, q.id + (Piani.di(q.x) === Piani.di(b.x) ? "" : ` · ${Piani.nomeDi(st, q.x)}`)]);
  foglio(`<h3>${fisso ? (b.tipo === "Q" ? "Quadro elettrico" : "Centralino rete e TV") : esc((BOX[b.tipo] || ["Scatola"])[0])} <small style="color:var(--testo2);font-size:14px">${esc(b.id)}</small>
      <button class="icona" style="margin-left:auto" id="pb-chiudi">✕</button></h3>
    <p class="descr">${fisso ? "Trascinalo dove sarà davvero: tutte le linee partono da qui." : "Qui si fanno le giunzioni dei cavi della stanza. Trascinala per spostarla."}</p>
    ${fisso && Piani.piu(st) ? `<div class="campo"><label>Piano</label><select id="pb-piano" data-originale>${opzioni(st.piani.map(p => [p.n, p.nome]), Piani.di(b.x))}</select></div>` : ""}
    ${(c => c.length ? `<p class="descr" style="margin:10px 0 4px"><b>Collegati qui (${c.length})</b> · linee blu sulla piantina, tocca per aprirlo</p>
      <div class="gruppo-scelte collegati">${c.map(p => `<button class="scelta" data-sel="${esc(p.id)}">${Icone.html(p.tipo, opzIcona(p), 18)} ${esc(p.id)}</button>`).join("")}</div>`
      : `<p class="descr" style="margin-top:8px">Ancora nessun punto collegato qui.</p>`)(st.punti.filter(p => p.box === b.id))}
    ${fisso ? "" : `<div class="campo solo-pro"><label>Arriva da</label><select id="pb-p">${opzioni([["", `Automatico (il percorso migliore${padre && !dors.fisso ? ": " + padre : ""})`], ...padri], dors.fisso ? padre : "")}</select></div>
      <div class="azioni"><button class="bottone" id="pb-meglio">✨ Posizione migliore</button><button class="bottone pericolo" id="pb-del">🗑 Elimina</button></div>`}`, {
    modale: false,
    dopo: () => {
      $("#pb-chiudi").onclick = () => { ed.seleziona(null); chiudiFoglio(); };
      document.querySelectorAll("#foglio-corpo [data-sel]").forEach(x => x.onclick = () => ed.seleziona({ t: "p", id: x.dataset.sel }));
      if ($("#pb-piano")) $("#pb-piano").onchange = e => Piani.sposta(b, +e.target.value);
      if (fisso) return;
      $("#pb-meglio").onclick = () => {
        const m = Logica.spostaAlMeglio(st, b.id);
        if (!m) return toast(st.locali.some(r => Stanza.contiene(r, b.x, b.y)) ? "È già nel punto migliore della stanza" : "Prima metti la scatola dentro una stanza");
        const prima = Logica.clona(st), metri = Logica.metri(st);
        ed.cambia(() => { b.x = m.x; b.y = m.y; st.collegamenti_auto = true; Logica.ottimizza(st); });
        chiudiFoglio();
        mostraMossa({ t: "b", id: b.id, prima: metri, dopo: Logica.metri(st), cambi: Logica.differenze(prima, st) }, `${b.id} nel punto migliore`);
        clearTimeout(tMossa); tMossa = setTimeout(nascondiMossa, 15000);
      };
      $("#pb-p").onchange = e => ed.cambia(() => {
        st.dorsali = st.dorsali.filter(d => d.a !== b.id); ed.st.dorsali = st.dorsali;
        const pa = st.scatole.find(q => q.id === e.target.value);
        if (pa) st.dorsali.push({ da: pa.id, a: b.id, mid: Logica.angolo(st, pa, b), fisso: true });
        if (!Logica.ottimizza(st) && !pa) {    // collegamenti manuali e scelta «automatico»: la scatola più vicina
          const fam = b.tipo === "SS" ? ["SS", "CM"] : ["SD", "Q"];
          const c = st.scatole.filter(q => q !== b && fam.includes(q.tipo));
          if (c.length) { const d = q => Piani.dist(st, [q.x, q.y], [b.x, b.y]), q = c.reduce((x, y) => (d(y) < d(x) ? y : x));
            st.dorsali.push({ da: q.id, a: b.id, mid: Logica.angolo(st, q, b) }); }
        }
      });
      $("#pb-del").onclick = () => {
        ed.cambia(() => {
          const figli = st.dorsali.filter(d => d.da === b.id).map(d => d.a);
          const su = (st.dorsali.find(d => d.a === b.id) || {}).da;
          st.dorsali = st.dorsali.filter(d => d.a !== b.id && d.da !== b.id);
          if (su) figli.forEach(f => { const A = st.scatole.find(q => q.id === su), B = st.scatole.find(q => q.id === f); st.dorsali.push({ da: su, a: f, mid: A && B && Piani.di(A.x) !== Piani.di(B.x) ? Logica.angolo(st, A, B) : [] }); });
          st.scatole = st.scatole.filter(q => q !== b);
          st.punti.forEach(p => { if (p.box === b.id) p.box = ""; });
          Object.assign(ed.st, { dorsali: st.dorsali, scatole: st.scatole });
        });
        ed.seleziona(null); chiudiFoglio();
      };
    } });
}

/* ---------- menu del progetto ---------- */
$("#e-menu").onclick = () => {
  foglio(`<h3>Progetto</h3><div class="lista compatta">
    <button class="bottone" data-a="cerca">🔎 Cerca nel disegno</button>
    <button class="bottone solo-it" data-a="manca">➕ Aggiungi ciò che manca</button>
    <button class="bottone solo-pro" data-a="completa">✨ Completa scatole, circuiti e comandi</button>
    <button class="bottone" data-a="imp">⚙ Impostazioni impianto e Paese</button>
    <button class="bottone solo-pro" data-a="circ">🔌 Circuiti (${App.st.circuiti.length})</button>
    <button class="bottone" data-a="ris" ${App.ris ? "" : "disabled"}>📊 Ultimi risultati</button>
    <button class="bottone solo-it" data-a="quadro">⚡ Quadro elettrico</button>
    <button class="bottone" data-a="cant">🚧 Modalità cantiere</button>
    <button class="bottone" data-a="pian">🖼 Piantina</button>
    <button class="bottone" data-a="piani">🏠 Piani della casa</button>
    <button class="bottone solo-pro" data-a="esp">⇪ Esporta il progetto (.zip)</button>
    <button class="bottone" data-a="leg">🔤 Legenda di icone e sigle</button>
    <button class="bottone" data-a="guida">❔ Come si fa</button>
    <button class="bottone" data-a="segnala">💬 Segnala un problema</button>
    <button class="bottone" data-a="ren">✎ Rinomina</button></div>`, {
    dopo: el => el.querySelectorAll("[data-a]").forEach(b => b.onclick = () => {
      const a = b.dataset.a; chiudiFoglio();
      ({ completa: () => completa(true), imp: impostazioni, circ: circuiti, ris: () => mostraRisultati(), quadro: apriQuadro, cant: apriCantiere, esp: esporta, guida: primiPassi, segnala: () => Segnala.apri(), ren: rinomina, manca: () => Mancanti.mostra(), pian: menuPiantina, piani: () => Piani.gestisci(), cerca: cercaNelDisegno, leg: legenda })[a]();
    }) });
};
/* sezioni per tipo di linea: _d = dorsale (dal quadro alle scatole), senza suffisso = linea (dalla scatola al punto) */
const GRUPPI_SEZ = [["sez_luci", "💡 Luci", ["1,5", "2,5", "4"], ["1,5", "2,5"]], ["sez_prese", "🔌 Prese", ["2,5", "4", "6"], ["2,5", "4"]]];
const mmq = s => parseFloat(String(s).replace(",", "."));
const circuitiSez = (st, k) => st.circuiti.filter(c => (k === "sez_luci" ? +c.In_A <= 10 : +c.In_A > 10 && +c.In_A <= 16));
function sezAttuale(st, k, campo) {   // quella scelta, o quella di tutti i circuiti del gruppo se è la stessa
  const cc = [...new Set(circuitiSez(st, k).map(c => c["sez_" + campo]))];
  if (cc.length) return cc.length === 1 ? cc[0] : "";
  return st[k + (campo === "d" ? "_d" : "")] || (k === "sez_luci" ? "1,5" : campo === "d" ? "4" : "2,5");
}
function applicaSezioni(st, k, campo) {   // la dorsale non è mai più sottile della linea
  for (const c of circuitiSez(st, k)) {
    c["sez_" + campo] = st[k + (campo === "d" ? "_d" : "")];
    if (mmq(c.sez_d) < mmq(c.sez_r)) { if (campo === "d") c.sez_r = c.sez_d; else c.sez_d = c.sez_r; }
  }
  const d = st[k + "_d"], l = st[k];
  if (d && l && mmq(d) < mmq(l)) { if (campo === "d") st[k] = d; else st[k + "_d"] = l; }
}
function notaSezioni(st) {
  const misti = GRUPPI_SEZ.filter(([k]) => ["d", "r"].some(q => !sezAttuale(st, k, q))).map(g => g[1]);
  return misti.length ? `${misti.join(" e ")}: ora i circuiti hanno sezioni diverse tra loro. Se scegli qui, diventano tutti uguali.` : "Dopo una modifica rifai Calcola.";
}
function impostazioni() {
  const st = App.st;
  const seg = (id, val, voci) => `<div class="segmenti" id="${id}">${voci.map(([v, t]) => `<button data-v="${v}" class="${String(v) === String(val) ? "attivo" : ""}">${t}</button>`).join("")}</div>`;
  const nota = t => `<p class="descr" style="font-size:13px;margin-top:6px">${t}</p>`;
  const neutro = st.neutro_comandi && st.neutro_comandi !== "auto" ? st.neutro_comandi : (st.sistema === "stella" ? "si" : "no");
  const SPIEGA = {
    sistema: { tradizionale: "Interruttori, deviatori e pulsanti normali: ogni comando accende la sua luce direttamente.",
      stella: "Ogni pulsante porta solo fase e ritorno al quadro, dove i moduli domotici (es. Shelly Pro 4PM, KNX) accendono le luci." },
    percorso_tubi: { breve: "Dalla scatola al punto con la strada più corta (a L): meno metri di tubo.",
      muri: "I tubi girano lungo i muri della stanza, a circa 25 cm: più facili da ritrovare e da non forare.",
      centro: "I tubi passano dal centro della stanza (es. dal punto luce centrale) e poi vanno ai punti." },
    neutro_comandi: { no: "Negli interruttori arrivano solo fase e ritorni: è il minimo che serve (anche per i pulsanti dei moduli nel quadro).",
      si: "In ogni scatola degli interruttori arriva anche il neutro: pronta per mettere in futuro un comando smart (es. Shelly dietro al frutto) o fare modifiche." },
  };
  const cm = Math.round((st.z_soffitto || 2.8) * 100);
  const scelte = !Modo.pro();
  foglio(`<h3>Impostazioni impianto</h3>
    <div class="campo"><label>Paese</label><select id="i-paese">${Paese.opzioni(Paese.codice(st))}</select></div>
    <p class="descr solo-estero" style="font-size:13px" id="d-paese">⚠ ${esc(Paese.nota(st))}</p>
    <p class="descr">Tipo di impianto</p>${seg("i-sis", st.sistema, [["tradizionale", "Tradizionale"], ["stella", "Domotico"]])}${nota(`<span id="d-sistema">${SPIEGA.sistema[st.sistema] || ""}</span>`)}
    <div class="solo-pro"><p class="descr">Neutro nelle scatole degli interruttori</p>${seg("i-neutro", neutro, [["no", "Solo fase e ritorni"], ["si", "Anche il neutro"]])}${nota(`<span id="d-neutro_comandi">${SPIEGA.neutro_comandi[neutro]}</span>`)}
    <p class="descr">Luce comandata da 3 o più punti</p>${seg("i-multi", st.comandi_multipli || "rele", [["rele", "Pulsanti + relè"], ["invertitori", "Deviatori + invertitori"]])}</div>
    <p class="descr">Fornitura del contatore</p>${seg("i-forn", Fornitura.tri(st) ? "tri" : "mono", [["mono", "Monofase 230 V"], ["tri", "Trifase 400 V"]])}${nota(`<span id="d-forn">${Fornitura.info(st)}</span>`)}
    <p class="descr">Dove serve</p>${seg("i-uso", Officina.lavoro(st) ? "lavoro" : "casa", [["casa", "Casa"], ["lavoro", "Officina o laboratorio"]])}${nota(`<span id="d-uso">${Officina.info(st)}</span>`)}
    <p class="descr">Dove passano i tubi</p>${seg("i-posa", st.posa || "controsoffitto", [["controsoffitto", "Soffitto / controsoffitto"], ["pavimento", "Pavimento"]])}
    <div class="campo" id="c-soff" style="${st.posa === "pavimento" ? "display:none" : ""}"><label>Altezza del soffitto (cm)</label><input id="i-zs" type="number" inputmode="numeric" value="${cm}"></div>
    <div class="solo-pro"><p class="descr">Strada dei tubi dalla scatola ai punti</p>${seg("i-perc", st.percorso_tubi || "breve", [["breve", "Più corta"], ["muri", "Lungo i muri"], ["centro", "Dal centro"]])}${nota(`<span id="d-percorso_tubi">${SPIEGA.percorso_tubi[st.percorso_tubi || "breve"]}</span>`)}
    <p class="descr">Collegamenti tra punti, scatole e quadro</p>${seg("i-auto", Logica.auto(st) ? "si" : "no", [["si", "Automatici"], ["no", "Come li ho fatti io"]])}
    ${nota("Automatici: quando sposti una scatola ogni punto va alla scatola più vicina e le dorsali vengono rifatte per avere i tubi più corti. Le scelte fatte a mano nei pannelli restano.")}
    <div class="riquadro"><h4>Sezione dei cavi (mm²)</h4><div style="padding:0 14px 12px">
      <p class="descr">La <b>dorsale</b> va dal quadro alle scatole, la <b>linea</b> dalla scatola a prese e luci. Vale per tutti i circuiti da 10 e 16 A: induzione e wallbox si cambiano in Circuiti.</p>
      ${GRUPPI_SEZ.map(([k, t, vd, vl]) => `<p class="sez-tit">${t}</p>
        <div class="riga-sez"><span>Dorsale</span>${seg(`i-${k}_d`, sezAttuale(st, k, "d"), vd.map(v => [v, v]))}</div>
        <div class="riga-sez"><span>Linea</span>${seg(`i-${k}`, sezAttuale(st, k, "r"), vl.map(v => [v, v]))}</div>`).join("")}
      <div class="riga-sez"><span>Ritorni</span>${seg("i-sez_ritorni", st.sez_ritorni || "1,5", [["1,5", "1,5"], ["2,5", "2,5"]])}</div>
      <p class="descr" id="i-sez-nota">${notaSezioni(st)}</p></div></div></div>
    <div class="riquadro solo-cei"><h4>Livello dell'impianto (CEI 64-8)</h4><div style="padding:0 14px 12px">${seg("i-livello_cei", Dotazioni.livello(st), Object.entries(LIVELLI).map(([k, v]) => [k, v[0]]))}
      ${nota(`<span id="d-livello_cei">${LIVELLI[Dotazioni.livello(st)][1]}</span>`)}</div></div>
    <details class="riquadro avanzate in-vista solo-pro"><summary>🔧 Impostazioni avanzate<small>diametro dei tubi, caduta di tensione</small></summary><div style="padding:0 14px 12px">
      <p class="descr">Tubo minimo per i punti</p>${seg("i-d_min", st.d_min || 20, [[20, "Ø 20"], [25, "Ø 25"], [32, "Ø 32"]])}
      <p class="descr">Tubo minimo per le dorsali</p>${seg("i-d_min_dorsali", st.d_min_dorsali || 25, [[20, "Ø 20"], [25, "Ø 25"], [32, "Ø 32"]])}
      <p class="descr">Caduta di tensione massima</p>${seg("i-dv_max", Math.min(st.dv_max || 4, Paese.dvMax(st)), Paese.dvMax(st) === 3 ? [[3, "3 % (norma)"], [2, "2 %"]] : [[4, "4 % (norma)"], [3, "3 %"], [2, "2 %"]])}
      ${nota("Se un circuito supera la caduta di tensione, il calcolo aumenta da solo la sezione dei cavi.")}</div></details>
    ${scelte ? `<button class="bottone largo" id="i-pro">🔧 Mostra tutte le impostazioni</button>` : ""}
    <div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">Fatto</button></div>`, {
    dopo: el => {
      if (scelte) $("#i-pro").onclick = () => { Modo.imposta("pro"); toast("Modalità Professionista attiva: si cambia in Preferenze"); impostazioni(); };
      $("#i-paese").onchange = e => { App.editor.cambia(() => Paese.cambia(st, e.target.value)); Paese.applica(); impostazioni(); };
      const attiva = (id, b) => el.querySelectorAll(`#${id} button`).forEach(x => x.classList.toggle("attivo", x === b));
      const legame = (id, k, conv = v => v, poi) => el.querySelectorAll(`#${id} button`).forEach(b => b.onclick = () => {
        App.editor.cambia(() => { st[k] = conv(b.dataset.v); if (poi) poi(); });
        attiva(id, b);
        const d = el.querySelector(`#d-${k}`);
        if (d && SPIEGA[k]) d.textContent = SPIEGA[k][b.dataset.v] || "";
      });
      legame("i-sis", "sistema", v => v, () => setTimeout(costruisciStrumenti));
      el.querySelectorAll("#i-forn button").forEach(b => b.onclick = () => { App.editor.cambia(() => Fornitura.imposta(b.dataset.v)); attiva("i-forn", b); $("#d-forn").textContent = Fornitura.info(st); });
      el.querySelectorAll("#i-uso button").forEach(b => b.onclick = () => { App.editor.cambia(() => Officina.imposta(b.dataset.v)); attiva("i-uso", b); $("#d-uso").textContent = Officina.info(st); });
      legame("i-neutro", "neutro_comandi");
      legame("i-multi", "comandi_multipli");
      legame("i-posa", "posa", v => { $("#c-soff").style.display = v === "pavimento" ? "none" : ""; return v; });
      legame("i-perc", "percorso_tubi", v => v, () => Logica.ottimizza(st));
      legame("i-sez_ritorni", "sez_ritorni");
      SPIEGA.livello_cei = Object.fromEntries(Object.entries(LIVELLI).map(([k, v]) => [k, v[1]]));
      legame("i-livello_cei", "livello_cei", Number);
      for (const [k] of GRUPPI_SEZ) for (const [suff, campo] of [["_d", "d"], ["", "r"]]) el.querySelectorAll(`#i-${k}${suff} button`).forEach(b => b.onclick = () => {
        App.editor.cambia(() => { st[k + suff] = b.dataset.v; applicaSezioni(st, k, campo); });
        for (const [q, s2] of [["d", "_d"], ["r", ""]]) attiva(`i-${k}${s2}`, [...el.querySelectorAll(`#i-${k}${s2} button`)].find(x => x.dataset.v === sezAttuale(st, k, q)));
        $("#i-sez-nota").innerHTML = notaSezioni(st);
      });
      ["d_min", "d_min_dorsali", "dv_max"].forEach(k => legame(`i-${k}`, k, Number));
      $("#i-zs").onchange = e => {
        const v = parseFloat(e.target.value);
        if (v >= 220 && v <= 600) App.editor.cambia(() => st.z_soffitto = Math.round(v) / 100);
        else { e.target.value = cm; toast("Altezza tra 220 e 600 cm"); }
      };
      el.querySelectorAll("#i-auto button").forEach(b => b.onclick = () => {
        App.editor.cambia(() => { st.collegamenti_auto = b.dataset.v === "si"; Logica.ottimizza(st); });
        attiva("i-auto", b);
        if (b.dataset.v === "si") toast("Collegamenti rifatti: ogni punto va alla scatola migliore");
      });
    } });
}
// circuiti pronti (come CIRCUITI_TIPICI / CIRCUITI_SPECIALI del programma per PC): descrizione, In, tipo, sez. dorsale, sez. punti, Ib
const CIRC_PRONTI = [
  ["Luci zona giorno", 10, "A", "1,5", "1,5", 4], ["Luci zona notte", 10, "A", "1,5", "1,5", 4],
  ["Prese zona giorno", 16, "A", "4", "2,5", 16], ["Prese zona notte", 16, "A", "4", "2,5", 16],
  ["Prese cucina / piano lavoro", 16, "A", "4", "2,5", 16], ["Forno e lavastoviglie", 16, "A", "4", "2,5", 16],
  ["Lavatrice e asciugatrice", 16, "A", "4", "2,5", 16], ["Piano induzione", 32, "F", "6", "6", 32],
  ["Bagni ed esterni", 16, "A", "2,5", "2,5", 10], ["Climatizzazione / caldaia", 16, "A", "2,5", "2,5", 10],
  ["Ricarica auto (wallbox)", 32, "B", "6", "6", 32], ["Boiler / scaldabagno", 16, "A", "2,5", "2,5", 10],
  ["Esterni, cancello e irrigazione", 16, "A", "2,5", "2,5", 10],
];
// solo con la fornitura trifase: linee a 400 V, corrente per fase
const CIRC_PRONTI3 = [["Ricarica auto trifase (11 kW)", 16, "B", "4", "4", 16], ["Ricarica auto trifase (22 kW)", 32, "B", "6", "6", 32], ["Pompa di calore trifase", 16, "F", "4", "4", 10], ["Piano induzione trifase", 16, "F", "6", "6", 16]];
const SEZ_C = ["1,5", "2,5", "4", "6", "10"], IN_C = [6, 10, 13, 16, 20, 25, 32, 40];
function problemaCircuito(c) {
  const iz = izQ(c, c.sez_d), izr = izQ(c, c.sez_r);
  if (iz && +c.In_A > iz) return `Protezione da ${c.In_A} A troppo grande per il cavo da ${c.sez_d} mm² (porta ${iz} A)`;
  if (izr && +c.In_A > izr) return `Protezione da ${c.In_A} A troppo grande per i cavi da ${c.sez_r} mm² ai punti (portano ${izr} A)`;
  if (+c.Ib > +c.In_A) return `Il carico (${c.Ib} A) supera la protezione (${c.In_A} A): scatterebbe`;
  return "";
}
function circuiti() {
  const st = App.st;
  const uso = id => st.punti.filter(p => p.circuito === id).length;
  foglio(`<h3>Circuiti</h3>
    <p class="descr">Ogni circuito ha la sua protezione nel quadro. Se non li crei tu, «Calcola» crea quelli tipici (luci e prese zona giorno/notte, cucina, bagni, wallbox, boiler…). Tocca un circuito per cambiarlo.</p>
    ${Fornitura.tri() ? `<p class="descr">Hai la fornitura trifase: per wallbox, pompa di calore o piano a induzione a 400 V apri il circuito e scegli «Trifase». Per un motore scegli anche la potenza.</p>` : ""}
    <div class="riquadro">${st.circuiti.length ? st.circuiti.map((c, i) => { const pr = problemaCircuito(c); return `<button class="voce voce-bottone" data-i="${i}"><div class="testo">${esc(c.descrizione)}
      <small>${esc(c.id)} · ${c.tri && Fornitura.tri() ? (c.mot ? `motore ${num(c.mot.kw, 2)} kW · ` : "trifase · ") : ""}${num(c.In_A)} A tipo ${esc(c.tipo || "A")} · cavi ${esc(c.sez_d)}${c.sez_r !== c.sez_d ? "/" + esc(c.sez_r) : ""} mm² · ${uso(c.id)} punti</small>
      ${pr ? `<small style="color:var(--rosso)">⚠ ${esc(pr)}</small>` : ""}</div><span class="qta">›</span></button>`; }).join("")
      : `<div class="voce"><div class="testo"><small>Nessun circuito: li creo io al calcolo.</small></div></div>`}</div>
    <div class="azioni"><button class="bottone" id="ci-nuovo">＋ Nuovo circuito</button><button class="bottone primario" onclick="chiudiFoglio()">Fatto</button></div>`, {
    dopo: el => {
      el.querySelectorAll("[data-i]").forEach(b => b.onclick = () => modificaCircuito(+b.dataset.i));
      $("#ci-nuovo").onclick = () => modificaCircuito(-1);
    } });
}
function modificaCircuito(i) {
  const st = App.st, nuovo = i < 0;
  let k = 1; while (st.circuiti.some(c => c.id === `C${String(k).padStart(2, "0")}`)) k++;
  const c = nuovo ? { id: `C${String(k).padStart(2, "0")}`, descrizione: "", In_A: 16, tipo: "A", sez_d: "2,5", sez_r: "2,5", Ib: 10 } : copia(st.circuiti[i]);
  const sel = (id, vals, v, fmt = x => x) => `<select id="${id}">${vals.map(x => `<option value="${x}" ${String(x) === String(v) ? "selected" : ""}>${fmt(x)}</option>`).join("")}</select>`;
  const n = nuovo ? 0 : st.punti.filter(p => p.circuito === c.id).length, tri = Fornitura.tri(), base = Spagna.attiva() ? CIRC_PRONTI_ES : CIRC_PRONTI, pronti = tri ? [...base, ...CIRC_PRONTI3] : base;
  foglio(`<h3>${nuovo ? "Nuovo circuito" : esc(c.id)}</h3>
    ${nuovo ? `<p class="descr">Scegli un circuito pronto o scrivi il tuo:</p><div class="gruppo-scelte">${pronti.map((r, j) => `<button class="scelta" data-p="${j}">${esc(r[0])}</button>`).join("")}</div>` : ""}
    <div class="campo"><label>Nome</label><input type="text" id="ci-d" value="${esc(c.descrizione)}" placeholder="es. Prese garage"></div>
    ${tri ? `<p class="descr">Tipo di linea</p><div class="segmenti" id="ci-tri"><button data-v="">Monofase 230 V</button><button data-v="1">Trifase 400 V</button></div><p class="descr" style="font-size:13px" id="ci-tri-nota"></p>
    <div class="campo" id="ci-mot-c"><label>Motore</label>${sel("ci-mot", ["", ...Object.keys(MOTORI_A).map(Number).sort((a, b) => a - b)], (c.mot || {}).kw || "", x => x ? num(x, 2) + " kW" : "No")}</div>
    <div class="campo" id="ci-inv-c"><label>Ha un inverter (variatore)</label>${sel("ci-inv", ["", "1"], (c.mot || {}).inv ? "1" : "", x => x ? "Sì" : "No")}</div>
    <p class="descr" style="font-size:13px" id="ci-mot-nota"></p>` : ""}
    <div class="campo"><label>Protezione (A)</label>${sel("ci-in", IN_C, c.In_A, x => x + " A")}</div>
    <div class="campo"><label>Differenziale tipo</label>${sel("ci-t", ["A", "F", "AC", "B"], c.tipo || "A")}</div>
    <div class="campo"><label>Cavo dal quadro (mm²)</label>${sel("ci-sd", SEZ_C, c.sez_d)}</div>
    <div class="campo"><label>Cavo ai punti (mm²)</label>${sel("ci-sr", SEZ_C, c.sez_r)}</div>
    <div class="campo"><label>Carico previsto (A)</label><input id="ci-ib" type="number" inputmode="decimal" value="${num(c.Ib)}"></div>
    <p class="descr" id="ci-pr" style="color:var(--rosso)"></p>
    <p class="descr" style="font-size:13px">Tipo A per luci e prese, F per lavatrice, induzione, clima e pompe di calore, B per wallbox e fotovoltaico (o A con protezione 6 mA DC della wallbox).</p>
    <div class="azioni">${nuovo ? "" : `<button class="bottone pericolo" id="ci-del">🗑 Elimina${n ? ` (${n} punti)` : ""}</button>`}<button class="bottone primario" id="ci-ok">${nuovo ? "Aggiungi" : "Fatto"}</button></div>`, {
    dopo: el => {
      const leggi = () => {
        c.descrizione = $("#ci-d").value.trim(); c.In_A = +$("#ci-in").value; c.tipo = $("#ci-t").value;
        c.sez_d = $("#ci-sd").value; c.sez_r = $("#ci-sr").value; c.Ib = parseFloat(String($("#ci-ib").value).replace(",", ".")) || 0;
        $("#ci-pr").textContent = problemaCircuito(c) ? "⚠ " + problemaCircuito(c) : "";
      };
      const segnaLinea = () => {
        if (!tri) return;
        el.querySelectorAll("#ci-tri button").forEach(b => b.classList.toggle("attivo", !!b.dataset.v === !!c.tri));
        $("#ci-tri-nota").textContent = c.tri ? "Cinque fili: L1, L2, L3, neutro e terra. Correnti per ogni fase. Solo per apparecchi trifase: controlla la scheda." : "Tre fili: una fase, neutro e terra.";
        $("#ci-mot-c").style.display = c.tri ? "" : "none"; $("#ci-inv-c").style.display = c.mot ? "" : "none";
        $("#ci-mot-nota").textContent = c.mot ? `Salvamotore ${Officina.campo(Officina.taratura(c.Ib))} A. La corrente è quella tipica di un motore da ${num(c.mot.kw, 2)} kW: se la targa dice altro, scrivila in «Carico previsto».` : "";
      };
      el.querySelectorAll("#ci-tri button").forEach(b => b.onclick = () => {
        leggi(); Fornitura.linea(c, !!b.dataset.v); segnaLinea();
        $("#ci-in").value = c.In_A; $("#ci-ib").value = c.Ib; leggi();
      });
      for (const id of ["#ci-mot", "#ci-inv"]) if ($(id)) $(id).addEventListener("change", () => {
        leggi(); Officina.motore(c, +$("#ci-mot").value, !!$("#ci-inv").value); segnaLinea();
        for (const [k, v] of [["in", c.In_A], ["ib", c.Ib], ["t", c.tipo], ["sd", c.sez_d], ["sr", c.sez_r]]) $("#ci-" + k).value = v;
        leggi();
      });
      segnaLinea();
      el.querySelectorAll("select, input").forEach(x => x.onchange = leggi);
      leggi();
      el.querySelectorAll("[data-p]").forEach(b => b.onclick = () => {
        const r = pronti[+b.dataset.p], t3 = CIRC_PRONTI3.includes(r);
        delete c.mot; if (tri) { $("#ci-mot").value = ""; $("#ci-inv").value = ""; }
        if (t3) { c.tri = true; delete c.mono; } else { delete c.tri; delete c.mono; }
        segnaLinea();
        $("#ci-d").value = T(r[0]); $("#ci-in").value = r[1]; $("#ci-t").value = r[2]; $("#ci-sd").value = r[3]; $("#ci-sr").value = r[4]; $("#ci-ib").value = r[5];
        leggi();
      });
      $("#ci-ok").onclick = () => {
        leggi();
        if (!c.descrizione) return toast("Scrivi il nome del circuito");
        App.editor.cambia(() => { if (nuovo) st.circuiti.push(c); else st.circuiti[i] = c; if (tri && st.quadro && (st.quadro.comp || []).length) { Quadro.adegua(); Quadro.normalizza(); } });
        circuiti();
      };
      if ($("#ci-del")) $("#ci-del").onclick = () => {
        App.editor.cambia(() => { st.circuiti.splice(i, 1); st.punti.forEach(p => { if (p.circuito === c.id) p.circuito = ""; }); });
        circuiti();
      };
    } });
}


/* ===================== MOTORE: completa / calcola / esporta / importa ===================== */
async function datiMotore() {
  await salvaOra();
  const stato = JSON.stringify(Piani.puro(App.st));
  const piantina = {};   // piano → immagine
  for (const [n, b] of Object.entries({ 0: App.rec.piantina, ...(App.rec.piantine || {}) })) if (b && Piani.trova(App.st, +n)) piantina[n] = new Uint8Array(await b.arrayBuffer());
  return { stato, piantina, lingua: perMotore() };
}
function applica(nuovo, report) {
  const st = App.st;
  const boxFissi = new Map(st.punti.filter(p => p.box_fisso).map(p => [p.id, p.box]));
  const dorsFisse = new Map(st.dorsali.filter(d => d.fisso).map(d => [d.a, d.da]));
  const contFissi = new Set(st.punti.filter(p => p.cont_fisso).map(p => p.id));
  const messi = new Set(st.punti.map(p => p.id)), gia = new Set(st.circuiti.map(c => c.id)), classi = new Map(st.locali.map(r => [r.nome, r.classe]));
  App.editor.cambia(() => {
    for (const k of ["punti", "scatole", "dorsali", "circuiti", "locali"]) st[k] = nuovo[k];
    for (const r of st.locali) if (classi.get(r.nome) && !r.classe) r.classe = classi.get(r.nome);
    const nuovi = { circuiti: st.circuiti.filter(c => !gia.has(c.id)) };
    for (const [k] of GRUPPI_SEZ) for (const q of ["d", "r"]) { const v = st[k + (q === "d" ? "_d" : "")]; if (v) applicaSezioni(Object.assign(nuovi, { [k]: st[k], [k + "_d"]: st[k + "_d"] }), k, q); }
    for (const p of st.punti) if (boxFissi.has(p.id)) { p.box = boxFissi.get(p.id); p.box_fisso = true; }
    for (const p of st.punti) if (contFissi.has(p.id)) p.cont_fisso = true;
    for (const d of st.dorsali) if (dorsFisse.get(d.a) === d.da) d.fisso = true;
    if (Aperture.porte(st).length) for (const p of st.punti) if (p.tipo === "PU" && !messi.has(p.id) && Aperture.accantoAllaPorta(st, p) && report) {
      const i = report.findIndex(t => t.includes(` ${p.id} creato`)); if (i >= 0) report[i] = report[i].replace("spostalo vicino alla porta", "accanto alla porta");
    }
    Logica.ottimizza(st);
  });
}
/* prima del calcolo: scatole e dorsali migliori per la disposizione attuale */
function ottimizzaCollegamenti() {
  const prova = copia(App.editor.datiStato());
  if (Logica.ottimizza(prova)) App.editor.cambia(() => Logica.ottimizza(App.st));
}
async function completa(mostraReport) {
  try {
    attesa(true, "Aggiungo ciò che manca…", 10);
    ottimizzaCollegamenti();
    const r = await Motore.chiama("completa", await datiMotore());
    attesa(false);
    if (r.report.length) applica(r.stato, r.report);
    if (mostraReport) {
      foglio(r.report.length ? `<h3>✨ Fatto</h3><ul class="elenco-report">${r.report.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
        <p class="descr">Controlla e sposta quello che serve. Puoi annullare con ↶.</p><div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">OK</button></div>`
        : `<h3>Niente da completare</h3><p class="descr">Ogni punto ha già scatola, circuito e comando.</p><div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">OK</button></div>`);
    }
    return r.report;
  } catch (e) { attesa(false); errore(e); return null; }
}
function errore(e) {
  const m = String(e && e.message || e);
  if (e && e.name === "QuotaExceededError") return foglio(`<h3>Memoria piena</h3><p class="descr">Sul telefono non c'è più spazio per salvare. Libera spazio, oppure elimina i progetti che non servono dopo averne fatto il backup.</p>
    <div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">OK</button></div>`);
  if (/download non riuscito|failed to fetch|networkerror|load failed/i.test(m)) {
    if (typeof StatoApp !== "undefined") StatoApp.erroreRete();
    return foglio(`<h3>Serve internet</h3><p class="descr">La prima volta l'app scarica il motore di calcolo (circa 18 MB). Collegati al Wi-Fi o ai dati e riprova:
      dopo funziona anche senza rete.</p><div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">OK</button></div>`);
  }
  if (typeof Segnala !== "undefined") Segnala.annota(m);
  // dal motore arriva tutto il percorso dell'errore Python: chi usa l'app legge solo il messaggio, il resto è a richiesta
  const ultima = m.trim().split("\n").pop(), nostro = /^ValueError: (.+)/.exec(ultima), tecnico = /Traceback/.test(m);
  const testo = nostro ? nostro[1] : tecnico ? "C'è stato un errore nel motore di calcolo. Il progetto è al sicuro: riprova, e se succede ancora segnalacelo con il pulsante qui sotto." : m;
  foglio(`<h3>Qualcosa non è andato</h3><div class="avviso errore">${esc(testo)}</div>
    ${tecnico && !nostro ? `<details><summary>Dettaglio tecnico</summary><pre class="log">${esc(m)}</pre></details>` : ""}
    <div class="azioni">${nostro ? "" : `<button class="bottone" onclick="Segnala.apri()">💬 Segnala</button>`}<button class="bottone primario" onclick="chiudiFoglio()">OK</button></div>`);
}
/* impronta di quello che entra nel calcolo: se cambia, i risultati salvati sono vecchi */
function firma(st) {
  const { quadro, tubi_num, nome, livello_cei, cei, sanitari, paese, aperture, ...d } = Piani.puro(st);
  if ((aperture || []).length && Piani.lista(st).some(p => !(st._imgs || {})[p.n])) d.aperture = aperture;   // senza piantina le disegnano le tavole
  const t = JSON.stringify(d); let h = 5381;
  for (let i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0;
  return h.toString(36) + t.length;
}
$("#e-calcola").onclick = async () => {
  if (App.editor.collega) App.editor.fineCollega();
  chiudiFoglio(); nascondiMossa(); App.editor.seleziona(null);
  const st = App.st;
  if (!st.punti.some(p => categoria(p.tipo) !== "S")) return toast("Metti almeno una luce o una presa");
  if (!st.locali.length && !(await conferma("Nessuna stanza", "Senza stanze il calcolo funziona, ma i nomi e le verifiche per stanza mancano. Calcolo lo stesso?", "Calcola"))) return;
  const report = await completa(false);
  if (report === null) return;
  try {
    attesa(true, "Calcolo tubi, cavi e materiali…", 50);
    const r = await Motore.chiama("calcola", await datiMotore());
    attesa(true, "Preparo i risultati…", 95);
    const file = {};
    for (const [n, b] of Object.entries(r.dati || {})) file[n] = new Blob([b], { type: n.endsWith(".png") ? "image/png" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    App.ris = { id: App.rec.id, data: Date.now(), ok: r.ok, log: r.log, fogli: r.fogli, file, report, spesa: (App.ris && App.ris.spesa) || {}, cantiere: r.cantiere || null, lingua: Lingua.att, paese: Paese.codice() };
    if (r.cantiere && r.cantiere.tubi_num) {   // numeri dei tubi stabili tra un calcolo e l'altro (non serve annullarli)
      App.st.tubi_num = r.cantiere.tubi_num;
      await salvaOra();
    }
    App.ris.firma = firma(App.st);
    await Archivio.salvaRisultati(App.ris);
    const prima = Object.keys(file).filter(n => n.startsWith("Tavola_1_")).sort((a, b) => a.length - b.length)[0];
    if (prima) { App.rec.anteprima = await miniatura(file[prima]); await salvaRec(); }
    attesa(false);
    mostraRisultati();
    if (typeof Guida !== "undefined") Guida.calcolato();
  } catch (e) { attesa(false); errore(e); }
};
async function miniatura(blob) {
  const img = await caricaImmagine(blob);
  const c = document.createElement("canvas"), k = 160 / Math.max(img.width, img.height);
  c.width = img.width * k; c.height = img.height * k;
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise(ok => c.toBlob(ok, "image/jpeg", 0.8));
}
async function esporta() {
  try {
    attesa(true, "Preparo il file…", 20);
    const r = await Motore.chiama("esporta", await datiMotore());
    attesa(false);
    await condividi(new Blob([r.zip], { type: "application/zip" }), nomeFile(App.rec.nome) + ".zip", App.rec.nome);
    toast("Per riaprirlo: ⇩ Importa un progetto");
  } catch (e) { attesa(false); errore(e); }
}
/* la casa di esempio nella lingua di chi la apre */
function traduciStato(st) {
  const loc = n => (st.locali.find(r => r.nome === n) || {}).nuovo || T(n);
  for (const r of st.locali) { r.classe = r.classe || Dotazioni.classe(r); r.nuovo = T(r.nome); }
  st.nome = T(st.nome);
  const ids = Object.fromEntries(st.scatole.map(b => { const [, pre, n] = /^(S[DS]-)(.+)$/.exec(b.id) || []; return [b.id, n ? pre + T(n).normalize("NFD").replace(/\W/g, "") : b.id]; }));
  for (const b of st.scatole) b.id = ids[b.id];
  for (const p of st.punti) p.box = ids[p.box] || p.box;
  for (const d of st.dorsali) { d.da = ids[d.da] || d.da; d.a = ids[d.a] || d.a; }
  for (const p of st.punti) { p.descrizione = T(p.descrizione); p.locale = loc(p.locale); }
  for (const x of [...st.scatole, ...st.circuiti]) x.descrizione = T(x.descrizione);
  for (const r of st.locali) { r.nome = r.nuovo; delete r.nuovo; if (Lingua.att === "it") delete r.classe; }
}
async function importaDati(dati, nomeDef, auto = false, esempio = false) {
  const id = uid();
  attesa(true, "Apro il progetto…", 10);
  try {
    const r = await Motore.chiama("importa", { dati, id });
    const st = r.stato;
    st.id = id; st.nome = st.nome || nomeDef; if (!PAESI[st.paese]) st.paese = "IT";   // i file di prima sono tutti italiani
    if (esempio) { Paese.cambia(st, Paese.predefinito()); traduciStato(st); if (Spagna.attiva(st)) { st.circuiti = []; for (const p of st.punti) p.circuito = ""; } }   // i circuiti del REBT li propone «Calcola»
    st.collegamenti_auto = auto;   // un progetto fatto sul PC tiene scatole e dorsali come sono (attivabili in ⚙)
    st.larg = st.larg || 12; st.alt = st.alt || 9;
    const { 0: piantina = null, ...piantine } = Object.fromEntries(Object.entries(r.piantineDati).map(([n, b]) => [n, new Blob([b], { type: "image/jpeg" })]));
    await Archivio.salva({ id, nome: st.nome, aggiornato: Date.now(), stato: st, piantina, ...(Object.keys(piantine).length ? { piantine } : {}) });
    attesa(false);
    await apri(id);
  } catch (e) { attesa(false); errore(e); }
}
$("#b-importa").onclick = () => $("#file-importa").click();
$("#file-importa").onchange = async e => {
  const f = e.target.files[0]; e.target.value = "";
  if (f) importaDati(new Uint8Array(await f.arrayBuffer()), f.name.replace(/\.(zip|db)$/i, ""));
};
$("#b-esempio").onclick = async () => {
  const r = await fetch("esempio.zip");
  importaDati(new Uint8Array(await r.arrayBuffer()), "Casa di esempio", true, true);
};

/* ===================== RISULTATI ===================== */
const SCHEDE = [["riep", "Riepilogo"], ["tav", "Tavole"], ["spesa", "Lista della spesa"], ["com", "Comandi"], ["ver", "Verifiche"], ["circ", "Circuiti"]];
/* in Semplice restano fuori comandi e circuiti; all'estero anche i circuiti, che dipendono da regole locali */
const schede = () => SCHEDE.filter(([k]) => !(["com", "circ"].includes(k) && !Modo.pro()) && !(k === "circ" && !Paese.verificato()));
let schedaAttiva = "riep";
function mostraRisultati(resta = false) {
  if (!App.ris) return;
  $("#r-nome").textContent = App.rec.nome;
  mostra("risultati");
  if (!schede().some(([k]) => k === schedaAttiva)) schedaAttiva = "riep";
  $("#r-schede").innerHTML = schede().map(([k, t]) => `<button data-k="${k}" class="${k === schedaAttiva ? "attivo" : ""}">${t}</button>`).join("");
  $("#r-schede").querySelectorAll("button").forEach(b => b.onclick = () => { schedaAttiva = b.dataset.k; mostraRisultati(); });
  const f = App.ris.fogli || {};
  const el = $("#r-contenuto");
  const y = resta ? el.scrollTop : 0;
  if (!App.ris.ok) { el.innerHTML = `<div class="avviso errore">Il calcolo non è riuscito.</div><pre class="log">${esc(App.ris.log)}</pre>`; return; }
  el.innerHTML = ({ riep: riepilogo, tav: tavole, spesa: spesa, com: comandi, ver: verifiche, circ: circuitiRis })[schedaAttiva](f);
  if (App.ris.firma && App.ris.firma !== firma(App.st)) {
    el.insertAdjacentHTML("afterbegin", `<div class="avviso vecchi"><span>Hai cambiato il disegno: tubi, cavi e tavole sono del calcolo di prima.</span><button class="bottone primario piccolo" data-azione="ricalcola">Ricalcola</button></div>`);
  }
  else if ((App.ris.lingua || "it") !== Lingua.att || (App.ris.paese || "IT") !== Paese.codice()) {
    el.insertAdjacentHTML("afterbegin", `<div class="avviso vecchi"><span>Excel, tavole ed etichette sono ancora nella lingua o per il Paese di prima.</span><button class="bottone primario piccolo" data-azione="ricalcola">Ricalcola</button></div>`);
  }
  if (schedaAttiva === "spesa") { attivaCerca(el, "label.voce", ".riquadro"); Spesa.lega(el, f); }
  if (schedaAttiva === "ver" && Paese.verificato()) Norme.lega(el);
  el.querySelectorAll("[data-vai]").forEach(b => b.onclick = () => { schedaAttiva = b.dataset.vai; mostraRisultati(); });
  el.querySelectorAll("[data-circ]").forEach(b => b.onclick = () => { const i = App.st.circuiti.findIndex(c => c.id === b.dataset.circ); if (i < 0) return toast("Questo circuito non c'è più: rifai Calcola"); vaiEditor(); modificaCircuito(i); });
  if (schedaAttiva === "com") attivaCerca(el, ".riquadro .voce");
  el.querySelectorAll("[data-img]").forEach(i => i.onclick = () => visore(i.src));
  el.querySelectorAll("input[data-spesa]").forEach(c => c.onchange = async () => {
    App.ris.spesa[c.dataset.spesa] = c.checked; c.closest(".voce").classList.toggle("fatta", c.checked);
    await Archivio.salvaRisultati(App.ris);
  });
  el.querySelectorAll("[data-azione]").forEach(b => b.onclick = () => azioneRisultati(b.dataset.azione));
  el.scrollTop = y;
}
$("#r-indietro").onclick = () => mostra("editor");
$("#r-condividi").onclick = () => azioneRisultati("excel");
function azioneRisultati(a) {
  const xl = App.ris.file["Computo_Impianto_PT_v2.xlsx"];
  if (a === "excel" && xl) condividi(xl, nomeFile(App.rec.nome) + `_${nomeFile(T("computo"))}.xlsx`, App.rec.nome);
  if (a === "zip") esporta();
  if (a === "editor") mostra("editor");
  if (a === "quadro") apriQuadro();
  if (a === "manca") Mancanti.mostra();
  if (a === "cantiere") apriCantiere();
  if (a === "tubi" || a === "cavi") { Cantiere.scheda = a; apriCantiere(); }
  if (a === "ricalcola") { mostra("editor"); $("#e-calcola").click(); }
}
function sezione(rows, inizio, fine) {   // righe tra l'intestazione che inizia con «inizio» e la prima riga che soddisfa «fine»
  const i = rows.findIndex(r => r && r[0] === inizio);
  if (i < 0) return [];
  const out = [];
  for (const r of rows.slice(i + 1)) { if (!r || !r.length || fine(r)) break; out.push(r); }
  return out;
}
function dati(f) {
  const R = f["Riepilogo"] || [];
  const tubi = sezione(R, "Uso", r => r[0] === "TOTALE");
  const cavi = sezione(R, "CAVI", r => r[3] == null);   // colonne: -, tipo, -, metri, matasse
  const scatole = sezione(R, "SCATOLE", () => false).filter(r => r[1] != null && r[3] != null);
  const ver = sezione(f["Standard e verifiche"] || [], "Esito", r => !["OK", "NO", "ATTENZIONE"].includes(r[0]));
  const circ = (f["Circuiti e cadute"] || []).filter(r => r && /^C\d/.test(r[0] || ""));
  const serie = sezione(f["Serie civile"] || [], "Gruppo", () => false).filter(r => r[0] && r[1]);
  const quadro = f["Quadro QPT"] || [];
  const moduli = quadro.find(r => r && r[0] === "TOTALE moduli");
  const scelta = quadro.find(r => r && String(r[0] || "").startsWith("Con riserva"));
  return { tubi, cavi, scatole, ver, circ, serie, quadro, moduli, scelta };
}
function riepilogo(f) {
  const d = dati(f);
  const mCavi = d.cavi.reduce((s, r) => s + (+r[3] || 0), 0), mTubi = d.tubi.reduce((s, r) => s + (+r[3] || 0), 0);
  const it = Paese.verificato(), prob = it ? Norme.tutte(f) : [], no = prob.filter(v => v.esito === "NO").length, dav = prob.filter(v => v.esito === "VERIFICA").length, att = prob.length - no - dav;
  const euroTot = Spesa.totale(f), manca = it ? Mancanti.elenco(App.st).length : 0, q = Quadro.attuale(), t = Quadro.taglia(q), occ = Quadro.moduli(q) - Quadro.libere(q);
  const nDisp = d.serie.filter(r => ["INT1", "DEV1", "INV1", "PLS1", "CMT1", "PLS_L", "PLS_L2", "PLS_T"].includes(r[1])).reduce((s, r) => s + (+r[4] || 0), 0);
  const rep = App.ris.report || [];
  const card = (attr, n, l, cls = "") => `<button class="cartellino ${cls}" ${attr}><div class="num">${n}</div><div class="lab">${l} ›</div></button>`;
  return `${it ? "" : Paese.avviso()}<div class="cartellini">
      ${!it ? "" : card(`data-vai="ver"`, [no && `${no} ✖`, att && `${att} ⚠`, dav && `${dav} ?`].filter(Boolean).join(" · ") || "✔", no || att ? "da sistemare o controllare: tocca" : dav ? "da verificare: tocca" : "verifiche a posto", "largo " + (no ? "no" : att || dav ? "att" : "ok"))}
      ${it ? card(`data-vai="circ"`, d.circ.length, "circuiti", "solo-pro") : ""}
      ${card(`data-vai="com"`, num(nDisp), App.st.sistema === "stella" ? "pulsanti verso il quadro" : "interruttori e deviatori", "solo-pro")}
      ${card(`data-azione="tubi"`, `${num(mTubi)} m`, "di tubi corrugati")}
      ${card(`data-azione="cavi"`, `${num(mCavi)} m`, "di cavi")}
      ${card(`data-vai="spesa"`, Paese.italia() || euroTot ? euro(euroTot, 0) : "🛒", Paese.italia() ? "materiali (stima)" : "lista dei materiali")}
      ${card(`data-azione="quadro"`, `${occ}/${t}`, "moduli nel quadro", "solo-it")}
    </div>
    ${manca ? `<div class="avviso"><b>Mancano prese, luci o altri punti</b><br>Posso metterli io fino al minimo della norma, poi li sposti.<div class="av-azioni"><button class="bottone primario piccolo" data-azione="manca">➕ Aggiungi ciò che manca</button></div></div>` : ""}
    ${rep.length ? `<div class="riquadro"><h4>✨ Aggiunto in automatico</h4>${rep.map(x => `<div class="voce"><div class="testo">${esc(x)}</div></div>`).join("")}</div>` : ""}
    <div class="riga-bottoni"><button class="bottone primario solo-it" data-azione="quadro">⚡ Quadro elettrico</button><button class="bottone primario" data-azione="cantiere">🚧 Cantiere</button></div>
    <div class="riga-bottoni"><button class="bottone" data-azione="excel">⇪ Excel completo</button><button class="bottone solo-pro" data-azione="zip">⇪ Esporta il progetto</button></div>
    <p class="nota">Calcolato il ${new Date(App.ris.data).toLocaleString(Lingua.loc())}. Valori indicativi: l'impianto va verificato e dichiarato da un'impresa abilitata.</p>`;
}
function tavole() {
  const fl = App.ris.file, url = n => fl[n] ? URL.createObjectURL(fl[n]) : null;
  const t = [["Tavola_1_Energia_v2.png", "Energia: tubi, scatole e collegamenti di luci, prese e comandi"],
    ["Tavola_2_Segnali_v2.png", "Segnali: rete, TV, citofono, allarme"]];
  if (App.st.punti.some(p => p.tipo === "LED")) t.push(["Tavola_3_Velette_LED_v2.png", "Strisce LED"]);
  const figura = (n, d) => (fl[n] ? `<img class="tavola" data-img src="${url(n)}" alt="${esc(d)}"><div class="didascalia">${esc(d)} · tocca per ingrandire</div>` : "");
  const di = p => t.map(([n, d]) => figura(p.n ? n.replace(".png", `_P${p.n}.png`) : n, d)).join("");   // una serie per piano
  return Piani.piu(App.st) ? [...App.st.piani].reverse().map(p => `<h4 class="titolo-piano" data-originale>${esc(p.nome)}</h4>${di(p)}`).join("") : di(Piani.lista(App.st)[0]);
}
const COLORI = { marrone: "#8B4513", blu: "#1E64DC", "giallo-verde": "linear-gradient(90deg,#E5D000 50%,#3AA53A 50%)", nero: "#1A1A1A", grigio: "#8C8C8C" };
function spesa(f) { return Spesa.html(f); }
function comandi(f) {
  const rows = (f["Comandi"] || []).slice(1).filter(r => r && r.length > 2 && r[0]);
  if (!rows.length) return `<div class="avviso">${App.st.sistema === "stella" ? "Nessun comando: metti luci, tapparelle e pulsanti, poi premi Calcola." : "Nessun comando: metti gli interruttori e collega le luci."}</div>`;
  if (App.st.sistema === "stella") return `<p class="descr">Per ogni luce o tapparella: il percorso fino al quadro, l'uscita del modulo e il pulsante che la comanda. Ogni modulo prende fase e neutro dal circuito che comanda.</p>${campoCerca("Cerca luce, tapparella, pulsante…")}
    <div class="riquadro">${[...rows].sort((a, b) => (b[1] === "tapparella") - (a[1] === "tapparella")).map(r => `<div class="voce"><div class="testo"><b>${esc(r[0])}</b> <span class="etichetta-dispositivo">${esc(r[1])} · ${esc(r[2])}</span>
      <small><b>Percorso:</b> ${esc(r[3])}</small><small><b>Al modulo:</b> ${esc(r[5])}</small><small><b>Pulsante:</b> ${esc(r[4])}</small>${r[6] ? `<small>⚠ ${esc(r[6])}</small>` : ""}</div></div>`).join("")}</div>`;
  return `<p class="descr">Per ogni luce o tapparella: chi la comanda, con quale dispositivo e dove si collegano i fili.</p>${campoCerca("Cerca luce, interruttore, scatola…")}
    <div class="riquadro">${rows.map(r => `<div class="voce"><div class="testo"><b>${esc(r[0])}</b> <span class="etichetta-dispositivo">${esc(r[1])}</span>
      <small>Comandi: ${esc(r[4])}</small><small>Dispositivi: ${esc(r[5])}</small><small>Collegamenti nella scatola ${esc(r[3])}${r[6] ? " · " + esc(r[6]) : ""}</small></div></div>`).join("")}</div>`;
}
function verifiche(f) { return Paese.verificato() ? Norme.pagina(f) : Paese.pagina(); }
function circuitiRis(f) {
  const d = dati(f), lim = Paese.dvMax(), dv = Math.min(App.st.dv_max || lim, lim);
  return `<p class="descr">Caduta di tensione massima: ${num(dv, 1)} %${dv < lim ? ` (scelta da te, la norma ne ammette ${lim})` : ""}. Tocca un circuito per cambiare protezione o sezione.</p><div class="riquadro">${d.circ.map(r => `<button class="voce voce-bottone" data-circ="${esc(r[0])}">
    <span class="esito ${r[12] === "OK" ? "OK" : "NO"}">${num(r[11], 1)}%</span>
    <div class="testo"><b>${esc(r[0])}</b> ${esc(r[1])}<small>protezione ${num(r[2])} A · dorsale ${esc(r[4])} mm² · linee ${esc(r[5])} mm² · punto più lontano ${esc(r[6])}</small></div><span class="qta">›</span></button>`).join("")}</div>`;
}

/* ---------- visore immagini con zoom ---------- */
function visore(src) {
  const v = $("#visore"), img = $("#visore-img"), area = $("#visore-area");
  v.classList.remove("nascosto"); Indietro.copri();
  let k = 1, x = 0, y = 0;
  const pt = new Map(); let g = null;
  const applica = () => img.style.transform = `translate(${x}px,${y}px) scale(${k})`;
  img.onload = () => { k = Math.min(area.clientWidth / img.naturalWidth, area.clientHeight / img.naturalHeight); x = (area.clientWidth - img.naturalWidth * k) / 2; y = (area.clientHeight - img.naturalHeight * k) / 2; applica(); };
  img.src = src;
  area.onpointerdown = e => { area.setPointerCapture(e.pointerId); pt.set(e.pointerId, [e.clientX, e.clientY]); g = null; };
  area.onpointermove = e => {
    if (!pt.has(e.pointerId)) return;
    const prima = [...pt.values()].map(p => [...p]);
    pt.set(e.pointerId, [e.clientX, e.clientY]);
    const ora = [...pt.values()];
    if (ora.length === 1) { x += ora[0][0] - prima[0][0]; y += ora[0][1] - prima[0][1]; }
    else if (ora.length >= 2) {
      const d0 = Math.hypot(prima[0][0] - prima[1][0], prima[0][1] - prima[1][1]), d1 = Math.hypot(ora[0][0] - ora[1][0], ora[0][1] - ora[1][1]);
      const cx = (ora[0][0] + ora[1][0]) / 2, cy = (ora[0][1] + ora[1][1]) / 2, f = d1 / (d0 || d1);
      x = cx - (cx - x) * f; y = cy - (cy - y) * f; k *= f;
    }
    applica();
  };
  area.onpointerup = area.onpointercancel = e => pt.delete(e.pointerId);
  area.onwheel = e => { e.preventDefault(); const f = e.deltaY < 0 ? 1.2 : 1 / 1.2; x = e.clientX - (e.clientX - x) * f; y = e.clientY - (e.clientY - y) * f; k *= f; applica(); };
}
$("#visore-chiudi").onclick = () => $("#visore").classList.add("nascosto");

/* iPhone: chiusa la tastiera la pagina può restare spostata in su e i tocchi cadono più in basso del disegno: si rimette a posto */
document.addEventListener("focusout", () => setTimeout(() => {
  if (/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName)) return;
  window.scrollTo(0, 0); document.documentElement.scrollTop = document.body.scrollTop = 0;
}, 60));

/* ===================== avvio ===================== */
if ("serviceWorker" in navigator && location.protocol !== "file:") navigator.serviceWorker.register("sw.js").catch(() => {});
document.addEventListener("visibilitychange", () => { if (document.hidden) salvaChiusura(); });
addEventListener("pagehide", salvaChiusura);
recuperaBozza().then(home);
// il motore si prepara in sottofondo (avviaMotore in aiuto.js), così il primo «Calcola» è più veloce
