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
  { c: "SEZ4", base: "SEZ", tri: true, g: "Generale", n: "Sezionatore generale 4P", m: 4, p: 45, In: [40, 63, 80, 100, 125], circ: false,
    info: "Apre e chiude insieme le tre fasi e il neutro, ma non protegge: si usa quando ogni circuito ha già il suo salvavita e la protezione della linea è nel quadro del contatore." },
  { c: "GEN4", base: "GEN", tri: true, g: "Generale", n: "Interruttore generale magnetotermico 4P", m: 4, p: 75, In: [16, 20, 25, 32, 40, 50, 63], circ: false,
    info: "Stacca le tre fasi e il neutro e protegge la linea che arriva dal contatore. Non può essere più piccolo del circuito più grande." },
  { c: "GEN4G", base: "GEN", tri: true, g: "Generale", n: "Interruttore generale magnetotermico 4P, 80–125 A", m: 6, p: 200, In: [80, 100, 125], circ: false,
    info: "Per forniture trifase oltre 30 kW. Di solito occupa 6 moduli, alcuni modelli 4: controlla la scheda." },
  { c: "GEN_DIFF4", base: "GEN_DIFF", tri: true, g: "Generale", n: "Generale magnetotermico-differenziale 4P", m: 4, p: 190, In: [25, 32, 40, 63], tipi: ["A", "AC"], idn: ["300 mA S", "30 mA"], circ: false,
    info: "Generale a 4 poli con anche il differenziale: meglio un selettivo «S» da 300 mA a monte dei differenziali da 30 mA. Alcune serie occupano più di 4 moduli: controlla la scheda." },
  { c: "RIPART", tri: true, g: "Generale", n: "Ripartitore a 4 poli", m: 4, p: 30, circ: false,
    info: "Divide L1, L2, L3 e neutro del generale tra i gruppi di interruttori, una barra per ogni polo. La larghezza cambia da modello a modello: controlla la scheda." },
  { c: "SPD", g: "Protezioni", n: "Scaricatore di sovratensione (SPD) tipo 2", m: 2, p: 55, circ: false,
    info: "Protegge elettrodomestici e apparecchi da fulmini e sbalzi della rete. Per la CEI 64-8 al livello 3 serve sempre; ai livelli 1 e 2 si può evitare solo se il calcolo del rischio (CRL) dà almeno 1000." },
  { c: "PROT_V", g: "Protezioni", n: "Relè di protezione sovra/sottotensione", m: 2, p: 70, circ: false,
    info: "Stacca la casa se la tensione della rete va troppo alta o troppo bassa (es. neutro interrotto), poi la riattacca da solo." },
  { c: "SPD4", base: "SPD", tri: true, g: "Protezioni", n: "Scaricatore di sovratensione (SPD) tipo 2 trifase 3P+N", m: 4, p: 95, circ: false,
    info: "Protegge da fulmini e sbalzi tutte e tre le fasi e il neutro. Per la CEI 64-8 al livello 3 serve sempre; ai livelli 1 e 2 si può evitare solo se il calcolo del rischio (CRL) dà almeno 1000." },
  { c: "PROT_V4", base: "PROT_V", tri: true, g: "Protezioni", n: "Relè di controllo della tensione trifase", m: 3, p: 90, circ: false,
    info: "Controlla le tre fasi e il neutro e, con un contattore, stacca la casa. In trifase è utile: se si interrompe il neutro, su alcuni apparecchi a 230 V possono arrivare quasi 400 V." },
  { c: "RFASI", tri: true, g: "Protezioni", n: "Relè mancanza e sequenza fasi", m: 1, p: 97, circ: true,
    info: "Ferma il motore, tramite il suo contattore, se manca una fase o se le fasi sono scambiate e il motore girerebbe al contrario." },
  { c: "BOBINA", g: "Protezioni", n: "Bobina di sgancio per pulsante di emergenza", m: 1, p: 75, circ: false,
    info: "Si aggancia al generale: premendo il pulsante rosso fuori dal quadro toglie corrente a tutto. Va scelta della stessa serie del generale." },
  { c: "DIFF", g: "Differenziali", n: "Differenziale puro 2P", m: 2, p: 48, In: [25, 40, 63], tipi: ["A", "F", "AC", "B"], idn: ["30 mA", "10 mA", "300 mA", "300 mA S"], circ: false, ruolo: "diff",
    info: "Salvavita: protegge le persone dalla scossa (30 mA, 10 mA nei bagni). Non protegge i cavi: va messo a monte di uno o più magnetotermici (quelli alla sua destra nel quadro). Da 300 mA protegge solo da incendio, non dalla scossa." },
  { c: "DIFF_RIARMO", g: "Differenziali", n: "Differenziale con riarmo automatico 2P", m: 4, p: 190, In: [25, 40, 63], tipi: ["A", "F"], idn: ["30 mA", "300 mA"], circ: false, ruolo: "diff",
    info: "Se scatta per un disturbo (es. temporale) prova a riattaccarsi da solo: utile per frigo, congelatori, pompe e case non sempre abitate." },
  { c: "DIFF4", base: "DIFF", tri: true, g: "Differenziali", n: "Differenziale puro 4P", m: 4, p: 95, In: [25, 40, 63], tipi: ["A", "F", "AC", "B"], idn: ["30 mA", "300 mA", "300 mA S"], circ: false, ruolo: "diff",
    info: "Salvavita a 4 poli: sotto ci possono stare linee trifase e circuiti di fasi diverse. Non protegge i cavi: va messo a monte dei magnetotermici (quelli alla sua destra nel quadro)." },
  { c: "RCBO", g: "Circuiti", n: "Magnetotermico-differenziale 1P+N (RCBO)", m: 2, p: 42, In: [6, 10, 13, 16, 20, 25, 32, 40], tipi: ["A", "F", "AC", "B"], idn: ["30 mA", "10 mA"], circ: true, ruolo: "rcbo",
    info: "Due in uno: protegge il cavo del circuito (sovraccarico e cortocircuito) e le persone (scossa). Uno per circuito: se scatta si spegne solo quel circuito." },
  { c: "RCBO4", base: "RCBO", tri: true, g: "Circuiti", n: "Magnetotermico-differenziale 4P (RCBO trifase)", m: 4, p: 190, In: [6, 10, 13, 16, 20, 25, 32, 40], tipi: ["A", "F", "AC", "B"], idn: ["30 mA", "300 mA"], circ: true, ruolo: "rcbo",
    info: "Protegge cavo e persone di una linea trifase: wallbox, pompa di calore, piano a induzione a 400 V. Il tipo B può occupare più di 4 moduli: controlla la scheda." },
  { c: "MT", g: "Circuiti", n: "Magnetotermico 1P+N curva C", m: 1, p: 13, In: [6, 10, 13, 16, 20, 25, 32, 40], circ: true, ruolo: "mt",
    info: "Protegge il cavo da sovraccarico e cortocircuito. Non protegge dalla scossa: serve un differenziale a monte (alla sua sinistra nel quadro)." },
  { c: "MT2P", g: "Circuiti", n: "Magnetotermico 2P (bipolare) curva C", m: 2, p: 28, In: [10, 16, 20, 25, 32, 40, 50, 63], circ: true, ruolo: "mt",
    info: "Come il 1P+N ma protegge e apre anche il neutro: per linee lunghe, sottoquadri, pompe di calore, fotovoltaico e wallbox." },
  { c: "MT4", base: "MT", tri: true, g: "Circuiti", n: "Magnetotermico 4P curva C", m: 4, p: 60, In: [6, 10, 13, 16, 20, 25, 32, 40, 50, 63], circ: true, ruolo: "mt",
    info: "Protegge il cavo di una linea trifase. Serve un differenziale a 4 poli a monte (alla sua sinistra nel quadro)." },
  { c: "MT4D", base: "MT", tri: true, g: "Circuiti", n: "Magnetotermico 4P curva D", m: 4, p: 90, In: [6, 10, 16, 20, 25, 32, 40, 50, 63], circ: true, ruolo: "mt",
    info: "Per apparecchi con un forte spunto all'accensione, come saldatrici e trasformatori: la curva D non scatta per sbaglio. Serve un differenziale a 4 poli a monte." },
  { c: "SALVAM", base: "MT", tri: true, g: "Circuiti", n: "Salvamotore trifase", m: 3, p: 37, In: Object.keys(TARATURE).map(Number).sort((a, b) => a - b), circ: true, ruolo: "mt",
    info: "Protegge un motore da sforzo e cortocircuito: si regola sulla corrente scritta sulla targa. Serve un differenziale a 4 poli a monte (alla sua sinistra nel quadro)." },
  { c: "FUS", g: "Circuiti", n: "Portafusibili sezionabile 1P+N", m: 1, p: 10, circ: true, ruolo: "mt",
    info: "Per piccoli circuiti ausiliari: spie, alimentatori, centraline, campanello." },
  { c: "RELE", g: "Comandi", n: "Relè passo-passo modulare", m: 1, p: 22, circ: true,
    info: "Accende e spegne una luce da 3 o più pulsanti. Si può mettere nel quadro invece che in scatola." },
  { c: "CONT", g: "Comandi", n: "Contattore 2P 25 A", m: 1, p: 32, circ: true,
    info: "Comanda carichi grossi (boiler, pompa di calore, ricarica auto) con un segnale piccolo: timer, fotovoltaico, domotica." },
  { c: "CONT4", base: "CONT", tri: true, g: "Comandi", n: "Contattore 4P 25 A", m: 2, p: 45, circ: true,
    info: "Comanda un carico trifase (wallbox, pompa di calore) con un segnale piccolo: timer, fotovoltaico, domotica." },
  { c: "CONTM", tri: true, g: "Comandi", n: "Contattore per motore 3P", m: 3, p: 25, In: [9, 12, 18, 25, 32, 40], circ: true,
    info: "Accende e spegne il motore con i pulsanti di marcia e arresto. Se manca la corrente si apre e la macchina non riparte da sola. Scegli una corrente uguale o maggiore di quella del motore (categoria AC-3)." },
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
const baseQ = x => (CATQ[x.c] || {}).base || x.c;   // GEN4 → GEN: stesso mestiere, a 4 poli
const isGenQ = x => ["SEZ", "GEN", "GEN_DIFF"].includes(baseQ(x)), is4Q = x => !!(CATQ[x.c] || {}).tri;
const ruoloQ = x => (CATQ[x.c] || {}).ruolo;
const USCITE_Q = { SH4PM: 4, SHDC: 2, SH1PM: 1, SH2PM: 2, SHDIM: 2 };   // uscite dei moduli domotici
const isDiffQ = x => ruoloQ(x) === "diff", isMtQ = x => ruoloQ(x) === "mt", isProtQ = x => ["rcbo", "mt"].includes(ruoloQ(x));
const inQ = x => (x.c === "SALVAM" ? Officina.campo(x.In) : num(x.In));   // il salvamotore ha un campo di taratura
const idnQ = x => x.idn || (["diff", "rcbo"].includes(ruoloQ(x)) ? "30 mA" : "");
const salvavitaQ = x => !/300/.test(idnQ(x));   // fino a 30 mA protegge le persone; 300 mA solo contro l'incendio
const GRUPPI_Q = ["Generale", "Protezioni", "Differenziali", "Circuiti", "Comandi", "Servizi", "Domotica", "Riserva"];
const COL_Q = { Generale: "#1C1C1E", Protezioni: "#9B4DD6", Differenziali: "#2F6FED", Circuiti: "#F2A516", Comandi: "#2E9E57",
  Servizi: "#8A8A8F", Domotica: "#0FA3B1", Riserva: "#D6D6D1" };
const TAGLIE_Q = [12, 18, 24, 36, 54, 72];
const IZ = { "1,5": 17.5, "2,5": 24, "4": 32, "6": 41, "10": 57, "16": 76 };   // portata cavi in tubo (CEI-UNEL, 2 conduttori)
const IZ3 = { "1,5": 15.5, "2,5": 21, "4": 28, "6": 36, "10": 50, "16": 68 };   // come sopra, 3 conduttori caricati (linee trifase)
const izQ = (c, s) => (c.tri && Fornitura.tri() ? (Spagna.attiva() ? IZ3_ES : IZ3) : Spagna.attiva() ? IZ_ES : IZ)[String(s).replace(".", ",")];
const IZ_MONT3 = { 6: 44, 10: 60, 16: 80, 25: 105, 35: 128 };   // linea dal contatore: cavo FG16 a cinque fili in tubo (stessa dispensa, tab. 7.6, EPR)
const KW_IN3 = { 6: 16, 10: 20, 15: 32, 20: 40, 30: 63, 40: 80, 50: 100 };   // per fase: kW + 10 % del contatore, 400 V, cosφ 0,9
const FASI_Q = ["L1", "L2", "L3"];
const KW_IN = { 3: 32, 4.5: 32, 6: 40, 10: 50 };
const SIGLA_Q = { RCBO: "RCBO", MT: "MT", DIFF: "Δ 30mA", GEN: "GEN", GEN_DIFF: "GEN Δ", SEZ: "GEN", SPD: "SPD", FUS: "FUS", RELE: "PP",
  CONT: "KM", DISTACCO: "DIST", TIMER: "⏱", CREP: "☾", SUON: "🔔", ALIM: "24V", PRESA: "⏚", SPIA: "●", MISURA: "kWh", MORS: "N PE",
  SH4PM: "4PM", SHDC: "2×⇅", SHI4: "i4", MT2P: "MT 2P", DIFF_RIARMO: "Δ↻", PROT_V: "U<>", MINUT: "⏲", RELE_MONO: "KA",
  SEZ4: "GEN", GEN4: "GEN", GEN_DIFF4: "GEN Δ", RIPART: "L1-3 N", SPD4: "SPD", PROT_V4: "3U<>", DIFF4: "Δ 4P", RCBO4: "RCBO", MT4: "MT 4P", CONT4: "KM", GEN4G: "GEN", RFASI: "3~", BOBINA: "⏏", MT4D: "MT D", SALVAM: "M 3~", CONTM: "KM",
  TRASF: "12V", SH1PM: "1PM", SH2PM: "2PM", SHDIM: "DIM", SH3EM: "3EM" };

/* marche: nome della gamma per ogni tipo di componente (le sigle complete si scelgono dal catalogo del costruttore).
   Per BTicino ci sono anche i codici già usati nel programma per PC, con il prezzo di allora (da verificare). */
const MARCHE_Q = {
  "": { nome: "Generica" },
  bticino: { nome: "BTicino", gamma: { RCBO: "Btdin GA/GC/GN", MT: "Btdin", MT2P: "Btdin", DIFF: "Btdin G", SEZ: "Btdin F72N", GEN: "Btdin", SPD: "Btdin F10", FUS: "Btdin F321N" },
    codici: { "RCBO A 10": ["GA8813A10", 148.13], "RCBO A 16": ["GA8813A16", 98.45], "RCBO F 16": ["GC8813F16", 69.99], "RCBO F 32": ["GN8813F32", 437.48],
      "SEZ 63": ["F72N63", 89.89], SPD: ["F10AP2", 304.15], FUS: ["F321N", 34.3] } },
  abb: { nome: "ABB", gamma: { RCBO: "System pro M DS201", MT: "System pro M SN201", MT2P: "System pro M S202", DIFF: "System pro M F202", DIFF_RIARMO: "System pro M F2C-ARH", SEZ: "System pro M SD202", GEN: "System pro M S202", SPD: "OVR T2", FUS: "E90", SEZ4: "System pro M SD204", GEN4: "System pro M S204", MT4: "System pro M S204", DIFF4: "System pro M F204" } },
  schneider: { nome: "Schneider Electric", gamma: { RCBO: "Acti9 iCV40 / iDPN Vigi", MT: "Acti9 iC40", MT2P: "Acti9 iC60", DIFF: "Acti9 iID", SEZ: "Acti9 iSW", GEN: "Acti9 iC60", SPD: "Acti9 iPRD", SEZ4: "Acti9 iSW", GEN4: "Acti9 iC60", MT4: "Acti9 iC60", DIFF4: "Acti9 iID", SPD4: "Acti9 iPRD" } },
  gewiss: { nome: "Gewiss", gamma: { RCBO: "90 RCD MDC", MT: "90 MCB MTC", MT2P: "90 MCB MT", DIFF: "90 RCD SD", DIFF_RIARMO: "90 ReStart", SEZ: "90 AM", GEN: "90 MCB MT", SPD: "90 AM LST" } },
};

/* ---------- fornitura: monofase (230 V) o trifase (400 V). Resta in st.fornitura; le linee trifase hanno c.tri ---------- */
const Fornitura = {
  tri: (st = App.st) => !!st && st.fornitura === "tri",
  potenze: st => (Fornitura.tri(st) ? [[6, "6 kW"], [10, "10 kW"], [15, "15 kW"], [20, "20 kW"], [30, "30 kW"], [40, "40 kW"], [50, "50 kW"]] : Spagna.attiva(st) ? KW_ES : [[3, "3 kW"], [4.5, "4,5 kW"], [6, "6 kW"], [10, "10 kW"]]),
  info: st => (Fornitura.tri(st) ? "Dal contatore arrivano tre fasi e il neutro. Luci e prese restano a 230 V, divise tra L1, L2 e L3; wallbox, pompa di calore, motori e prese industriali possono avere una linea a 400 V: si sceglie in Circuiti."
    : "Una fase e il neutro a 230 V: è il contatore più comune nelle case."),
  /* da chiamare dentro App.editor.cambia */
  imposta(tipo, st = App.st) {
    if ((tipo === "tri") === this.tri(st)) return;
    if (tipo === "tri") st.fornitura = "tri";
    else { delete st.fornitura; for (const c of st.circuiti) if (c.tri) this.linea(c, false); }
    const q = st.quadro || (st.quadro = { kw: 3, taglia: 0, comp: [] });
    this.potenza(q, this.potenze(st).map(x => x[0]).find(v => v >= q.kw) || (Spagna.attiva(st) ? 14.49 : 10), st);
    if (q.comp && q.comp.length) { Quadro.adegua(q); Quadro.bilancia(q); Quadro.normalizza(q); }
  },
  potenza(q, kw, st = App.st) {
    q.kw = kw;
    if (this.tri(st)) st.mont_kw = Math.max(6, kw); else delete st.mont_kw;   // la linea dal contatore porta almeno 6 kW
    const g = (q.comp || []).find(x => baseQ(x) === "GEN"), s = (q.comp || []).find(x => x.c === "SEZ4"); if (g) Quadro.metteGenerale(q, g);
    if (s && s.In < KW_IN3[kw]) s.In = CATQ.SEZ4.In.find(v => v >= KW_IN3[kw]);
    if (this.tri(st) && IZ_MONT3[st.mont_sez || "10"] < KW_IN3[kw]) st.mont_sez = Officina.sezMont(KW_IN3[kw]);
    if (!this.tri(st) && mmq(st.mont_sez || "10") > 16) st.mont_sez = "16";
  },
  /* una linea monofase diventa trifase (o torna com'era): a parità di potenza la corrente per fase è un terzo */
  linea(c, tri) {
    if (!!c.tri === tri) return;
    if (tri) {
      c.mono = { In_A: +c.In_A, Ib: +c.Ib };
      c.Ib = AUTO.test(inItaliano(c.descrizione)) ? 16 : Math.max(1, Math.round(c.Ib / 3 * 10) / 10);   // wallbox: 11 kW
      c.In_A = [10, 16, 20, 25, 32, 40].find(v => v >= Math.max(c.Ib, Math.min(16, c.In_A))); c.tri = true;
    } else { delete c.mot; Object.assign(c, c.mono || { In_A: Math.min(32, c.In_A), Ib: Math.min(32, c.Ib) }); delete c.tri; delete c.mono; }
  },
};

const Quadro = {
  /* ---- trifase ---- */
  inGenerale(q = this.q()) {
    const prot = Math.max(0, ...(q.comp || []).filter(isProtQ).map(x => x.In || 0));
    return Fornitura.tri() ? [...CATQ.GEN4.In, ...CATQ.GEN4G.In].find(v => v >= Math.max(KW_IN3[q.kw] || 16, prot, Spagna.attiva() ? 25 : 0)) || 125 : Spagna.attiva() ? Spagna.inGenerale(q) : KW_IN[q.kw];
  },
  metteGenerale(q, g) { g.In = this.inGenerale(q); if (Fornitura.tri()) g.c = g.In > 63 ? "GEN4G" : "GEN4"; },   // oltre 63 A è più largo
  /* porta i componenti ai poli giusti: generale e scaricatore secondo la fornitura, protezioni secondo la linea */
  adegua(q = this.q()) {
    const tri = Fornitura.tri(), cambia = (x, c) => { const d = CATQ[c]; x.c = c; if (d.In && !d.In.includes(x.In)) x.In = d.In.find(v => v >= x.In) || d.In.at(-1); if (d.idn && !d.idn.includes(x.idn)) x.idn = d.idn[0]; delete x.fase; };
    for (const x of q.comp) {
      if (isProtQ(x)) {
        const c = App.st.circuiti.find(k => k.id === x.circ), vuole = tri && !!(c && c.tri);
        if (x.c === "FUS" || (c && c.mot && tri) || is4Q(x) === vuole || (!c && tri)) continue;
        // sotto un differenziale a 2 poli una linea trifase non può stare: le serve il suo salvavita
        cambia(x, vuole ? (this.fasi(q).get(x).sotto === 2 || ruoloQ(x) === "rcbo" ? "RCBO4" : "MT4") : baseQ(x));
        if (x.c === "RCBO4" || x.c === "RCBO") { x.tipo = x.tipo || (this.circuitiTipoF().has(x.circ) ? "F" : (c && c.tipo) || "A"); x.idn = x.idn || "30 mA"; }
        if (c) x.In = +c.In_A;
      } else if (!tri && is4Q(x) && x.c !== "RIPART") cambia(x, baseQ(x));
      else if (tri && x.c === "GEN") { x.c = "GEN4"; this.metteGenerale(q, x); }
      else if (tri && CATQ[x.c + "4"] && !["DIFF", "CONT", "GEN"].includes(x.c)) cambia(x, x.c + "4");
    }
    q.comp = q.comp.filter(x => tri || !["RIPART", "RFASI", "CONTM"].includes(x.c));
    Officina.nelQuadro(q);
    if (tri && !q.comp.some(x => x.c === "RIPART")) q.comp.splice(q.comp.findLastIndex(x => isGenQ(x) || baseQ(x) === "SPD") + 1, 0, this.nuovo("RIPART"));
    return q;
  },
  /* fase di ogni protezione: {fase, sotto} · fase "3" = tutte e tre, "" = da scegliere · sotto = poli del differenziale a monte */
  fasi(q = this.q()) {
    const m = new Map(); let d = null;
    for (const x of q.comp) {
      if (isDiffQ(x)) { d = x; m.set(x, { fase: is4Q(x) ? "3" : x.fase || "", sotto: 0 }); }
      else if (isProtQ(x)) {
        const sotto = d && ruoloQ(x) === "mt" ? (is4Q(d) ? 4 : 2) : 0;
        m.set(x, { fase: is4Q(x) ? "3" : (sotto === 2 ? d.fase : x.fase) || "", sotto });
      }
    }
    return m;
  },
  /* pezzi che stanno tutti sulla stessa fase: un salvavita, oppure un differenziale a 2 poli con i suoi magnetotermici */
  _pezzi(q) {
    const ib = x => +((App.st.circuiti.find(c => c.id === x.circ) || {}).Ib || 0), out = []; let g = null;
    for (const [x, f] of this.fasi(q)) {
      if (isDiffQ(x)) { g = is4Q(x) ? null : { x, A: 0, luci: 0, fase: f.fase }; if (g) out.push(g); continue; }
      if (f.fase === "3") continue;
      const p = f.sotto === 2 ? g : { x, A: 0, luci: 0, fase: f.fase };
      if (p !== g) out.push(p);
      p.A += ib(x); if (x.In && x.In <= 10) p.luci++;
    }
    return out;
  },
  _metti(pp, da) {   // i più grossi per primi, ognuno sulla fase meno carica; le luci su fasi diverse
    const t = { ...da }, l = { L1: 0, L2: 0, L3: 0 };
    return [...pp].sort((a, b) => b.A - a.A).map(p => { const f = [...FASI_Q].sort((a, b) => t[a] - t[b] || l[a] - l[b])[0]; t[f] += p.A; l[f] += p.luci; return [p, f]; });
  },
  /* somma dei carichi previsti su ogni fase (A); pp = pezzi con la loro fase, le linee trifase pesano su tutte e tre */
  carichi(q = this.q(), pp = this._pezzi(q).map(p => [p, p.fase])) {
    const tre = [...this.fasi(q)].filter(([x, f]) => f.fase === "3" && isProtQ(x)).reduce((s, [x]) => s + +((App.st.circuiti.find(c => c.id === x.circ) || {}).Ib || 0), 0), t = { L1: tre, L2: tre, L3: tre };
    for (const [p, f] of pp) if (f in t) t[f] += p.A;
    return t;
  },
  bilancia(q = this.q()) {
    if (Fornitura.tri()) for (const [p, f] of this._metti(this._pezzi(q), { L1: 0, L2: 0, L3: 0 })) p.x.fase = f;
    return q;
  },
  /* il carico della fase più piena se i circuiti si dividessero da capo */
  _migliore(q) { return Math.max(...Object.values(this.carichi(q, this._metti(this._pezzi(q), { L1: 0, L2: 0, L3: 0 })))); },
  marca(q = this.q()) { return MARCHE_Q[q.marca || ""] || MARCHE_Q[""]; },
  codice(x, q = this.q()) {
    const c = this.marca(q).codici; if (!c) return null;
    return (x.idn && x.idn !== "30 mA" ? null : c[`${x.c} ${x.tipo} ${x.In}`]) || c[`${x.c} ${x.In}`] || c[x.c] || null;
  },
  nome(x, q = this.q()) {   // nome del componente con marca e gamma
    const m = this.marca(q), d = CATQ[x.c] || { n: x.c }, cod = this.codice(x, q), g = m.gamma && m.gamma[x.c];
    return d.n + (cod ? ` · ${m.nome} ${cod[0]}` : g ? ` · ${m.nome} ${g}` : "");
  },
  base(x, q = this.q()) { if (!Paese.italia()) return 0; const c = this.codice(x, q); return Listino.base(this.chiave(x, q), c ? c[1] : (CATQ[x.c] || { p: 0 }).p); },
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
    if (Fornitura.tri()) {   // chi non ha ancora una fase va su quella meno carica
      const senza = this._pezzi(q).filter(p => !p.fase);
      for (const [p, f] of this._metti(senza, this.carichi(q))) p.x.fase = f;
    }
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
  prezzo(q = this.q()) { return q.comp.reduce((s, x) => s + (x.c === "RIS" ? 0 : this.prezzoDi(x, q)), 0) + (c => Prezzi.di(c.chiave, c.base))(this.centralino(q)); },
  /* centralino da incasso oppure da parete stagno: voce di prezzo, nome e prezzo */
  centralino(q = this.q()) {
    const t = this.taglia(q);
    return q.parete ? { chiave: `centralino parete ${t}`, nome: `Quadro da parete stagno da ${t} moduli`, base: Listino.base(`centralino parete ${t}`, { 12: 25, 18: 35, 24: 40, 36: 60, 54: 165, 72: 185 }[t] || 185) }
      : { chiave: `centralino ${t}`, nome: `Centralino da ${t} moduli`, base: this.prezzoCentralino(t) };
  },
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
    if (Spagna.attiva()) return Spagna.proponi(App.st.quadro || {});
    const st = App.st, tri = Fornitura.tri(st), v = st.quadro || {}, q = { kw: v.kw || (tri ? 6 : 3), taglia: 0, marca: v.marca || "", vista: v.vista || "disegno", acc: v.acc || {}, schema: v.schema || "rcbo", comp: [] };
    if (v.parete) q.parete = true;
    const fogli = (App.ris && App.ris.ok && App.ris.fogli) || {};
    const righe = fogli["Quadro QPT"] || [];
    q.comp.push(this.nuovo(tri ? "SEZ4" : "SEZ", { In: tri ? Math.max(63, KW_IN3[q.kw] || 63) : 63, et: T("Generale") }));
    q.comp.push(this.nuovo(tri ? "SPD4" : "SPD", { et: T("Scaricatore") }));
    if (tri) q.comp.push(this.nuovo("RIPART"));
    const prot = Object.fromEntries(righe.filter(r => r && /^C\d/.test(r[0] || "")).map(r => [r[0], String(r[2] || "")]));
    const tipoF = this.circuitiTipoF(st);
    const gruppi = q.schema === "gruppi", da = [];
    for (const c of st.circuiti) {
      const s = prot[c.id] || "";
      const In = +(s.match(/C(\d+)/) || [])[1] || +c.In_A || 16;
      const tipo = tipoF.has(c.id) ? "F" : ((s.match(/tipo (\w+)/) || [])[1] || c.tipo || "A");
      // «a gruppi»: tipo F e B restano con il loro salvavita, gli altri vanno a due a due (o più) sotto un differenziale
      if (tri && c.mot) continue;   // i motori hanno il salvamotore: li mette Officina
      if (tri && c.tri) q.comp.push(this.nuovo("RCBO4", { In: +c.In_A, tipo, circ: c.id, et: c.descrizione }));
      else if (gruppi && tipo === "A" && In <= 25) da.push({ c, In });
      else q.comp.push(this.nuovo("RCBO", { In, tipo, circ: c.id, et: c.descrizione }));
    }
    if (da.length) {   // luci e prese della stessa zona su differenziali diversi: se ne scatta uno resta comunque luce
      const n = Math.max(tri ? Math.min(3, da.length) : 2, Math.ceil(da.length / 4)), file = Array.from({ length: n }, () => []);
      const luci = da.filter(x => x.In <= 10), altri = da.filter(x => x.In > 10);
      luci.forEach((x, i) => file[i % n].push(x)); altri.forEach((x, i) => file[(n - 1 - (i % n))].push(x));
      const comp = file.filter(g => g.length).flatMap((g, i) => [this.nuovo("DIFF", { In: g.reduce((t, x) => t + x.In, 0) > 40 ? 63 : 40, tipo: "A", et: `Gruppo ${i + 1}` }), ...g.map(x => this.nuovo("MT", { In: x.In, circ: x.c.id, et: x.c.descrizione }))]);
      q.comp.push(...comp);
    }
    if (tri) {   // gli interruttori della stessa fase vicini: ogni gruppo si alimenta con un pettine
      this.bilancia(q);
      const ff = this.fasi(q), i = q.comp.findIndex(x => ff.has(x)), testa = q.comp.slice(0, i < 0 ? q.comp.length : i), v = x => FASI_Q.indexOf(ff.get(x).fase);
      q.comp = [...testa, ...q.comp.slice(testa.length).map((x, n) => [x, n]).sort(([a, n], [b, k]) => v(a) - v(b) || n - k).map(x => x[0])];
    }
    for (const r of righe) {    // impianto domotico: moduli Shelly calcolati
      const n = +(String(r && r[2] || "").match(/(\d+) pz/) || [])[1] || 0;
      const circ = (String(r && r[0] || "").match(/su (C\d+)/) || [])[1] || "";
      const cod = /Shelly Pro 4PM/.test(r && r[0]) ? "SH4PM" : /Dual Cover/.test(r && r[0]) ? "SHDC" : null;
      if (cod) for (let i = 0; i < n; i++) q.comp.push(this.nuovo(cod, { circ }));
      if (/Alimentatore/.test(r && r[0] || "")) q.comp.push(this.nuovo("ALIM", { et: "LED / domotica" }));
    }
    if (tri) Officina.nelQuadro(q, st);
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
    const st = App.st, q = this.q(), prima = x => { const i = q.comp.findIndex(y => !isGenQ(y)); q.comp.splice(i < 0 ? q.comp.length : i, 0, x); };
    const inFondo = x => { let i = q.comp.length; while (i && ["RIS", "MORS"].includes(q.comp[i - 1].c)) i--; q.comp.splice(i, 0, x); };
    const R = {
      "Interruttore generale": [["Aggiungi il generale", () => { const g = this.nuovo(Fornitura.tri() ? "GEN4" : "GEN"); this.metteGenerale(q, g); q.comp.unshift(g); }]],
      "Scaricatore di sovratensione (SPD)": [["Aggiungi lo scaricatore", () => prima(this.nuovo(Fornitura.tri() ? "SPD4" : "SPD", { et: T("Scaricatore") }))]],
      "Ogni circuito ha la sua protezione": [["Aggiungi le protezioni che mancano", () => {
        const F = this.circuitiTipoF(st);
        for (const c of st.circuiti) if (!(c.mot && Fornitura.tri()) && !q.comp.some(x => isProtQ(x) && x.circ === c.id)) inFondo(this.nuovo(c.tri && Fornitura.tri() ? "RCBO4" : "RCBO", { In: +c.In_A, tipo: F.has(c.id) ? "F" : c.tipo || "A", circ: c.id, et: c.descrizione }));
        Officina.nelQuadro(q);
      }]],
      "Protezioni senza circuito": [["Toglile", () => { q.comp = q.comp.filter(x => !(isProtQ(x) && x.circ && !st.circuiti.some(c => c.id === x.circ))); }]],
      "Interruttori non assegnati": [["Toglili", () => { q.comp = q.comp.filter(x => !isProtQ(x) || x.circ); }]],
      "Protezione adatta al cavo (In ≤ Iz)": [["Usa la corrente dei circuiti", () => { for (const x of q.comp) { const c = st.circuiti.find(k => k.id === x.circ); if (c && isProtQ(x) && x.c !== "SALVAM") x.In = +c.In_A; } }]],
      "Tipo dei differenziali": [["Metti il tipo A", () => { for (const x of q.comp) if (x.tipo === "AC") x.tipo = "A"; }]],
      "Differenziale tipo F consigliato": [["Metti il tipo F", () => { const F = this.circuitiTipoF(st); for (const x of q.comp) if (ruoloQ(x) === "rcbo" && F.has(x.circ)) x.tipo = "F"; }]],
      "Contatore da 3 kW con induzione": [["Aggiungi il distacco carichi", () => inFondo(this.nuovo("DISTACCO"))], ["Il contatore è da 6 kW", () => Fornitura.potenza(q, 6)]],
      "Componenti e fornitura": [["Metti quelli giusti", () => { this.adegua(q); this.bilancia(q); }]],
      "Protezioni e linee trifase": [["Metti le protezioni giuste", () => { this.adegua(q); }]],
      "Fasi equilibrate": [["Dividi di nuovo i circuiti", () => { this.bilancia(q); }]],
      "Generale più piccolo di un circuito": [["Alza il generale", () => { const g = q.comp.find(isGenQ); if (baseQ(g) === "GEN") return this.metteGenerale(q, g); const m = Math.max(...q.comp.filter(isProtQ).map(x => x.In || 0)); g.In = CATQ[g.c].In.find(v => v >= m) || Math.max(...CATQ[g.c].In); }]],
      "Generale sotto i 6 kW": [["Metti il generale da 32 A", () => { const g = q.comp.find(isGenQ); if (g) g.In = CATQ[g.c].In.find(v => v >= 32); }]],
      "Generale non selettivo": [["Metti 300 mA S", () => { const g = q.comp.find(x => baseQ(x) === "GEN_DIFF"); if (g) g.idn = "300 mA S"; }]],
      "Generale e potenza del contatore": [["Metti il generale giusto", () => { const g = q.comp.find(x => baseQ(x) === "GEN"); if (g) this.metteGenerale(q, g); }]],
      "Sezionatore e potenza del contatore": [["Metti quello giusto", () => { Fornitura.potenza(q, q.kw); }]],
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
    return (Spagna.attiva() && Spagna.rimedi(titolo)) || R[titolo] || [];
  },
  verifiche(q = this.q()) {
    const st = App.st, out = [], add = (e, t, d) => out.push([e, t, d]);
    const has = c => q.comp.some(x => baseQ(x) === c);
    const gen = q.comp.find(isGenQ), tri = Fornitura.tri(st);
    add(gen ? "OK" : "NO", "Interruttore generale", gen ? `${CATQ[gen.c].n}${gen.In ? " " + gen.In + " A" : ""}` : "Manca: serve un generale per togliere corrente a tutta la casa.");
    const crl = CEI.num(CEI.d(st).crl), liv3 = Dotazioni.livello(st) === 3;
    add(has("SPD") || (!liv3 && crl >= 1000) ? "OK" : "NO", "Scaricatore di sovratensione (SPD)", has("SPD") ? "Presente" : liv3 ? "Manca: al livello 3 serve sempre." : crl >= 1000 ? `Non richiesto: CRL ${num(crl)}, almeno 1000` : "Manca: si può evitare solo se il calcolo del rischio fulmini (CRL) dà almeno 1000.");
    // ogni circuito del progetto protetto
    const prot = q.comp.filter(x => isProtQ(x) && x.circ);
    const mancano = st.circuiti.filter(c => !prot.some(x => x.circ === c.id));
    add(mancano.length ? "NO" : "OK", "Ogni circuito ha la sua protezione", mancano.length ? `Senza protezione: ${mancano.map(c => c.id).join(", ")}` : `${st.circuiti.length} circuiti protetti`);
    const liberi = q.comp.filter(x => isProtQ(x) && !x.circ);
    if (liberi.length) add("ATTENZIONE", "Interruttori non assegnati", `${liberi.map(x => `${CATQ[x.c].n} ${inQ(x)} A`).join(", ")}: non protegge nessun circuito. Toccalo nel quadro e scegli il circuito, oppure toglilo.`);
    const orfani = prot.filter(x => !st.circuiti.some(c => c.id === x.circ));
    if (orfani.length) add("ATTENZIONE", "Protezioni senza circuito", `${orfani.map(x => x.circ).join(", ")}: il circuito non c'è più nel progetto.`);
    // magnetotermici senza differenziale a monte (a sinistra nel quadro)
    const diffGen = !!(gen && baseQ(gen) === "GEN_DIFF" && gen.idn === "30 mA");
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
      const iz = izQ(c, c.sez_d);
      if (iz && x.In > iz) cavo.push(`${c.id}: ${x.In} A su cavo ${c.sez_d} mm² (porta ${iz} A)`);
      if (c.Ib && x.In < +c.Ib) poco.push(`${c.id}: ${x.In} A ma il carico arriva a ${c.Ib} A`);
    }
    add(cavo.length ? "NO" : "OK", "Protezione adatta al cavo (In ≤ Iz)", cavo.join("; ") || "Ogni protezione è adatta alla sezione del suo cavo");
    if (poco.length) add("ATTENZIONE", "Protezione troppo piccola", poco.join("; ") + " → scatterebbe spesso");
    // tipo dei differenziali
    const ac = q.comp.filter(x => x.tipo === "AC").map(x => x.circ || CATQ[x.c].n);
    add(ac.length ? "ATTENZIONE" : "OK", "Tipo dei differenziali", ac.length ? `Tipo AC su ${ac.join(", ")}: oggi si usa almeno il tipo A (tipo F per lavatrice, induzione, clima e pompe di calore).` : "Tipo A o F: adatti agli apparecchi moderni");
    const nonF = [...this.circuitiTipoF(st)].filter(c => q.comp.some(x => x.circ === c && ruoloQ(x) === "rcbo" && x.tipo !== "F"));
    if (nonF.length) add("ATTENZIONE", "Differenziale tipo F consigliato", `${nonF.join(", ")}: alimentano induzione, clima o lavatrice, meglio tipo F.`);
    // più differenziali: un guasto non lascia al buio la casa
    const nDiff = q.comp.filter(x => (isDiffQ(x) || ruoloQ(x) === "rcbo") && salvavitaQ(x)).length;
    add(nDiff >= 2 ? "OK" : "NO", "Almeno 2 salvavita (CEI 64-8 cap. 37)", nDiff >= 2 ? `${nDiff} dispositivi differenziali: se ne scatta uno, il resto della casa resta acceso` : "Con un solo differenziale un guasto spegne tutta la casa.");
    // generale e potenza
    if (gen && gen.In) {
      const maxIn = Math.max(0, ...prot.map(x => x.In || 0));
      if (gen.In < maxIn) add("NO", "Generale più piccolo di un circuito", `Generale ${gen.In} A, ma c'è un circuito da ${maxIn} A`);
      const giusto = this.inGenerale(q);
      if (baseQ(gen) === "GEN" && giusto && gen.In > giusto + 10) add("ATTENZIONE", "Generale e potenza del contatore", `Per ${String(q.kw).replace(".", ",")} kW basta un generale da ${giusto} A.`);
    }
    if (tri && gen && gen.c === "SEZ4" && gen.In < KW_IN3[q.kw]) add("NO", "Sezionatore e potenza del contatore", `Il sezionatore è da ${gen.In} A, ma con ${num(q.kw)} kW la linea arriva a ${KW_IN3[q.kw]} A.`);
    if (q.kw <= 3 && st.punti.some(p => p.tipo === "IND") && !has("DISTACCO"))
      add("ATTENZIONE", "Contatore da 3 kW con induzione", "Induzione + forno o lavatrice superano i 3 kW: aggiungi un relè di distacco carichi o aumenta la potenza.");
    // trifase: poli, linee a 400 V e carico sulle tre fasi
    const poli = q.comp.filter(x => (tri ? CATQ[x.c + "4"] && ["SEZ", "GEN", "GEN_DIFF", "SPD", "PROT_V"].includes(x.c) : is4Q(x)));
    if (poli.length || tri) add(poli.length ? "NO" : "OK", "Componenti e fornitura", poli.length ? `${poli.map(x => CATQ[x.c].n).join(", ")}: ${tri ? "con la trifase servono a 4 poli." : "con la monofase non servono a 4 poli."}` : "Generale e scaricatore a 4 poli, adatti alla trifase");
    if (tri) {
      const ff = this.fasi(q), male = prot.filter(x => { const c = st.circuiti.find(k => k.id === x.circ); return c && (!!c.tri !== is4Q(x) || (is4Q(x) && ff.get(x).sotto === 2)); });
      if (male.length || st.circuiti.some(c => c.tri)) add(male.length ? "NO" : "OK", "Protezioni e linee trifase", male.length ? `${male.map(x => x.circ).join(", ")}: una linea trifase vuole una protezione a 4 poli, e non può stare sotto un differenziale a 2 poli; una linea monofase vuole quella a 2 poli.` : "Le linee a 400 V hanno la protezione trifase adatta");
      const k = this.carichi(q), max = Math.max(...Object.values(k)), meglio = this._migliore(q), testo = FASI_Q.map(f => `${f} ${num(k[f], 1)} A`).join(", ");
      add(max > meglio * 1.15 + 1 ? "ATTENZIONE" : "OK", "Fasi equilibrate", `Carichi previsti: ${testo}.${max > meglio * 1.15 + 1 ? " Si possono dividere meglio." : ""}`);
    }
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
    return Spagna.attiva() ? Spagna.quadro(q, out) : out;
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
    <span class="faccia">${Dispositivi.html(x, q, q.vista === "foto")}</span><span class="circ">${esc(x.circ || SIGLA_Q[x.c] || "")}</span>${segnoFase(x)}</button>`;
}
/* su quale fase sta un interruttore (solo con la trifase) */
let fasiViste = new Map();
const testoFase = x => { const f = (fasiViste.get(x) || {}).fase; return f === "3" ? "L1 L2 L3" : f || ""; };
const segnoFase = x => { const f = testoFase(x); return f ? `<span class="fase-q ${f.length > 2 ? "tre" : f}">${f}</span>` : ""; };
function disegnaQuadro() {
  const q = Quadro.q(), tri = Fornitura.tri(); fasiViste = tri ? Quadro.fasi(q) : new Map();
  const k3 = tri && Quadro.carichi(q), max3 = tri && Math.max(1, ...Object.values(k3));
  const t = Quadro.taglia(q), barra = Quadro.barra(t);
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
    ${tri ? `<div class="riquadro"><h4>Carico sulle tre fasi</h4><div style="padding:0 14px 12px">
      ${FASI_Q.map(f => `<div class="riga-fase"><span class="fase-q ${f}">${f}</span><div class="barra-fase"><i class="${f}" style="width:${Math.round(k3[f] / max3 * 100)}%"></i></div><b>${num(k3[f], 1)} A</b></div>`).join("")}
      <p class="descr" style="font-size:13px">È la somma dei carichi previsti dei circuiti: non sono mai tutti accesi insieme, serve per dividerli bene tra le fasi.</p>
      <button class="bottone piccolo" id="q-bilancia">⚖ Dividi i circuiti tra le fasi</button></div></div>` : ""}
    <div class="riquadro"><h4>Impostazioni</h4><div style="padding:0 14px 12px">
      <p class="descr" style="margin-top:4px">Fornitura</p>${seg("q-forn", tri ? "tri" : "mono", [["mono", "Monofase 230 V"], ["tri", "Trifase 400 V"]])}
      <p class="descr" style="font-size:13px">${Fornitura.info()}</p>
      <p class="descr">Dove serve</p>${seg("q-uso", Officina.lavoro() ? "lavoro" : "casa", [["casa", "Casa"], ["lavoro", "Officina o laboratorio"]])}
      <p class="descr" style="font-size:13px">${Officina.info()}</p>
      <div class="campo" style="padding-top:4px"><label>Marca</label><select id="q-marca">${Object.entries(MARCHE_Q).map(([k, m]) => `<option value="${k}" ${k === (q.marca || "") ? "selected" : ""}>${esc(m.nome)}</option>`).join("")}</select></div>
      <p class="descr" style="margin-top:12px">Come sono protetti i circuiti</p>${seg("q-schema", schema, [["rcbo", "Un salvavita per circuito"], ["gruppi", "Salvavita a gruppi"]])}
      <p class="descr" style="font-size:13px">${schema === "gruppi" ? "Un differenziale protegge più circuiti: costa meno, ma se scatta si spegne tutto il gruppo." : "Se scatta un salvavita si spegne solo quel circuito: più comodo, costa e occupa di più."}</p>
      <p class="descr">Potenza del contatore</p>${seg("q-kw", q.kw, Fornitura.potenze())}
      <p class="descr">Grandezza del quadro</p>${seg("q-taglia", q.taglia, [[0, "Auto"], ...TAGLIE_Q.map(x => [x, x])])}
      <p class="descr">Montaggio</p>${seg("q-parete", q.parete ? "si" : "", [["", "Da incasso"], ["si", "Da parete, stagno IP65"]])}</div></div>
    <div class="riquadro"><h4 id="q-ver">Verifiche</h4>${ver.map((v, i) => `<button class="voce voce-bottone" data-ver="${i}"><span class="esito ${v[0]}">${v[0] === "ATTENZIONE" ? "!" : v[0]}</span><div class="testo">${esc(v[1])}<small>${esc(v[2])}</small></div><span class="qta">›</span></button>`).join("")}</div>
    <div class="riquadro"><h4>Componenti (${q.comp.filter(x => x.c !== "RIS").length})</h4>${q.comp.map((x, i) => x.c === "RIS" ? "" : `<button class="voce voce-bottone" data-i="${i}">
      <span class="pallino" style="background:${COL_Q[(CATQ[x.c] || {}).g] || "#ccc"}"></span>
      <div class="testo">${esc(Quadro.nome(x, q))}<small>${[x.circ, testoFase(x), x.In && inQ(x) + " A", x.tipo && "tipo " + x.tipo, x.idn, (CATQ[x.c] || {}).m + " mod.", x.et].filter(Boolean).map(esc).join(" · ")}</small></div>
      <span class="qta">${Paese.italia() || Quadro.prezzoDi(x, q) ? `${num(Quadro.prezzoDi(x, q), 2)} €` : "›"}</span></button>`).join("")}
      <div class="voce solo-cei"><div class="testo"><b>Totale indicativo</b><small>componenti, accessori e centralino da ${t} moduli (${num(Prezzi.di(Quadro.centralino(q).chiave, Quadro.centralino(q).base))} €)</small></div><span class="qta">${num(Quadro.prezzo(q) + Accessori.totale(q))} €</span></div></div>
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
    if (k === "kw") Fornitura.potenza(q, +b.dataset.v); else q[k] = +b.dataset.v;
  })));
  el.querySelectorAll("#q-forn button").forEach(b => b.onclick = () => cambiaQuadro(() => Fornitura.imposta(b.dataset.v)));
  el.querySelectorAll("#q-uso button").forEach(b => b.onclick = () => cambiaQuadro(() => Officina.imposta(b.dataset.v)));
  el.querySelectorAll("#q-parete button").forEach(b => b.onclick = () => cambiaQuadro(() => { if (b.dataset.v) q.parete = true; else delete q.parete; }));
  if (tri) $("#q-bilancia").onclick = () => { cambiaQuadro(() => Quadro.bilancia()); toast("Circuiti divisi tra le tre fasi"); };
}

function catalogoQuadro(posizione) {
  const stella = App.st.sistema === "stella", tri = Fornitura.tri();
  foglio(`<h3>Aggiungi al quadro</h3><p class="descr">Tocca un componente: viene messo ${posizione != null ? "in quel posto" : "nel primo posto libero"}.</p>
    ${campoCerca("Cerca: differenziale, 30 mA, Shelly, timer…")}
    ${GRUPPI_Q.filter(g => g !== "Riserva").map(g => {
      const voci = CAT_QUADRO.filter(x => x.g === g && (tri ? !["SEZ", "GEN", "GEN_DIFF", "SPD", "PROT_V"].includes(x.c) : !x.tri) && (!x.stella || stella || g !== "Domotica"));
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
  const f3 = Fornitura.tri() && !is4Q(x) ? Quadro.fasi(q).get(x) : null;
  const circ = App.st.circuiti.map(c => [c.id, `${c.id} · ${c.descrizione}`]);
  foglio(`<h3><span class="pallino" style="background:${COL_Q[d.g]};width:18px;height:18px"></span>${esc(d.n)}</h3>
    ${Quadro.nome(x, q) !== d.n ? `<p class="descr"><b>${esc(Quadro.nome(x, q).slice(d.n.length + 3))}</b></p>` : ""}
    <div class="dispositivo"><span class="faccia" style="aspect-ratio:${d.m * 36}/100">${Dispositivi.html(x, q, q.vista === "foto")}</span>
      <div><p class="descr">${esc(d.info)}</p><button class="bottone piccolo" id="m-foto">📷 ${Dispositivi.mie()[Quadro.chiave(x, q)] ? "Togli la mia foto" : "Metti una foto"}</button></div></div>
    ${q.vista === "foto" && (Dispositivi.foto(x, q) || {}).simile ? `<p class="descr">Foto di un modello simile della stessa serie.</p>` : ""}
    <div class="campo"><label>Prezzo</label><button class="prezzo ${Prezzi.mio(Quadro.chiave(x, q)) ? "mio" : Listino.di(Quadro.chiave(x, q)) ? "trovato" : "dubbio"}" id="m-prezzo">${euro(Quadro.prezzoDi(x, q))}${Prezzi.mio(Quadro.chiave(x, q)) || Listino.di(Quadro.chiave(x, q)) ? "" : " · da verificare"}</button></div>
    ${d.In ? `<div class="campo"><label>${x.c === "SALVAM" ? "Campo di taratura" : "Corrente nominale"}</label><select id="m-In">${d.In.map(v => `<option value="${v}" ${v === x.In ? "selected" : ""}>${inQ({ c: x.c, In: v })} A</option>`).join("")}</select></div>` : ""}
    ${d.tipi ? `<div class="campo"><label>Tipo differenziale</label><select id="m-tipo">${opz(d.tipi, x.tipo)}</select></div>` : ""}
    ${d.idn ? `<div class="campo"><label>Sensibilità</label><select id="m-idn">${opz(d.idn, x.idn)}</select></div>` : ""}
    ${d.circ ? `<div class="campo"><label>Circuito</label><select id="m-circ"><option value="">—</option>${circ.map(([v, t]) => `<option value="${esc(v)}" ${v === x.circ ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div>` : ""}
    ${!f3 ? "" : f3.sotto === 2 ? `<p class="descr">Fase ${esc(f3.fase)}: è quella del differenziale a monte.</p>` : `<div class="campo"><label>Fase</label><select id="m-fase">${opz(FASI_Q, f3.fase)}</select></div>`}
    <div class="campo"><label>Etichetta</label><input type="text" id="m-et" value="${esc(x.et || "")}" placeholder="es. Luci cucina"></div>
    <div class="riga-bottoni"><button class="bottone" data-a="su">◀ Sposta</button><button class="bottone" data-a="giu">Sposta ▶</button><button class="bottone" data-a="dup">⧉ Copia</button></div>
    <div class="azioni"><button class="bottone pericolo" data-a="del">🗑 Togli</button><button class="bottone primario" data-a="ok">Fatto</button></div>`, {
    dopo: el => {
      const leggi = () => cambiaQuadro(() => {
        if ($("#m-In", el)) x.In = +$("#m-In", el).value;
        if ($("#m-tipo", el)) x.tipo = $("#m-tipo", el).value;
        if ($("#m-idn", el)) x.idn = $("#m-idn", el).value;
        if ($("#m-fase", el)) x.fase = $("#m-fase", el).value;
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
  const q = Quadro.q(), t = Quadro.taglia(q), barra = Quadro.barra(t); fasiViste = Fornitura.tri() ? Quadro.fasi(q) : new Map();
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
      g.fillText(x.In ? `${inQ(x)}A${x.tipo ? " " + x.tipo : ""}` : "", X + 2 + w / 2, y + 90);
      g.fillText(x.circ || "", X + 2 + w / 2, y + 116);
      if (testoFase(x)) { g.font = "700 13px -apple-system, Segoe UI, sans-serif"; g.fillText(testoFase(x), X + 2 + w / 2, y + 138); }
      g.textAlign = "left";
      x._n = n;
    }
  }
  let y = Hq + 10;
  g.fillStyle = "#1C1C1E"; g.font = "700 18px -apple-system, Segoe UI, sans-serif"; g.fillText("Legenda", pad, y); y += 28;
  g.font = "15px -apple-system, Segoe UI, sans-serif";
  for (const x of vere) {
    const d = CATQ[x.c];
    g.fillText(`${x._n}. ${Quadro.nome(x, q)}${x.In ? " " + inQ(x) + " A" : ""}${x.tipo ? " tipo " + x.tipo : ""}${testoFase(x) ? " · " + testoFase(x) : ""}${x.circ ? " – " + x.circ : ""}${x.et ? " " + x.et : ""}`, pad, y);
    delete x._n; y += 30;
  }
  const blob = await new Promise(ok => c.toBlob(ok, "image/png"));
  condividi(blob, nomeFile(App.rec.nome) + `_${T("quadro")}.png`, T("Quadro elettrico"));
}
