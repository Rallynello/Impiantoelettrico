/* Verifica CEI 64-8 costruita sul progetto: le voci dipendono da quello che c'è nel disegno (bagni, esterni, ricarica auto,
   domotica…) e dai dati inseriti in «Dati per la verifica». Ogni voce porta articolo e fonte della soglia.
   Esiti: NO, ATTENZIONE, VERIFICA (serve un dato o un controllo sul posto), OK.
   Edizione di riferimento: CEI 64-8 nona edizione (luglio 2024, in vigore dal 1° novembre 2024), con tre errata corrige non consultate.
   Le fonti sono documenti pubblici: il testo ufficiale in vigore è a pagamento e non è stato confrontato parola per parola. */

const FONTI = {
  p3: ["Progetto CEI 64-8 parte 3, cap. 37 (inchiesta pubblica CEI, ottobre 2023)", "https://static.ceinorme.it/inchieste-pubbliche/pdf/C1325.pdf"],
  p4: ["Progetto CEI 64-8 parte 4 (inchiesta pubblica CEI, ottobre 2023)", "https://static.ceinorme.it/inchieste-pubbliche/pdf/C1326.pdf"],
  p5: ["Progetto CEI 64-8 parte 5 (inchiesta pubblica CEI, ottobre 2023)", "https://static.ceinorme.it/inchieste-pubbliche/pdf/C1327.pdf"],
  p7: ["Progetto CEI 64-8 parte 7 (inchiesta pubblica CEI, ottobre 2023)", "https://static.ceinorme.it/inchieste-pubbliche/pdf/C1329.pdf"],
  nt24: ["NT24, la nona edizione in vigore: capitolo 37 e note alla tabella A", "https://nt24.it/2024/11/in-vigore-la-nuova-edizione-della-norma-cei-64-8-parte-2/"],
  unae4: ["UNAE, nuova CEI 64-8:2024, parti da 1 a 4 (novembre 2024)", "https://www.unae.it/wp-content/uploads/2024/11/NUOVA-CEI-64-8-1-2-3-4.pdf"],
  unae7: ["UNAE, nuova CEI 64-8:2024, parti 6 e 7 (novembre 2024)", "https://www.unae.it/wp-content/uploads/2024/11/Incontro-norma-CEI-64-8-parte-6-7-22.11.24.pdf"],
  cni24: ["CNI, novità della nona edizione (ottobre 2024)", "https://www.cni.it/images/eventi/2024/WEBINAR_CNI_NUOVA_NORMA_CEI_64-8_21.10.2024.pdf"],
  bagni: ["ANIE, Locali da bagno e per doccia (luglio 2026, su CEI 64-8:2024)", "https://anie.it/wp-content/uploads/2026/07/IE-085-Locali-da-bagno-e-per-doccia-–-Luglio-2026.pdf"],
  tabA: ["Edilizia.com, dotazioni minime CEI 64-8", "https://www.edilizia.com/guide/dotazione-minima-impianto-elettrico-prese-punti-luce-cei-64-8/"],
  hager: ["Hager, impianti residenziali CEI 64-8 (nona edizione)", "https://hager.com/it/formazione-e-supporto/normative/norma-cei-64-8-impianti-elettrici-residenziali"],
  portate: ["Tabelle portate CEI-UNEL 35024/1, dispensa Cavi e condutture", "https://www.progettazione-impianti-elettrici.it/wp-content/uploads/2021/08/08_Cavi_e_condutture.pdf"],
  ragg: ["Università di Messina, tabelle cavi (raggruppamento)", "https://mrg.unime.it/wp-content/uploads/sites/31/2021/09/Tabelle-Cavi-1.pdf"],
  sovr: ["Università di Messina, protezione delle condutture", "https://mrg.unime.it/wp-content/uploads/sites/31/2021/06/08-Protezione-delle-condutture-dal-sovraccarico.pdf"],
  terra: ["CNI, webinar impianto di terra (settembre 2025)", "https://www.cni.it/images/eventi/2025/WEBINAR_16.09.2025.pdf"],
  terra2: ["Università di Messina, impianto di terra", "https://mrg.unime.it/wp-content/uploads/sites/31/2021/09/04-Impianto-terra.pdf"],
  cc: ["CEI 0-21, art. 5.1.3 (testo consolidato sul sito CEI)", "https://static.ceinorme.it/strumenti-online/doc/0-21consolidata.pdf"],
  ev: ["ANIE, differenziali per la ricarica in modo 3 (luglio 2023)", "https://anie.it/wp-content/uploads/2025/06/cd-211-luglio-2023-dispositivo-di-rilevamento-della-corrente-continua-residua-rdc-dd-utilizzato-per-la-ricarica-in-modo-3-dei-veicoli-elettrici.pdf"],
  ev2: ["ANIE, stazioni di ricarica in modo 3 (settembre 2023)", "https://anie.it/wp-content/uploads/2025/06/cv-010-settembre-2023-stazioni-di-ricarica-in-corrente-alternata-per-veicoli-elettrici-in-modo-3.pdf"],
  abb7: ["ABB, Quaderno tecnico 7: il motore asincrono trifase", "https://library.e.abb.com/public/3baadd9082d84787a3e32e921614ea44/1SDC007106G0901.pdf"],
  tipoB: ["Hager, differenziali di tipo B", "https://hager.com/it/chi-siamo/news/interruttori-differenziali-puri-b"],
  d81: ["D.Lgs. 81/2008, allegato V", "https://tussl.it/allegati/allegato-v"],
  d462: ["DPR 462/2001", "https://www.bosettiegatti.eu/info/norme/statali/2001_0462.htm"],
  marci: ["Certifico, ambienti a maggior rischio in caso di incendio (CEI 64-8:2024)", "https://certifico.com/id/5442"],
  q2351: ["Progetto CEI 3568, guida ai quadri elettrici (inchiesta pubblica)", "https://static.ceinorme.it/inchieste-pubbliche/doc/PRJ-CEI%203568.pdf"],
  dm37: ["DM 37/2008, art. 5", "https://www.tb.camcom.gov.it/uploads/CCIAA/normative-/DM37_2008.pdf"],
};
/* articolo e fonte delle verifiche già presenti (calcolo e quadro); [] = soglia ripresa dal programma per PC, non ritrovata in una fonte consultabile */
const RIF = [
  [/Ib <= In <= Iz|Protezione adatta|Protezione troppo/, "433.2", ["p4", "sovr", "portate"]], [/raggruppamento/, "523", ["ragg", "portate"]],
  [/caduta di tensione/, "525", ["p5"]], [/PE >=/, "543.1.2, tabella 54F", ["p5", "terra2"]], [/interno tubo/, "37.2", ["p3"]],
  [/prese 16 A protette/, "433", ["sovr"]], [/Dotazione minima/, "37, tabella A", ["tabA", "p3"]], [/Numero di circuiti/, "37, tabella A (nota 8)", ["nt24", "hager", "tabA"]],
  [/Luce di emergenza/, "37, tabella A", ["tabA"]], [/Almeno 2 salvavita/, "37.4.1", ["p3", "hager"]], [/riserva|troppo piccolo/, "37.4.1", ["p3"]],
  [/Fasi equilibrate|Componenti e fornitura|[Ll]inee trifase|Sezionatore e potenza/, "", []],
  [/Scaricatore/, "37, tabella A (note 15 e 16)", ["nt24", "p3", "hager"]], [/Differenziale a monte/, "411.3.3 e 411.3.4", ["unae4", "p4"]],
  [/tipo F/, "37.4.1", ["p3"]], [/tipo B/, "722.531.3.101", ["cni24", "ev"]], [/Generale sotto/, "37.2", ["nt24", "p3", "hager"]], [/Linea dedicata/, "37, tabella A (nota 8)", ["nt24", "p3"]], [/Tubo delle dorsali/, "37.2", ["p3"]], [/Generale non selettivo/, "37.4.1", ["p3"]],
  [/sezione minima/, "524.1, tabella 52E", ["p5"]], [/neutro con la stessa/, "524.2", ["p5"]], [/tubi separati/, "528.1.1", ["p5"]], [/blu solo neutro/, "514.3", ["p5"]],
  [/Presa accanto a TV e rete/, "37.5", ["p3"]], [/Altezza delle prese|Interruttore generale/, "", []],
];
/* vasca e doccia sulla piantina: [nome, lunghezza, larghezza in m] */
const SANITARI = { VASCA: ["Vasca da bagno", 1.7, 0.7], DOCCIA: ["Doccia con piatto", 0.8, 0.8], DOCCIAF: ["Doccia a filo pavimento", 0.9, 0.9] };
const ALTRI_IMPIANTI = [["fv", "Fotovoltaico o batterie", "712"], ["piscina", "Piscina o fontana", "702"], ["sauna", "Sauna", "703"],
  ["radiante", "Riscaldamento elettrico a pavimento o soffitto", "753"], ["giardino", "Illuminazione del giardino", "714"],
  ["incendio", "Casa in legno o ambiente a maggior rischio d'incendio", "751"], ["medico", "Studio medico o locale medico", "710"]];
const K_PVC = 115, AUTO = /wallbox|ricarica auto|colonnina/i;

const CEI = {
  d: (st = App.st) => st.cei || {},
  scrivi(fn) { App.editor.cambia(() => { fn(App.st.cei || (App.st.cei = {})); }); },
  num: v => { const n = parseFloat(String(v ?? "").replace(",", ".")); return n > 0 ? n : null; },
  mq: st => st.locali.filter(r => !["esterno", "box", "escludi"].includes(Dotazioni.classe(r))).reduce((s, r) => s + Dotazioni.area(r), 0),

  /* ---- bagno: zone attorno a vasca e doccia ---- */
  distanza(s, x, y) {   // metri dal bordo di vasca o piatto; per la doccia a filo pavimento, dal soffione (centro)
    const a = -(s.rot || 0) * Math.PI / 180, dx = (x - s.x) / S_PX, dy = (y - s.y) / S_PX;
    if (s.tipo === "DOCCIAF") return Math.hypot(dx, dy);
    const u = Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) - s.l / 2, v = Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) - s.p / 2;
    return Math.hypot(Math.max(u, 0), Math.max(v, 0));
  },
  limiti: s => (s.tipo === "DOCCIAF" ? [1.2, 1.8] : [0, 0.6]),
  zona(s, x, y, z) {   // 1, 2, 2.5 = appena fuori (da misurare), 0 = fuori
    if (z > 2.25) return 0;
    const d = this.distanza(s, x, y), [a, b] = this.limiti(s);
    return d <= a ? 1 : d <= b ? 2 : d <= b + 0.15 ? 2.5 : 0;
  },
  bagni(st, add) {
    const san = st.sanitari || [], stanza = (x, y) => (st.locali.find(r => Stanza.contiene(r, x, y)) || {}).nome;
    const conS = new Set(san.map(s => stanza(s.x, s.y)));
    for (const r of st.locali) if (Dotazioni.classe(r) === "bagno" && !conS.has(r.nome))
      add("VERIFICA", "Bagno: zone attorno a vasca e doccia", r.nome, "Non so dove sono vasca e doccia. Mettile sulla piantina e controllo da solo prese, interruttori e luci.", { ...this.R.bagno,
        azioni: [["＋ Vasca", () => this.metti("VASCA", r.nome)], ["＋ Doccia con piatto", () => this.metti("DOCCIA", r.nome)], ["＋ Doccia a filo pavimento", () => this.metti("DOCCIAF", r.nome)]],
        conferma: "bagno " + r.nome });
    const vietati = ["P", "PD", "LC", "PU", "MM", "LAN", "TAS", "TZ", "VCI", "IND"];
    const visti = new Map();
    for (const s of san) {
      const dove = stanza(s.x, s.y);
      for (const p of st.punti) {
        if (p.locale !== dove) continue;
        const z = this.zona(s, p.x, p.y, p.z);
        if (z && (!visti.has(p.id) || z < visti.get(p.id).z)) visti.set(p.id, { p, s, z });
      }
      if (st.posa === "pavimento") for (const b of st.scatole) if (stanza(b.x, b.y) === dove && [1, 2].includes(this.zona(s, b.x, b.y, 0.3)))
        add("NO", "Bagno: scatola di derivazione in zona vietata", b.id, `È in zona ${this.zona(s, b.x, b.y, 0.3)} vicino a ${SANITARI[s.tipo][0].toLowerCase()}: nelle zone 0, 1 e 2 non si mettono cassette.`, { ...this.R.bagno, scatola: b.id });
    }
    let problemi = 0;
    for (const { p, s, z } of visti.values()) {
      const comando = vietati.includes(p.tipo) || (p.frutti || []).some(f => (f.c || f) === "INT_SPIA"), nome = p.descrizione || (TIPI[p.tipo] || [""])[0];
      const cm = Math.round(this.distanza(s, p.x, p.y) * 100), da = s.tipo === "DOCCIAF" ? "dal soffione" : `dal bordo (${SANITARI[s.tipo][0].toLowerCase()})`;
      if (z === 2.5) { if (comando) { problemi++; add("ATTENZIONE", "Bagno: distanza al limite", p.id, `${nome} è a ${cm} cm ${da}: sulla piantina è appena fuori dalla zona 2. Misurala sul posto.`, { ...this.R.bagno, punto: p.id }); } continue; }
      problemi++;
      if (comando) add("NO", "Bagno: presa o comando in zona vietata", p.id, `${nome} è in zona ${z}, a ${cm} cm ${da}. Spostala oltre ${s.tipo === "DOCCIAF" ? "180 cm dal soffione" : "60 cm dal bordo"}.`, { ...this.R.bagno, punto: p.id });
      else add("VERIFICA", "Bagno: apparecchio in zona 1 o 2", p.id, `${nome} è in zona ${z} a ${Math.round(p.z * 100)} cm da terra: deve essere fisso, adatto a quella zona e almeno IPX4.`, { ...this.R.bagno, punto: p.id, conferma: `ip ${p.id} zona ${z}` });
    }
    if (san.length && !problemi) add("OK", "Bagno: zone attorno a vasca e doccia", [...conS].filter(Boolean).join(", "), "Nessuna presa, comando o apparecchio nelle zone 1 e 2.", this.R.bagno);
  },
  metti(tipo, stanza) { vaiA("r", stanza); chiudiFoglio(); scegliStrumento(tipo); },

  /* ---- corrente di cortocircuito al quadro: rete convenzionale più il montante. Fase-neutro 6 kA cosφ 0,7; tra le tre fasi
     (tre = true) 10 kA cosφ 0,5 fino a 33 kW e 15 kA cosφ 0,3 oltre, con un solo filo di montante per fase ---- */
  oltre33: st => +(st.quadro || {}).kw > 33,
  icc(st, tre = false) {
    const L = this.num(st.mont_l_monte), S = mmq(st.mont_sez || "10"), [I, c] = tre ? (this.oltre33(st) ? [15000, 0.3] : [10000, 0.5]) : [6000, 0.7], z = 230 / I, r = z * c, x = z * Math.sqrt(1 - c * c);
    return 230 / Math.hypot(r + (L ? (tre ? 1 : 2) * 0.018 * L / S : 0), x);   // reattanza del montante trascurata: risultato prudente
  },
  protezioni(st, q, add) {
    const d = this.d(st), L = this.num(st.mont_l_monte), tri = Fornitura.tri(st), quattro = tri && q.comp.some(x => is4Q(x) && (isProtQ(x) || ["GEN", "GEN_DIFF"].includes(baseQ(x))));
    const come = L ? `con ${num(L)} m di montante da ${st.mont_sez || "10"} mm²` : "senza contare il montante, di cui non conosco la lunghezza";
    for (const tre of quattro ? [false, true] : [false]) {
      const icc = this.icc(st, tre), kA = num(icc / 1000, 1), icn = this.num(tre ? d.icn4 : d.icn), nome = tre ? "Potere di interruzione a 4 poli" : "Potere di interruzione degli interruttori", rete = tre ? (this.oltre33(st) ? 15 : 10) : 6;
      if (!icn) add("VERIFICA", nome, "Quadro", `Al quadro può arrivare un cortocircuito di circa ${kA} kA (${come}). Leggi il valore scritto sugli interruttori (4500${tre ? ", 6000 o 10000" : " o 6000"}) e inseriscilo.`, { ...this.R.icn, dati: true });
      else if (icn * 1000 >= icc) add("OK", nome, "Quadro", `${num(icn, 1)} kA, e al quadro arrivano circa ${kA} kA (${come}).`, this.R.icn);
      else if (!L) add("VERIFICA", nome, "Quadro", `Gli interruttori interrompono ${num(icn, 1)} kA e al contatore si considerano ${rete} kA. Inserisci la lunghezza del cavo dal contatore: più è lungo, più la corrente scende.`, { ...this.R.icn, dati: true });
      else add("NO", nome, "Quadro", `Gli interruttori interrompono ${num(icn, 1)} kA, ma al quadro possono arrivarne circa ${kA} (${come}). Servono da ${icc > 10000 ? 15 : icc > 6000 ? 10 : 6} kA, oppure una protezione a monte coordinata secondo le tabelle del costruttore.`, { ...this.R.icn, dati: true });
      const sez = [...new Set(st.circuiti.filter(c => !!(tri && c.tri) === tre).flatMap(c => [c.sez_d, c.sez_r]).filter(Boolean).map(mmq))].sort((a, b) => a - b)[0];
      if (sez) add("VERIFICA", "Energia passante nel cortocircuito", tre ? `${num(sez, 1)} mm², linee trifase` : `${num(sez, 1)} mm²`, `Il cavo più sottile sopporta ${num((K_PVC * sez) ** 2)} A²s. Sulla scheda dell'interruttore l'energia passante (I²t) a ${kA} kA deve essere più bassa.`, { ...this.R.i2t, conferma: `i2t ${sez} ${kA} ${q.marca || ""}` });
    }
    const gen = q.comp.find(isGenQ);
    if (gen && gen.In && !tri) add(gen.In >= 32 ? "OK" : "ATTENZIONE", "Generale sotto i 6 kW", "Quadro", gen.In >= 32 ? `Generale da ${gen.In} A: regge i 6 kW richiesti` : `Il generale è da ${gen.In} A. Generale e montante vanno dimensionati per almeno 6 kW, anche con un contratto da 3 kW: serve da 32 A in su.`, { quadro: gen.In < 32, cosa: "Così un aumento di potenza non obbliga a rifare la linea.", come: "Scegli un generale da 32 A o più." });
    if (gen && baseQ(gen) === "GEN_DIFF" && !/S$/.test(gen.idn || "")) add("NO", "Generale non selettivo", "Quadro", "Il generale differenziale deve essere selettivo (tipo S), altrimenti a ogni guasto si spegne tutta la casa.", { quadro: true, cosa: "Un generale selettivo aspetta che scatti prima il differenziale del circuito guasto.", come: "Apri il quadro, tocca il generale e scegli 300 mA S." });
  },
  terra(st, add) {
    const d = this.d(st), lt = Collaudo.limiteTerra(), re = this.num((App.rec.collaudo || {}).re), lim = `Limite ${lt.reMax} Ω: 50 V diviso ${num(lt.idn * 1000)} mA.`;
    if (!re) add("VERIFICA", "Resistenza di terra", "Impianto di terra", `Non è ancora misurata. ${lim}`, { ...this.R.re, dati: true });
    else add(re <= lt.reMax ? "OK" : "NO", "Resistenza di terra", "Impianto di terra", `Misurati ${num(re, 1)} Ω. ${lim}`, { ...this.R.re, dati: re > lt.reMax });
    const ct = this.num(d.ct), eqp = this.num(d.eqp), pe = mmq(st.mont_sez || "10"), min = pe <= 10 ? 6 : pe <= 16 ? 10 : pe <= 25 ? 16 : 25;
    if (!ct) add("VERIFICA", "Conduttore di terra", "Impianto di terra", "Manca la sezione del cavo che va dal quadro al dispersore.", { ...this.R.ct, dati: true });
    else add(ct >= 16 ? "OK" : "ATTENZIONE", "Conduttore di terra", "Impianto di terra", ct >= 16 ? `${num(ct)} mm²` : `È da ${num(ct)} mm². Sotto 16 mm² va bene solo se è protetto da urti e corrosione e non è più sottile della terra del montante.`, { ...this.R.ct, dati: ct < 16 });
    if (!eqp) add("VERIFICA", "Collegamento equipotenziale principale", "Impianto di terra", `Acqua, gas e riscaldamento, se entrano con tubi metallici, vanno collegati alla terra con almeno ${min} mm².`, { ...this.R.eqp, dati: true });
    else if (eqp < 0.1) add("OK", "Collegamento equipotenziale principale", "Impianto di terra", "Non ci sono tubi metallici che entrano in casa.", this.R.eqp);
    else add(eqp >= min ? "OK" : "NO", "Collegamento equipotenziale principale", "Impianto di terra", `${num(eqp)} mm², minimo ${min} mm².`, { ...this.R.eqp, dati: eqp < min });
  },
  dotazioni(st, q, add) {
    const mq = this.mq(st), liv = Dotazioni.livello(st), n = t => st.punti.filter(p => t.includes(p.tipo)).length;
    if (!mq || Officina.lavoro(st)) return;
    const reti = n(["MM", "LAN"]), rMin = mq <= 50 ? 1 : mq <= 100 ? 2 : liv === 3 ? 4 : 3;
    add(reti >= rMin ? "OK" : "ATTENZIONE", "Prese di rete e telefono", `${num(mq)} m²`, `Ce ne sono ${reti}, il minimo è ${rMin}.`, { ...this.R.rete, azioni: [["＋ Presa di rete", () => { vaiEditor(); scegliStrumento("LAN"); }]] });
    const cit = n(["VCI"]) && n(["CAMP"]);
    add(cit ? "OK" : "ATTENZIONE", "Campanello e citofono", "Casa", cit ? "Presenti" : `Manca ${[!n(["CAMP"]) && "il campanello", !n(["VCI"]) && "il citofono o videocitofono"].filter(Boolean).join(" e ")}.`, { ...this.R.cit,
      azioni: [[n(["VCI"]) ? "＋ Campanello" : "＋ Videocitofono", () => { const t = n(["VCI"]) ? "CAMP" : "VCI"; vaiEditor(); scegliStrumento(t); }]] });
    for (const r of st.locali) if (["cucina", "cottura"].includes(Dotazioni.classe(r)) && !st.punti.some(p => p.tipo === "IND" && p.locale === r.nome))
      add("VERIFICA", "Tubo per il piano a induzione", r.nome, "Anche se cucini a gas serve almeno un tubo già pronto, Ø20 o più, dal quadro o da una scatola di derivazione fino al piano di cottura.", { ...this.R.ind, conferma: "induzione " + r.nome, azioni: [["＋ Piano a induzione", () => { vaiA("r", r.nome); chiudiFoglio(); scegliStrumento("IND"); }]] });
    for (const p of st.punti) if (p.tipo === "IND" && p.circuito && !st.punti.some(x => x !== p && x.circuito === p.circuito && x.tipo !== "PU"))
      add("OK", "Linea dedicata", p.id, `${p.descrizione || "Piano a induzione"}: ha il circuito ${p.circuito} tutto per sé.`, this.R.dedic);
    if (liv > 1) {
      const has = (...c) => q.comp.some(x => c.includes(x.c)), f = [[st.sistema === "stella" || has("SH4PM", "SH1PM", "SH2PM", "SHDIM"), "luci"], [has("SHDC"), "tapparelle"], [n(["PIR", "ALC", "TAS", "SIR"]), "antifurto"],
        [n(["TZ"]), "temperatura"], [has("DISTACCO"), "controllo carichi"], [has("MISURA", "SH3EM"), "consumi"], [n(["CAM"]), "telecamere"]].filter(x => x[0]).map(x => x[1]), min = liv === 2 ? 2 : 4;
      add(f.length >= min ? "OK" : "ATTENZIONE", "Funzioni domotiche", `Livello ${liv}`, `Ne riconosco ${f.length}${f.length ? ` (${f.join(", ")})` : ""}, il livello ${liv} ne chiede almeno ${min}.`, this.R.domo);
    }
  },
  ambienti(st, add) {
    const cl = Object.fromEntries(st.locali.map(r => [r.nome, Dotazioni.classe(r)])), d = this.d(st);
    for (const p of st.punti) if (cl[p.locale] === "esterno" || /estern/i.test(inItaliano(p.descrizione))) {
      const nome = p.descrizione || (TIPI[p.tipo] || [""])[0];
      if (AUTO.test(inItaliano(p.descrizione))) continue;   // ha la sua voce più sotto
      if (["P", "PD", "AUX", "PU", "LC"].includes(p.tipo) && !["IP55", "CEE"].includes(p.contenitore)) add("ATTENZIONE", "All'esterno: protezione dall'acqua", p.id, `${nome}: sul progetto non c'è una scatola stagna.`, { ...this.R.ip, punto: p.id,
        azioni: [["Metti la scatola IP55", () => { App.editor.cambia(() => { p.contenitore = "IP55"; p.cont_fisso = true; }); toast(`${p.id} ora è in scatola IP55`); mostraRisultati(true); }]] });
      else if (["L", "LED", "EM", "CAM", "CAMP", "PRS"].includes(p.tipo)) add("VERIFICA", "All'esterno: protezione dall'acqua", p.id, `${nome}: controlla sulla scheda che sia per uso esterno e abbia il grado IP giusto per quella posizione.`, { ...this.R.ip, punto: p.id, conferma: "ip " + p.id });
    }
    for (const p of st.punti) if (AUTO.test(inItaliano(p.descrizione))) {
      const c = Quadro.attuale().comp, i = c.findIndex(k => isProtQ(k) && k.circ === p.circuito);
      const x = i < 0 ? null : ruoloQ(c[i]) === "rcbo" ? c[i] : c.slice(0, i).reverse().find(isDiffQ), tipo = x && x.tipo;
      if (x && tipo !== "B") add(tipo === "AC" ? "NO" : d.rdc === "si" ? "OK" : d.rdc === "no" ? "NO" : "VERIFICA", "Ricarica auto: correnti continue di guasto", p.id,
        tipo === "AC" ? "Il tipo AC non è ammesso: serve almeno il tipo A." : d.rdc === "si" ? `Tipo ${tipo} con protezione 6 mA nella wallbox` : d.rdc === "no" ? "La wallbox non ha la protezione da 6 mA in continua: serve un differenziale di tipo B." : "Guarda sulla scheda della wallbox se ha la protezione da 6 mA in continua (RDC-DD). Se non c'è, serve un differenziale di tipo B.", { ...this.R.ev, punto: p.id, dati: d.rdc !== "si" });
      if (x) {   // il suo differenziale: da 30 mA e non condiviso con altri circuiti
        const k = c.indexOf(x), sotto = ruoloQ(x) === "rcbo" ? [] : c.slice(k + 1, c.findIndex((y, n) => n > k && isDiffQ(y)) < 0 ? undefined : c.findIndex((y, n) => n > k && isDiffQ(y))).filter(y => isMtQ(y) && y.circ && y.circ !== p.circuito).map(y => y.circ);
        add(sotto.length || !salvavitaQ(x) ? "NO" : "OK", "Ricarica auto: differenziale dedicato", p.id, sotto.length ? `Lo stesso differenziale protegge anche ${sotto.join(", ")}.` : salvavitaQ(x) ? "Ha un differenziale da 30 mA solo per sé." : "Il differenziale è da 300 mA: ne serve uno da 30 mA.", { ...this.R.evSolo, punto: p.id, quadro: !!(sotto.length || !salvavitaQ(x)) });
      }
      if (["esterno", "box"].includes(cl[p.locale])) add("VERIFICA", "Ricarica auto: grado IP", p.id, "All'aperto la stazione deve essere almeno IP44.", { ...this.R.ev2, punto: p.id, conferma: "ip " + p.id });
    }
    for (const [k, t, art] of ALTRI_IMPIANTI) if ((d.altri || []).includes(k))
      add("VERIFICA", "Parte che l'app non sa verificare", t, `Ha regole sue nella sezione ${art} della norma. Falla controllare a un progettista.`, { art, fonte: ["p7"], conferma: "altro " + k, cosa: "Per questi impianti l'app non ha le regole: qui segnala solo che servono verifiche in più." });
    const kw = +Quadro.attuale().kw || 3, mq = this.mq(st);
    if (!Officina.lavoro(st) && (kw > 6 || mq > 400)) add("ATTENZIONE", "Progetto di un professionista", "Casa", `${kw > 6 ? `Con ${num(kw)} kW` : `Con ${num(mq)} m²`} il progetto deve essere firmato da un professionista iscritto all'albo.`, this.R.dm);
  },
  R: {
    bagno: { art: "701", fonte: ["bagni", "p7"], cosa: "Acqua e corrente insieme sono pericolose. Attorno a vasca e doccia ci sono zone, alte fino a 2,25 m. La zona 1 è sopra la vasca o il piatto, la zona 2 arriva a 60 cm dal bordo. Senza piatto doccia la zona 1 arriva a 1,20 m dal soffione.",
      come: "Sposta prese e interruttori fuori dalle zone. L'app misura in linea d'aria sulla piantina e non conta pareti o box doccia fissi, che possono ridurre le zone." },
    icn: { art: "434.3.1 e CEI 0-21 5.1.3", fonte: ["p4", "cc", "sovr"], cosa: "In un cortocircuito la corrente è enorme. L'interruttore deve riuscire a interromperla senza rompersi. Al contatore si considerano 6 kA tra fase e neutro, e 10 kA tra le tre fasi con una fornitura trifase (15 kA oltre 33 kW); poi il cavo la riduce.", come: "Usa interruttori con un valore più alto, oppure verifica il coordinamento con l'interruttore a monte." },
    i2t: { art: "434.3.2", fonte: ["p4", "sovr"], cosa: "Prima che l'interruttore scatti, il cavo si scalda. L'energia che lascia passare deve restare sotto quella che l'isolante sopporta: K²S², con K = 115 per il PVC.", come: "Cerca il grafico «energia specifica passante» sulla scheda dell'interruttore. Se il valore è troppo alto, aumenta la sezione o cambia interruttore." },
    re: { art: "411.5.3", fonte: ["unae7", "p4", "terra"], cosa: "Con il contatore in bassa tensione la terra di casa lavora insieme al differenziale: resistenza per corrente di scatto non deve superare 50 V. Nella resistenza si conta anche il filo di terra fino all'apparecchio.", come: "Aggiungi un dispersore, oppure usa differenziali più sensibili." },
    ct: { art: "542.3.1, tabella 54A", fonte: ["p5", "terra"], cosa: "È il cavo che collega il quadro o il nodo di terra al dispersore. Isolato e senza protezione meccanica deve essere almeno 16 mm² in rame.", come: "Sostituiscilo con uno da 16 mm² o più." },
    eqp: { art: "547.1.1", fonte: ["p5", "terra2"], cosa: "Collega alla terra i tubi metallici che entrano in casa, così non portano dentro una tensione pericolosa.", come: "Usa un cavo giallo-verde della sezione minima indicata." },
    rete: { art: "37, tabella A", fonte: ["tabA"], cosa: "Il numero minimo dipende dai metri quadri e dal livello." }, cit: { art: "37, tabella A", fonte: ["p3"], cosa: "Già dal livello 1 la casa deve avere campanello e citofono o videocitofono." },
    ind: { art: "37.5", fonte: ["p3", "cni24"], cosa: "Permette di passare all'induzione senza rompere i muri. Quando il piano elettrico c'è e supera 1.000 W, la norma chiede anche un circuito tutto suo." },
    dedic: { art: "37, tabella A (nota 8)", fonte: ["nt24", "p3"], cosa: "Gli apparecchi fissi oltre 1.000 W, come piano di cottura elettrico, scaldacqua e condizionatori, vogliono un circuito dedicato. Quel circuito non conta nel numero minimo." }, domo: { art: "37, tabella A", fonte: ["p3", "hager"], cosa: "Il livello 2 chiede almeno 2 funzioni, il livello 3 almeno 4 che lavorino insieme.", come: "Aggiungi le funzioni nel progetto, oppure scegli un livello più basso." },
    ip: { art: "", fonte: [], cosa: "All'aperto apparecchi e scatole devono resistere all'acqua. Il grado giusto dipende da quanto sono esposti.", come: "Sotto una tettoia può bastare meno, dove batte la pioggia si usa di solito IP55." },
    evSolo: { art: "722.411.3.3", fonte: ["p7"], cosa: "Ogni punto di ricarica vuole un differenziale da 30 mA solo per sé, che non protegga altre prese o apparecchi.", come: "Nel quadro dai alla wallbox il suo magnetotermico-differenziale da 30 mA." },
    ev: { art: "722.531.3.101", fonte: ["p7", "cni24", "ev"], cosa: "Durante la ricarica un guasto può creare corrente continua, che blocca un differenziale normale." }, ev2: { art: "722.512.2.101 e 722.512.2.102", fonte: ["p7", "ev2"], cosa: "La stazione all'aperto deve resistere a pioggia e polvere." },
    dm: { art: "DM 37/08, art. 5", fonte: ["dm37"], cosa: "Oltre 6 kW o 400 m² non basta lo schema dell'impresa: serve il progetto di un professionista.", come: "Contatta un perito o un ingegnere." },
  },
  verifiche(st = App.st) {
    const q = Quadro.attuale(), out = [], ok = this.d(st).ok || {};
    const add = (esito, regola, ogg, det, x = {}) => {
      const v = { esito, regola, ogg, det, cei: true, ...x };
      if (v.conferma && ok[v.conferma]) { v.esito = "OK"; v.fatta = ok[v.conferma]; v.det = `Controllato da te il ${v.fatta}.`; }
      out.push(v);
    };
    if (Spagna.attiva(st)) { Spagna.verifiche(st, q, add); return out; }
    this.bagni(st, add); this.protezioni(st, q, add); this.terra(st, add); this.dotazioni(st, q, add); this.ambienti(st, add); Officina.verifiche(st, q, add);
    return out;
  },
  /* articolo e fonte di una voce qualsiasi */
  rif(v) {
    if (v.fonte) return { art: v.art, fonte: v.fonte };
    const r = (Spagna.attiva() ? RIF_ES : RIF).find(([re]) => re.test(v.regola));
    return r ? { art: r[1], fonte: r[2] } : { art: "", fonte: [] };
  },
  rifHTML(v) {
    const { art, fonte } = this.rif(v), es = Spagna.attiva(), FF = es ? FONTI_ES : FONTI;
    return `<div class="fonte">${art ? `<b>${es ? "REBT, " : /DM|CEI|DPR|D\.Lgs/.test(art) ? "" : "CEI 64-8, "}${esc(art)}</b><br>` : ""}${fonte.length ? fonte.map(k => `<a href="${esc(FF[k][1])}" target="_blank" rel="noopener noreferrer">${esc(FF[k][0])} ›</a>`).join("<br>")
      : "⚠ Regola di buona tecnica o soglia <b>da verificare</b>: non l'ho ritrovata in una fonte pubblica affidabile."}</div>`;
  },
  /* dati che il disegno non può dire */
  scheda(dopo = () => {}) {
    const st = App.st, d = this.d(), sel = (id, vv, v) => `<select id="${id}">${opzioni(vv, String(v ?? ""))}</select>`, ev = st.punti.some(p => AUTO.test(inItaliano(p.descrizione)));
    foglio(`<h3>Dati per la verifica CEI</h3><p class="descr">Lascia vuoto quello che non sai: resta «da verificare».</p>
      <div class="riquadro"><h4>Dal contatore al quadro</h4>
        <div class="campo"><label>Lunghezza del cavo (m)</label><input id="cd-l" inputmode="decimal" placeholder="es. 15" value="${esc(st.mont_l_monte ?? "")}"></div>
        <div class="campo"><label>Sezione del cavo</label>${sel("cd-s", [["6", "6 mm²"], ["10", "10 mm²"], ["16", "16 mm²"], ...(Fornitura.tri(st) ? [["25", "25 mm²"], ["35", "35 mm²"]] : [])], st.mont_sez || "10")}</div>
        <div class="campo"><label>Scritto sugli interruttori</label>${sel("cd-icn", [["", "Non lo so"], ["4.5", "4500 (4,5 kA)"], ["6", "6000 (6 kA)"], ["10", "10000 (10 kA)"]], d.icn)}</div>
        ${Fornitura.tri(st) ? `<div class="campo"><label>Scritto su quelli a 4 poli</label>${sel("cd-icn4", [["", "Non lo so"], ["4.5", "4500 (4,5 kA)"], ["6", "6000 (6 kA)"], ["10", "10000 (10 kA)"], ["15", "15000 (15 kA)"], ["25", "25000 (25 kA)"]], d.icn4)}</div>` : ""}</div>
      <div class="riquadro"><h4>Impianto di terra</h4>
        <div class="campo"><label>Resistenza misurata (Ω)</label><input id="cd-re" inputmode="decimal" placeholder="es. 35" value="${esc((App.rec.collaudo || {}).re || "")}"></div>
        <div class="campo"><label>Cavo verso il dispersore</label>${sel("cd-ct", [["", "Non lo so"], ...[6, 10, 16, 25, 35, 50].map(v => [String(v), `${v} mm²`])], d.ct)}</div>
        <div class="campo"><label>Cavo ai tubi metallici</label>${sel("cd-eqp", [["", "Non lo so"], ["0.01", "Nessun tubo metallico"], ...[2.5, 4, 6, 10, 16, 25].map(v => [String(v), `${num(v, 1)} mm²`])], d.eqp)}</div></div>
      <div class="riquadro"><h4>Protezioni</h4>
        ${Spagna.attiva() ? `<div class="campo"><label>La linea che arriva in casa</label>${sel("cd-aerea", [["", "Non lo so"], ["si", "È aerea, anche solo in parte"], ["no", "È tutta interrata"]], d.aerea)}</div>
        <div class="campo"><label>Parafulmine sull'edificio</label>${sel("cd-paraf", [["", "No"], ["si", "Sì"]], d.parafulmine)}</div>` : `<div class="campo"><label>Rischio fulmini calcolato (CRL)</label><input id="cd-crl" inputmode="decimal" placeholder="se lo conosci" value="${esc(d.crl ?? "")}"></div>`}
        ${ev ? `<div class="campo"><label>Wallbox con protezione 6 mA</label>${sel("cd-rdc", [["", "Non lo so"], ["si", "Sì"], ["no", "No"]], d.rdc)}</div>` : ""}</div>
      <div class="riquadro"><h4>C'è anche…</h4>${ALTRI_IMPIANTI.map(([k, t]) => `<label class="voce"><input type="checkbox" data-altro="${k}" ${(d.altri || []).includes(k) ? "checked" : ""}><div class="testo">${esc(t)}</div></label>`).join("")}</div>
      <div class="azioni"><button class="bottone primario" id="cd-ok">Salva e ricontrolla</button></div>`, { dopo: el => {
      $("#cd-ok", el).onclick = async () => {
        const v = id => { const x = $("#" + id, el); return x ? x.value.trim() : ""; }, re = v("cd-re");
        for (const [id, n] of [["cd-l", "La lunghezza"], ["cd-re", "La resistenza"], ["cd-crl", "Il CRL"]]) if (v(id) && !this.num(v(id))) return toast(`${n} deve essere un numero maggiore di zero`);
        if (this.num(v("cd-l")) > 300) return toast("La lunghezza può essere al massimo 300 m");
        const altri = [...el.querySelectorAll("[data-altro]:checked")].map(x => x.dataset.altro);
        this.scrivi(c => {
          if (this.num(v("cd-l"))) st.mont_l_monte = this.num(v("cd-l")); else delete st.mont_l_monte;
          if (st.mont_sez || v("cd-s") !== "10") st.mont_sez = v("cd-s");
          Object.assign(c, { icn: v("cd-icn"), ct: v("cd-ct"), eqp: v("cd-eqp"), altri }, Spagna.attiva() ? { aerea: v("cd-aerea"), parafulmine: v("cd-paraf") } : { crl: v("cd-crl") });
          if (ev) c.rdc = v("cd-rdc");
          if (Fornitura.tri(st)) c.icn4 = v("cd-icn4");
        });
        if (re !== ((App.rec.collaudo || {}).re || "")) { Collaudo.d().re = re; await Collaudo.salva(); }
        chiudiFoglio(); toast("Verifica aggiornata"); dopo();
      };
    } });
  },
  conferma(v) { this.scrivi(c => { (c.ok ||= {})[v.conferma] = new Date().toLocaleDateString(Lingua.loc()); }); },
  togliConferma(v) { this.scrivi(c => { if (c.ok) delete c.ok[v.conferma]; }); },
  /* pannello di vasca o doccia sulla piantina */
  pannello(s) {
    const ed = App.editor, st = App.st, filo = s.tipo === "DOCCIAF";
    foglio(`<h3>${esc(SANITARI[s.tipo][0])}<button class="icona" style="margin-left:auto" id="sa-x">✕</button></h3>
      <p class="descr">Le linee tratteggiate sono i limiti delle zone 1 e 2: dentro non vanno prese e interruttori. ${filo ? "Metti il centro sotto il soffione." : "Trascinala nella sua posizione vera."}</p>
      ${filo ? "" : `<div class="campo"><label>Lunghezza (cm)</label><input id="sa-l" type="number" inputmode="numeric" value="${Math.round(s.l * 100)}"></div>
      <div class="campo"><label>Larghezza (cm)</label><input id="sa-p" type="number" inputmode="numeric" value="${Math.round(s.p * 100)}"></div>`}
      <div class="azioni">${filo ? "" : `<button class="bottone" id="sa-r">↻ Gira</button>`}<button class="bottone pericolo" id="sa-del">🗑 Elimina</button></div>`, { modale: false, dopo: el => {
      $("#sa-x", el).onclick = () => { ed.seleziona(null); chiudiFoglio(); };
      for (const k of ["l", "p"]) if ($("#sa-" + k, el)) $("#sa-" + k, el).onchange = e => { const v = +e.target.value / 100; if (v >= 0.4 && v <= 3) ed.cambia(() => { s[k] = v; }); else { toast("Usa una misura tra 40 e 300 cm"); e.target.value = Math.round(s[k] * 100); } };
      if ($("#sa-r", el)) $("#sa-r", el).onclick = () => ed.cambia(() => { s.rot = ((s.rot || 0) + 90) % 180; });
      $("#sa-del", el).onclick = () => { ed.cambia(() => { st.sanitari = st.sanitari.filter(x => x !== s); }); ed.seleziona(null); chiudiFoglio(); };
    } });
  },
  disegna(cx, k, st, sel) {
    for (const s of st.sanitari || []) {
      const on = sel && sel.t === "z" && sel.id === s.id, r = st.locali.find(r => Stanza.contiene(r, s.x, s.y)), filo = s.tipo === "DOCCIAF", a = (s.rot || 0) * Math.PI / 180;
      const forma = m => { const w = (s.l / 2 + m) * S_PX, h = (s.p / 2 + m) * S_PX; cx.beginPath(); if (filo && m) cx.arc(0, 0, m * S_PX, 0, 7); else cx.roundRect ? cx.roundRect(-w, -h, 2 * w, 2 * h, Math.max(m, 0.06) * S_PX) : cx.rect(-w, -h, 2 * w, 2 * h); };
      cx.save();
      if (r) { cx.beginPath(); Stanza.vertici(r).forEach((q, i) => (i ? cx.lineTo(...q) : cx.moveTo(...q))); cx.closePath(); cx.clip(); }
      cx.translate(s.x, s.y); cx.rotate(a);
      cx.setLineDash([6 / k, 4 / k]); cx.lineWidth = 1.5 / k; cx.strokeStyle = Tema.d.bagnoL; cx.fillStyle = "rgba(15,163,177,.10)";
      for (const m of this.limiti(s)) if (m) { forma(m); cx.fill(); cx.stroke(); }
      cx.setLineDash([]); forma(0); cx.fillStyle = Tema.d.bagno; cx.fill(); cx.lineWidth = (on ? 3 : 1.5) / k; cx.strokeStyle = on ? Tema.d.scelta : Tema.d.bagnoL; cx.stroke();
      cx.beginPath();
      if (s.tipo === "VASCA") { const w = s.l * S_PX / 2 - 6, h = s.p * S_PX / 2 - 6; cx.ellipse(0, 0, Math.max(w, 4), Math.max(h, 4), 0, 0, 7); } else for (const [x, y] of [[0, 0], [-7, 0], [7, 0], [0, -7], [0, 7]]) { cx.moveTo(x + 2, y); cx.arc(x, y, 2, 0, 7); }
      cx.lineWidth = 1.2 / k; cx.stroke();
      cx.restore();
    }
  },
  /* report da mandare all'installatore o al progettista */
  report(voci) {
    const es = Spagna.attiva(), FF = es ? FONTI_ES : FONTI, titolo = es ? "Verifica REBT" : "Verifica CEI 64-8", nome = { NO: "NO", ATTENZIONE: "Attenzione", VERIFICA: "Da verificare", OK: "OK" };
    const html = `<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titolo}</title>
<style>body{font:14px -apple-system,Segoe UI,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0 0 4px}table{border-collapse:collapse;width:100%;margin-top:14px}td,th{border:1px solid #999;padding:5px 6px;text-align:left;vertical-align:top}th{background:#eee}.NO{color:#c00;font-weight:700}.ATTENZIONE,.VERIFICA{color:#8a5a00;font-weight:700}.OK{color:#080;font-weight:700}</style>
<h1>${titolo}</h1><div>${esc(App.rec.nome)} · ${new Date().toLocaleDateString(Lingua.loc())}</div>
<p>${es ? "Controllo indicativo fatto dall'app sul regolamento spagnolo REBT (RD 842/2002). Non sostituisce la memoria tecnica o il progetto e il certificato di installazione." : "Controllo indicativo fatto dall'app su documenti pubblici, non sul testo ufficiale in vigore. Non sostituisce progetto e dichiarazione di conformità (DM 37/08)."}</p>
<table><tr><th>Esito</th><th>Verifica</th><th>Dove</th><th>Dettaglio</th><th>Articolo</th><th>Fonte</th></tr>${voci.map(v => { const r = this.rif(v); return `<tr><td class="${v.esito}">${nome[v.esito]}</td><td>${esc(v.regola)}</td><td>${esc(v.ogg)}</td><td>${esc(v.det)}</td><td>${esc(r.art)}</td><td>${r.fonte.length ? r.fonte.map(k => `<a href="${esc(FF[k][1])}">${esc(FF[k][0])}</a>`).join("<br>") : "da verificare"}</td></tr>`; }).join("")}</table></html>`;
    condividi(new Blob([Traduttore.documento(html)], { type: "text/html" }), `${nomeFile(App.rec.nome)}_${nomeFile(T(titolo))}.html`, T(titolo));
  },
};
