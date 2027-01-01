/* Regole della Spagna: Reglamento electrotécnico para baja tensión (REBT, RD 842/2002), testo pubblico del BOE.
   Le schermate sono le stesse dell'Italia: qui ci sono soglie, verifiche, articoli e fonti. Portate, tubi e circuiti del
   calcolo sono in py/spagna.py. Il progetto di nuovo REBT (notificato all'UE nel 2025) non è ancora in vigore. */

const PLC = "https://www.plcmadrid.es/", BOE_REBT = "https://www.boe.es/buscar/pdf/2002/BOE-A-2002-18099-consolidado.pdf";
const FONTI_ES = {
  boe: ["BOE, REBT testo consolidato (RD 842/2002)", BOE_REBT],
  itc4: ["ITC-BT-04, documentazione e messa in servizio", PLC + "wp-content/uploads/ITC-BT-04.pdf"],
  itc10: ["ITC-BT-10, previsione dei carichi", "https://normatia.com/es/normativa/rebt/2025/itc-bt-10-prevision-de-cargas-para-suministros-en-baja-tension/"],
  itc15: ["ITC-BT-15, linea dal contatore (derivación individual)", PLC + "documentos-rebt/ITC-15.pdf"],
  itc17: ["ITC-BT-17, quadro generale e protezioni", PLC + "wp-content/uploads/ITC-BT-17.pdf"],
  itc18: ["ITC-BT-18, impianto di terra", PLC + "documentos-rebt/ITC-18.pdf"],
  itc19: ["ITC-BT-19, prescrizioni generali", PLC + "wp-content/uploads/rebt/itc19/ITC-BT-19.pdf"],
  guia19: ["Guida tecnica BT-19, portate dei cavi", PLC + "wp-content/uploads/guia_bt_19_feb09R2.pdf"],
  itc21: ["ITC-BT-21, tubi", PLC + "documentos-rebt/ITC-21.pdf"],
  guia23: ["Guida tecnica BT-23, sovratensioni", PLC + "wp-content/uploads/rebt/itc23/guia_bt_23_nov17R3.pdf"],
  itc25: ["ITC-BT-25, circuiti e punti minimi delle case", PLC + "wp-content/uploads/ITC-BT-25.pdf"],
  guia25: ["Guida tecnica BT-25", "https://www.etsist.upm.es/estaticos/catedra-coitt/web_ICT/Documentacion/guiaREBT25.pdf"],
  itc26: ["ITC-BT-26, installazione nelle case", PLC + "wp-content/uploads/rebt/itc26/ITC-BT-26.pdf"],
  itc27: ["ITC-BT-27, locali con vasca o doccia", PLC + "wp-content/uploads/ITC-BT-27.pdf"],
  itc30: ["ITC-BT-30, locali bagnati ed esterni", PLC + "wp-content/uploads/ITC-BT-30.pdf"],
  itc47: ["ITC-BT-47, motori", PLC + "wp-content/uploads/ITC-BT-47.pdf"],
  itc52: ["BOE, RD 1053/2014 (ITC-BT-52, ricarica dei veicoli)", "https://www.boe.es/buscar/pdf/2014/BOE-A-2014-13681-consolidado.pdf"],
};
/* articolo e fonte delle voci che non li portano già con sé; [] = buona tecnica, senza un articolo del REBT */
const RIF_ES = [
  [/Ib <= In <= Iz|Protezione adatta|Protezione troppo|raggruppamento/, "ITC-BT-19, 2.2.3", ["itc19", "guia19"]], [/caduta di tensione/, "ITC-BT-25, 3", ["itc25"]],
  [/PE >=|neutro con la stessa|blu solo neutro/, "ITC-BT-19, 2.2 e 2.3", ["itc19"]], [/tubo abbastanza/, "ITC-BT-21, tabella 5", ["itc21"]],
  [/prese 16 A protette|sezione minima/, "ITC-BT-25, tabella 1", ["itc25"]], [/Dotazione minima/, "ITC-BT-25, tabella 2", ["itc25"]],
  [/Interruttore generale/, "ITC-BT-25, 2.1 e ITC-BT-17", ["itc25", "itc17"]], [/Ogni circuito ha/, "ITC-BT-17, 1.2", ["itc17"]], [/Differenziale a monte/, "ITC-BT-25, 2.1", ["itc25", "itc17"]],
  [/Scaricatore/, "ITC-BT-23", ["guia23"]], [/tipo B/, "ITC-BT-52, 6.1", ["itc52"]],
];
/* circuiti della ITC-BT-25, tabella 1: [corrente massima della protezione, sezione minima, punti al massimo, nome] */
const C_ES = { C1: [10, 1.5, 30, "luci"], C2: [16, 2.5, 20, "prese e frigorifero"], C3: [25, 6, 2, "cucina e forno"], C4: [20, 4, 3, "lavatrice, lavastoviglie e scaldabagno"],
  C5: [16, 2.5, 6, "prese di bagno e piano cucina"], C9: [25, 6, 99, "climatizzazione"], C10: [16, 2.5, 1, "asciugatrice"], C13: [40, 2.5, 1, "ricarica auto"] };
const KW_ES = [[5.75, "5,75 kW"], [7.36, "7,36 kW"], [9.2, "9,2 kW"], [11.5, "11,5 kW"], [14.49, "14,49 kW"]];   // 230 V × 25, 32, 40, 50, 63 A
const IZ_ES = { "1,5": 15, "2,5": 21, "4": 27, "6": 36, "10": 50, "16": 66 }, IZ3_ES = { "1,5": 13.5, "2,5": 18.5, "4": 24, "6": 32, "10": 44, "16": 59 };   // 40 °C, guida BT-19
/* circuiti pronti, come in py/spagna.py */
const CIRC_PRONTI_ES = [["Luci (C1)", 10, "A", "1,5", "1,5", 4], ["Prese e frigorifero (C2)", 16, "A", "2,5", "2,5", 10], ["Cucina e forno (C3)", 25, "A", "6", "6", 24], ["Lavatrice (C4)", 16, "A", "2,5", "2,5", 10],
  ["Lavastoviglie (C4)", 16, "A", "2,5", "2,5", 10], ["Scaldabagno (C4)", 16, "A", "2,5", "2,5", 10], ["Prese bagno e piano cucina (C5)", 16, "A", "2,5", "2,5", 10], ["Climatizzazione (C9)", 25, "A", "6", "6", 20],
  ["Asciugatrice (C10)", 16, "A", "2,5", "2,5", 10], ["Ricarica auto (C13)", 32, "A", "6", "6", 32], ["Esterni, cancello e irrigazione", 16, "A", "2,5", "2,5", 10]];

/* testi delle schermate che parlano di regole italiane: in Spagna dicono questo */
const TESTI_ES = {
  "Dati per la verifica CEI": "Dati per la verifica",
  "Nell'ordine della CEI 64-8 parte 6. Se una prova non va, sistema il difetto e rifai anche quelle prima. Le prove con strumenti e in tensione le fa l'installatore abilitato.": "Se una prova non va, sistema il difetto e rifai anche quelle prima. Le prove con strumenti e in tensione le fa l'installatore abilitato.",
  "Il collaudo e la dichiarazione di conformità (DM 37/08) vanno firmati da un installatore abilitato: questa pagina ti aiuta a non dimenticare nulla.": "Le verifiche e il certificato di installazione (ITC-BT-04) vanno firmati da un'impresa installatrice abilitata: questa pagina ti aiuta a non dimenticare nulla.",
  "pagina da stampare o allegare alla dichiarazione di conformità": "pagina da stampare o allegare al certificato di installazione",
  "Almeno 1 MΩ. Un impianto nuovo di solito supera di molto questo valore.": "Almeno 0,5 MΩ (ITC-BT-19, tabella 3). Un impianto nuovo di solito supera di molto questo valore.",
  "Il conduttore di protezione dell'impianto di terra deve raggiungere il quadro di casa, anche per lo scaricatore (art. 37.4.1).": "Il conduttore di protezione dell'impianto di terra deve raggiungere il quadro di casa, anche per lo scaricatore.",
  "Dopo cavi e morsetti deve restare libero circa il 30 % del volume (art. 37.2).": "Le scatole devono essere profonde almeno 40 mm e larghe almeno 60 mm (ITC-BT-21).",
  "Protegge elettrodomestici e apparecchi da fulmini e sbalzi della rete. Per la CEI 64-8 al livello 3 serve sempre; ai livelli 1 e 2 si può evitare solo se il calcolo del rischio (CRL) dà almeno 1000.": "Protegge elettrodomestici e apparecchi da fulmini e sbalzi della rete. In Spagna è obbligatorio se la linea che arriva in casa è aerea, se c'è un parafulmine o se si ricarica l'auto.",
  "Protegge da fulmini e sbalzi tutte e tre le fasi e il neutro. Per la CEI 64-8 al livello 3 serve sempre; ai livelli 1 e 2 si può evitare solo se il calcolo del rischio (CRL) dà almeno 1000.": "Protegge da fulmini e sbalzi tutte e tre le fasi e il neutro. In Spagna è obbligatorio se la linea che arriva in casa è aerea, se c'è un parafulmine o se si ricarica l'auto.",
  "Stacca tutta la casa e protegge la linea che arriva dal contatore. Va scelto per almeno 6 kW, quindi da 32 A in su anche con un contratto da 3 kW.": "Stacca tutta la casa e la protegge dal sovraccarico. In Spagna è da almeno 25 A e interrompe almeno 4500 A.",
  "Posto vuoto per aggiungere circuiti in futuro. La norma chiede il 30 % in più dei moduli installati, almeno 2.": "Posto vuoto per aggiungere circuiti in futuro.",
  "Casa o box di casa: controllo anche prese, luci e circuiti minimi della CEI 64-8.": "Casa o box di casa: controllo anche prese, luci e circuiti minimi del REBT.",
};
/* spiegazioni diverse da quelle italiane (js/norme.js): vengono prima */
const SPIEGA_ES = [
  [/caduta di tensione/, "Sui percorsi lunghi una parte della tensione si perde nel cavo. In Spagna si conta con la corrente dell'interruttore e il limite nelle case è il 3 %.", "Aumenta la sezione della dorsale, accorcia il percorso avvicinando la scatola, o dividi il circuito."],
  [/tubo abbastanza/, "La tabella 5 della ITC-BT-21 dice il tubo minimo per ogni gruppo di cavi. Con più di 5 cavi l'interno del tubo deve essere almeno 3 volte l'area dei cavi.", "Usa un tubo più grande o dividi i cavi in due tubi."],
  [/Dotazione/, "La tabella 2 della ITC-BT-25 chiede un numero minimo di prese e luci per ogni stanza. Conta il punto (la scatola), non quante prese ci sono dentro.", "Aggiungi i punti che mancano. Se la stanza è di un altro tipo, cambialo qui sotto."],
  [/Interruttore generale/, "L'interruttore generale automatico (IGA) stacca tutta la casa e la protegge dal sovraccarico. Un semplice sezionatore non basta."],
  [/Scaricatore/, "Lo scaricatore manda a terra le sovratensioni dei fulmini e della rete. È obbligatorio se la linea che arriva in casa è anche solo in parte aerea, se l'edificio ha un parafulmine o se c'è la ricarica dell'auto."],
  [/Altezza delle prese/, "Il REBT non fissa un'altezza per le prese delle case: 30 cm è la misura più usata e le tiene lontane da acqua e urti.", "Alza la presa: di solito si mette a 30 cm."],
];

const Spagna = {
  attiva: (st = App.st) => Paese.codice(st) === "ES",
  isoMin: 0.5,
  fraseApparecchio: p => inItaliano(p.descrizione).toLowerCase(),

  /* ---- stanze: ITC-BT-25, tabella 2 ---- */
  richieste(st, r) {
    const c = Dotazioni.classe(r), a = Dotazioni.area(r), due = a > 10 ? 2 : 1, o = (fascia, prese, piano, luci) => ({ fascia, prese, piano, luci, tv: 0 });
    if (c === "escludi") return "escludi";
    if (c === "cucina" || c === "cottura") return o(c, 3, 3, due);   // tre prese sul piano di lavoro; quelle degli apparecchi sono nella voce «Cucina»
    if (c === "camera" || c === "ordinaria") return o(a > 10 ? "oltre 10 m²" : "fino a 10 m²", Math.max(3, Math.ceil(a / 6)), 0, due);
    if (c === "bagno" || c === "wc") return o(c, 1, 0, 1);
    if (c === "corridoio") { const L = Math.max(Math.abs(r.x1 - r.x0), Math.abs(r.y1 - r.y0)) / S_PX; return o(L > 5 ? "corridoio oltre 5 m" : "corridoio fino a 5 m", L > 5 ? 2 : 1, 0, Math.max(1, Math.ceil(L / 5))); }
    if (c === "esterno") return o(c, 0, 0, due);
    if (c === "box") return /garage|box|garaje|cochera/i.test(r.nome) ? o(c, due, 0, due) : o(c, 0, 0, 1);
    if (["ripostiglio", "lavanderia", "tecnico"].includes(c)) return o(c, 0, 0, 1);
    return null;
  },

  /* ---- circuiti: ITC-BT-25, tabella 1 ---- */
  tipoPunto(st, p) {
    const d = this.fraseApparecchio(p), cl = Dotazioni.classe(st.locali.find(r => r.nome === p.locale) || { nome: p.locale || "" });
    if (["L", "LED", "FAN", "LC"].includes(p.tipo)) return "C1";
    if (p.tipo === "IND") return "C3";
    if (p.tipo === "AC") return "C9";
    if (!["P", "PD", "AUX"].includes(p.tipo) || Officina.prese(p).length) return "";
    if (AUTO.test(d)) return "C13";
    if (p.tipo !== "P") {
      if (/forno|piano cottura/.test(d)) return "C3";
      if (/lavastoviglie|lavatrice|boiler|scaldabagno/.test(d)) return "C4";
      if (/asciugatrice/.test(d)) return "C10";
      if (/cancello|irrigaz|pompa|basculante/.test(d)) return "";
    }
    if (p.tipo === "P" && (["bagno", "wc"].includes(cl) || ["cucina", "cottura"].includes(cl) && p.z >= 0.85 && p.z <= 1.2)) return "C5";
    return "C2";
  },
  classi(st) {   // circuito → { tipi: {C1: n…}, tipo: quello principale }
    return st.circuiti.map(c => {
      const t = {}; for (const p of st.punti) if (p.circuito === c.id) { const k = this.tipoPunto(st, p); if (k) t[k] = (t[k] || 0) + 1; }
      return { c, tipi: t, tipo: Object.keys(t).sort((a, b) => t[b] - t[a])[0] || "" };
    });
  },
  elevata(st) {   // motivi per cui serve l'elettrificazione elevata (ITC-BT-25, 2.3)
    const n = k => st.punti.filter(p => this.tipoPunto(st, p) === k).length, mq = CEI.mq(st);
    return [mq > 160 && `${num(mq)} m², oltre 160`, n("C9") && "climatizzazione", n("C13") && "ricarica auto", n("C10") && "asciugatrice separata", st.sistema === "stella" && "impianto domotico",
      n("C1") > 30 && `${n("C1")} punti luce`, n("C2") > 20 && `${n("C2")} prese`, n("C5") > 6 && `${n("C5")} prese di bagno e piano cucina`].filter(Boolean);
  },
  kw(st = App.st) { return Fornitura.tri(st) ? (this.elevata(st).length ? 10 : 6) : this.elevata(st).length ? 9.2 : 5.75; },
  inGenerale(q) { return Fornitura.tri() ? null : { 5.75: 25, 7.36: 32, 9.2: 40, 11.5: 50, 14.49: 63 }[q.kw] || 40; },
  /* i circuiti C4 divisi contano come uno solo e il C13 ha il suo differenziale: guida BT-25 */
  contati(st) { const cc = this.classi(st).filter(x => x.tipo !== "C13" && !x.c.mot); return cc.filter(x => x.tipo !== "C4").length + (cc.some(x => x.tipo === "C4") ? 1 : 0); },

  /* quando un progetto passa da un Paese all'altro si sistemano solo i valori che là non esistono */
  cambia(st) {
    if (this.attiva(st)) { if (+st.dv_max > 3) delete st.dv_max; if (st.quadro && !KW_ES.some(([v]) => v === st.quadro.kw) && !Fornitura.tri(st)) st.quadro.kw = (KW_ES.find(([v]) => v >= st.quadro.kw) || KW_ES.at(-1))[0]; }
    else if (st.quadro && KW_ES.some(([v]) => v === st.quadro.kw)) st.quadro.kw = [3, 4.5, 6, 10].find(v => v >= st.quadro.kw) || 10;
  },

  /* ---- quadro: generale (IGA), poi un differenziale ogni 5 circuiti ---- */
  proponi(v) {
    const st = App.st, tri = Fornitura.tri(st), Q = Quadro, q = { kw: Math.max(v.kw || 0, this.kw(st)), taglia: 0, marca: v.marca || "", vista: v.vista || "disegno", acc: v.acc || {}, schema: v.schema || "gruppi", comp: [] };
    if (!tri && !KW_ES.some(([x]) => x === q.kw)) q.kw = (KW_ES.find(([x]) => x >= q.kw) || KW_ES.at(-1))[0];
    if (v.parete) q.parete = true;
    const gen = Q.nuovo(tri ? "GEN4" : "GEN", { et: T("Generale") }); q.comp.push(gen);
    if (this.scaricatore(st) !== "no") q.comp.push(Q.nuovo(tri ? "SPD4" : "SPD", { et: T("Scaricatore") }));
    if (tri) q.comp.push(Q.nuovo("RIPART"));
    const classi = new Map(this.classi(st).map(x => [x.c.id, x.tipo])), gruppo = [];
    for (const c of st.circuiti) {
      if (tri && c.mot) continue;
      if (tri && c.tri) q.comp.push(Q.nuovo("RCBO4", { In: +c.In_A, tipo: c.tipo === "AC" ? "A" : c.tipo || "A", circ: c.id, et: c.descrizione }));
      else if (q.schema === "gruppi" && classi.get(c.id) !== "C13") gruppo.push(c);
      else q.comp.push(Q.nuovo("RCBO", { In: +c.In_A, tipo: c.tipo === "AC" ? "A" : c.tipo || "A", circ: c.id, et: c.descrizione }));
    }
    if (gruppo.length) {   // le luci su gruppi diversi dalle altre linee della stessa zona, mai più di 5 per differenziale
      const n = Math.max(gruppo.length > 1 ? 2 : 1, Math.ceil(gruppo.length / 5)), file = Array.from({ length: n }, () => []);
      const prese = c => ["C2", "C5"].includes(classi.get(c.id));   // in trifase le prese stanno insieme: in una stanza vogliono la stessa fase
      if (tri) [...gruppo].sort((a, b) => prese(b) - prese(a)).forEach((c, i) => file[Math.floor(i * n / gruppo.length)].push(c));
      else [...gruppo].sort((a, b) => a.In_A - b.In_A).forEach((c, i) => file[i % n].push(c));
      file.forEach((g, i) => q.comp.push(Q.nuovo("DIFF", { In: 40, tipo: "A", et: `${T("Gruppo")} ${i + 1}` }), ...g.map(c => Q.nuovo("MT", { In: +c.In_A, circ: c.id, et: c.descrizione }))));
    }
    if (tri) Q.bilancia(q);
    for (const r of ((App.ris && App.ris.ok && App.ris.fogli) || {})["Quadro QPT"] || []) {   // moduli domotici calcolati
      const n = +(String(r && r[2] || "").match(/(\d+) pz/) || [])[1] || 0, cod = /Shelly Pro 4PM/.test(r && r[0]) ? "SH4PM" : /Dual Cover/.test(r && r[0]) ? "SHDC" : null;
      if (cod) for (let i = 0; i < n; i++) q.comp.push(Q.nuovo(cod, { circ: (String(r[0]).match(/su (C\d+)/) || [])[1] || "" }));
    }
    if (tri) Officina.nelQuadro(q, st);
    Q.metteGenerale(q, gen);
    for (const x of q.comp) if (x.c === "DIFF" && !tri) x.In = CATQ.DIFF.In.find(k => k >= gen.In) || 63;   // mai più piccolo del generale
    q.comp.push(Q.nuovo("MORS"));
    return Q.normalizza(q);
  },
  /* «si» = obbligatorio, «no» = non serve, "" = manca il dato */
  scaricatore(st) {
    const d = CEI.d(st); if (d.aerea === "si" || d.parafulmine === "si" || st.punti.some(p => AUTO.test(inItaliano(p.descrizione)))) return "si";
    return d.aerea === "no" && d.parafulmine !== "si" ? "no" : "";
  },
  /* voci del quadro: quelle generali vanno bene anche qui, quelle delle regole italiane si tolgono o si rifanno */
  quadro(q, voci) {
    const st = App.st, tri = Fornitura.tri(st), via = /^(Interruttore generale|Scaricatore|Almeno 2 salvavita|Spazio di riserva|Generale e potenza|Contatore da 3 kW|Sezionatore e potenza|Differenziale tipo F)/;
    const out = [], add = (e, t, d) => out.push([e, t, d]), gen = q.comp.find(isGenQ), iga = gen && ["GEN", "GEN_DIFF"].includes(baseQ(gen));
    add(iga && gen.In >= 25 ? "OK" : "NO", "Interruttore generale automatico (IGA)", !gen ? "Manca: serve un generale per togliere corrente a tutta la casa." : !iga ? "C'è solo un sezionatore: il REBT chiede un interruttore automatico, che protegge anche dal sovraccarico." : gen.In < 25 ? `È da ${gen.In} A: serve da almeno 25 A.` : `${CATQ[gen.c].n} ${gen.In} A`);
    const giusto = Quadro.inGenerale(q);
    if (iga && giusto && gen.In > giusto) add("ATTENZIONE", "Generale e potenza del contatore", `Per ${num(q.kw)} kW basta un generale da ${giusto} A.`);
    const spd = q.comp.some(x => baseQ(x) === "SPD"), s = this.scaricatore(st);
    add(spd || s === "no" ? "OK" : s === "si" ? "NO" : "ATTENZIONE", "Scaricatore di sovratensione (SPD)", spd ? "Presente" : s === "no" ? "Non obbligatorio: la linea arriva tutta interrata e non c'è un parafulmine." : s === "si" ? "Manca: con una linea aerea, un parafulmine o la ricarica dell'auto è obbligatorio." : "Manca: serve se la linea che arriva in casa è aerea o se c'è un parafulmine. Scrivilo in «Dati per la verifica».");
    out.push(...voci.filter(([, t]) => !via.test(t)));
    // un differenziale ogni 5 circuiti, non più piccolo del generale
    const classi = new Map(this.classi(st).map(x => [x.c.id, x.tipo])), persone = q.comp.filter(x => (isDiffQ(x) || ruoloQ(x) === "rcbo" || baseQ(x) === "GEN_DIFF") && salvavitaQ(x) && !x.mot && classi.get(x.circ) !== "C13");
    const pieni = []; let d = null, k = new Set();
    const chiudi = () => { if (d && k.size > 5) pieni.push(k.size); };
    for (const x of q.comp) { if (isDiffQ(x)) { chiudi(); d = x; k = new Set(); } else if (isMtQ(x) && x.circ && !x.mot) k.add(classi.get(x.circ) === "C4" ? "C4" : x.circ); }
    chiudi();
    const serve = Math.max(1, Math.ceil(this.contati(st) / 5));
    add(persone.length >= serve && !pieni.length ? "OK" : "NO", "Un differenziale da 30 mA ogni 5 circuiti", pieni.length ? `Un differenziale ne protegge ${Math.max(...pieni)}: il massimo è 5.` : persone.length >= serve ? `${persone.length} differenziali per ${this.contati(st)} circuiti` : `Ce ne sono ${persone.length}, per ${this.contati(st)} circuiti ne servono ${serve}.`);
    const piccoli = iga && !tri ? q.comp.filter(x => isDiffQ(x) && x.In < gen.In) : [];
    if (iga && !tri && q.comp.some(isDiffQ)) add(piccoli.length ? "NO" : "OK", "Differenziali e interruttore generale", piccoli.length ? `C'è un differenziale da ${piccoli[0].In} A sotto un generale da ${gen.In} A: deve essere almeno uguale.` : "I differenziali reggono la corrente del generale");
    const auto = q.comp.filter(x => isMtQ(x) && classi.get(x.circ) === "C13");
    if (auto.length) add("NO", "Ricarica auto: differenziale dedicato", `${auto.map(x => x.circ).join(", ")}: la ricarica vuole un differenziale da 30 mA tutto suo.`);
    const el = this.elevata(st);
    if (el.length && +q.kw < (tri ? 10 : 9.2)) add("NO", "Elettrificazione elevata", `Serve una potenza di almeno 9,2 kW (generale da 40 A) per: ${el.map(T).join(", ")}.`);
    else add("OK", el.length ? "Elettrificazione elevata" : "Elettrificazione di base", `${num(q.kw, 2)} kW`);
    if (tri) for (const r of st.locali) {   // ITC-BT-26, 7.2
      const ff = Quadro.fasi(q), f = new Set(st.punti.filter(p => p.locale === r.nome && p.tipo === "P").map(p => { const x = q.comp.find(y => isProtQ(y) && y.circ === p.circuito); return x && ff.get(x) ? ff.get(x).fase : ""; }).filter(v => v && v !== "3"));
      if (f.size > 1) add("NO", "Prese della stessa stanza sulla stessa fase", `${r.nome}: le prese sono su ${[...f].join(" e ")}. Metti i loro circuiti sulla stessa fase.`);
    }
    return out;
  },
  rimedi(titolo) {
    const q = Quadro.q(), g = q.comp.find(isGenQ), rifai = ["Riproponi il quadro", () => { App.st.quadro = Quadro.proponi(); }];
    const generale = () => { if (!g) { const n = Quadro.nuovo(Fornitura.tri() ? "GEN4" : "GEN"); Quadro.metteGenerale(q, n); q.comp.unshift(n); } else { g.c = Fornitura.tri() ? "GEN4" : "GEN"; delete g.tipo; delete g.idn; Quadro.metteGenerale(q, g); } };
    return { "Interruttore generale automatico (IGA)": [["Metti il generale giusto", generale]], "Un differenziale da 30 mA ogni 5 circuiti": [rifai], "Ricarica auto: differenziale dedicato": [rifai],
      "Differenziali e interruttore generale": [["Metti differenziali più grandi", () => { for (const x of q.comp) if (isDiffQ(x) && g && x.In < g.In) x.In = CATQ[x.c].In.find(v => v >= g.In) || 63; }]],
      "Elettrificazione elevata": [["Passa a 9,2 kW", () => { Fornitura.potenza(q, Fornitura.tri() ? 10 : 9.2); if (g && baseQ(g) === "GEN") for (const x of q.comp) if (isDiffQ(x) && x.In < g.In) x.In = CATQ[x.c].In.find(v => v >= g.In) || 63; }]] }[titolo] || null;
  },

  /* ---- sul disegno, sempre aggiornate ---- */
  dalVivo(st, add) {
    if (Officina.lavoro(st) || !st.circuiti.length) return;
    const cc = this.classi(st), usati = new Set(cc.flatMap(x => Object.keys(x.tipi))), apri = [["Apri i circuiti", () => { vaiEditor(); circuiti(); }]];
    const manca = ["C1", "C2", "C3", "C4", "C5"].filter(k => !usati.has(k));
    if (manca.length) add("Circuiti minimi (C1-C5)", "Casa", `Mancano: ${manca.map(k => `${T(C_ES[k][3])} (${k})`).join(", ")}.`, { ...this.R.circ, azioni: apri });
    for (const { c, tipi, tipo } of cc) {
      const nomi = Object.keys(tipi); if (!tipo) continue;
      const vai = { circuito: c.id };
      if (nomi.length > 1) { add("Un circuito per ogni uso", c.id, `Insieme ci sono ${nomi.map(k => `${T(C_ES[k][3])} (${k})`).join(", ")}: il REBT li vuole su circuiti diversi.`, { ...this.R.circ, ...vai }); continue; }
      const [In, sez, max] = C_ES[tipo], n = tipi[tipo], diviso = tipo === "C4" && +c.In_A <= 16 && n === 1;   // C4 diviso: 16 A e 2,5 mm² per apparecchio
      if (c.tri) continue;
      if (+c.In_A > In) add("Protezione del circuito", c.id, `È da ${c.In_A} A: per ${T(C_ES[tipo][3])} (${tipo}) il REBT chiede ${In} A.`, { ...this.R.circ, ...vai });
      if (Math.min(mmq(c.sez_d), mmq(c.sez_r)) < (diviso || tipo === "C4" && mmq(c.sez_d) >= 4 ? 2.5 : sez)) add("Sezione minima del circuito", c.id, `Per ${T(C_ES[tipo][3])} (${tipo}) servono almeno ${num(diviso ? 2.5 : sez, 1)} mm².`, { ...this.R.circ, ...vai });
      if (n > max) add("Troppi punti sullo stesso circuito", c.id, `Ce ne sono ${n}, per ${T(C_ES[tipo][3])} (${tipo}) il massimo è ${max}.`, { ...this.R.circ, ...vai });
    }
    for (const p of st.punti) if (p.tipo === "P" && p.z >= 0.85 && p.z <= 1.4) { const i = st.punti.find(x => x.tipo === "IND" && x.locale === p.locale && Math.hypot(x.x - p.x, x.y - p.y) < 0.5 * S_PX); if (i) add("Cucina: presa vicina al piano cottura", p.id, `È a ${Math.round(Math.hypot(i.x - p.x, i.y - p.y) / S_PX * 100)} cm dal piano cottura: ne servono almeno 50, anche dal lavello.`, { ...this.R.piano, punto: p.id }); }
    const qe = st.scatole.find(b => b.tipo === "Q"), stanza = qe && st.locali.find(r => Stanza.contiene(r, qe.x, qe.y));
    if (stanza && ["camera", "bagno", "wc"].includes(Dotazioni.classe(stanza))) add("Posizione del quadro", stanza.nome, "Il quadro non può stare in camera da letto, in bagno o nel WC: va vicino alla porta d'ingresso, tra 1,4 e 2 m da terra.", { ...this.R.posto, scatola: qe.id });
  },

  /* ---- dati, terra, bagno, esterni, ricarica ---- */
  verifiche(st, q, add) {
    const d = CEI.d(st), io = Object.assign(Object.create(CEI), { R: { ...CEI.R, ...this.R } }), tri = Fornitura.tri(st);
    io.bagni(st, add);
    const icn = CEI.num(d.icn), L = CEI.num(st.mont_l_monte), sez = st.mont_sez || "10", gen = q.comp.find(isGenQ);
    add(!icn ? "VERIFICA" : icn >= 4.5 ? "OK" : "NO", "Potere di interruzione degli interruttori", "Quadro", icn ? `${num(icn, 1)} kA. Il REBT chiede almeno 4,5 kA al generale; gli altri devono reggere il cortocircuito che può arrivare al quadro.` : "Leggi il valore scritto sugli interruttori (4500 o 6000) e inseriscilo. Il generale deve avere almeno 4500 A.", { ...this.R.icn, dati: !icn });
    if (gen && gen.In) {
      const iz = tri ? { 6: 36, 10: 50, 16: 66, 25: 84, 35: 104 }[sez] : IZ_ES[sez], dv = L ? (tri ? Math.sqrt(3) * 100 / 400 : 200 / 230) * 0.0225 * L * gen.In / mmq(sez) : 0;
      add(!iz || gen.In <= iz ? "OK" : "NO", "Linea dal contatore: portata", "Montante", `Cavo da ${sez} mm²: porta almeno ${iz} A, il generale è da ${gen.In} A.`, { ...this.R.linea, dati: gen.In > iz });
      if (!L) add("VERIFICA", "Linea dal contatore: caduta di tensione", "Montante", "Manca la lunghezza del cavo dal contatore.", { ...this.R.linea, dati: true });
      else add(dv <= 1 ? "OK" : dv <= 1.5 ? "VERIFICA" : "NO", "Linea dal contatore: caduta di tensione", "Montante", `${num(dv, 2)} % con ${num(L)} m da ${sez} mm². Il limite è 1,5 % con un contatore solo per la casa e 1 % con i contatori tutti insieme.`, { ...this.R.linea, dati: dv > 1.5, ...(dv > 1 && dv <= 1.5 ? { conferma: `linea ${L} ${sez}` } : {}) });
    }
    if (!d.aerea) add("VERIFICA", "Linea aerea o interrata", "Casa", "Manca un dato: se la linea che arriva in casa è aerea, anche solo in parte, lo scaricatore è obbligatorio.", { ...this.R.spd, dati: true });
    io.terra(st, add);
    for (const p of st.punti) {
      const cl = Dotazioni.classe(st.locali.find(r => r.nome === p.locale) || { nome: p.locale || "" }), nome = p.descrizione || (TIPI[p.tipo] || [""])[0], auto = AUTO.test(inItaliano(p.descrizione));
      if (auto) {
        if (p.z < 0.6) add("NO", "Ricarica auto: altezza", p.id, `È a ${Math.round(p.z * 100)} cm da terra: presa e connettore vanno ad almeno 60 cm.`, { ...this.R.auto, punto: p.id });
        const c = q.comp, i = c.findIndex(k => isProtQ(k) && k.circ === p.circuito), x = i < 0 ? null : ruoloQ(c[i]) === "rcbo" ? c[i] : c.slice(0, i).reverse().find(isDiffQ), tipo = x && x.tipo;
        if (x) add(tipo === "AC" ? "NO" : tipo === "B" || d.rdc === "si" ? "OK" : "VERIFICA", "Ricarica auto: differenziale", p.id, tipo === "AC" ? "Il tipo AC non è ammesso: serve almeno il tipo A." : tipo === "B" ? "C'è un differenziale di tipo B" : d.rdc === "si" ? `Tipo ${tipo} con protezione 6 mA nella wallbox` : "Il tipo A è il minimo. Guarda sulla scheda della wallbox se ha la protezione da 6 mA in continua: se non c'è, il costruttore chiede di solito il tipo B.", { ...this.R.auto, punto: p.id, dati: tipo !== "AC" && tipo !== "B" && d.rdc !== "si" });
        add("VERIFICA", "Ricarica auto: sovratensioni temporanee", p.id, "Oltre allo scaricatore serve una protezione dalle sovratensioni temporanee, per esempio se si interrompe il neutro. Controlla se è nel quadro o nella wallbox.", { ...this.R.auto, punto: p.id, conferma: "pop " + p.id });
        if (["esterno", "box"].includes(cl)) add("VERIFICA", "Ricarica auto: grado IP", p.id, "All'aperto servono almeno IP5X contro la polvere, IPX4 contro l'acqua e IK10 contro gli urti.", { ...this.R.auto, punto: p.id, conferma: "ip " + p.id });
      } else if (cl === "esterno" || /estern/i.test(inItaliano(p.descrizione))) {
        if (["P", "PD", "AUX", "PU", "LC"].includes(p.tipo) && !["IP55", "CEE"].includes(p.contenitore)) add("ATTENZIONE", "All'esterno: protezione dall'acqua", p.id, `${nome}: sul progetto non c'è una scatola stagna.`, { ...this.R.ip, punto: p.id, azioni: [["Metti la scatola IP55", () => { App.editor.cambia(() => { p.contenitore = "IP55"; p.cont_fisso = true; }); toast(`${p.id} ora è in scatola IP55`); mostraRisultati(true); }]] });
        else if (["L", "LED", "EM", "CAM", "CAMP", "PRS"].includes(p.tipo)) add("VERIFICA", "All'esterno: protezione dall'acqua", p.id, `${nome}: controlla sulla scheda che sia per uso esterno e abbia il grado IP giusto per quella posizione.`, { ...this.R.ip, punto: p.id, conferma: "ip " + p.id });
      }
    }
    const kw = +q.kw, lavoro = Officina.lavoro(st);
    if (!lavoro) {
      const ha = re => st.punti.some(p => p.tipo !== "L" && re.test(this.fraseApparecchio(p))), ap = [["cappa", ha(/cappa/)], ["frigorifero", ha(/frigo/)], ["cucina o forno", ha(/forno|piano cottura/) || st.punti.some(p => p.tipo === "IND")], ["lavatrice", ha(/lavatrice/)], ["lavastoviglie", ha(/lavastoviglie/)], ["scaldabagno", ha(/boiler|scaldabagno/)]].filter(x => !x[1]).map(x => x[0]);
      if (st.locali.some(r => ["cucina", "cottura"].includes(Dotazioni.classe(r)))) add(ap.length ? "VERIFICA" : "OK", "Cucina: prese per gli apparecchi", "Cucina", ap.length ? `Non trovo la presa per: ${ap.map(T).join(", ")}. Il REBT le chiede anche se per ora non hai l'apparecchio.` : "Ci sono tutte.", { ...this.R.cucina, conferma: "cucina " + ap.join(" ") });
      if (st.punti.some(p => this.tipoPunto(st, p) === "C3")) add("VERIFICA", "Cucina e forno: presa da 25 A", "Cucina", "Il circuito C3 vuole una presa da 25 A con terra (tipo ESB 25-5A), non una normale da 16 A.", { ...this.R.cucina, conferma: "base 25" });
      if (!st.punti.some(p => p.tipo === "CAMP")) add("ATTENZIONE", "Pulsante del campanello", "Casa", "All'ingresso serve il pulsante del campanello.", { ...this.R.cucina, azioni: [["＋ Campanello", () => { vaiEditor(); scegliStrumento("CAMP"); }]] });
      if (kw > 50) add("ATTENZIONE", "Progetto di un professionista", "Casa", `Con ${num(kw)} kW serve il progetto di un tecnico abilitato.`, this.R.doc);
    } else add(kw > 20 ? "ATTENZIONE" : "VERIFICA", "Progetto di un professionista", "Luogo di lavoro", kw > 20 ? `Con ${num(kw)} kW serve il progetto di un tecnico abilitato.` : "Serve oltre 20 kW per le industrie e oltre 10 kW nei locali umidi, polverosi o bagnati; sempre se c'è rischio d'incendio o di esplosione.", { ...this.R.doc, ...(kw > 20 ? {} : { conferma: "progetto" }) });
    add("VERIFICA", "Certificato di installazione", "Casa", "A lavori finiti lo rilascia l'impresa installatrice, con la memoria tecnica o il progetto, e va presentato alla Comunità autonoma prima di attivare l'impianto.", { ...this.R.doc, conferma: "certificato" });
    for (const [k, t] of ALTRI_IMPIANTI) if ((d.altri || []).includes(k)) add("VERIFICA", "Parte che l'app non sa verificare", t, "Ha regole sue nel REBT. Falla controllare a un progettista.", { art: "", fonte: ["boe"], conferma: "altro " + k, cosa: "Per questi impianti l'app non ha le regole: qui segnala solo che servono verifiche in più." });
    // prese industriali e motori: le verifiche tecniche sono le stesse, senza le leggi italiane sul lavoro
    const mie = { cee: this.R.circ25, cee30: this.R.diff, mot: this.R.mot, riavvio: this.R.riavvio, fase: this.R.fase, inv: { ...Officina.R.inv, fonte: [] } };
    Object.assign(Object.create(Officina), { R: { ...Officina.R, ...mie }, lavoro: () => false }).verifiche(st, q, (e, r, o, t, x) => { if (r !== "Cavo dal contatore al quadro") add(e, r, o, t, x); });
  },
  R: {
    bagno: { art: "ITC-BT-27", fonte: ["itc27"], cosa: "Attorno a vasca e doccia ci sono zone (volúmenes) alte fino a 2,25 m. La zona 1 è sopra la vasca o il piatto, la zona 2 arriva a 60 cm dal bordo: lì prese e interruttori sono vietati. Nella zona 3, per altri 2,4 m, le prese vogliono il differenziale da 30 mA. Senza piatto doccia la zona 1 arriva a 1,20 m dalla presa d'acqua.",
      come: "Sposta prese e interruttori fuori dalle zone 1 e 2. L'app misura in linea d'aria sulla piantina e non conta pareti o box doccia fissi, che possono ridurre le zone." },
    icn: { art: "ITC-BT-17, 1.3", fonte: ["itc17"], cosa: "In un cortocircuito la corrente è enorme. L'interruttore deve riuscire a interromperla senza rompersi.", come: "Usa interruttori con un valore più alto." },
    linea: { art: "ITC-BT-15", fonte: ["itc15"], cosa: "È la «derivación individual», il cavo che va dal contatore al quadro: almeno 6 mm², in un tubo da almeno 32 mm.", come: "Scegli una sezione più grande." },
    spd: { art: "ITC-BT-23", fonte: ["guia23"], cosa: "Le linee aeree portano in casa le sovratensioni dei fulmini." },
    re: { art: "ITC-BT-18, 9 e ITC-BT-24", fonte: ["itc18"], cosa: "La terra di casa lavora insieme al differenziale: resistenza per corrente di scatto non deve superare 50 V, o 24 V nei locali bagnati o con pareti conduttrici.", come: "Aggiungi un dispersore, oppure usa differenziali più sensibili." },
    ct: { art: "ITC-BT-18, tabella 1", fonte: ["itc18"], cosa: "È il cavo che va al dispersore. Interrato e protetto dalla corrosione deve essere almeno 16 mm² in rame; nudo, almeno 25 mm².", come: "Sostituiscilo con uno da 16 mm² o più." },
    eqp: { art: "ITC-BT-18, 8", fonte: ["itc18"], cosa: "Collega alla terra i tubi metallici che entrano in casa. In rame può essere anche da 2,5 mm²; l'app chiede di più, per prudenza.", come: "Usa un cavo giallo-verde della sezione minima indicata." },
    ip: { art: "ITC-BT-30, 2", fonte: ["itc30"], cosa: "All'aperto scatole, prese, interruttori e lampade devono essere almeno IPX4.", come: "Usa scatole e apparecchi IP55." },
    auto: { art: "ITC-BT-52, 5 e 6", fonte: ["itc52"], cosa: "La ricarica dell'auto ha un circuito tutto suo (C13), con differenziale da 30 mA almeno di tipo A e protezione dalle sovratensioni.", come: "Apri il quadro e controlla le protezioni di quel circuito." },
    circ: { art: "ITC-BT-25, 2 e tabella 1", fonte: ["itc25", "guia25"], cosa: "Il REBT dice quali circuiti deve avere una casa, con quale interruttore, quale cavo e quanti punti al massimo.", come: "Apri il circuito e correggilo, oppure sposta i punti su un altro circuito." },
    circ25: { art: "ITC-BT-19, 2.2.3", fonte: ["itc19"], cosa: "Una presa industriale è fatta per una tensione e una corrente precise: rossa a cinque poli per 400 V, blu a tre poli per 230 V.", come: "Dai a ogni presa la sua linea, con una protezione non più grande della presa." },
    diff: { art: "", fonte: [], cosa: "Il differenziale da 30 mA protegge le persone dalla scossa.", come: "Nel quadro scegli 30 mA sul differenziale di quella linea." },
    piano: { art: "ITC-BT-25, tabella 2, nota 2", fonte: ["itc25"], cosa: "Le prese sopra il piano di lavoro vanno ad almeno 50 cm, in orizzontale, da lavello e piano cottura.", come: "Sposta la presa." },
    posto: { art: "ITC-BT-17, 1.1", fonte: ["itc17"], cosa: "Il quadro deve essere facile da raggiungere e lontano dall'acqua.", come: "Sposta il quadro vicino all'ingresso." },
    cucina: { art: "ITC-BT-25, tabella 2", fonte: ["itc25"], cosa: "La tabella dice quali punti servono in ogni stanza, anche se l'apparecchio arriverà più avanti.", come: "Aggiungi i punti che mancano." },
    doc: { art: "ITC-BT-04", fonte: ["itc4"], cosa: "Ogni impianto nuovo va documentato e certificato da chi è abilitato.", come: "Contatta un'impresa installatrice abilitata." },
    mot: { art: "ITC-BT-47, 3 e 4", fonte: ["itc47"], cosa: "Il cavo di un motore deve portare il 125 % della sua corrente e serve una protezione da sovraccarico e cortocircuito su tutte le fasi. Il salvamotore si regola sulla corrente scritta sulla targa.", come: "Apri il quadro e metti il salvamotore con il campo giusto, poi regolalo sulla targa." },
    riavvio: { art: "ITC-BT-47, 5", fonte: ["itc47"], cosa: "Se la ripartenza improvvisa può fare male a qualcuno, il motore deve restare fermo quando torna la corrente.", come: "Guarda il manuale della macchina. Se manca, aggiungi un contattore con pulsanti di marcia e arresto." },
    fase: { art: "ITC-BT-47, 4", fonte: ["itc47"], cosa: "Nei motori trifase la protezione deve coprire anche la mancanza di una fase.", come: "Nel quadro trovi «Relè mancanza e sequenza fasi»." },
  },
};
