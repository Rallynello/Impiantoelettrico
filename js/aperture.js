/* Porte e finestre: stanno sui muri delle stanze. Servono a mettere interruttori e prese nel posto giusto e a rendere
   leggibile il disegno; tubi, cavi e materiali non cambiano.
   st.aperture = [{id, tipo, x, y, rot (gradi del muro), l (metri), lato (±1: da che parte si apre), cer (±1: dove sono le cerniere), h (davanzale)}] */
const Aperture = {
  TIPI: { PORTA: ["Porta", 0.8, "🚪"], PORTAF: ["Porta-finestra", 1.4, "🪟"], FINESTRA: ["Finestra", 1.2, "🪟"] },
  VANO: 2.1,      // altezza di porte e finestre (m)
  MURO: 0.32,     // fino a questa distanza un punto è «su quel muro» (m)
  lista(st) { return (st.aperture || []).filter(a => a && Object.hasOwn(this.TIPI, a.tipo) && [a.x, a.y, a.rot, a.l].every(Number.isFinite)); },
  porte(st) { return this.lista(st).filter(a => a.tipo !== "FINESTRA"); },
  assi(a) { const g = a.rot * Math.PI / 180; return [Math.cos(g), Math.sin(g)]; },
  /* un punto visto dall'apertura: u lungo il muro, v attraverso (metri) */
  locale(a, x, y) { const [c, s] = this.assi(a), dx = (x - a.x) / S_PX, dy = (y - a.y) / S_PX; return [dx * c + dy * s, dy * c - dx * s]; },
  /* il muro più vicino: {r, a, b, p (punto sul muro), d (metri)} */
  muro(st, x, y, locali = st.locali) {
    let m = null;
    for (const r of locali) { const v = Stanza.vertici(r); v.forEach((a, i) => { const b = v[(i + 1) % v.length], [d, p] = Stanza.segmento([x, y], a, b); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.4 * S_PX && (!m || d < m.d * S_PX - 0.01)) m = { r, a, b, i, p, d: d / S_PX }; }); }
    return m;
  },
  /* mette l'apertura sul muro (a → b), intera se ci sta */
  posa(o, { a, b, p }) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L, m = Math.min(o.l * S_PX / 2, L / 2);
    const t = Math.max(m, Math.min(L - m, (p[0] - a[0]) * dx + (p[1] - a[1]) * dy));
    let rot = Math.atan2(dy, dx) * 180 / Math.PI; if (rot > 90.05) rot -= 180; if (rot <= -89.95) rot += 180;
    o.x = +(a[0] + dx * t).toFixed(1); o.y = +(a[1] + dy * t).toFixed(1); o.rot = +rot.toFixed(1);
    return o;
  },
  /* si apre verso l'interno di r, con le cerniere dalla parte dell'angolo più vicino: aperta resta contro il muro */
  verso(o, r, { a, b }) {
    const [c, s] = this.assi(o), k = 0.15 * S_PX;
    o.lato = Stanza.contiene(r, o.x - s * k, o.y + c * k) ? 1 : -1;
    const [ua] = this.locale(o, ...a), [ub] = this.locale(o, ...b);
    o.cer = -Math.min(ua, ub) <= Math.max(ua, ub) ? -1 : 1;
    return o;
  },
  nuova(st, tipo, x, y, { l, r } = {}) {
    const dentro = r || [...st.locali].reverse().find(q => Stanza.contiene(q, x, y)), m = (r || dentro) && this.muro(st, x, y, [r || dentro]) || this.muro(st, x, y);
    if (!m || m.d > 0.8) return null;
    const ids = new Set((st.aperture || []).map(a => a.id)); let n = 1; while (ids.has("A" + n)) n++;
    const o = { id: "A" + n, tipo, x, y, rot: 0, l: l || this.TIPI[tipo][1], lato: 1, cer: 1, ...(tipo === "FINESTRA" ? { h: 0.9 } : {}) };
    this.verso(this.posa(o, m), m.r, m);
    (st.aperture ||= []).push(o);
    return o;
  },
  trascina(st, o, x, y) {
    const m = this.muro(st, x, y); if (!m) return;
    const prima = o.rot; this.posa(o, m);
    if (Math.abs(prima - o.rot) > 1) this.verso(o, m.r, m);
  },
  /* le stanze sono cambiate: le aperture seguono il loro muro; senza più il muro spariscono */
  segui(st, prima) {
    if (!(st.aperture || []).length || !prima || JSON.stringify(prima) === JSON.stringify(st.locali)) return;
    st.aperture = st.aperture.filter(o => {
      const ora = this.muro(st, o.x, o.y); if (ora && ora.d < 0.12) { this.posa(o, ora); return true; }
      const era = this.muro(st, o.x, o.y, prima); if (!era || era.d > 0.12) return true;
      const r = st.locali.find(q => q.nome === era.r.nome); if (!r) return false;
      const v = Stanza.vertici(r), m = v.length === Stanza.vertici(era.r).length ? { r, a: v[era.i], b: v[(era.i + 1) % v.length] } : this.muro(st, o.x, o.y, [r]);
      m.p = Stanza.segmento([o.x, o.y], m.a, m.b)[1]; this.posa(o, m); return true;
    });
  },
  /* il punto è nel vuoto di una porta o finestra, o è un comando coperto dalla porta aperta? {regola, a} o null */
  problema(st, p, margine = 0) {
    if (p.contenitore === "PAV" || p.z >= this.VANO) return null;
    for (const a of this.lista(st)) {
      const [u, v] = this.locale(a, p.x, p.y), m = a.l / 2 + margine;
      if (Math.abs(u) < m && Math.abs(v) < this.MURO && (a.tipo !== "FINESTRA" || p.z > (a.h ?? 0.9))) return { regola: "Punto nel vuoto di una porta o finestra", a };
      const e = u * a.cer - a.l / 2, w = v * a.lato;   // oltre le cerniere, dalla parte dove si apre
      if (p.tipo === "PU" && a.tipo === "PORTA" && w > 0 && e > -0.05 && (e < 0.5 && w < this.MURO || e < 0.3 && w < a.l)) return { regola: "Interruttore dietro la porta", a };
    }
    return null;
  },
  sottoFinestra(st, x, y) { return this.lista(st).some(a => { const [u, v] = this.locale(a, x, y); return a.tipo === "FINESTRA" && Math.abs(u) < a.l / 2 && Math.abs(v) < this.MURO; }); },
  /* accanto alla porta, dalla parte della maniglia; null se non c'è posto */
  postoInterruttore(st, r, a, z = 1.1) {
    const [c, s] = this.assi(a), k = -a.cer * a.l / 2 * S_PX, mx = a.x + c * k, my = a.y + s * k;
    const altri = st.punti.filter(p => p.locale === r.nome && p.z < 2.3), dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
    const cc = Posti.muri(r).filter(q => !Posti.vietato(st, q.x, q.y, z) && !this.problema(st, { ...q, z, tipo: "PU" }, 0.08));
    if (!cc.length) return null;
    const voto = q => Math.hypot(q.x - mx, q.y - my) + (altri.some(p => dist(p, q) < 0.25 * S_PX) || st.scatole.some(b => ["Q", "CM"].includes(b.tipo) && Stanza.contiene(r, b.x, b.y) && dist(b, q) < 0.35 * S_PX) ? 1e4 : 0);
    return cc.reduce((p, q) => (voto(q) < voto(p) ? q : p));
  },
  /* la porta da cui si entra nella stanza: fra più porte, quella più vicina al quadro */
  portaDi(st, r) {
    const q = st.scatole.find(b => b.tipo === "Q") || { x: 0, y: 0 }, tutte = this.porte(st).filter(a => Stanza.distBordo(r, a.x, a.y) < 0.35 * S_PX), pp = tutte.some(a => a.tipo === "PORTA") ? tutte.filter(a => a.tipo === "PORTA") : tutte;
    return pp.sort((a, b) => Math.hypot(a.x - q.x, a.y - q.y) - Math.hypot(b.x - q.x, b.y - q.y))[0] || null;
  },
  accantoAllaPorta(st, p) {
    const r = st.locali.find(q => q.nome === p.locale), a = r && this.portaDi(st, r), c = a && this.postoInterruttore(st, r, a, p.z);
    if (c) { p.x = Math.round(c.x); p.y = Math.round(c.y); }
    return !!c;
  },
  /* per la scheda Verifiche */
  verifiche(st) {
    return st.punti.map(p => {
      const g = this.problema(st, p); if (!g) return null;
      const dietro = g.regola === "Interruttore dietro la porta", nome = this.TIPI[g.a.tipo][0].toLowerCase();
      return { regola: g.regola, ogg: p.id, det: dietro ? "Con la porta aperta resta coperto: va dalla parte della maniglia." : `È dove si apre la ${nome}: lì non c'è muro.`, extra: { punto: p.id,
        azioni: p.tipo === "PU" ? [["Spostalo accanto alla porta", () => { let ok = false; App.editor.cambia(() => { ok = this.accantoAllaPorta(st, p); if (ok) Logica.ottimizza(st); }); toast(ok ? `${p.id} spostato: premi Calcola` : "Non trovo un posto libero: spostalo tu"); mostraRisultati(true); }]] : [] } };
    }).filter(Boolean);
  },
  /* subito, mentre si disegna */
  consiglio(st, p) {
    const g = p && this.problema(st, p); if (!g) return "";
    return g.regola === "Interruttore dietro la porta" ? `${p.id} è dietro la porta aperta: mettilo dalla parte della maniglia` : `${p.id} è dove si apre la ${this.TIPI[g.a.tipo][0].toLowerCase()}: lì non c'è muro`;
  },
  pannello(o) {
    const ed = App.editor, st = App.st, porta = o.tipo === "PORTA", fin = o.tipo === "FINESTRA", cm = v => Math.round(v * 100);
    foglio(`<h3>${this.TIPI[o.tipo][0]}<button class="icona" style="margin-left:auto" id="ap-x" aria-label="Chiudi">✕</button></h3>
      <p class="descr">${porta ? "L'interruttore va dalla parte della maniglia, non dietro la porta aperta. " : ""}Trascinala per spostarla lungo i muri.</p>
      <div class="campo"><label>Larghezza (cm)</label><input id="ap-l" type="number" inputmode="numeric" value="${cm(o.l)}"></div>
      ${fin ? `<div class="campo"><label>Altezza del davanzale (cm)</label><input id="ap-h" type="number" inputmode="numeric" value="${cm(o.h ?? 0.9)}"></div>` : ""}
      ${fin ? "" : `<div class="riga-bottoni">${porta ? `<button class="bottone" id="ap-cer">⇋ Sposta la maniglia</button>` : ""}<button class="bottone" id="ap-lato">↕ Apri dall'altra parte</button></div>`}
      <div class="azioni"><button class="bottone pericolo" id="ap-del">🗑 Elimina</button></div>`, { modale: false, dopo: el => {
      $("#ap-x", el).onclick = () => { ed.seleziona(null); chiudiFoglio(); };
      const misura = (id, min, max, fn) => { const x = $(id, el); if (x) x.onchange = () => { const v = +x.value; if (v >= min && v <= max) ed.cambia(() => fn(v / 100)); else toast(`Usa una misura tra ${min} e ${max} cm`); this.pannello(o); }; };
      misura("#ap-l", 40, 600, v => { o.l = v; const m = this.muro(st, o.x, o.y); if (m) this.posa(o, m); });
      misura("#ap-h", 1, 200, v => { o.h = v; });
      if ($("#ap-cer", el)) $("#ap-cer", el).onclick = () => ed.cambia(() => { o.cer = -o.cer; });
      if ($("#ap-lato", el)) $("#ap-lato", el).onclick = () => ed.cambia(() => { o.lato = -o.lato; });
      $("#ap-del", el).onclick = () => { ed.cambia(() => { st.aperture = st.aperture.filter(x => x !== o); }); ed.seleziona(null); chiudiFoglio(); };
    } });
  },
  /* stesso disegno in py/bridge.py (_aperture) per le tavole */
  disegna(cx, k, st, sel) {
    for (const a of this.lista(st)) {
      const on = sel && sel.t === "a" && sel.id === a.id, w = a.l * S_PX, h = w / 2, col = on ? Tema.d.scelta : Tema.d.muro, largo = Math.max(5, 2.5 / k);
      cx.save(); cx.translate(a.x, a.y); cx.rotate(a.rot * Math.PI / 180); cx.lineCap = "butt"; cx.setLineDash([]);
      cx.fillStyle = Tema.d.foglio; cx.fillRect(-h, -largo * 0.8, w, largo * 1.6);
      cx.strokeStyle = col; cx.lineWidth = Math.max(2, 1.4 / k);
      cx.beginPath(); for (const x of [-h, h]) { cx.moveTo(x, -largo); cx.lineTo(x, largo); } cx.stroke();
      if (a.tipo !== "PORTA") { cx.strokeStyle = on ? Tema.d.scelta : Tema.d.vetro; cx.strokeRect(-h, -largo * 0.8, w, largo * 1.6); cx.beginPath(); cx.moveTo(-h, 0); cx.lineTo(h, 0); cx.stroke(); }
      for (const [c, L] of a.tipo === "PORTA" ? [[a.cer, w]] : a.tipo === "PORTAF" ? [[-1, h], [1, h]] : []) {   // ante: aperte a 90°, con l'arco
        cx.beginPath(); cx.moveTo(c * h, 0); cx.lineTo(c * h, a.lato * L); cx.stroke();
        cx.save(); cx.lineWidth = Math.max(1, 1 / k); cx.globalAlpha = 0.6; cx.beginPath();
        for (let i = 0; i <= 16; i++) { const g = i / 16 * Math.PI / 2; cx.lineTo(c * h - c * L * Math.sin(g), a.lato * L * Math.cos(g)); }
        cx.stroke(); cx.restore();
      }
      cx.restore();
    }
  },
};
