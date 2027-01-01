/* Primo utilizzo facile: case modello da modificare, «Aggiungi ciò che manca», modalità Semplice o Professionista. */

/* ===================== modalità Semplice / Professionista =====================
   Vale per tutta l'app. In Semplice spariscono solo le scelte tecniche (classe CSS «solo-pro»), mai gli avvisi. */
const Modo = {
  attuale() { return Mem.get(CHIAVI.modo) || (Mem.get(CHIAVI.avvertenze) ? "pro" : "semplice"); },   // chi usava già l'app tiene tutto com'era
  pro() { return this.attuale() === "pro"; },
  imposta(m) { Mem.set(CHIAVI.modo, m); this.applica(); },
  applica() { document.body.classList.toggle("semplice", !this.pro()); },
};

/* ===================== posizioni per i punti nuovi ===================== */
const Posti = {
  /* candidati lungo i muri, 10 cm dentro la stanza, uno ogni 20 cm; lato = numero del muro */
  muri(r) {
    const v = Stanza.vertici(r), out = [];
    v.forEach((a, lato) => {
      const b = v[(lato + 1) % v.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor(L / (0.2 * S_PX));
      if (L < 0.5 * S_PX) return;
      const dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L, s = Stanza.areaSegno(v) < 0 ? -1 : 1, d = 0.1 * S_PX;
      for (let i = 1; i < n; i++) {
        const t = i / n * L, x = a[0] + dx * t - dy * d * s, y = a[1] + dy * t + dx * d * s;
        if (t > 0.3 * S_PX && L - t > 0.3 * S_PX && Stanza.contiene(r, x, y)) out.push({ x, y, lato, L });
      }
    });
    return out;
  },
  vietato(st, x, y, z) {
    if (z > 0.8 && z < 1.4 && st.punti.some(p => p.tipo === "IND" && Math.hypot(p.x - x, p.y - y) < 0.55 * S_PX)) return true;   // prese del piano di lavoro lontane dai fuochi
    return (st.sanitari || []).some(s => CEI.zona(s, x, y, z)) || !!Aperture.problema(st, { x, y, z }, 0.1);
  },
  /* il posto più lontano dai punti già messi (e dalle porte, se si sanno) */
  muro(st, r, z, { porte = [], lato = null, vicino = null } = {}) {
    const altri = [...st.punti.filter(p => p.locale === r.nome && p.z < 2.3), ...st.scatole], dist = (c, q) => Math.hypot(c.x - q.x, c.y - q.y);
    let cc = this.muri(r).filter(c => !this.vietato(st, c.x, c.y, z));
    const senzaPorte = cc.filter(c => porte.every(q => dist(c, q) > 0.75 * S_PX)); if (senzaPorte.length) cc = senzaPorte;
    const comandi = z < 2.2 ? Aperture.porte(st).filter(a => a.tipo === "PORTA" && Stanza.distBordo(r, a.x, a.y) < 0.35 * S_PX).map(a => Aperture.postoInterruttore(st, r, a)).filter(Boolean) : [];   // accanto alla porta resta libero per l'interruttore
    const liberi = cc.filter(c => comandi.every(q => dist(c, q) > 0.3 * S_PX)); if (liberi.length) cc = liberi;
    const senzaFinestre = z < 2.2 ? cc.filter(c => !Aperture.sottoFinestra(st, c.x, c.y)) : cc; if (senzaFinestre.length) cc = senzaFinestre;
    if (lato != null) { const l = cc.filter(c => c.lato === lato); if (l.length) cc = l; }
    if (!cc.length) return null;
    const voto = c => { const d = Math.min(3 * S_PX, ...altri.map(q => dist(c, q))); return vicino ? (d < 0.35 * S_PX ? -1e6 : 0) - dist(c, vicino) : d; };
    return cc.reduce((a, c) => (voto(c) > voto(a) + 0.01 ? c : a));
  },
  /* luci a soffitto: la prima al centro, le altre dove c'è più buio */
  soffitto(st, r, insieme = 1) {
    const luci = st.punti.filter(p => p.locale === r.nome && ["L", "LED"].includes(p.tipo));
    const [cx, cy] = Stanza.centro(r), w = r.x1 - r.x0, h = r.y1 - r.y0;
    if (!luci.length && insieme < 2) return { x: cx, y: cy };
    const cand = [];
    for (const u of [0.25, 0.5, 0.75]) for (const v of [0.25, 0.5, 0.75]) { const x = r.x0 + w * u, y = r.y0 + h * v; if (Stanza.contiene(r, x, y)) cand.push({ x, y }); }
    if (!cand.length) return { x: cx, y: cy };
    if (!luci.length) return cand.reduce((a, c) => (w >= h ? (c.x < a.x || (c.x === a.x && Math.abs(c.y - cy) < Math.abs(a.y - cy))) : (c.y < a.y || (c.y === a.y && Math.abs(c.x - cx) < Math.abs(a.x - cx)))) ? c : a);
    const asse = cand.filter(c => (w >= h ? Math.abs(c.y - cy) < h * 0.2 : Math.abs(c.x - cx) < w * 0.2));   // prima in fila lungo il lato lungo
    const liberi = asse.filter(c => luci.every(q => Math.hypot(c.x - q.x, c.y - q.y) > S_PX)), dove = liberi.length ? liberi : cand;
    const voto = c => Math.min(...luci.map(q => Math.hypot(c.x - q.x, c.y - q.y))) - 0.01 * Math.hypot(c.x - cx, c.y - cy);
    return dove.reduce((a, c) => (voto(c) > voto(a) ? c : a));
  },
};

/* ===================== «Aggiungi ciò che manca» =====================
   Prese, luci, TV, rete, citofono e luce di emergenza fino al minimo del livello scelto (CEI 64-8 cap. 37). */
const Mancanti = {
  /* [{stanza, cosa, n}] senza toccare il progetto */
  elenco(st) {
    const out = [], agg = (stanza, cosa, n) => { if (n > 0) out.push({ stanza, cosa, n }); };
    for (const x of Dotazioni.righe(st)) if (x.manca) {
      agg(x.r.nome, "presa piano di lavoro", x.manca.piano); agg(x.r.nome, "presa", Math.max(0, x.manca.prese - x.manca.piano));
      agg(x.r.nome, "luce", x.manca.luci); agg(x.r.nome, "presa TV", x.manca.tv);
    }
    const mq = CEI.mq(st), liv = Dotazioni.livello(st), n = (...t) => st.punti.filter(p => t.includes(p.tipo)).length;
    if (mq && !Officina.lavoro(st)) {
      if (!Spagna.attiva(st)) agg("", "luce di emergenza", (mq > 100 ? 2 : 1) + (liv > 1 ? 1 : 0) - n("EM"));
      const tv = out.filter(o => o.cosa === "presa TV").reduce((s, o) => s + o.n, 0);
      if (!Spagna.attiva(st)) agg("", "presa di rete", (mq <= 50 ? 1 : mq <= 100 ? 2 : liv === 3 ? 4 : 3) - n("MM", "LAN") - tv);
      if (!n("CAMP")) agg("", "campanello", 1);
      if (!n("VCI") && !Spagna.attiva(st)) agg("", "videocitofono", 1);
    }
    return out;
  },
  /* stanza dove mettere le cose «di casa»: quella dell'ingresso, se no quella del quadro */
  ingresso(st) {
    const q = st.scatole.find(b => b.tipo === "Q"), dentro = st.locali.filter(r => !["esterno", "box", "escludi", "bagno", "wc"].includes(Dotazioni.classe(r)));
    return dentro.find(r => /ingresso|entrance|hall/i.test(r.nome)) || (q && dentro.find(r => Stanza.contiene(r, q.x, q.y))) || dentro.find(r => Dotazioni.classe(r) === "corridoio") || dentro[0] || null;
  },
  /* TV e rete vanno accanto a una presa di corrente (37.5): quella della stanza che non ne ha già una vicina */
  presaLibera(st, r) {
    const qui = st.punti.filter(p => p.locale === r.nome), tv = qui.filter(p => ["MM", "LAN"].includes(p.tipo));
    const prese = qui.filter(p => p.tipo === "P" && p.z < 0.8), sole = prese.filter(p => !tv.some(q => Math.hypot(q.x - p.x, q.y - p.y) <= S_PX));
    return sole[0] || prese[0] || null;
  },
  applica(st, porte = Aperture.porte(st)) {
    const fatto = [], el = this.elenco(st), trova = n => st.locali.find(r => r.nome === n), q = st.scatole.find(b => b.tipo === "Q");
    const metti = (r, tipo, c, opz) => { if (!c) return false; Logica.nuovoPunto(st, tipo, c.x, c.y, opz); return true; };
    const casa = this.ingresso(st);
    for (const { stanza, cosa, n } of el) {
      let messi = 0;
      for (let i = 0; i < n; i++) {
        const r = stanza ? trova(stanza) : null, cl = r && Dotazioni.classe(r), fuori = cl === "esterno";
        let ok = false;
        if (cosa === "presa piano di lavoro") {
          const cuoci = st.punti.find(p => p.locale === r.nome && (p.tipo === "IND" || p.z >= 0.85 && p.z <= 1.2 && p.tipo === "P")), mm = Posti.muri(r);
          const lato = cuoci ? mm.reduce((a, c) => (Math.hypot(c.x - cuoci.x, c.y - cuoci.y) < Math.hypot(a.x - cuoci.x, a.y - cuoci.y) ? c : a)).lato : mm.length ? mm.reduce((a, c) => (c.L > a.L ? c : a)).lato : null;
          ok = metti(r, "P", Posti.muro(st, r, 1.1, { porte, lato }), { z: 1.1, descrizione: T("Presa piano lavoro") });
        } else if (cosa === "presa") ok = metti(r, "P", Posti.muro(st, r, cl === "bagno" || cl === "wc" ? 1.1 : 0.3, { porte }), fuori ? { n: 1, descrizione: T("Presa esterna"), cont: "IP55" } : cl === "bagno" || cl === "wc" ? { n: 1, z: 1.1 } : {});
        else if (cosa === "luce") {
          const una = st.punti.some(p => p.locale === r.nome && p.tipo === "L");
          if (fuori) ok = metti(r, "L", Posti.muro(st, r, 2.2, { porte }), { z: 2.2, applique: true, descrizione: T("Luce esterna") });
          else if (cl === "bagno" && una) ok = metti(r, "L", Posti.muro(st, r, 1.9, { porte }), { z: 1.9, applique: true, descrizione: T("Luce specchio") });
          else ok = metti(r, "L", Posti.soffitto(st, r, cl === "bagno" ? 1 : n), {});
        } else if (cosa === "presa TV") ok = metti(r, "MM", Posti.muro(st, r, 0.3, { porte, vicino: this.presaLibera(st, r) }), {});
        else if (cosa === "luce di emergenza") {
          const rr = i ? st.locali.find(x => Dotazioni.classe(x) === "corridoio" && !st.punti.some(p => p.tipo === "EM" && p.locale === x.nome)) || casa : casa;
          ok = !!rr && metti(rr, "EM", Posti.muro(st, rr, 2.2, { porte, vicino: q }), {});
        } else if (cosa === "presa di rete") {
          const cc = st.locali.filter(x => ["ordinaria", "camera"].includes(Dotazioni.classe(x))), rr = [...cc].sort((a, b) => st.punti.filter(p => p.tipo === "LAN" && p.locale === a.nome).length - st.punti.filter(p => p.tipo === "LAN" && p.locale === b.nome).length)[0] || casa;
          ok = !!rr && metti(rr, "LAN", Posti.muro(st, rr, 0.3, { porte, vicino: this.presaLibera(st, rr) }), {});
        } else if (casa) ok = metti(casa, cosa === "campanello" ? "CAMP" : "VCI", Posti.muro(st, casa, 1.45, { vicino: porte[0] || q }), {});
        if (ok) messi++;
      }
      if (messi) fatto.push({ stanza, cosa, n: messi });
    }
    return fatto;
  },
  testo({ stanza, cosa, n }) {
    const P = { "presa piano di lavoro": "prese sul piano di lavoro", presa: "prese", luce: "luci", "presa TV": "prese TV", "presa di rete": "prese di rete", "luce di emergenza": "luci di emergenza" };
    return `${stanza || "Casa"}: ${n} ${n === 1 ? cosa : P[cosa] || cosa}`;
  },
  mostra() {
    const st = App.st;
    if (!st.locali.length) return toast("Prima disegna le stanze: da lì capisco che cosa serve");
    const el = this.elenco(st);
    if (!el.length) return foglio(`<h3>Non manca niente</h3><p class="descr">${Spagna.attiva(st) ? "Prese e luci arrivano al minimo della ITC-BT-25." : `Prese, luci, TV, rete e citofono arrivano al minimo della norma ${Paese.italia() ? "" : "italiana "}per il livello scelto.`}</p><div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">OK</button></div>`);
    foglio(`<h3>➕ Aggiungi ciò che manca</h3><p class="descr">${Spagna.attiva(st) ? "Per arrivare al minimo della ITC-BT-25 aggiungo questi punti. Poi li trascini dove preferisci." : `Per arrivare al minimo della norma ${Paese.italia() ? "" : "italiana "}(CEI 64-8, livello ${Dotazioni.livello(st)}) aggiungo questi punti. Poi li trascini dove preferisci.`}</p>
      <div class="riquadro">${el.map(e => `<div class="voce"><div class="testo">${esc(this.testo(e))}</div></div>`).join("")}</div>
      <div class="azioni"><button class="bottone" onclick="chiudiFoglio()">Annulla</button><button class="bottone primario" id="mn-ok">Aggiungi</button></div>`, { dopo: () => {
      $("#mn-ok").onclick = () => {
        let fatto = [];
        chiudiFoglio(); mostra("editor");
        App.editor.cambia(() => { fatto = this.applica(st); });
        App.editor.ridimensiona(); App.editor.adatta(); aggiornaBarra();
        const n = fatto.reduce((s, f) => s + f.n, 0), resta = this.elenco(st).length;
        toast(resta ? `Aggiunti ${n} punti. Per qualcuno non ho trovato posto: mettilo tu.` : `Aggiunti ${n} punti: spostali dove servono e premi Calcola`, 4500);
      };
    } });
  },
};

/* ===================== case modello =====================
   Misure in metri. Ogni porta: [x, y, stanza dove sta l'interruttore e verso cui si apre, larghezza]; finestre: [x, y, stanza, larghezza, tipo]. Gli apparecchi: [tipo, x, y, opzioni]. */
const MODELLI = {
  mono: { nome: "Monolocale", larg: 7, alt: 5.5, quadro: [6.6, 4.25],
    stanze: [["Soggiorno", 0, 0, 4.6, 5.5], ["Angolo cottura", 4.6, 0, 7, 2], ["Bagno", 4.6, 2, 7, 4.1], ["Ingresso", 4.6, 4.1, 7, 5.5]],
    porte: [[6, 5.5, "Ingresso", 0.9], [4.6, 4.8, "Soggiorno"], [5.2, 4.1, "Bagno"], [4.6, 1, "Angolo cottura"]],
    finestre: [[2.3, 0, "Soggiorno", 1.6, "PORTAF"], [0, 3, "Soggiorno", 1.2], [7, 3.4, "Bagno", 0.6]],
    sanitari: [["DOCCIA", 6.55, 2.45]],
    altri: [["IND", 6.2, 0.1, {}], ["PD", 5.4, 0.1, { descrizione: "Forno" }], ["PD", 6.9, 1.2, { descrizione: "Frigorifero" }], ["PD", 4.7, 3.6, { descrizione: "Lavatrice" }]] },
  bi: { nome: "Bilocale", larg: 9, alt: 6.5, quadro: [3.35, 6.1],
    stanze: [["Soggiorno", 0, 0, 4.8, 4], ["Cucina", 0, 4, 3.2, 6.5], ["Ingresso", 3.2, 4, 4.8, 6.5], ["Camera", 4.8, 0, 9, 3.6], ["Disimpegno", 4.8, 3.6, 9, 4.7], ["Bagno", 4.8, 4.7, 7.2, 6.5], ["Ripostiglio", 7.2, 4.7, 9, 6.5]],
    porte: [[4.3, 6.5, "Ingresso", 0.9], [4, 4, "Soggiorno"], [3.2, 5, "Cucina"], [4.8, 4.2, "Disimpegno"], [7, 3.6, "Camera"], [5.6, 4.7, "Bagno"], [8.1, 4.7, "Ripostiglio"]],
    finestre: [[2.4, 0, "Soggiorno", 1.6, "PORTAF"], [0, 2, "Soggiorno", 1.2], [0, 5.6, "Cucina", 1], [9, 1.8, "Camera", 1.4], [6, 6.5, "Bagno", 0.6]],
    sanitari: [["DOCCIA", 6.75, 6.05]],
    altri: [["IND", 1.4, 6.4, {}], ["PD", 0.7, 6.4, { descrizione: "Forno" }], ["PD", 2.2, 6.4, { descrizione: "Lavastoviglie" }], ["PD", 0.1, 4.6, { descrizione: "Frigorifero" }], ["PD", 4.9, 5.9, { descrizione: "Lavatrice" }]] },
  tri: { nome: "Trilocale", larg: 11.5, alt: 8.5, quadro: [3.75, 8.1],
    stanze: [["Soggiorno", 0, 0, 5.5, 4.8], ["Cucina", 0, 4.8, 3.6, 8.5], ["Ingresso", 3.6, 4.8, 5.5, 8.5], ["Camera", 5.5, 0, 8.7, 4.8], ["Cameretta", 8.7, 0, 11.5, 4.8], ["Disimpegno", 5.5, 4.8, 11.5, 6], ["Bagno", 5.5, 6, 8.1, 8.5], ["Bagno 2", 8.1, 6, 10, 8.5], ["Ripostiglio", 10, 6, 11.5, 8.5]],
    porte: [[4.6, 8.5, "Ingresso", 0.9], [4.6, 4.8, "Soggiorno"], [3.6, 6, "Cucina"], [5.5, 5.4, "Disimpegno"], [7.1, 4.8, "Camera"], [10, 4.8, "Cameretta"], [6.3, 6, "Bagno"], [9, 6, "Bagno 2"], [10.7, 6, "Ripostiglio"]],
    finestre: [[2.6, 0, "Soggiorno", 1.8, "PORTAF"], [0, 2.4, "Soggiorno", 1.2], [0, 6.8, "Cucina", 1.2], [7.1, 0, "Camera", 1.4], [10.1, 0, "Cameretta", 1.2], [6, 8.5, "Bagno", 0.6], [8.6, 8.5, "Bagno 2", 0.6]],
    sanitari: [["VASCA", 7.2, 8.1], ["DOCCIA", 9.55, 8.05]],
    altri: [["IND", 1.6, 8.4, {}], ["PD", 0.8, 8.4, { descrizione: "Forno" }], ["PD", 2.5, 8.4, { descrizione: "Lavastoviglie" }], ["PD", 0.1, 5.4, { descrizione: "Frigorifero" }], ["PD", 8.2, 7, { descrizione: "Lavatrice" }]] },
};
const Modelli = {
  crea(k, id, nome, sistema) {
    const m = MODELLI[k], st = statoVuoto(id, nome, sistema, m.larg, m.alt), px = v => +(M + v * S_PX).toFixed(1);
    const classi = { Soggiorno: "ordinaria", "Angolo cottura": "cottura", Cucina: "cucina", Bagno: "bagno", "Bagno 2": "bagno", Ingresso: "corridoio", Disimpegno: "corridoio", Camera: "camera", Cameretta: "camera", Ripostiglio: "ripostiglio" };
    st.locali = m.stanze.map(([n, x0, y0, x1, y1]) => ({ nome: T(n), x0: px(x0), y0: px(y0), x1: px(x1), y1: px(y1), classe: classi[n] }));
    const [q, cm] = st.scatole;
    q.x = Math.round(px(m.quadro[0])); q.y = Math.round(px(m.quadro[1])); cm.x = q.x; cm.y = Math.round(q.y - 0.6 * S_PX);
    if (!Logica.locale(st, cm.x, cm.y) || Logica.locale(st, cm.x, cm.y) !== Logica.locale(st, q.x, q.y)) { cm.x = Math.round(q.x - 0.6 * S_PX); cm.y = q.y; }
    st.sanitari = m.sanitari.map(([tipo, x, y], i) => ({ id: "Z" + (i + 1), tipo, x: px(x), y: px(y), l: SANITARI[tipo][1], p: SANITARI[tipo][2], rot: 0 }));
    for (const [tipo, x, y, o] of m.altri) {
      const loc = Logica.locale(st, px(x), px(y)).toLowerCase();
      Logica.nuovoPunto(st, tipo, px(x), px(y), o.descrizione ? { descrizione: `${T(o.descrizione)} ${loc}` } : {});
    }
    st.quadro = { kw: Spagna.attiva(st) ? 5.75 : 6, taglia: 0, comp: [] };   // piano a induzione: 3 kW non bastano
    const stanza = n => st.locali.find(r => r.nome === T(n));
    const porte = m.porte.map(([x, y, n, l]) => Aperture.nuova(st, "PORTA", px(x), px(y), { r: stanza(n), l }));
    for (const [x, y, n, l, tipo] of m.finestre) Aperture.nuova(st, tipo || "FINESTRA", px(x), px(y), { r: stanza(n), l });
    Mancanti.applica(st, porte);
    m.porte.forEach(([, , n], i) => this.interruttore(st, stanza(n), porte[i]));
    return st;
  },
  /* accanto alla porta; una luce per tasto */
  interruttore(st, r, porta) {
    const luci = st.punti.filter(p => p.locale === r.nome && CARICHI_LUCE.includes(p.tipo)).map(p => p.id);
    if (!luci.length) return;
    const c = Aperture.postoInterruttore(st, r, porta); if (!c) return;
    const p = Logica.nuovoPunto(st, "PU", c.x, c.y, {});
    p.frutti = luci.map(u => ({ c: "CMD_L", f: "luce", u: [u] }));
    p.extra = Logica.extra(p); p.contenitore = Logica.contenitoreComandi(luci.length);
  },
};
