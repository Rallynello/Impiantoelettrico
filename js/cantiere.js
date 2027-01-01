/* Modalità cantiere: corrugati numerati (T001…) sulla mappa e in elenco, cavi dentro ogni tubo con colore e sezione,
   avanzamento (tubo posato / cavi tirati) salvato sul telefono, etichette e codici da stampare e attaccare. */

const RUOLO_BREVE = {
  "fase": ["fase", "F"], "fase L1": ["fase L1", "L1"], "fase L2": ["fase L2", "L2"], "fase L3": ["fase L3", "L3"], "neutro": ["neutro", "N"], "protezione PE": ["terra PE", "PE"], "fase circuito tapparelle": ["fase tapparelle", "FT"],
  "ritorno luce/carico (uscita Shelly)": ["ritorno luce", "RL"], "ritorno pulsante/sensore (ingresso Shelly)": ["ritorno pulsante", "RP"],
  "salita motore": ["salita motore", "SU"], "discesa motore": ["discesa motore", "GIU"],
  "commutazione deviatori/invertitori": ["commutazione deviatori", "RD"], "ritorno lampada (dal comando)": ["ritorno lampada", "RL"],
  "ritorno pulsante (al relè/centralina)": ["ritorno pulsante", "RP"], "salita motore (dal comando)": ["salita motore", "SU"],
  "discesa motore (dal comando)": ["discesa motore", "GIU"],
};
const COL_CAVO = { marrone: "#8B4513", blu: "#1E64DC", "giallo-verde": "linear-gradient(90deg,#E5D000 50%,#3AA53A 50%)", nero: "#1A1A1A", grigio: "#8C8C8C" };
const STATI = [["dafare", "Da fare", "#D93A3A"], ["posato", "Tubo posato", "#F2A516"], ["fatto", "Cavi tirati", "#2E9E57"]];
const STATO_COL = Object.fromEntries(STATI.map(s => [s[0], s[2]]));
const sezMm = cavo => /^FS17 /.test(cavo) ? cavo.slice(5) + " mm²" : cavo;
const codiceCavo = (r) => {
  const b = RUOLO_BREVE[r.ruolo];
  if (!b) return r.cavo;    // segnali: tipo di cavo
  return /^C\d/.test(r.circ) ? `${r.circ}-${b[1]}` : b[1];   // la terra è comune a tutti i circuiti
};

const Cantiere = {
  vista: null, scheda: "mappa", colori: "tubo", fase: "tutte", cerca: "",
  dati() { return App.ris && App.ris.ok && App.ris.cantiere; },
  stato(t) { const s = (App.rec.cantiere || {})[t.key]; return s ? s.s : "dafare"; },
  async imposta(t, s) {
    App.rec.cantiere = App.rec.cantiere || {};
    if (s === "dafare") delete App.rec.cantiere[t.key];
    else App.rec.cantiere[t.key] = { s, data: Date.now() };
    await salvaRec();
  },
  tubo(key) { return (this.dati() || { tubi: [] }).tubi.find(t => t.key === key); },
  hex(t) { const d = this.dati(), c = String((d && d.colori[t.col]) || ""); return /^#[0-9a-f]{3,8}$/i.test(c) ? c : "#888"; }   /* può arrivare da un backup altrui */,
};

async function apriCantiere() {
  if (App.editor && App.editor.collega) App.editor.fineCollega();
  if (!Cantiere.dati()) {
    if (await conferma("Prima il calcolo", "Per il cantiere servono i tubi e i cavi calcolati. Calcolo adesso?", "Calcola")) $("#e-calcola").click();
    return;
  }
  mostra("cantiere");
  $("#c-nome").textContent = App.rec.nome;
  if (!Cantiere.vista) {
    Cantiere.vista = new VistaCantiere($("#c-tela"));
  }
  schedaCantiere(Cantiere.scheda);
}
$("#c-indietro").onclick = () => mostra(App.ris ? "risultati" : "editor");

function progressoCantiere() {
  const d = Cantiere.dati(), n = d.tubi.length;
  const pos = d.tubi.filter(t => Cantiere.stato(t) !== "dafare").length, fat = d.tubi.filter(t => Cantiere.stato(t) === "fatto").length;
  $("#c-progresso").innerHTML = `<div class="prog-testo"><span>Tubi posati <b>${pos}/${n}</b></span><span>Cavi tirati <b>${fat}/${n}</b></span></div>
    <div class="prog-barra"><div style="width:${n ? pos / n * 100 : 0}%;background:${STATO_COL.posato}"></div></div>
    <div class="prog-barra"><div style="width:${n ? fat / n * 100 : 0}%;background:${STATO_COL.fatto}"></div></div>`;
}

function schedaCantiere(k, resta = false) {   // resta: dopo una scelta nell'elenco si rimane alla stessa altezza
  if (k === "collaudo" && !Paese.verificato()) k = "mappa";
  Cantiere.scheda = k;
  document.querySelectorAll("#c-schede button").forEach(b => b.classList.toggle("attivo", b.dataset.k === k));
  $("#c-mappa").classList.toggle("nascosto", k !== "mappa");
  $("#c-contenuto").classList.toggle("nascosto", k === "mappa");
  progressoCantiere();
  if (k === "mappa") {
    const v = Cantiere.vista;
    v.senzaDorsali = true;
    v.strumento = "vista";
    filtriMappa();            // prima i filtri e la legenda, così la mappa si adatta allo spazio che resta
    v.carica(App.st);
    return;
  }
  const el = $("#c-contenuto");
  const y = resta ? el.scrollTop : 0;
  el.innerHTML = ({ tubi: elencoTubi, cavi: elencoCavi, etichette: paginaEtichette, collaudo: paginaCollaudo })[k]();
  el.scrollTop = y;
  if (k === "collaudo") return legaCollaudo(el);
  if (k === "cavi") attivaCerca(el, ".riquadro .voce", ".riquadro");
  el.querySelectorAll("[data-tubo]").forEach(b => b.onclick = e => {
    if (e.target.closest("[data-stato]")) return;
    dettaglioTubo(b.dataset.tubo);
  });
  el.querySelectorAll("[data-stato]").forEach(b => b.onclick = async () => {
    const t = Cantiere.tubo(b.dataset.stato), s = Cantiere.stato(t);
    await Cantiere.imposta(t, s === "dafare" ? "posato" : s === "posato" ? "fatto" : "dafare");
    schedaCantiere(Cantiere.scheda, true);
  });
  const c = $("#c-cerca");
  if (c) c.oninput = () => { Cantiere.cerca = c.value; const pos = c.selectionStart; schedaCantiere("tubi"); const n = $("#c-cerca"); n.focus(); n.setSelectionRange(pos, pos); };
  el.querySelectorAll("[data-et]").forEach(b => b.onclick = () => stampaEtichette(b.dataset.et, b.dataset.solo === "1"));
}
document.querySelectorAll("#c-schede button").forEach(b => b.onclick = () => schedaCantiere(b.dataset.k));

/* ---------- mappa ---------- */
function filtriMappa() {
  const d = Cantiere.dati();
  const seg = (id, val, voci) => `<div class="segmenti piccoli" id="${id}">${voci.map(([v, t]) => `<button data-v="${esc(v)}" class="${v === val ? "attivo" : ""}">${esc(t)}</button>`).join("")}</div>`;
  $("#c-filtri").innerHTML = (Piani.piu(App.st) ? `<div class="segmenti piccoli" id="c-piani">${Piani.scelte(App.st)}</div>` : "") + seg("c-col", Cantiere.colori, [["tubo", "Colore tubi"], ["stato", "Avanzamento"]]) +
    seg("c-fase", Cantiere.fase, [["tutte", "Tutto"], ...d.fasi.map(([k, t]) => [k, t.split(" · ")[0] + " · " + t.split(" · ")[1].split(":")[0]])]);
  $("#c-filtri").querySelectorAll("#c-piani button").forEach(b => b.onclick = () => { Piani.imposta(App.st, +b.dataset.piano); Cantiere.vista.tuboSel = null; filtriMappa(); Cantiere.vista.adatta(); Piani.barra(); });
  $("#c-filtri").querySelectorAll("#c-col button").forEach(b => b.onclick = () => { Cantiere.colori = b.dataset.v; filtriMappa(); });
  $("#c-filtri").querySelectorAll("#c-fase button").forEach(b => b.onclick = () => { Cantiere.fase = b.dataset.v; filtriMappa(); });
  const leg = Cantiere.colori === "stato" ? STATI.map(([, t, c]) => [c, t])
    : [...new Set(d.tubi.map(t => t.col))].map(c => [d.colori[c] || "#888", `${c}: ${(d.usi[c] || "").split(":")[0]}`]);
  $("#c-legenda").innerHTML = leg.map(([c, t]) => `<span><i style="background:${esc(c)}"></i>${esc(t)}</span>`).join("");
  Cantiere.vista.disegna();
}

class VistaCantiere extends Editor {
  constructor(canvas) {
    super(canvas, { cambiato() {}, seleziona() {}, stanzaDisegnata() {}, puntoAggiunto() {}, suggerisci() {}, collegamento() {}, avviso() {} });
    this.tuboSel = null;
  }
  tubiVisibili() {
    const d = Cantiere.dati();
    const tt = d ? d.tubi.filter(t => t.path && (Cantiere.fase === "tutte" || t.fase === Cantiere.fase)) : [];
    return Piani.piu(this.st) ? tt.flatMap(t => Piani.pezzi(t.path, Piani.att(this.st)).map(path => ({ ...t, path }))) : tt;   // un tubo che sale si vede su tutti e due i piani
  }
  disegnaSotto(cx, k) {
    const tubi = this.tubiVisibili();
    const larg = Math.max(4, 5 / k);
    // tubi che passano sullo stesso tratto (anche solo in parte): affiancati, ognuno nella sua corsia
    const linee = corsie(tubi, larg * 1.7);
    this._geo = tubi.map((t, i) => [t, linee[i]]);
    const scelto = this.tuboSel && this._geo.find(([t]) => t.key === this.tuboSel);
    const ordine = scelto ? [...this._geo.filter(g => g !== scelto), scelto] : this._geo;   // il tubo scelto sopra gli altri
    for (const [t, pts] of ordine) {
      {
        const col = Cantiere.colori === "stato" ? STATO_COL[Cantiere.stato(t)] : Cantiere.hex(t);
        const sel = this.tuboSel === t.key;
        cx.globalAlpha = scelto && !sel ? 0.3 : 1;   // con un tubo scelto gli altri si attenuano
        cx.lineCap = "round"; cx.lineJoin = "round";
        cx.strokeStyle = sel ? Tema.d.scelta : Tema.d.tubo; cx.lineWidth = larg + (sel ? 8 / k : 3 / k);
        cx.beginPath(); pts.forEach(([x, y], j) => j ? cx.lineTo(x, y) : cx.moveTo(x, y)); cx.stroke();
        cx.strokeStyle = col; cx.lineWidth = larg;
        if (Cantiere.colori === "tubo" && Cantiere.stato(t) === "dafare") cx.setLineDash([]);
        cx.beginPath(); pts.forEach(([x, y], j) => j ? cx.lineTo(x, y) : cx.moveTo(x, y)); cx.stroke();
        if (Cantiere.colori === "tubo" && Cantiere.stato(t) !== "dafare") {   // tubo già fatto: segno verde sopra
          cx.strokeStyle = STATO_COL[Cantiere.stato(t)]; cx.lineWidth = larg / 3; cx.setLineDash([6 / k, 6 / k]);
          cx.beginPath(); pts.forEach(([x, y], j) => j ? cx.lineTo(x, y) : cx.moveTo(x, y)); cx.stroke(); cx.setLineDash([]);
        }
      }
    }
    cx.globalAlpha = 1;
  }
  dimSimbolo() { return Math.max(7, Math.min(16, 17 * this.k)); }   // qui contano i tubi: icone un po' più piccole che nell'editor
  sogliaSigle() { return 0.9; }
  disegnaNomi() { this.disegnaNumeri(); super.disegnaNomi(); }   // prima i numeri dei tubi, poi i nomi delle stanze dove resta posto
  disegna() {
    super.disegna();
    $("#c-nota").classList.toggle("nascosto", !this.nascosti);
  }
  /* numeri dei tubi: lungo il tubo, dove non coprono icone o altri numeri; quelli che non ci stanno compaiono ingrandendo */
  disegnaNumeri() {
    this.nascosti = 0;
    const cx = this.cx, geo = this._geo || [], scelto = geo.find(([t]) => t.key === this.tuboSel);
    cx.save();
    cx.font = "600 12px -apple-system, Segoe UI, sans-serif"; cx.textAlign = "center"; cx.textBaseline = "middle";
    const messi = [];
    for (const [t, pts] of scelto ? [scelto, ...geo.filter(g => g !== scelto)] : geo) {
      const s = pts.map(q => this.w2s(...q)), sel = t === (scelto || [])[0], w = cx.measureText(t.num).width + 10, h = 18, dove = [];
      const tratti = s.slice(1).map((b, i) => [s[i], b]).sort(([a, b], [c, d]) => Math.hypot(d[0] - c[0], d[1] - c[1]) - Math.hypot(b[0] - a[0], b[1] - a[1]));
      for (const [a, b] of tratti) for (const f of [0.5, 0.35, 0.65, 0.2, 0.8]) dove.push([a[0] + (b[0] - a[0]) * f - w / 2, a[1] + (b[1] - a[1]) * f - h / 2]);
      const q = this.posto(dove, w, h) || (sel ? dove[0] : null);
      if (q) messi.push([t, q, w, h, sel]); else this.nascosti++;
    }
    for (const [t, [x, y], w, h, sel] of messi) {
      cx.fillStyle = sel ? "#2F6FED" : "#2A2A2D"; Icone.tondo(cx, x, y, w, h, 9); cx.fill();
      if (Tema.scuro) { cx.strokeStyle = "#8A8A90"; cx.lineWidth = 1; cx.stroke(); }
      cx.fillStyle = "#fff"; cx.fillText(t.num, x + w / 2, y + h / 2 + 0.5);
    }
    cx.restore();
  }
  tap(sx, sy, b) {
    // tubo più vicino al dito (entro 22 px); scatole e punti vincono se il dito è proprio sopra o sono più vicini
    const o = b && (b.t === "p" || b.t === "b") ? this.oggetto(b) : null;
    const dObj = o ? Math.hypot(...this.w2s(o.x, o.y).map((v, i) => v - [sx, sy][i])) : Infinity;
    let best = null, dmin = 22;
    for (const [t, pts] of this._geo || []) {
      const s = pts.map(([x, y]) => this.w2s(x, y));
      for (let i = 1; i < s.length; i++) { const d = distSeg(sx, sy, s[i - 1], s[i]); if (d < dmin) { dmin = d; best = t; } }
    }
    if (o && (dObj <= 14 || !best || dObj < dmin)) { this.tuboSel = null; this.disegna(); return tubiDelPunto(b.id); }
    if (best) { this.tuboSel = best.key; this.disegna(); return dettaglioTubo(best.key); }
    this.tuboSel = null; this.disegna();
  }
}
/* corsie: per ogni tratto dritto, i tubi che lo condividono (anche in parte) si mettono uno a fianco dell'altro;
   agli angoli le corsie si incontrano ad angolo retto */
function corsie(tubi, passo) {
  const segs = [], perTubo = tubi.map(() => []);
  tubi.forEach((t, ti) => t.path.forEach((q, i) => {
    if (!i) return;
    const p = t.path[i - 1], o = Math.abs(p[1] - q[1]) < 0.6 ? "h" : Math.abs(p[0] - q[0]) < 0.6 ? "v" : null;
    const s = { ti, o, off: 0, c: o === "h" ? p[1] : p[0], a: o === "h" ? Math.min(p[0], q[0]) : Math.min(p[1], q[1]), b: o === "h" ? Math.max(p[0], q[0]) : Math.max(p[1], q[1]) };
    // dove gira dopo questo tratto (lato della corsia) e quanto presto esce dal fascio
    const n = t.path[i + 1], ax = o === "h" ? 0 : 1;
    s.lato = !o || !n ? 0 : Math.sign(n[1 - ax] - q[1 - ax]);
    s.uscita = o ? Math.sign(q[ax] - p[ax] || 1) * q[ax] : 0;
    segs.push(s); perTubo[ti][i - 1] = s;
  }));
  const gruppi = {};
  for (const s of segs) if (s.o) (gruppi[s.o + Math.round(s.c)] ||= []).push(s);
  for (const g of Object.values(gruppi)) {
    g.sort((x, y) => x.a - y.a);
    let gruppo = [], fine = -Infinity;
    const chiudi = () => {
      // chi gira da un lato sta da quel lato, e chi esce prima più all'esterno: così le corsie non si incrociano
      const chiave = s => (s.lato < 0 ? -1e7 + s.uscita : s.lato > 0 ? 1e7 - s.uscita : s.ti);
      const primo = new Map();
      for (const s of gruppo) if (!primo.has(s.ti)) primo.set(s.ti, s);
      const ids = [...primo.keys()].sort((x, y) => chiave(primo.get(x)) - chiave(primo.get(y)) || x - y);
      for (const s of gruppo) s.off = (ids.indexOf(s.ti) - (ids.length - 1) / 2) * passo;
    };
    for (const s of g) {
      if (s.a < fine - 1) { gruppo.push(s); fine = Math.max(fine, s.b); }
      else { if (gruppo.length) chiudi(); gruppo = [s]; fine = s.b; }
    }
    if (gruppo.length) chiudi();
  }
  const sposta = (q, s) => (!s || !s.o ? q : s.o === "h" ? [q[0], q[1] + s.off] : [q[0] + s.off, q[1]]);
  return tubi.map((t, ti) => {
    const P = t.path, S = perTubo[ti];
    if (P.length < 2) return P;
    const out = [sposta(P[0], S[0])];
    for (let i = 1; i < P.length - 1; i++) {
      const s1 = S[i - 1], s2 = S[i];
      if (s1 && s2 && s1.o && s2.o && s1.o !== s2.o) {
        const h = s1.o === "h" ? s1 : s2, v = s1.o === "v" ? s1 : s2;
        out.push([P[i][0] + v.off, P[i][1] + h.off]);
      } else { out.push(sposta(P[i], s1)); if (s2 && s1 && s2.off !== s1.off) out.push(sposta(P[i], s2)); }
    }
    out.push(sposta(P[P.length - 1], S[P.length - 2]));
    return out;
  });
}
function puntoMedio(pts) {
  let best = 0, bi = 1;
  for (let i = 1; i < pts.length; i++) { const L = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (L > best) { best = L; bi = i; } }
  const a = pts[bi - 1] || pts[0], b = pts[bi] || pts[0];
  return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
}
function distSeg(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
$("#c-z-legenda").onclick = () => legenda();
$("#c-z-adatta").onclick = () => Cantiere.vista && Cantiere.vista.adatta();

/* ---------- dettaglio di un tubo ---------- */
function contenutoHTML(t) {
  if (!t.contenuto.length) return `<div class="voce"><div class="testo"><small>${esc(t.cavi)}</small></div></div>`;
  const perCirc = {};
  for (const r of t.contenuto) (perCirc[r.circ] ||= []).push(r);
  return Object.entries(perCirc).map(([c, rr]) => {
    const circ = App.st.circuiti.find(k => k.id === c);
    const titolo = circ ? `${esc(c)} · ${esc(circ.descrizione)}` : c === "PE" ? "Terra (comune a tutti i circuiti)" : esc(c);
    return `<div class="gruppo-cavi"><div class="gruppo-titolo">${titolo}</div>
      ${rr.map(r => { const b = RUOLO_BREVE[r.ruolo]; return `<div class="cavo">
        <span class="pallino grande" style="background:${COL_CAVO[r.col] || "#fff"}"></span>
        <div class="testo">${esc(b ? b[0] : r.ruolo)} <b>${esc(sezMm(r.cavo))}</b>${r.n > 1 ? ` <b>× ${esc(r.n)}</b>` : ""}
          <small>${r.col !== "-" ? esc(r.col) : ""}${r.punti ? (r.col !== "-" ? " · " : "") + "per " + esc(r.punti) : ""}</small></div>
        <span class="codice">${esc(codiceCavo(r))}</span></div>`; }).join("")}</div>`;
  }).join("");
}
function dettaglioTubo(key) {
  const t = Cantiere.tubo(key);
  if (!t) return;
  const d = Cantiere.dati(), s = Cantiere.stato(t);
  const fase = (d.fasi.find(f => f[0] === t.fase) || [, ""])[1];
  const nCavi = t.contenuto.reduce((a, r) => a + r.n, 0);
  foglio(`<div class="tubo-testa"><span class="tubo-col" style="background:${Cantiere.hex(t)}"></span>
      <div><div class="tubo-num">${esc(t.num)}</div><div class="tubo-tratto">${esc(t.a)} → ${esc(t.b)}</div></div>
      <div class="tubo-diam">${esc(t.diam)}</div></div>
    <p class="descr">Corrugato <b>${esc(t.col)}</b> · ${num(t.L, 1)} m${t.Lt > t.L ? ` (taglia ${num(t.Lt, 1)} m con la scorta)` : ""} · ${esc(t.posa)}${t.locale ? " · " + esc(t.locale) : ""}<br>${esc(fase)}</p>
    <div class="segmenti" id="t-stato">${STATI.map(([v, tt]) => `<button data-v="${v}" class="${v === s ? "attivo" : ""}">${tt}</button>`).join("")}</div>
    <div class="riquadro"><h4>Dentro ci vanno ${nCavi ? nCavi + " cavi" : ""}</h4>${contenutoHTML(t)}</div>
    ${t.misto ? `<div class="avviso">Tubo con cavi di energia e di segnale insieme: tutti i cavi devono avere isolamento per la tensione più alta (es. 450/750 V).</div>` : ""}
    <div class="riga-bottoni"><button class="bottone" id="t-et">🏷 Etichetta</button><button class="bottone" id="t-mappa">🗺 Sulla mappa</button></div>
    <div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">Chiudi</button></div>`, {
    dopo: el => {
      el.querySelectorAll("#t-stato button").forEach(b => b.onclick = async () => {
        await Cantiere.imposta(t, b.dataset.v);
        el.querySelectorAll("#t-stato button").forEach(x => x.classList.toggle("attivo", x === b));
        progressoCantiere();
        if (Cantiere.scheda === "mappa") Cantiere.vista.disegna(); else schedaCantiere(Cantiere.scheda, true);
      });
      $("#t-et", el).onclick = () => mostraEtichetta(t);
      $("#t-mappa", el).onclick = () => { chiudiFoglio(); centraTubo(t); };
    } });
}
function centraTubo(t) {
  if (Cantiere.scheda !== "mappa") schedaCantiere("mappa");
  const v = Cantiere.vista;
  if (Cantiere.fase !== "tutte" && Cantiere.fase !== t.fase) { Cantiere.fase = "tutte"; filtriMappa(); }
  v.tuboSel = t.key;
  if (Piani.piu(App.st) && !Piani.pezzi(t.path, Piani.att(App.st)).length) { Piani.imposta(App.st, Piani.di(t.path[0][0])); filtriMappa(); Piani.barra(); }
  const path = Piani.piu(App.st) ? Piani.pezzi(t.path, Piani.att(App.st))[0] || [t.path[0]] : t.path;
  const xs = path.map(p => p[0] - v.fx), ys = path.map(p => p[1]);
  const w = Math.max(...xs) - Math.min(...xs) + 200, h = Math.max(...ys) - Math.min(...ys) + 200;
  v.k = Math.min(2, Math.min(v.W / w, v.H / h));
  v.ox = v.W / 2 - (Math.min(...xs) + Math.max(...xs)) / 2 * v.k;
  v.oy = v.H / 2 - (Math.min(...ys) + Math.max(...ys)) / 2 * v.k;
  v.disegna();
}
function tubiDelPunto(id) {
  const d = Cantiere.dati();
  const tt = d.tubi.filter(t => t.a === id || t.b === id);
  const p = App.st.punti.find(q => q.id === id), b = App.st.scatole.find(q => q.id === id);
  foglio(`<h3>${esc(id)}</h3><p class="descr">${esc((p && (p.descrizione || (TIPI[p.tipo] || [""])[0])) || (b && b.descrizione) || "")}</p>
    <div class="riquadro"><h4>Tubi collegati (${tt.length})</h4>${tt.map(rigaTubo).join("") || `<div class="voce"><div class="testo"><small>Nessun tubo</small></div></div>`}</div>
    ${(w => (w ? `<div class="riquadro"><h4>Morsetti Wago (stima)</h4>${Wago.html(w)}</div>` : ""))(Wago.scatole().find(x => x.id === id))}
    <div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">Chiudi</button></div>`, {
    dopo: el => el.querySelectorAll("[data-tubo]").forEach(x => x.onclick = e => { if (!e.target.closest("[data-stato]")) dettaglioTubo(x.dataset.tubo); }) });
}

/* ---------- elenco tubi ---------- */
function rigaTubo(t) {
  const s = Cantiere.stato(t), st = STATI.find(x => x[0] === s);
  return `<div class="voce voce-bottone" data-tubo="${esc(t.key)}">
    <span class="tubo-quadratino" style="background:${Cantiere.hex(t)}"></span>
    <div class="testo"><b>${esc(t.num)}</b> ${esc(t.a)} → ${esc(t.b)}<small>${esc(t.diam)} · ${num(t.L, 1)} m · ${esc(t.locale || "")} · ${t.contenuto.reduce((a, r) => a + r.n, 0)} cavi</small></div>
    <button class="stato-tubo" data-stato="${esc(t.key)}" style="--c:${st[2]}">${s === "fatto" ? "✔✔" : s === "posato" ? "✔" : "○"}</button></div>`;
}
function elencoTubi() {
  const d = Cantiere.dati(), q = Cantiere.cerca.trim().toLowerCase();
  const tubi = d.tubi.filter(t => !q || [t.num, t.a, t.b, t.locale, t.col].join(" ").toLowerCase().includes(q));
  return `<input id="c-cerca" class="cerca" type="search" placeholder="Cerca tubo, stanza, scatola…" value="${esc(Cantiere.cerca)}">
    <p class="descr">Tocca ○ per segnare: ✔ tubo posato, ✔✔ cavi tirati. Tocca la riga per vedere cosa ci va dentro.</p>
    ${d.fasi.map(([k, tt]) => {
      const g = tubi.filter(t => t.fase === k).sort((a, b) => a.num.localeCompare(b.num));
      if (!g.length) return "";
      const fatti = g.filter(t => Cantiere.stato(t) !== "dafare").length;
      return `<div class="riquadro"><h4>${esc(tt)} <span class="conta">${fatti}/${g.length}</span></h4>${g.map(rigaTubo).join("")}</div>`;
    }).join("")}`;
}

/* ---------- cavi per circuito ---------- */
function elencoCavi() {
  const d = Cantiere.dati();
  const tot = {};
  for (const [c, rr] of Object.entries(d.circuiti)) for (const r of rr) {
    const k = r.cavo + "|" + r.col;
    (tot[k] ||= { cavo: r.cavo, col: r.col, metri: 0 }).metri += r.metri;
  }
  return `<p class="descr">Per ogni circuito: quali fili tirare, di che colore e sezione, e quanti metri in tutto (con la scorta).</p>
    ${campoCerca("Cerca circuito, colore, sezione, codice…")}
    ${Object.entries(d.circuiti).map(([c, rr]) => {
      const circ = App.st.circuiti.find(k => k.id === c);
      return `<div class="riquadro"><h4>${esc(c)}${circ ? ` · ${esc(circ.descrizione)}` : ""}</h4>${rr.map(r => {
        const b = RUOLO_BREVE[r.ruolo];
        return `<div class="voce"><span class="pallino grande" style="background:${COL_CAVO[r.col] || "#fff"}"></span>
          <div class="testo">${esc(b ? b[0] : r.ruolo)} <b>${esc(sezMm(r.cavo))}</b><small>${r.col !== "-" ? esc(r.col) + " · " : ""}${esc(r.pezzi)} ${r.pezzi === 1 ? "tratto" : "tratti"}</small></div>
          <span class="codice">${esc(codiceCavo({ ...r, circ: c }))}</span><span class="qta">${num(r.metri)} m</span></div>`;
      }).join("")}</div>`;
    }).join("")}
    <div class="riquadro"><h4>Totale per tipo di cavo</h4>${Object.values(tot).sort((a, b) => a.cavo.localeCompare(b.cavo)).map(r => `<div class="voce">
      <span class="pallino grande" style="background:${COL_CAVO[r.col] || "#fff"}"></span><div class="testo">${esc(sezMm(r.cavo))}<small>${r.col !== "-" ? esc(r.col) : ""}</small></div>
      <span class="qta">${num(r.metri)} m</span></div>`).join("")}</div>`;
}

/* ---------- etichette ---------- */
function paginaEtichette() {
  return `<p class="descr">Fogli A4 da stampare (dall'iPhone: Condividi › Stampa con AirPrint, oppure salva il PDF). Etichette 70×37 mm, 3×8 per foglio: vanno bene i fogli adesivi standard.</p>
    <div class="riquadro">
      <button class="voce voce-bottone" data-et="tubi"><span class="et-icona">🏷</span><div class="testo">Etichette dei tubi<small>2 per tubo (partenza e arrivo): codice T…, colore, da → a, circuiti dentro</small></div></button>
      <button class="voce voce-bottone" data-et="tubi" data-solo="1"><span class="et-icona">🏷</span><div class="testo">Solo i tubi ancora da posare<small>stessa etichetta, solo per i tubi «da fare»</small></div></button>
      <button class="voce voce-bottone" data-et="scatole"><span class="et-icona">⊠</span><div class="testo">Etichette delle scatole<small>nome della scatola e circuiti che ci passano</small></div></button>
      <button class="voce voce-bottone" data-et="conduttori"><span class="et-icona">🔖</span><div class="testo">Bandierine per i fili<small>C01-F, C01-N…: da attaccare a fase e neutro a ogni capo, in scatola e nel quadro</small></div></button>
      <button class="voce voce-bottone" data-et="tiratura"><span class="et-icona">🧵</span><div class="testo">Scheda tiratura cavi<small>per circuito: tratto per tratto, quali fili e quanti metri</small></div></button>
    </div>
    <div class="avviso">Il codice sul tubo (es. T012) è lo stesso della mappa e dell'elenco: in cantiere basta cercarlo qui per sapere cosa ci va dentro.</div>`;
}
async function stampaEtichette(tipo, soloDaFare) {
  try {
    attesa(true, "Preparo le etichette…", 30);
    const d = await datiMotore();
    const chiavi = soloDaFare ? Cantiere.dati().tubi.filter(t => Cantiere.stato(t) === "dafare").map(t => t.key) : [];
    if (soloDaFare && !chiavi.length) { attesa(false); return toast("Tutti i tubi sono già posati"); }
    const r = await Motore.chiama("etichette", { ...d, tipo, chiavi: JSON.stringify(chiavi) });
    attesa(false);
    const nomi = { tubi: "Etichette tubi", scatole: "Etichette scatole", conduttori: "Bandierine fili", tiratura: "Tiratura cavi" };
    await condividi(new Blob([r.pdf], { type: "application/pdf" }), `${nomeFile(App.rec.nome)}_${nomeFile(T(nomi[tipo]))}.pdf`, T(nomi[tipo]));
  } catch (e) { attesa(false); errore(e); }
}
function mostraEtichetta(t) {
  const circ = [...new Set(t.contenuto.map(r => r.circ).filter(c => /^C\d/.test(c)))];
  foglio(`<h3>Etichetta ${esc(t.num)}</h3><p class="descr">Mostrala o stampala e attaccala alle due estremità del tubo.</p>
    <div class="etichetta-vista"><span class="col" style="background:${Cantiere.hex(t)}"></span>
      <div class="corpo"><div class="riga1"><span class="n">${esc(t.num)}</span><span class="d">${esc(t.diam)}</span></div>
      <div class="tr">${esc(t.a)} → ${esc(t.b)}</div><div class="cc">${esc(t.col)} · ${esc(circ.join(" ") || t.cat)}</div></div></div>
    <div class="gruppo-scelte">${t.contenuto.filter(r => RUOLO_BREVE[r.ruolo]).map(r => `<span class="codice grande">${esc(codiceCavo(r))}</span>`).filter((x, i, a) => a.indexOf(x) === i).join("")}</div>
    <p class="descr">Codici dei fili: circuito + funzione (F fase, L1 L2 L3 le tre fasi di una linea trifase, N neutro, PE terra, RL ritorno lampada, RD commutazione deviatori, RP ritorno pulsante, SU/GIU tapparella).</p>
    <div class="azioni"><button class="bottone" onclick="chiudiFoglio()">Chiudi</button><button class="bottone primario" id="et-stampa">🖨 Stampa questa</button></div>`, {
    dopo: el => { $("#et-stampa", el).onclick = async () => {
      try {
        attesa(true, "Preparo l'etichetta…", 30);
        const r = await Motore.chiama("etichette", { ...(await datiMotore()), tipo: "tubi", chiavi: JSON.stringify([t.key]) });
        attesa(false);
        await condividi(new Blob([r.pdf], { type: "application/pdf" }), `${T("Etichetta")}_${t.num}.pdf`, `${T("Etichetta")} ${t.num}`);
      } catch (e) { attesa(false); errore(e); }
    }; } });
}

/* ---------- collaudo: le prove da fare prima di dare tensione (CEI 64-8 parte 6), salvate sul telefono ---------- */
const PROVE = [["pe", "Continuità PE"], ["pol", "Polarità"], ["fun", "Funziona"]];
const isoMin = () => (Spagna.attiva() ? Spagna.isoMin : 1);       // MΩ a 500 V per circuiti fino a 500 V
const Collaudo = {
  d() { return App.rec.collaudo || (App.rec.collaudo = { circ: {}, diff: {}, re: "", chi: "", data: "" }); },
  async salva() { await salvaRec(); },
  comp() { return (App.st.quadro && App.st.quadro.comp) || []; },
  /* I∆n in ampere di un componente del quadro (RCBO e differenziale puro sono sempre da 30 mA); null = non differenziale */
  idnDi(x) {
    const s = idnQ(x);
    if (!s) return null;
    const v = parseFloat(String(s).replace(",", "."));
    return v > 0 ? (/mA/.test(s) ? v / 1000 : v) : null;
  },
  testoIdn(x) { return idnQ(x); },
  differenziali() {
    const l = this.comp().map((x, i) => ({ x, i })).filter(({ x }) => this.idnDi(x))
      .map(({ x, i }) => ({ k: x.id || "q" + i, nome: (CATQ[x.c] || { n: x.c }).n, sotto: [x.circ, x.In && x.In + " A", x.tipo && "tipo " + x.tipo, this.testoIdn(x), x.et].filter(Boolean).join(" · "), idn: this.testoIdn(x) }));
    return l.length ? l : [{ k: "gen", nome: "Differenziale", sotto: "nessun quadro composto: prova il differenziale generale", idn: "" }];
  },
  /* differenziale che protegge ogni circuito (stessa logica delle verifiche del quadro): il suo RCBO, altrimenti il
     differenziale più vicino alla sua sinistra nel quadro, altrimenti il generale differenziale.
     idn = null: senza differenziale; ignoto = il quadro non dice niente su quel circuito. */
  protezioni() {
    const comp = Quadro.attuale().comp, gen = comp.find(x => baseQ(x) === "GEN_DIFF");   // mai aperto il quadro: vale quello proposto
    return App.st.circuiti.map(c => {
      const i = comp.findIndex(x => isProtQ(x) && x.circ === c.id);
      if (i < 0) return { circ: c.id, idn: null, ignoto: true };
      if (ruoloQ(comp[i]) === "rcbo") return { circ: c.id, idn: this.idnDi(comp[i]), da: comp[i] };
      for (let j = i - 1; j >= 0; j--) if (isDiffQ(comp[j])) return { circ: c.id, idn: this.idnDi(comp[j]), da: comp[j] };
      if (gen) return { circ: c.id, idn: this.idnDi(gen), da: gen };
      return { circ: c.id, idn: null };
    });
  },
  /* R_E × I∆n ≤ 50 V (CEI 64-8 413.1.4.2, sistema TT). Tutti i circuiti usano la stessa terra: comanda il
     differenziale MENO sensibile (I∆n più grande). Circuiti di cui il quadro non dice nulla: 300 mA, per prudenza. */
  IDN_PRUDENTE: 0.3,
  limiteTerra() {
    const pr = this.protezioni();
    const senza = pr.filter(p => p.idn === null && !p.ignoto).map(p => p.circ);
    const ignoti = pr.filter(p => p.ignoto).map(p => p.circ);
    const valori = pr.map(p => (p.ignoto ? this.IDN_PRUDENTE : p.idn)).filter(v => v > 0);
    const idn = valori.length ? Math.max(...valori) : this.IDN_PRUDENTE;
    const rif = pr.find(p => !p.ignoto && p.idn === idn);
    return { idn, reMax: Math.floor(50 / idn), senza, ignoti, prudente: !rif,
             da: rif ? `${(CATQ[rif.da.c] || { n: rif.da.c }).n}${rif.da.circ ? " " + rif.da.circ : ""}` : "" };
  },
  reMax() { return this.limiteTerra().reMax; },
  esitoCirc(c) {
    const r = this.d().circ[c] || {};
    const iso = parseFloat(String(r.iso || "").replace(",", "."));
    const ok = PROVE.every(([k]) => r[k]) && iso >= isoMin();
    const male = r.iso !== undefined && r.iso !== "" && !(iso >= isoMin());
    return male ? "ko" : ok ? "ok" : PROVE.some(([k]) => r[k]) || r.iso ? "meta" : "no";
  },
  conteggio() {
    const c = App.st.circuiti;
    const dd = this.differenziali(), d = this.d();
    const re = parseFloat(String(d.re).replace(",", "."));
    const tri = Fornitura.tri(), tot = c.length + dd.length + 1 + (tri ? 1 : 0);
    const lt = this.limiteTerra(), terraOk = re > 0 && re <= lt.reMax && !lt.senza.length;
    const fatti = c.filter(k => this.esitoCirc(k.id) === "ok").length + dd.filter(x => d.diff[x.k] === "ok").length + (terraOk ? 1 : 0) + (tri && d.fasi === "ok" ? 1 : 0);
    const ko = c.filter(k => this.esitoCirc(k.id) === "ko").length + dd.filter(x => d.diff[x.k] === "ko").length + (re > lt.reMax || lt.senza.length ? 1 : 0) + (tri && d.fasi === "ko" ? 1 : 0);
    return { tot, fatti, ko };
  },
};
function paginaCollaudo() {
  const d = Collaudo.d(), n = Collaudo.conteggio(), lt = Collaudo.limiteTerra(), reMax = lt.reMax;
  const re = parseFloat(String(d.re).replace(",", "."));
  const perche = lt.prudente
    ? `50 V / ${num(lt.idn * 1000)} mA: il quadro non dice quale differenziale protegge ${lt.ignoti.length ? esc(lt.ignoti.join(", ")) : "i circuiti"}, quindi uso un valore prudente. Componi il quadro per avere il limite giusto`
    : `50 V / ${num(lt.idn * 1000)} mA del differenziale meno sensibile che protegge i circuiti (${esc(lt.da)}): la terra è una sola, quindi comanda lui` +
      (lt.ignoti.length ? `; per ${esc(lt.ignoti.join(", "))}, che non sono nel quadro, ho usato per prudenza 300 mA` : "");
  const badge = e => ({ ok: `<span class="esito ok">OK</span>`, ko: `<span class="esito ko">NO</span>`, meta: `<span class="esito meta">…</span>` })[e] || "";
  return `<p class="descr">Prove da fare a impianto finito, <b>prima di dare tensione</b> (tranne il test dei differenziali). Servono un multimetro e un misuratore di isolamento (megaohmetro a 500 V). Tutto resta salvato sul telefono.</p>
    <button class="bottone largo" id="co-guida">📖 Come si fanno le prove</button>
    <div class="avviso ${n.ko ? "errore" : ""}">Prove superate <b>${n.fatti}/${n.tot}</b>${n.ko ? ` · <b>${n.ko} da sistemare</b>` : ""}${n.fatti === n.tot ? " · ✔ impianto collaudato" : ""}</div>
    <div class="riquadro"><h4>1 · Impianto di terra</h4>
      <div class="campo"><label>Resistenza di terra R<sub>E</sub> (Ω)</label><input id="co-re" inputmode="decimal" placeholder="es. 35" value="${esc(d.re)}" style="width:90px;text-align:right"></div>
      <p class="descr" style="padding:0 14px">Deve essere al massimo <b>${reMax} Ω</b> (${perche}). Consigliato comunque sotto 100 Ω. ${re > reMax ? "<b style='color:var(--rosso,#D93A3A)'>Valore troppo alto: migliora il dispersore o usa differenziali più sensibili.</b>" : ""}</p>
      ${lt.senza.length ? `<div class="avviso errore" style="margin:0 14px 12px">${esc(lt.senza.join(", "))} senza differenziale: con l'impianto di terra (sistema TT) la protezione dalla scossa non c'è. Aggiungi un differenziale nel quadro.</div>` : ""}</div>
    <div class="riquadro"><h4>2 · Circuiti <span class="conta">a tensione staccata</span></h4>
      <p class="descr" style="padding:0 14px">Per ogni circuito: continuità del filo di terra fino a ogni presa, isolamento fase/neutro verso terra (almeno ${num(isoMin(), 1)} MΩ), fase sul morsetto giusto, e alla fine prova di funzionamento.</p>
      ${App.st.circuiti.map(c => {
        const r = d.circ[c.id] || {};
        return `<div class="voce co-circ" data-c="${esc(c.id)}"><div class="testo"><b>${esc(c.id)}</b> ${esc(c.descrizione || "")} ${badge(Collaudo.esitoCirc(c.id))}
          <div class="co-prove">${PROVE.map(([k, t]) => `<button class="co-prova ${r[k] ? "si" : ""}" data-p="${k}">${r[k] ? "✔" : "○"} ${t}</button>`).join("")}
          <label class="co-iso">Isol. <input data-iso inputmode="decimal" placeholder="MΩ" value="${esc(r.iso || "")}"></label></div></div></div>`;
      }).join("")}</div>
    <div class="riquadro"><h4>3 · Differenziali <span class="conta">con tensione</span></h4>
      <p class="descr" style="padding:0 14px">Premi il tasto T di ogni differenziale: deve scattare. Meglio ancora con lo strumento (tempo di intervento entro 300 ms a I∆n).</p>
      ${Collaudo.differenziali().map(x => `<div class="voce"><div class="testo">${esc(x.nome)}<small>${esc(x.sotto)}</small></div>
        <div class="segmenti piccoli co-diff" data-k="${esc(x.k)}">${[["ok", "Scatta"], ["ko", "Non scatta"]].map(([v, t]) => `<button data-v="${v}" class="${d.diff[x.k] === v ? "attivo" : ""}">${t}</button>`).join("")}</div></div>`).join("")}</div>
    ${Fornitura.tri() ? `<div class="riquadro"><h4>Trifase <span class="conta">con tensione</span></h4>
      <p class="descr" style="padding:0 14px">Ai morsetti del generale misura circa 400 V tra due fasi qualsiasi e circa 230 V tra ogni fase e il neutro. Poi controlla il senso delle fasi L1, L2, L3 con un sequenzimetro: se è sbagliato, pompe e motori girano al contrario. Un neutro lento o staccato può mandare quasi 400 V sugli apparecchi a 230 V.</p>
      <div class="voce"><div class="testo">Tensioni e senso delle fasi</div>
        <div class="segmenti piccoli" id="co-fasi">${[["ok", "Giusti"], ["ko", "Sbagliati"]].map(([v, t]) => `<button data-v="${v}" class="${d.fasi === v ? "attivo" : ""}">${t}</button>`).join("")}</div></div></div>` : ""}
    <div class="riquadro"><h4>4 · Verbale</h4>
      <div class="campo"><label>Eseguito da</label><input id="co-chi" type="text" placeholder="Nome e cognome" value="${esc(d.chi)}"></div>
      <div class="campo"><label>Data</label><input id="co-data" type="date" value="${esc(d.data || new Date().toISOString().slice(0, 10))}"></div>
      <button class="voce voce-bottone" id="co-verbale"><span class="et-icona">📄</span><div class="testo">Crea il verbale di collaudo<small>pagina da stampare o allegare alla dichiarazione di conformità</small></div></button>
      <button class="voce voce-bottone" id="co-azzera"><span class="et-icona">↺</span><div class="testo">Ricomincia da capo<small>cancella tutte le prove segnate</small></div></button></div>
    <div class="avviso">Il collaudo e la dichiarazione di conformità (DM 37/08) vanno firmati da un installatore abilitato: questa pagina ti aiuta a non dimenticare nulla.</div>`;
}
function legaCollaudo(el) {
  const d = Collaudo.d(), ridisegna = async () => { await Collaudo.salva(); const y = el.scrollTop; schedaCantiere("collaudo"); el.scrollTop = y; };
  el.querySelectorAll(".co-circ").forEach(v => {
    const c = v.dataset.c, r = () => (d.circ[c] ||= {});
    v.querySelectorAll("[data-p]").forEach(b => b.onclick = () => { r()[b.dataset.p] = !r()[b.dataset.p]; ridisegna(); });
    const i = v.querySelector("[data-iso]");
    i.onchange = () => { r().iso = i.value.trim(); ridisegna(); };
  });
  el.querySelectorAll(".co-diff").forEach(g => g.querySelectorAll("button").forEach(b => b.onclick = () => {
    d.diff[g.dataset.k] = d.diff[g.dataset.k] === b.dataset.v ? undefined : b.dataset.v; ridisegna();
  }));
  el.querySelectorAll("#co-fasi button").forEach(b => b.onclick = () => { d.fasi = d.fasi === b.dataset.v ? undefined : b.dataset.v; ridisegna(); });
  $("#co-guida", el).onclick = () => Norme.guida();
  $("#co-re", el).onchange = e => { d.re = e.target.value.trim(); ridisegna(); };
  $("#co-chi", el).onchange = e => { d.chi = e.target.value; Collaudo.salva(); };
  $("#co-data", el).onchange = e => { d.data = e.target.value; Collaudo.salva(); };
  $("#co-verbale", el).onclick = verbaleCollaudo;
  $("#co-azzera", el).onclick = async () => {
    if (!await conferma("Ricominciare?", "Tutte le prove segnate verranno cancellate.", "Cancella", true)) return;
    App.rec.collaudo = null; ridisegna();
  };
}
function verbaleCollaudo() {
  const d = Collaudo.d(), n = Collaudo.conteggio(), lt = Collaudo.limiteTerra(), reMax = lt.reMax;
  const si = v => v ? "✔" : "—";
  const data = d.data || new Date().toISOString().slice(0, 10);
  const html = `<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Verbale di collaudo</title>
<style>body{font:14px -apple-system,Segoe UI,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0 0 4px}h2{font-size:16px;margin:22px 0 6px}table{border-collapse:collapse;width:100%}
td,th{border:1px solid #999;padding:5px 6px;text-align:left}th{background:#eee}.ko{color:#c00;font-weight:700}.ok{color:#080;font-weight:700}.firma{margin-top:40px;display:flex;justify-content:space-between}</style>
<h1>Verbale di verifica dell'impianto elettrico</h1><div>${esc(App.rec.nome)} · ${esc(data.split("-").reverse().join("/"))}</div>
<h2>Esito</h2><p>Prove superate ${n.fatti} su ${n.tot}${n.ko ? ` — <span class="ko">${n.ko} non superate</span>` : ""}.</p>
<h2>Impianto di terra</h2><table><tr><th>Resistenza di terra R<sub>E</sub></th><th>Limite</th><th>Esito</th></tr>
<tr><td>${esc(d.re || "—")} Ω</td><td>≤ ${reMax} Ω</td><td>${d.re ? (parseFloat(String(d.re).replace(",", ".")) <= reMax && !lt.senza.length ? '<span class="ok">OK</span>' : '<span class="ko">NO</span>') : "—"}</td></tr></table>
<h2>Circuiti</h2><table><tr><th>Circuito</th><th>Continuità PE</th><th>Isolamento (≥ ${num(isoMin(), 1)} MΩ)</th><th>Polarità</th><th>Funzionamento</th><th>Esito</th></tr>
${App.st.circuiti.map(c => { const r = d.circ[c.id] || {}, e = Collaudo.esitoCirc(c.id);
  return `<tr><td>${esc(c.id)} ${esc(c.descrizione || "")}</td><td>${si(r.pe)}</td><td>${esc(r.iso ? r.iso + " MΩ" : "—")}</td><td>${si(r.pol)}</td><td>${si(r.fun)}</td><td>${e === "ok" ? '<span class="ok">OK</span>' : e === "ko" ? '<span class="ko">NO</span>' : "da fare"}</td></tr>`; }).join("")}</table>
<h2>Differenziali</h2><table><tr><th>Dispositivo</th><th>Dati</th><th>Prova</th></tr>
${Collaudo.differenziali().map(x => `<tr><td>${esc(x.nome)}</td><td>${esc(x.sotto)}</td><td>${d.diff[x.k] === "ok" ? '<span class="ok">scatta</span>' : d.diff[x.k] === "ko" ? '<span class="ko">non scatta</span>' : "da fare"}</td></tr>`).join("")}</table>
${Fornitura.tri() ? `<h2>Trifase</h2><table><tr><th>Tensioni e senso delle fasi</th><td>${d.fasi === "ok" ? '<span class="ok">giusti</span>' : d.fasi === "ko" ? '<span class="ko">sbagliati</span>' : "da fare"}</td></tr></table>` : ""}
<div class="firma"><div>Eseguito da: ${esc(d.chi || "______________________")}</div><div>Firma: ______________________</div></div></html>`;
  condividi(new Blob([Traduttore.documento(html)], { type: "text/html" }), `${nomeFile(App.rec.nome)}_${nomeFile(T("Verbale di collaudo"))}.html`, T("Verbale di collaudo"));
}
addEventListener("tema", () => { for (const v of [App.editor, Cantiere.vista]) if (v) v.disegna(); });
