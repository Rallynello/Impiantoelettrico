/* Quadro elettrico: catalogo dei componenti DIN, proposta dal progetto, disegno sulle barre DIN e verifiche CEI 64-8.
   Il quadro è salvato nel progetto (App.st.quadro) e passa al PC con l'esportazione. */

// g = gruppo · m = moduli DIN · p = prezzo indicativo € · In / tipi = scelte · circ = si assegna a un circuito
const CAT_QUADRO = [
  { c: "SEZ", g: "Generale", n: "Sezionatore generale 2P", m: 2, p: 22, In: [40, 63], circ: false,
    info: "Apre e chiude tutta la casa, ma non protegge: si usa quando ogni circuito ha già il suo salvavita (RCBO) e la protezione della linea è nel quadro del contatore." },
  { c: "GEN", g: "Generale", n: "Interruttore generale magnetotermico 2P", m: 2, p: 30, In: [25, 32, 40, 50, 63], circ: false,
    info: "Stacca tutta la casa e protegge la linea che arriva dal contatore. Va scelto per almeno 6 kW, quindi da 32 A in su anche con un contratto da 3 kW." },
  { c: "GEN_DIFF", g: "Generale", n: "Generale magnetotermico-differenziale 2P", m: 4, p: 95, In: [25, 32, 40], tipi: ["A", "AC"], idn: ["300 mA S", "30 mA"], circ: false,
    info: "Generale con anche il differenziale. Se è da 30 mA, quando scatta si spegne tutta la casa: meglio un selettivo «S» da 300 mA a monte dei differenziali da 30 mA." },
  { c: "SPD", g: "Protezioni", n: "Scaricatore di sovratensione (SPD) tipo 2", m: 2, p: 55, circ: false,
    info: "Protegge elettrodomestici e apparecchi da fulmini e sbalzi della rete. Per la CEI 64-8 al livello 3 serve sempre; ai livelli 1 e 2 si può evitare solo se il calcolo del rischio (CRL) dà almeno 1000." },
  { c: "PROT_V", g: "Protezioni", n: "Relè di protezione sovra/sottotensione", m: 2, p: 70, circ: false,
    info: "Stacca la casa se la tensione della rete va troppo alta o troppo bassa (es. neutro interrotto), poi la riattacca da solo." },
  { c: "DIFF", g: "Differenziali", n: "Differenziale puro 2P", m: 2, p: 48, In: [25, 40, 63], tipi: ["A", "F", "AC", "B"], idn: ["30 mA", "10 mA", "300 mA", "300 mA S"], circ: false, ruolo: "diff",
    info: "Salvavita: protegge le persone dalla scossa (30 mA, 10 mA nei bagni). Non protegge i cavi: va messo a monte di uno o più magnetotermici (quelli alla sua destra nel quadro). Da 300 mA protegge solo da incendio, non dalla scossa." },
  { c: "DIFF_RIARMO", g: "Differenziali", n: "Differenziale con riarmo automatico 2P", m: 4, p: 190, In: [25, 40, 63], tipi: ["A", "F"], idn: ["30 mA", "300 mA"], circ: false, ruolo: "diff",
    info: "Se scatta per un disturbo (es. temporale) prova a riattaccarsi da solo: utile per frigo, congelatori, pompe e case non sempre abitate." },
  { c: "RCBO", g: "Circuiti", n: "Magnetotermico-differenziale 1P+N (RCBO)", m: 2, p: 42, In: [6, 10, 13, 16, 20, 25, 32, 40], tipi: ["A", "F", "AC", "B"], idn: ["30 mA", "10 mA"], circ: true, ruolo: "rcbo",
    info: "Due in uno: protegge il cavo del circuito (sovraccarico e cortocircuito) e le persone (scossa). Uno per circuito: se scatta si spegne solo quel circuito." },
  { c: "MT", g: "Circuiti", n: "Magnetotermico 1P+N curva C", m: 1, p: 13, In: [6, 10, 13, 16, 20, 25, 32, 40], circ: true, ruolo: "mt",
    info: "Protegge il cavo da sovraccarico e cortocircuito. Non protegge dalla scossa: serve un differenziale a monte (alla sua sinistra nel quadro)." },
  { c: "MT2P", g: "Circuiti", n: "Magnetotermico 2P (bipolare) curva C", m: 2, p: 28, In: [10, 16, 20, 25, 32, 40, 50, 63], circ: true, ruolo: "mt",
    info: "Come il 1P+N ma protegge e apre anche il neutro: per linee lunghe, sottoquadri, pompe di calore, fotovoltaico e wallbox." },
  { c: "FUS", g: "Circuiti", n: "Portafusibili sezionabile 1P+N", m: 1, p: 10, circ: true, ruolo: "mt",
    info: "Per piccoli circuiti ausiliari: spie, alimentatori, centraline, campanello." },
  { c: "RELE", g: "Comandi", n: "Relè passo-passo modulare", m: 1, p: 22, circ: true,
    info: "Accende e spegne una luce da 3 o più pulsanti. Si può mettere nel quadro invece che in scatola." },
  { c: "CONT", g: "Comandi", n: "Contattore 2P 25 A", m: 1, p: 32, circ: true,
    info: "Comanda carichi grossi (boiler, pompa di calore, ricarica auto) con un segnale piccolo: timer, fotovoltaico, domotica." },
  { c: "DISTACCO", g: "Comandi", n: "Relè di distacco carichi", m: 2, p: 65, circ: false,
    info: "Spegne da solo forno o lavatrice quando superi la potenza del contatore, così non salta tutta la casa. Utile con contatori da 3 kW." },
  { c: "MINUT", g: "Comandi", n: "Temporizzatore luce scale (minuteria)", m: 1, p: 28, circ: true,
    info: "Accende le luci delle scale o del garage per qualche minuto e le spegne da solo; si comanda con pulsanti." },
  { c: "RELE_MONO", g: "Comandi", n: "Relè ausiliario monostabile", m: 1, p: 18, circ: true,
    info: "Ripete un comando: per comandare un carico grosso da un pulsante o da un modulo domotico." },
  { c: "TIMER", g: "Comandi", n: "Interruttore orario digitale", m: 2, p: 38, circ: true,
    info: "Accende e spegne a orari: luci esterne, boiler, irrigazione, insegne." },
  { c: "CREP", g: "Comandi", n: "Interruttore crepuscolare", m: 1, p: 32, circ: true,
    info: "Accende le luci esterne quando fa buio (con la sonda fuori casa)." },
  { c: "SUON", g: "Servizi", n: "Trasformatore campanello 12 V", m: 2, p: 22, circ: true,
    info: "Alimenta campanello o suoneria a bassa tensione." },
  { c: "TRASF", g: "Servizi", n: "Trasformatore di sicurezza 12/24 V AC", m: 3, p: 35, circ: true,
    info: "Bassissima tensione di sicurezza per faretti a 12 V, elettroserrature, irrigazione." },
  { c: "ALIM", g: "Servizi", n: "Alimentatore 24 V DC", m: 4, p: 48, circ: true,
    info: "Per strisce LED, domotica e accessori a bassa tensione." },
  { c: "PRESA", g: "Servizi", n: "Presa modulare da quadro", m: 3, p: 16, circ: true,
    info: "Per router, ONT della fibra o attrezzi vicino al quadro." },
  { c: "SPIA", g: "Servizi", n: "Spia presenza tensione", m: 1, p: 9, circ: false,
    info: "Luce che dice se il quadro è alimentato." },
  { c: "MISURA", g: "Servizi", n: "Misuratore di energia", m: 1, p: 45, circ: false,
    info: "Misura i consumi di casa (i modelli smart li mostrano sul telefono)." },
  { c: "MORS", g: "Servizi", n: "Morsettiera neutri + terra (PE)", m: 4, p: 14, circ: false,
    info: "Barre per collegare in ordine i neutri (uno per circuito) e i conduttori di terra." },
  { c: "SH4PM", g: "Domotica", n: "Shelly Pro 4PM (4 luci)", m: 3, p: 120, circ: true, stella: true,
    info: "Modulo domotico con 4 uscite e 4 ingressi: accende fino a 4 luci comandate dai pulsanti o dall'app." },
  { c: "SHDC", g: "Domotica", n: "Shelly Pro Dual Cover PM (2 tapparelle)", m: 3, p: 105, circ: true, stella: true,
    info: "Modulo domotico per 2 tapparelle: comandi dai pulsanti, dall'app e a orari." },
  { c: "SH1PM", g: "Domotica", n: "Shelly Pro 1PM (1 carico fino a 16 A)", m: 1, p: 55, circ: true, stella: true,
    info: "Una uscita con misura dei consumi: per una luce o un carico (boiler, pompa) comandato da app, pulsante o orari." },
  { c: "SH2PM", g: "Domotica", n: "Shelly Pro 2PM (2 luci o 1 tapparella)", m: 2, p: 85, circ: true, stella: true,
    info: "Due uscite con misura: due luci oppure una tapparella." },
  { c: "SHDIM", g: "Domotica", n: "Shelly Pro Dimmer 2PM (2 luci dimmerabili)", m: 2, p: 110, circ: true, stella: true,
    info: "Regola l'intensità di due luci dimmerabili dai pulsanti o dall'app." },
  { c: "SH3EM", g: "Domotica", n: "Shelly Pro 3EM (misura consumi / fotovoltaico)", m: 3, p: 115, circ: false,
    info: "Misura con pinze i consumi della casa (e la produzione del fotovoltaico) e li mostra sul telefono." },
  { c: "SHI4", g: "Domotica", n: "Shelly Plus i4 DC (4 ingressi)", m: 1, p: 25, circ: true, stella: true,
    info: "Ingressi in più per i pulsanti quando quelli dei moduli non bastano." },
  { c: "RIS", g: "Riserva", n: "Spazio di riserva (copriforo)", m: 1, p: 1, circ: false,
    info: "Posto vuoto per aggiungere circuiti in futuro. La norma chiede il 30 % in più dei moduli installati, almeno 2." },
];
const CATQ = Object.fromEntries(CAT_QUADRO.map(x => [x.c, x]));
const ruoloQ = x => (CATQ[x.c] || {}).ruolo;
const USCITE_Q = { SH4PM: 4, SHDC: 2, SH1PM: 1, SH2PM: 2, SHDIM: 2 };   // uscite dei moduli domotici
const isDiffQ = x => ruoloQ(x) === "diff", isMtQ = x => ruoloQ(x) === "mt", isProtQ = x => ["rcbo", "mt"].includes(ruoloQ(x));
const idnQ = x => x.idn || (["diff", "rcbo"].includes(ruoloQ(x)) ? "30 mA" : "");
const salvavitaQ = x => !/300/.test(idnQ(x));   // fino a 30 mA protegge le persone; 300 mA solo contro l'incendio
const GRUPPI_Q = ["Generale", "Protezioni", "Differenziali", "Circuiti", "Comandi", "Servizi", "Domotica", "Riserva"];
const COL_Q = { Generale: "#1C1C1E", Protezioni: "#9B4DD6", Differenziali: "#2F6FED", Circuiti: "#F2A516", Comandi: "#2E9E57",
  Servizi: "#8A8A8F", Domotica: "#0FA3B1", Riserva: "#D6D6D1" };
const TAGLIE_Q = [12, 18, 24, 36, 54, 72];
const IZ = { "1,5": 17.5, "2,5": 24, "4": 32, "6": 41, "10": 57, "16": 76 };   // portata cavi in tubo (CEI-UNEL, 2 conduttori)
const KW_IN = { 3: 32, 4.5: 32, 6: 40, 10: 50 };
const SIGLA_Q = { RCBO: "RCBO", MT: "MT", DIFF: "Δ 30mA", GEN: "GEN", GEN_DIFF: "GEN Δ", SEZ: "GEN", SPD: "SPD", FUS: "FUS", RELE: "PP",
  CONT: "KM", DISTACCO: "DIST", TIMER: "⏱", CREP: "☾", SUON: "🔔", ALIM: "24V", PRESA: "⏚", SPIA: "●", MISURA: "kWh", MORS: "N PE",
  SH4PM: "4PM", SHDC: "2×⇅", SHI4: "i4", MT2P: "MT 2P", DIFF_RIARMO: "Δ↻", PROT_V: "U<>", MINUT: "⏲", RELE_MONO: "KA",
  TRASF: "12V", SH1PM: "1PM", SH2PM: "2PM", SHDIM: "DIM", SH3EM: "3EM" };

/* marche: nome della gamma per ogni tipo di componente (le sigle complete si scelgono dal catalogo del costruttore).
   Per BTicino ci sono anche i codici già usati nel programma per PC, con il prezzo di allora (da verificare). */
const MARCHE_Q = {
  "": { nome: "Generica" },
  bticino: { nome: "BTicino", gamma: { RCBO: "Btdin GA/GC/GN", MT: "Btdin", MT2P: "Btdin", DIFF: "Btdin G", SEZ: "Btdin F72N", GEN: "Btdin", SPD: "Btdin F10", FUS: "Btdin F321N" },
    codici: { "RCBO A 10": ["GA8813A10", 148.13], "RCBO A 16": ["GA8813A16", 98.45], "RCBO F 16": ["GC8813F16", 69.99], "RCBO F 32": ["GN8813F32", 437.48],
      "SEZ 63": ["F72N63", 89.89], SPD: ["F10AP2", 304.15], FUS: ["F321N", 34.3] } },
  abb: { nome: "ABB", gamma: { RCBO: "System pro M DS201", MT: "System pro M SN201", MT2P: "System pro M S202", DIFF: "System pro M F202", DIFF_RIARMO: "System pro M F2C-ARH", SEZ: "System pro M SD202", GEN: "System pro M S202", SPD: "OVR T2", FUS: "E90" } },
  schneider: { nome: "Schneider Electric", gamma: { RCBO: "Acti9 iCV40 / iDPN Vigi", MT: "Acti9 iC40", MT2P: "Acti9 iC60", DIFF: "Acti9 iID", SEZ: "Acti9 iSW", GEN: "Acti9 iC60", SPD: "Acti9 iPRD" } },
  gewiss: { nome: "Gewiss", gamma: { RCBO: "90 RCD MDC", MT: "90 MCB MTC", MT2P: "90 MCB MT", DIFF: "90 RCD SD", DIFF_RIARMO: "90 ReStart", SEZ: "90 AM", GEN: "90 MCB MT", SPD: "90 AM LST" } },
};

const Quadro = {
  marca(q = this.q()) { return MARCHE_Q[q.marca || ""] || MARCHE_Q[""]; },
  codice(x, q = this.q()) {
    const c = this.marca(q).codici; if (!c) return null;
    return (x.idn && x.idn !== "30 mA" ? null : c[`${x.c} ${x.tipo} ${x.In}`]) || c[`${x.c} ${x.In}`] || c[x.c] || null;
  },
  nome(x, q = this.q()) {   // nome del componente con marca e gamma
    const m = this.marca(q), d = CATQ[x.c] || { n: x.c }, cod = this.codice(x, q), g = m.gamma && m.gamma[x.c];
    return d.n + (cod ? ` · ${m.nome} ${cod[0]}` : g ? ` · ${m.nome} ${g}` : "");
  },
  base(x, q = this.q()) { const c = this.codice(x, q); return Listino.base(this.chiave(x, q), c ? c[1] : (CATQ[x.c] || { p: 0 }).p); },
  prezzoDi(x, q = this.q()) { return Prezzi.di(this.chiave(x, q), this.base(x, q)); },
  chiave(x, q = this.q()) { return `quadro ${q.marca || "generico"} ${x.c}${x.In ? " " + x.In : ""}${x.tipo ? " " + x.tipo : ""}${x.idn && x.idn !== "30 mA" ? " " + x.idn : ""}`; },
  /* il quadro del progetto; se non è ancora stato aperto, la proposta (senza salvarla) */
  attuale() { return App.st.quadro && App.st.quadro.comp && App.st.quadro.comp.length ? App.st.quadro : this.proponi(); },
  q() { return App.st.quadro || (App.st.quadro = { kw: 3, taglia: 0, comp: [] }); },
  moduli(q = this.q()) { return q.comp.reduce((s, x) => s + (CATQ[x.c] || { m: 1 }).m, 0); },
  libere(q = this.q()) { return q.comp.filter(x => x.c === "RIS").length; },
  taglia(q = this.q()) {
    if (q.taglia) return q.taglia;
    const occ = this.moduli(q) - this.libere(q);
    const serve = Math.max(occ * 1.3, occ + 2);      // 30 % in più dei moduli installati, almeno 2 (CEI 64-8 37.4.1)
    return TAGLIE_Q.find(t => t >= serve) || 72;
  },
  /* i posti di riserva in fondo si ricalcolano sulla grandezza del quadro; quelli in mezzo (buchi lasciati) restano */
  normalizza(q = this.q()) {
    while (q.comp.length && q.comp[q.comp.length - 1].c === "RIS") q.comp.pop();
    const t = this.taglia(q), barra = this.barra(t);
    let celle = this.disponi(q, barra).celle;
    while (celle < t) { q.comp.push(this.nuovo("RIS")); celle++; }
    return q;
  },
  /* sistemazione sulle barre DIN: un componente non si spezza tra due file; lo spazio che avanza in fondo a una fila è libero */
  disponi(q, barra) {
    const file = [[]]; let u = 0, celle = 0;
    q.comp.forEach((x, i) => {
      const m = (CATQ[x.c] || { m: 1 }).m;
      if (u + m > barra) {
        if (u < barra) file[file.length - 1].push({ buco: barra - u, i });
        celle += barra - u; file.push([]); u = 0;
      }
      file[file.length - 1].push({ x, i }); u += m; celle += m;
    });
    return { file, celle };
  },
  barra(t) { return t <= 12 ? 12 : t === 18 || t === 54 || t === 72 ? 18 : 12; },
  prezzo(q = this.q()) { return q.comp.reduce((s, x) => s + (x.c === "RIS" ? 0 : this.prezzoDi(x, q)), 0) + Prezzi.di(`centralino ${this.taglia(q)}`, this.prezzoCentralino(this.taglia(q))); },
  prezzoCentralino(t) { return Listino.base(`centralino ${t}`, { 12: 35, 18: 45, 24: 60, 36: 85, 54: 120, 72: 150 }[t] || 150); },
  nuovo(c, extra = {}) {
    const d = CATQ[c];
    return { id: uid(), c, In: d.In ? (extra.In || d.In[Math.min(1, d.In.length - 1)]) : null,
      tipo: d.tipi ? (extra.tipo || d.tipi[0]) : null, idn: d.idn ? d.idn[0] : null, circ: extra.circ || "", et: extra.et || "" };
  },
  /* proposta: dal calcolo (foglio Quadro QPT) se c'è, altrimenti dai circuiti del progetto */
  /* circuiti che alimentano induzione, clima o lavatrice/asciugatrice: per loro serve il differenziale tipo F */
  circuitiTipoF(st = App.st) {
    const pesanti = st.punti.filter(p => ["IND", "AC"].includes(p.tipo) || (p.tipo === "PD" && /lavatr|asciug/i.test(inItaliano(p.descrizione))));
    return new Set(pesanti.map(p => p.circuito).filter(Boolean));
  },
  proponi() {
    const st = App.st, v = st.quadro || {}, q = { kw: v.kw || 3, taglia: 0, marca: v.marca || "", vista: v.vista || "disegno", acc: v.acc || {}, schema: v.schema || "rcbo", comp: [] };
    const fogli = (App.ris && App.ris.ok && App.ris.fogli) || {};
    const righe = fogli["Quadro QPT"] || [];
    q.comp.push(this.nuovo("SEZ", { In: 63, et: T("Generale") }));
    q.comp.push(this.nuovo("SPD", { et: T("Scaricatore") }));
    const prot = Object.fromEntries(righe.filter(r => r && /^C\d/.test(r[0] || "")).map(r => [r[0], String(r[2] || "")]));
    const tipoF = this.circuitiTipoF(st);
    const gruppi = q.schema === "gruppi", da = [];
    for (const c of st.circuiti) {
      const s = prot[c.id] || "";
      const In = +(s.match(/C(\d+)/) || [])[1] || +c.In_A || 16;
      const tipo = tipoF.has(c.id) ? "F" : ((s.match(/tipo (\w+)/) || [])[1] || c.tipo || "A");
      // «a gruppi»: tipo F e B restano con il loro salvavita, gli altri vanno a due a due (o più) sotto un differenziale
      if (gruppi && tipo === "A" && In <= 25) da.push({ c, In });
      else q.comp.push(this.nuovo("RCBO", { In, tipo, circ: c.id, et: c.descrizione }));
    }
    if (da.length) {   // luci e prese della stessa zona su differenziali diversi: se ne scatta uno resta comunque luce
      const n = Math.max(2, Math.ceil(da.length / 4)), file = Array.from({ length: n }, () => []);
      const luci = da.filter(x => x.In <= 10), altri = da.filter(x => x.In > 10);
      luci.forEach((x, i) => file[i % n].push(x)); altri.forEach((x, i) => file[(n - 1 - (i % n))].push(x));
      const comp = file.filter(g => g.length).flatMap((g, i) => [this.nuovo("DIFF", { In: g.reduce((t, x) => t + x.In, 0) > 40 ? 63 : 40, tipo: "A", et: `Gruppo ${i + 1}` }), ...g.map(x => this.nuovo("MT", { In: x.In, circ: x.c.id, et: x.c.descrizione }))]);
      q.comp.push(...comp);
    }
    for (const r of righe) {    // impianto domotico: moduli Shelly calcolati
      const n = +(String(r && r[2] || "").match(/(\d+) pz/) || [])[1] || 0;
      const circ = (String(r && r[0] || "").match(/su (C\d+)/) || [])[1] || "";
      const cod = /Shelly Pro 4PM/.test(r && r[0]) ? "SH4PM" : /Dual Cover/.test(r && r[0]) ? "SHDC" : null;
      if (cod) for (let i = 0; i < n; i++) q.comp.push(this.nuovo(cod, { circ }));
      if (/Alimentatore/.test(r && r[0] || "")) q.comp.push(this.nuovo("ALIM", { et: "LED / domotica" }));
    }
    q.comp.push(this.nuovo("MORS"));
    return this.normalizza(q);
  },
  /* impianto domotico: luci, tapparelle e uscite dei moduli circuito per circuito (un modulo serve solo il suo circuito) */
  stella(st, q) {
    return st.circuiti.map(c => {
      const pp = st.punti.filter(p => p.circuito === c.id), mod = q.comp.filter(x => x.circ === c.id && USCITE_Q[x.c]);
      const luci = pp.filter(p => CARICHI_LUCE.includes(p.tipo) && p.extra !== "par").length, tap = pp.filter(p => p.tipo === "T").length;
      let uluci = 0, utap = 0;
      for (const x of mod) if (x.c === "SHDC") utap += 2; else if (x.c !== "SH2PM") uluci += USCITE_Q[x.c];
      for (const x of mod) if (x.c === "SH2PM") { if (uluci < luci) uluci += 2; else utap += 1; }   // 2 luci oppure 1 tapparella
      return { c: c.id, luci, tap, uluci, utap };
    }).filter(x => x.luci || x.tap);
  },
  /* cosa può fare l'app per ogni problema trovato: [testo del bottone, funzione] */
  rimedi(titolo) {
    const st = App.st, q = this.q(), prima = x => { const i = q.comp.findIndex(y => !["SEZ", "GEN", "GEN_DIFF"].includes(y.c)); q.comp.splice(i < 0 ? q.comp.length : i, 0, x); };
    const inFondo = x => { let i = q.comp.length; while (i && ["RIS", "MORS"].includes(q.comp[i - 1].c)) i--; q.comp.splice(i, 0, x); };
    const R = {
      "Interruttore generale": [["Aggiungi il generale", () => q.comp.unshift(this.nuovo("GEN", { In: KW_IN[q.kw] }))]],
      "Scaricatore di sovratensione (SPD)": [["Aggiungi lo scaricatore", () => prima(this.nuovo("SPD", { et: T("Scaricatore") }))]],
      "Ogni circuito ha la sua protezione": [["Aggiungi le protezioni che mancano", () => {
        const F = this.circuitiTipoF(st);
        for (const c of st.circuiti) if (!q.comp.some(x => isProtQ(x) && x.circ === c.id)) inFondo(this.nuovo("RCBO", { In: +c.In_A, tipo: F.has(c.id) ? "F" : c.tipo || "A", circ: c.id, et: c.descrizione }));
      }]],
      "Protezioni senza circuito": [["Toglile", () => { q.comp = q.comp.filter(x => !(isProtQ(x) && x.circ && !st.circuiti.some(c => c.id === x.circ))); }]],
      "Interruttori non assegnati": [["Toglili", () => { q.comp = q.comp.filter(x => !isProtQ(x) || x.circ); }]],
      "Protezione adatta al cavo (In ≤ Iz)": [["Usa la corrente dei circuiti", () => { for (const x of q.comp) { const c = st.circuiti.find(k => k.id === x.circ); if (c && isProtQ(x)) x.In = +c.In_A; } }]],
      "Tipo dei differenziali": [["Metti il tipo A", () => { for (const x of q.comp) if (x.tipo === "AC") x.tipo = "A"; }]],
      "Differenziale tipo F consigliato": [["Metti il tipo F", () => { const F = this.circuitiTipoF(st); for (const x of q.comp) if (x.c === "RCBO" && F.has(x.circ)) x.tipo = "F"; }]],
      "Contatore da 3 kW con induzione": [["Aggiungi il distacco carichi", () => inFondo(this.nuovo("DISTACCO"))], ["Il contatore è da 6 kW", () => { q.kw = 6; const g = q.comp.find(x => x.c === "GEN"); if (g) g.In = KW_IN[6]; }]],
      "Generale più piccolo di un circuito": [["Alza il generale", () => { const g = q.comp.find(x => ["SEZ", "GEN", "GEN_DIFF"].includes(x.c)), m = Math.max(...q.comp.filter(isProtQ).map(x => x.In || 0)); g.In = CATQ[g.c].In.find(v => v >= m) || Math.max(...CATQ[g.c].In); }]],
      "Generale sotto i 6 kW": [["Metti il generale da 32 A", () => { const g = q.comp.find(x => ["SEZ", "GEN", "GEN_DIFF"].includes(x.c)); if (g) g.In = CATQ[g.c].In.find(v => v >= 32); }]],
      "Generale non selettivo": [["Metti 300 mA S", () => { const g = q.comp.find(x => x.c === "GEN_DIFF"); if (g) g.idn = "300 mA S"; }]],
      "Generale e potenza del contatore": [["Metti il generale giusto", () => { const g = q.comp.find(x => x.c === "GEN"); if (g) g.In = KW_IN[q.kw]; }]],
    };
    const moduli = () => {
      for (const x of q.comp) if (USCITE_Q[x.c] && !st.circuiti.some(c => c.id === x.circ)) x.circ = (this.stella(st, q).find(s => (x.c === "SHDC" ? s.utap < s.tap : s.uluci < s.luci)) || {}).c || "";
      for (const s of this.stella(st, q)) {
        for (let n = s.uluci; n < s.luci; n += 4) inFondo(this.nuovo("SH4PM", { circ: s.c }));
        for (let n = s.utap; n < s.tap; n += 2) inFondo(this.nuovo("SHDC", { circ: s.c }));
      }
    };
    for (const t of ["Uscite domotiche per le luci", "Moduli per le tapparelle"]) R[t] = [["Aggiungi i moduli che mancano", moduli]];
    for (const t of ["Il quadro è troppo piccolo", "Spazio di riserva (minimo 30 %)"]) R[t] = [["Scegli la grandezza giusta", () => { q.taglia = 0; }]];
    for (const t of ["Differenziale a monte dei magnetotermici", "Almeno 2 salvavita (CEI 64-8 cap. 37)"]) R[t] = [["Riproponi il quadro", () => { App.st.quadro = this.proponi(); }]];
    return R[titolo] || [];
  },
  verifiche(q = this.q()) {
    const st = App.st, out = [], add = (e, t, d) => out.push([e, t, d]);
    const has = c => q.comp.some(x => x.c === c);
    const gen = q.comp.find(x => ["SEZ", "GEN", "GEN_DIFF"].includes(x.c));
    add(gen ? "OK" : "NO", "Interruttore generale", gen ? `${CATQ[gen.c].n}${gen.In ? " " + gen.In + " A" : ""}` : "Manca: serve un generale per togliere corrente a tutta la casa.");
    const crl = CEI.num(CEI.d(st).crl), liv3 = Dotazioni.livello(st) === 3;
    add(has("SPD") || (!liv3 && crl >= 1000) ? "OK" : "NO", "Scaricatore di sovratensione (SPD)", has("SPD") ? "Presente" : liv3 ? "Manca: al livello 3 serve sempre." : crl >= 1000 ? `Non richiesto: CRL ${num(crl)}, almeno 1000` : "Manca: si può evitare solo se il calcolo del rischio fulmini (CRL) dà almeno 1000.");
    // ogni circuito del progetto protetto
    const prot = q.comp.filter(x => isProtQ(x) && x.circ);
    const mancano = st.circuiti.filter(c => !prot.some(x => x.circ === c.id));
    add(mancano.length ? "NO" : "OK", "Ogni circuito ha la sua protezione", mancano.length ? `Senza protezione: ${mancano.map(c => c.id).join(", ")}` : `${st.circuiti.length} circuiti protetti`);
    const liberi = q.comp.filter(x => isProtQ(x) && !x.circ);
    if (liberi.length) add("ATTENZIONE", "Interruttori non assegnati", `${liberi.map(x => `${CATQ[x.c].n} ${x.In} A`).join(", ")}: non protegge nessun circuito. Toccalo nel quadro e scegli il circuito, oppure toglilo.`);
    const orfani = prot.filter(x => !st.circuiti.some(c => c.id === x.circ));
    if (orfani.length) add("ATTENZIONE", "Protezioni senza circuito", `${orfani.map(x => x.circ).join(", ")}: il circuito non c'è più nel progetto.`);
    // magnetotermici senza differenziale a monte (a sinistra nel quadro)
    const diffGen = !!(gen && gen.c === "GEN_DIFF" && gen.idn === "30 mA");
    let diff = diffGen;
    const scoperti = [];
    for (const x of q.comp) {
      if (isDiffQ(x)) diff = salvavitaQ(x) || diffGen;
      if (isMtQ(x) && x.c !== "FUS" && !diff) scoperti.push(x.circ || CATQ[x.c].n);
    }
    if (q.comp.some(x => isMtQ(x) && x.c !== "FUS")) add(scoperti.length ? "NO" : "OK", "Differenziale a monte dei magnetotermici", scoperti.length ? `Senza salvavita contro la scossa: ${scoperti.join(", ")}. Mettili a destra di un differenziale o usa RCBO.` : "Ogni magnetotermico è sotto un differenziale");
    // protezione e cavo
    const cavo = [], poco = [];
    for (const x of prot) {
      const c = st.circuiti.find(k => k.id === x.circ);
      if (!c || !x.In) continue;
      const iz = IZ[String(c.sez_d).replace(".", ",")];
      if (iz && x.In > iz) cavo.push(`${c.id}: ${x.In} A su cavo ${c.sez_d} mm² (porta ${iz} A)`);
      if (c.Ib && x.In < +c.Ib) poco.push(`${c.id}: ${x.In} A ma il carico arriva a ${c.Ib} A`);
    }
    add(cavo.length ? "NO" : "OK", "Protezione adatta al cavo (In ≤ Iz)", cavo.join("; ") || "Ogni protezione è adatta alla sezione del suo cavo");
    if (poco.length) add("ATTENZIONE", "Protezione troppo piccola", poco.join("; ") + " → scatterebbe spesso");
    // tipo dei differenziali
    const ac = q.comp.filter(x => x.tipo === "AC").map(x => x.circ || CATQ[x.c].n);
    add(ac.length ? "ATTENZIONE" : "OK", "Tipo dei differenziali", ac.length ? `Tipo AC su ${ac.join(", ")}: oggi si usa almeno il tipo A (tipo F per lavatrice, induzione, clima e pompe di calore).` : "Tipo A o F: adatti agli apparecchi moderni");
    const nonF = [...this.circuitiTipoF(st)].filter(c => q.comp.some(x => x.circ === c && x.c === "RCBO" && x.tipo !== "F"));
    if (nonF.length) add("ATTENZIONE", "Differenziale tipo F consigliato", `${nonF.join(", ")}: alimentano induzione, clima o lavatrice, meglio tipo F.`);
    // più differenziali: un guasto non lascia al buio la casa
    const nDiff = q.comp.filter(x => (isDiffQ(x) || ruoloQ(x) === "rcbo") && salvavitaQ(x)).length;
    add(nDiff >= 2 ? "OK" : "NO", "Almeno 2 salvavita (CEI 64-8 cap. 37)", nDiff >= 2 ? `${nDiff} dispositivi differenziali: se ne scatta uno, il resto della casa resta acceso` : "Con un solo differenziale un guasto spegne tutta la casa.");
    // generale e potenza
    if (gen && gen.In) {
      const maxIn = Math.max(0, ...prot.map(x => x.In || 0));
      if (gen.In < maxIn) add("NO", "Generale più piccolo di un circuito", `Generale ${gen.In} A, ma c'è un circuito da ${maxIn} A`);
      if (gen.c === "GEN" && KW_IN[q.kw] && gen.In > KW_IN[q.kw] + 10) add("ATTENZIONE", "Generale e potenza del contatore", `Per ${String(q.kw).replace(".", ",")} kW basta un generale da ${KW_IN[q.kw]} A.`);
    }
    if (q.kw <= 3 && st.punti.some(p => p.tipo === "IND") && !has("DISTACCO"))
      add("ATTENZIONE", "Contatore da 3 kW con induzione", "Induzione + forno o lavatrice superano i 3 kW: aggiungi un relè di distacco carichi o aumenta la potenza.");
    // spazio di riserva
    const t = this.taglia(q), occ = this.moduli(q) - this.libere(q), lib = t - occ;
    if (occ > t) add("NO", "Il quadro è troppo piccolo", `Servono ${occ} moduli, il quadro ne ha ${t}.`);
    else add(lib >= Math.max(2, Math.ceil(occ * 0.3)) ? "OK" : "NO", "Spazio di riserva (minimo 30 %)", `${occ} moduli occupati e ${lib} liberi (${Math.round(lib / occ * 100)} % in più)`);
    if (st.sistema === "stella") {
      const s = this.stella(st, q), testo = (k, n) => s.filter(x => x[k]).map(x => `${x.c}: ${x[k]} ${n}, ${x["u" + k]} uscite`).join("; ");
      if (s.some(x => x.luci)) add(s.every(x => x.uluci >= x.luci) ? "OK" : "NO", "Uscite domotiche per le luci", testo("luci", "luci"));
      if (s.some(x => x.tap)) add(s.every(x => x.utap >= x.tap) ? "OK" : "NO", "Moduli per le tapparelle", testo("tap", "tapparelle"));
      const senza = q.comp.filter(x => USCITE_Q[x.c] && !st.circuiti.some(c => c.id === x.circ)).length;
      if (senza) add("ATTENZIONE", "Moduli domotici senza circuito", `${senza === 1 ? "1 modulo non ha" : `${senza} moduli non hanno`} un circuito: ogni modulo prende fase e neutro dal circuito che comanda.`);
    }
    return out;
  },
};

/* ===================== schermata Quadro ===================== */
function apriQuadro() {
  if (App.editor && App.editor.collega) App.editor.fineCollega();
  if (!App.st.quadro || !App.st.quadro.comp || !App.st.quadro.comp.length) App.editor.cambia(() => App.st.quadro = Quadro.proponi());
  mostra("quadro");
  disegnaQuadro();
}
$("#q-indietro").onclick = () => mostra("editor");
$("#q-condividi").onclick = () => condividiQuadro();
function cambiaQuadro(fn) { App.editor.cambia(() => { fn(); Quadro.normalizza(); }); disegnaQuadro(); }

function bloccoHTML(x, i) {
  const d = CATQ[x.c] || { n: x.c, m: 1, g: "Servizi" };
  if (x.c === "RIS") return `<button class="modulo vuoto-mod" data-i="${i}" style="grid-column:span 1" aria-label="Riserva"></button>`;
  const q = Quadro.q();
  return `<button class="modulo" data-i="${i}" style="grid-column:span ${d.m};--g:${COL_Q[d.g]}" aria-label="${esc(d.n)}">
    <span class="faccia">${Dispositivi.html(x, q, q.vista === "foto")}</span><span class="circ">${esc(x.circ || SIGLA_Q[x.c] || "")}</span></button>`;
}
function disegnaQuadro() {
  const q = Quadro.q(), t = Quadro.taglia(q), barra = Quadro.barra(t);
  const occ = Quadro.moduli(q) - Quadro.libere(q);
  const ver = Quadro.verifiche(q), no = ver.filter(v => v[0] === "NO").length, att = ver.filter(v => v[0] === "ATTENZIONE").length;
  const file = Quadro.disponi(q, barra).file.map(f => f.map(e => e.x ? bloccoHTML(e.x, e.i)
    : Array(e.buco).fill(`<button class="modulo vuoto-mod" data-buco="${e.i}" aria-label="Posto libero"></button>`).join("")));
  const nFile = Math.max(Math.ceil(t / barra), file.length);
  while (file.length < nFile) file.push([]);
  const seg = (id, val, voci) => `<div class="segmenti" id="${id}">${voci.map(([v, tt]) => `<button data-v="${v}" class="${String(v) === String(val) ? "attivo" : ""}">${tt}</button>`).join("")}</div>`;
  const schema = q.schema || "rcbo";
  $("#q-contenuto").innerHTML = `
    <div class="cartellini">
      <div class="cartellino ${occ > t ? "no" : ""}"><div class="num">${occ}/${t}</div><div class="lab">moduli occupati</div></div>
      <button class="cartellino ${no ? "no" : att ? "att" : "ok"}" id="q-vai-ver"><div class="num">${no ? no + " ✖" : att ? att + " ⚠" : "✔"}</div><div class="lab">${no ? "errori" : att ? "da controllare" : "quadro a posto"} ›</div></button>
    </div>
    ${seg("q-vista", q.vista || "disegno", [["disegno", "Disegno"], ["foto", "Foto"]])}
    ${q.vista === "foto" ? `<p class="descr">${q.comp.some(x => x.c !== "RIS" && !Dispositivi.foto(x, q)) ? "Dove la foto non c'è vedi il disegno: tocca il componente per metterne una tua. " : ""}Le foto dei produttori si caricano dal loro sito, quindi serve internet.</p>` : ""}
    <div class="quadro-vista">
      <div class="quadro-nome">Quadro da ${t} moduli · ${nFile} ${nFile === 1 ? "fila" : "file"} da ${barra}</div>
      ${file.map(f => `<div class="barra-din" style="grid-template-columns:repeat(${barra},minmax(${q.vista === "foto" ? 44 : 27}px,1fr))">${f.join("")}</div>`).join("")}
    </div>
    <p class="descr centro">Tocca un componente per cambiarlo. I differenziali proteggono quelli alla loro destra.</p>
    <div class="riga-bottoni"><button class="bottone primario" id="q-aggiungi">＋ Aggiungi</button><button class="bottone" id="q-proponi">✨ Riproponi</button></div>
    <div class="riquadro"><h4>Impostazioni</h4><div style="padding:0 14px 12px">
      <div class="campo" style="padding-top:4px"><label>Marca</label><select id="q-marca">${Object.entries(MARCHE_Q).map(([k, m]) => `<option value="${k}" ${k === (q.marca || "") ? "selected" : ""}>${esc(m.nome)}</option>`).join("")}</select></div>
      <p class="descr" style="margin-top:12px">Come sono protetti i circuiti</p>${seg("q-schema", schema, [["rcbo", "Un salvavita per circuito"], ["gruppi", "Salvavita a gruppi"]])}
      <p class="descr" style="font-size:13px">${schema === "gruppi" ? "Un differenziale protegge più circuiti: costa meno, ma se scatta si spegne tutto il gruppo." : "Se scatta un salvavita si spegne solo quel circuito: più comodo, costa e occupa di più."}</p>
      <p class="descr">Potenza del contatore</p>${seg("q-kw", q.kw, [[3, "3 kW"], [4.5, "4,5 kW"], [6, "6 kW"], [10, "10 kW"]])}
      <p class="descr">Grandezza del quadro</p>${seg("q-taglia", q.taglia, [[0, "Auto"], ...TAGLIE_Q.map(x => [x, x])])}</div></div>
    <div class="riquadro"><h4 id="q-ver">Verifiche</h4>${ver.map((v, i) => `<button class="voce voce-bottone" data-ver="${i}"><span class="esito ${v[0]}">${v[0] === "ATTENZIONE" ? "!" : v[0]}</span><div class="testo">${esc(v[1])}<small>${esc(v[2])}</small></div><span class="qta">›</span></button>`).join("")}</div>
    <div class="riquadro"><h4>Componenti (${q.comp.filter(x => x.c !== "RIS").length})</h4>${q.comp.map((x, i) => x.c === "RIS" ? "" : `<button class="voce voce-bottone" data-i="${i}">
      <span class="pallino" style="background:${COL_Q[(CATQ[x.c] || {}).g] || "#ccc"}"></span>
      <div class="testo">${esc(Quadro.nome(x, q))}<small>${[x.circ, x.In && x.In + " A", x.tipo && "tipo " + x.tipo, x.idn, (CATQ[x.c] || {}).m + " mod.", x.et].filter(Boolean).map(esc).join(" · ")}</small></div>
      <span class="qta">${num(Quadro.prezzoDi(x, q), 2)} €</span></button>`).join("")}
      <div class="voce"><div class="testo"><b>Totale indicativo</b><small>componenti, accessori e centralino da ${t} moduli (${num(Prezzi.di(`centralino ${t}`, Quadro.prezzoCentralino(t)))} €)</small></div><span class="qta">${num(Quadro.prezzo(q) + Accessori.totale(q))} €</span></div></div>
    ${Accessori.html(q)}
    <p class="nota">Proposta indicativa: codici, potere di interruzione (almeno 4,5–6 kA) e scelte finali vanno confermati dall'installatore abilitato.</p>`;
  const el = $("#q-contenuto");
  el.querySelectorAll("[data-i]").forEach(b => b.onclick = () => modificaComponente(+b.dataset.i));
  el.querySelectorAll("[data-buco]").forEach(b => b.onclick = () => catalogoQuadro(+b.dataset.buco));
  const acc = Accessori.voci(q);
  el.querySelectorAll("[data-acc]").forEach(b => b.onclick = () => Accessori.apri(q, acc[+b.dataset.acc]));
  $("#q-vai-ver").onclick = () => $("#q-ver").scrollIntoView({ behavior: "smooth", block: "start" });
  el.querySelectorAll("[data-ver]").forEach(b => b.onclick = () => Norme.apriQuadro(ver[+b.dataset.ver]));
  el.querySelectorAll("#q-vista button").forEach(b => b.onclick = () => cambiaQuadro(() => q.vista = b.dataset.v));
  $("#q-marca").onchange = e => cambiaQuadro(() => q.marca = e.target.value);
  el.querySelectorAll("#q-schema button").forEach(b => b.onclick = async () => {
    if (b.dataset.v === schema) return;
    if (await conferma("Cambiare schema?", "Rifaccio la proposta del quadro: le modifiche fatte a mano si perdono (puoi annullare dall'editor con ↶).", "Cambia"))
      cambiaQuadro(() => { q.schema = b.dataset.v; App.st.quadro = Quadro.proponi(); });
  });
  $("#q-aggiungi").onclick = () => catalogoQuadro();
  $("#q-proponi").onclick = async () => {
    if (await conferma("Riproporre il quadro?", "Rifaccio la proposta dai circuiti del progetto: le modifiche fatte a mano al quadro si perdono (puoi annullare dall'editor con ↶).", "Riproponi")) {
      cambiaQuadro(() => App.st.quadro = Quadro.proponi());
    }
  };
  [["q-kw", "kw"], ["q-taglia", "taglia"]].forEach(([id, k]) => el.querySelectorAll(`#${id} button`).forEach(b => b.onclick = () => cambiaQuadro(() => {
    q[k] = +b.dataset.v;
    if (k === "kw") { const g = q.comp.find(x => x.c === "GEN"); if (g) g.In = KW_IN[q.kw]; }
  })));
}

function catalogoQuadro(posizione) {
  const stella = App.st.sistema === "stella";
  foglio(`<h3>Aggiungi al quadro</h3><p class="descr">Tocca un componente: viene messo ${posizione != null ? "in quel posto" : "nel primo posto libero"}.</p>
    ${campoCerca("Cerca: differenziale, 30 mA, Shelly, timer…")}
    ${GRUPPI_Q.filter(g => g !== "Riserva").map(g => {
      const voci = CAT_QUADRO.filter(x => x.g === g && (!x.stella || stella || g !== "Domotica"));
      return voci.length ? `<div class="riquadro"><h4>${g}</h4>${voci.map(x => `<button class="voce voce-bottone" data-c="${x.c}">
        <span class="pallino" style="background:${COL_Q[g]}"></span><div class="testo">${esc(x.n)}<small>${esc(x.info)}</small></div>
        <span class="qta">${x.m} mod.</span></button>`).join("")}</div>` : "";
    }).join("")}
    <div class="azioni"><button class="bottone" onclick="chiudiFoglio()">Chiudi</button></div>`, {
    dopo: el => (attivaCerca(el, "[data-c]", ".riquadro"), el).querySelectorAll("[data-c]").forEach(b => b.onclick = () => {
      chiudiFoglio();
      const q = Quadro.q(), nuovo = Quadro.nuovo(b.dataset.c);
      cambiaQuadro(() => {
        let i = posizione != null ? posizione : q.comp.findIndex(x => x.c === "RIS");
        if (i < 0) { q.comp.push(nuovo); return; }
        q.comp.splice(i, 0, nuovo);
        // occupa i posti di riserva che seguono (il componente prende il loro spazio)
        let da = CATQ[nuovo.c].m;
        for (let j = i + 1; j < q.comp.length && da > 0;) { if (q.comp[j].c === "RIS") { q.comp.splice(j, 1); da--; } else j++; }
      });
      const idx = Quadro.q().comp.indexOf(nuovo);
      if (CATQ[nuovo.c].circ || CATQ[nuovo.c].In) modificaComponente(idx);
    }) });
}

function modificaComponente(i) {
  const q = Quadro.q(), x = q.comp[i];
  if (!x) return;
  if (x.c === "RIS") return catalogoQuadro(i);
  const d = CATQ[x.c];
  const opz = (vals, sel) => vals.map(v => `<option value="${esc(v)}" ${String(v) === String(sel) ? "selected" : ""}>${esc(v)}</option>`).join("");
  const circ = App.st.circuiti.map(c => [c.id, `${c.id} · ${c.descrizione}`]);
  foglio(`<h3><span class="pallino" style="background:${COL_Q[d.g]};width:18px;height:18px"></span>${esc(d.n)}</h3>
    ${Quadro.nome(x, q) !== d.n ? `<p class="descr"><b>${esc(Quadro.nome(x, q).slice(d.n.length + 3))}</b></p>` : ""}
    <div class="dispositivo"><span class="faccia" style="aspect-ratio:${d.m * 36}/100">${Dispositivi.html(x, q, q.vista === "foto")}</span>
      <div><p class="descr">${esc(d.info)}</p><button class="bottone piccolo" id="m-foto">📷 ${Dispositivi.mie()[Quadro.chiave(x, q)] ? "Togli la mia foto" : "Metti una foto"}</button></div></div>
    ${q.vista === "foto" && (Dispositivi.foto(x, q) || {}).simile ? `<p class="descr">Foto di un modello simile della stessa serie.</p>` : ""}
    <div class="campo"><label>Prezzo</label><button class="prezzo ${Prezzi.mio(Quadro.chiave(x, q)) ? "mio" : Listino.di(Quadro.chiave(x, q)) ? "trovato" : "dubbio"}" id="m-prezzo">${euro(Quadro.prezzoDi(x, q))}${Prezzi.mio(Quadro.chiave(x, q)) || Listino.di(Quadro.chiave(x, q)) ? "" : " · da verificare"}</button></div>
    ${d.In ? `<div class="campo"><label>Corrente nominale</label><select id="m-In">${opz(d.In.map(v => v + " A"), x.In + " A")}</select></div>` : ""}
    ${d.tipi ? `<div class="campo"><label>Tipo differenziale</label><select id="m-tipo">${opz(d.tipi, x.tipo)}</select></div>` : ""}
    ${d.idn ? `<div class="campo"><label>Sensibilità</label><select id="m-idn">${opz(d.idn, x.idn)}</select></div>` : ""}
    ${d.circ ? `<div class="campo"><label>Circuito</label><select id="m-circ"><option value="">—</option>${circ.map(([v, t]) => `<option value="${esc(v)}" ${v === x.circ ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>` : ""}
    <div class="campo"><label>Etichetta</label><input type="text" id="m-et" value="${esc(x.et || "")}" placeholder="es. Luci cucina"></div>
    <div class="riga-bottoni"><button class="bottone" data-a="su">◀ Sposta</button><button class="bottone" data-a="giu">Sposta ▶</button><button class="bottone" data-a="dup">⧉ Copia</button></div>
    <div class="azioni"><button class="bottone pericolo" data-a="del">🗑 Togli</button><button class="bottone primario" data-a="ok">Fatto</button></div>`, {
    dopo: el => {
      const leggi = () => cambiaQuadro(() => {
        if ($("#m-In", el)) x.In = parseInt($("#m-In", el).value, 10);
        if ($("#m-tipo", el)) x.tipo = $("#m-tipo", el).value;
        if ($("#m-idn", el)) x.idn = $("#m-idn", el).value;
        if ($("#m-circ", el)) {
          x.circ = $("#m-circ", el).value;
          const c = App.st.circuiti.find(k => k.id === x.circ);
          if (c && !x.et) x.et = c.descrizione;
        }
        x.et = $("#m-et", el).value.trim() || x.et;
      });
      $("#m-foto", el).onclick = () => {
        const k = Quadro.chiave(x, q), rifai = () => { cambiaQuadro(() => q.vista = "foto"); modificaComponente(i); };
        if (Dispositivi.mie()[k]) { Dispositivi.imposta(k, null); rifai(); } else Dispositivi.scegli(k, rifai);
      };
      $("#m-prezzo", el).onclick = () => Prezzi.modifica(Quadro.chiave(x, q), Quadro.nome(x, q), "pz", Quadro.base(x, q), () => { disegnaQuadro(); modificaComponente(i); });
      el.querySelectorAll("select").forEach(s => s.onchange = leggi);
      $("#m-et", el).onchange = leggi;
      el.querySelectorAll("[data-a]").forEach(b => b.onclick = () => {
        const a = b.dataset.a;
        if (a === "ok") return chiudiFoglio();
        if (a === "del") { chiudiFoglio(); return cambiaQuadro(() => q.comp.splice(i, 1, ...Array(d.m).fill(0).map(() => Quadro.nuovo("RIS")))); }
        if (a === "dup") { chiudiFoglio(); return cambiaQuadro(() => q.comp.splice(i + 1, 0, { ...copia(x), id: uid() })); }
        const j = a === "su" ? i - 1 : i + 1;
        if (j < 0 || j >= q.comp.length) return;
        cambiaQuadro(() => { [q.comp[i], q.comp[j]] = [q.comp[j], q.comp[i]]; });
        modificaComponente(j);
      });
    } });
}

/* immagine del quadro con la legenda (da mandare all'elettricista o stampare) */
async function condividiQuadro() {
  const q = Quadro.q(), t = Quadro.taglia(q), barra = Quadro.barra(t);
  const mw = 64, H = 150, pad = 30;
  const file = Quadro.disponi(q, barra).file.map(f => f.map(e => e.x || { c: "RIS", buco: e.buco }));
  const nF = Math.max(Math.ceil(t / barra), file.length);
  const vere = q.comp.filter(x => x.c !== "RIS");
  const W = Math.max(barra * mw + pad * 2, 1000), Hq = nF * (H + 40) + 90, Hl = 40 + vere.length * 30;
  const c = document.createElement("canvas"); c.width = W; c.height = Hq + Hl + 30;
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#1C1C1E"; g.font = "700 26px -apple-system, Segoe UI, sans-serif"; g.fillText(`Quadro elettrico – ${App.rec.nome}`, pad, 40);
  g.font = "16px -apple-system, Segoe UI, sans-serif"; g.fillStyle = "#6B6B70"; g.fillText(`${t} moduli DIN · ${nF} file da ${barra}`, pad, 64);
  let n = 0;
  for (let f = 0; f < nF; f++) {
    const y = 90 + f * (H + 40);
    g.fillStyle = "#EDEDE8"; g.fillRect(pad - 10, y - 10, barra * mw + 20, H + 20);
    g.fillStyle = "#B8B8B2"; g.fillRect(pad - 10, y + H / 2 - 4, barra * mw + 20, 8);
    let xm = 0;
    for (const x of file[f] || []) {
      const d = x.buco ? { m: x.buco } : CATQ[x.c] || { m: 1, g: "Servizi", n: x.c }, X = pad + xm * mw, w = d.m * mw - 4;
      xm += d.m;
      if (x.c === "RIS") { g.strokeStyle = "#C8C8C2"; g.setLineDash([6, 5]); g.strokeRect(X + 2, y + 6, w, H - 12); g.setLineDash([]); continue; }
      n++;
      g.fillStyle = "#fff"; g.strokeStyle = "#888"; g.lineWidth = 1.5; g.fillRect(X + 2, y, w, H); g.strokeRect(X + 2, y, w, H);
      g.fillStyle = COL_Q[d.g]; g.fillRect(X + 2, y, w, 10);
      g.fillStyle = "#1C1C1E"; g.textAlign = "center"; g.font = "700 20px -apple-system, Segoe UI, sans-serif";
      g.fillText(String(n), X + 2 + w / 2, y + 38);
      g.font = "600 13px -apple-system, Segoe UI, sans-serif"; g.fillStyle = "#6B6B70";
      g.fillText(SIGLA_Q[x.c] || "", X + 2 + w / 2, y + 64);
      g.fillStyle = "#1C1C1E"; g.font = "600 15px -apple-system, Segoe UI, sans-serif";
      g.fillText(x.In ? `${x.In}A${x.tipo ? " " + x.tipo : ""}` : "", X + 2 + w / 2, y + 90);
      g.fillText(x.circ || "", X + 2 + w / 2, y + 116);
      g.textAlign = "left";
      x._n = n;
    }
  }
  let y = Hq + 10;
  g.fillStyle = "#1C1C1E"; g.font = "700 18px -apple-system, Segoe UI, sans-serif"; g.fillText("Legenda", pad, y); y += 28;
  g.font = "15px -apple-system, Segoe UI, sans-serif";
  for (const x of vere) {
    const d = CATQ[x.c];
    g.fillText(`${x._n}. ${Quadro.nome(x, q)}${x.In ? " " + x.In + " A" : ""}${x.tipo ? " tipo " + x.tipo : ""}${x.circ ? " – " + x.circ : ""}${x.et ? " " + x.et : ""}`, pad, y);
    delete x._n; y += 30;
  }
  const blob = await new Promise(ok => c.toBlob(ok, "image/png"));
  condividi(blob, nomeFile(App.rec.nome) + `_${T("quadro")}.png`, T("Quadro elettrico"));
}
