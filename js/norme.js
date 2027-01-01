/* Verifiche spiegate: elenco unico delle cose da controllare (calcolo, dotazioni CEI, quadro, buona tecnica), che cosa
   vuol dire ognuna, come si sistema, e guida pratica alle prove da fare in cantiere (CEI 64-8 parte 6). */

/* ---------- dotazioni minime, CEI 64-8 cap. 37 tabella A. Stesse regole di py/generatore_impianto.py (req_locale) ---------- */
const CLASSI_STANZA = { "": "Automatico (dal nome)", ordinaria: "Soggiorno, studio, sala", camera: "Camera da letto", cucina: "Cucina", cottura: "Angolo cottura",
  bagno: "Bagno", wc: "WC", corridoio: "Ingresso o corridoio", ripostiglio: "Ripostiglio", lavanderia: "Lavanderia", tecnico: "Locale tecnico",
  esterno: "Balcone, terrazzo, giardino", box: "Box, cantina, soffitta", escludi: "Non controllare" };
const PAROLE_STANZA = [["cottura", ["angolo cottura"]], ["cucina", ["cucina", "cucinino"]], ["lavanderia", ["lavanderia"]], ["wc", ["wc"]], ["bagno", ["bagno", "doccia"]],
  ["corridoio", ["disimpegno", "corridoio", "ingresso", "atrio"]], ["ripostiglio", ["ripostiglio", "cabina", "armadi", "dispensa"]], ["tecnico", ["locale tecnico"]],
  ["box", ["garage", "box", "cantina", "soffitta"]], ["esterno", ["esterno", "balcone", "terrazz", "giardino", "portico", "loggia"]],
  ["camera", ["camera", "cameretta", "letto", "matrimoniale"]], ["ordinaria", ["soggiorno", "salotto", "living", "studio", "sala", "pranzo", "taverna", "mansarda"]]];
const tre = v => [v, v, v];
const REQ_FISSE = { cottura: [[2, 1, 0, 0], [2, 1, 1, 0], [3, 2, 1, 0]], cucina: [[5, 2, 1, 1], [6, 2, 2, 1], [7, 3, 2, 1]], lavanderia: [[3, 0, 1, 0], [4, 0, 1, 0], [4, 0, 1, 0]],
  tecnico: tre([1, 0, 1, 0]), wc: tre([1, 0, 1, 0]), bagno: tre([2, 0, 2, 0]), ripostiglio: tre([0, 0, 1, 0]), box: tre([1, 0, 1, 0]), esterno: tre([1, 0, 1, 0]) };
const REQ_AREA = [[8, "sotto 8 m²", tre([1, 0, 1, 0])], [12, "8-12 m²", [[4, 0, 1, 1], [5, 0, 2, 1], [5, 0, 2, 1]]],
  [20, "12-20 m²", [[5, 0, 1, 1], [7, 0, 2, 1], [8, 0, 3, 1]]], [1e9, "oltre 20 m²", [[6, 0, 2, 1], [8, 0, 3, 1], [10, 0, 4, 1]]]];
const LAVATRICE = /lavatrice/i, PRESE_230 = /^(SCHUKO|BIP|P11|P17|P10|P16)/;
/* apparecchi fissi che vogliono un circuito dedicato (nota 8 della tabella A: oltre 1.000 W collegati in modo permanente) */
const Dedicati = {
  sicuri: p => p.tipo === "IND" || /wallbox|ricarica auto|colonnina|induzione|piano cottura elettrico/i.test(inItaliano(p.descrizione)),   // superano sempre 1.000 W
  serve: p => Dedicati.sicuri(p) || p.tipo === "AC" || /boiler|scaldabagno|scaldacqua/i.test(inItaliano(p.descrizione)),
};
const CIRCUITI_MIN = [[50, [2, 3, 3]], [75, [3, 3, 4]], [125, [4, 5, 5]], [1e9, [5, 6, 7]]];
const LIVELLI = { 1: ["1 · Base", "Il minimo obbligatorio per un impianto nuovo."], 2: ["2 · Standard", "Più prese, luci e circuiti: casa più comoda."], 3: ["3 · Domotico", "Dotazione ampia e almeno 4 funzioni domotiche."] };

const Dotazioni = {
  livello: st => Math.min(3, Math.max(1, +(st.livello_cei || 1))),
  area: r => Math.round(Stanza.area(r) / S_PX / S_PX * 10) / 10,
  classe(r) { const n = inItaliano(r.nome).toLowerCase(); return r.classe || (PAROLE_STANZA.find(([, pp]) => pp.some(p => n.includes(p))) || [""])[0]; },
  richieste(st, r) {
    if (Spagna.attiva(st)) return Spagna.richieste(st, r);   // {fascia, prese, piano, luci, tv} oppure null (tipo non riconosciuto) o "escludi"
    const c = this.classe(r), i = this.livello(st) - 1, o = (f, v) => ({ fascia: f, prese: v[0], piano: v[1], luci: v[2], tv: v[3] });
    if (c === "escludi") return "escludi";
    // bagno senza attacco lavatrice (lavatrice disegnata altrove): basta un punto presa (nota 11 della tabella A)
    if (c === "bagno" && st.punti.some(p => LAVATRICE.test(inItaliano(p.descrizione))) && !st.punti.some(p => p.locale === r.nome && LAVATRICE.test(inItaliano(p.descrizione)))) return o(c, [1, 0, 2, 0]);
    if (c === "esterno" && this.area(r) < 10) return o("esterno sotto 10 m²", [0, 0, 0, 0]);   // la tabella A parte da 10 m²
    if (REQ_FISSE[c]) return o(c, REQ_FISSE[c][i]);
    if (c === "corridoio") return Math.max(Math.abs(r.x1 - r.x0), Math.abs(r.y1 - r.y0)) / S_PX > 5 ? o("corridoio oltre 5 m", [2, 0, 2, 0]) : o("corridoio fino a 5 m", [1, 0, 1, 0]);
    if (c === "camera" || c === "ordinaria") {
      const a = this.area(r), [, f, liv] = REQ_AREA.find(([lim]) => a <= lim), v = [...liv[i]];
      if (c === "camera" && v[0] > 1) v[0]--;   // nota 10: vale per tutti i livelli
      return o(f, v);
    }
    return null;
  },
  righe(st) {
    if (Officina.lavoro(st)) return [];   // le dotazioni minime valgono per le case
    return st.locali.map(r => {
      const q = this.richieste(st, r);
      if (q === "escludi") return null;
      const pp = st.punti.filter(p => p.locale === r.nome), prese = pp.filter(p => p.tipo === "P");
      const ha = { prese: prese.length + (q && q.fascia === "lavanderia" ? pp.filter(p => p.tipo === "PD").length : 0), piano: prese.filter(p => p.z >= 0.85 && p.z <= 1.2).length,
        luci: pp.filter(p => ["L", "LED", "LC"].includes(p.tipo) && p.extra !== "par").length, tv: pp.filter(p => p.tipo === "MM").length };
      const manca = q ? Object.fromEntries(["prese", "piano", "luci", "tv"].map(k => [k, Math.max(0, q[k] - ha[k])])) : null;
      return { r, area: this.area(r), req: q, ha, manca, ok: !!q && Object.values(manca).every(v => !v) };
    }).filter(Boolean);
  },
  testoManca(x) {
    if (!x.req) return "Non capisco che stanza è dal nome: scegli il tipo.";
    const v = (n, s, p) => (n ? [`${n} ${n === 1 ? s : p}`] : []);
    return "Mancano: " + [...v(x.manca.prese, "punto presa", "punti presa"), ...v(x.manca.piano, "presa sul piano di lavoro", "prese sul piano di lavoro"),
      ...v(x.manca.luci, "punto luce", "punti luce"), ...v(x.manca.tv, "presa TV", "prese TV")].join(", ");
  },
};

/* ---------- spiegazioni: [cosa vuol dire, come si sistema] ---------- */
const SPIEGA = [
  [/Ib <= In <= Iz/, "Il cavo deve portare più corrente di quella a cui scatta la protezione, e la protezione più di quella che serve al carico. Se no il cavo si scalda prima che l'interruttore scatti.",
    "Aumenta la sezione del cavo, oppure abbassa la corrente della protezione, oppure dividi il circuito in due."],
  [/prese 16 A protette/, "Una presa da 16 A va protetta da un interruttore di 16 A al massimo: con uno più grande la presa può bruciarsi senza che scatti niente.", "Sposta la presa su un circuito da 16 A."],
  [/raggruppamento/, "Più circuiti nello stesso tubo si scaldano a vicenda, quindi ogni cavo porta meno corrente.", "Separa i circuiti in tubi diversi, oppure aumenta la sezione della dorsale."],
  [/caduta di tensione/, "Sui percorsi lunghi una parte della tensione si perde nel cavo. Oltre il limite gli apparecchi funzionano male.", "Aumenta la sezione della dorsale, accorcia il percorso avvicinando la scatola, o dividi il circuito."],
  [/sezione minima/, "Sotto queste sezioni il cavo è fragile e porta poca corrente: 1,5 mm² per le luci, 2,5 mm² per le prese da 16 A.", "Alza la sezione nel circuito o nelle impostazioni."],
  [/neutro con la stessa/, "Nel neutro passa la stessa corrente della fase, quindi deve avere la stessa sezione.", "Usa la stessa sezione per fase e neutro."],
  [/PE >=/, "Il filo di terra deve reggere la corrente di guasto fino allo scatto della protezione.", "Usa per la terra la sezione della fase più grande che passa in quel tubo."],
  [/interno tubo/, "Il tubo deve essere almeno 1,5 volte il diametro del fascio di cavi, altrimenti i cavi non si infilano e non si possono sostituire.", "Usa un tubo più grande o dividi i cavi in due tubi."],
  [/tubi separati/, "Rete, TV e citofono non stanno nello stesso tubo della 230 V, per sicurezza e per evitare disturbi.", "Metti i segnali in un tubo loro, fino a una scatola segnali (SS)."],
  [/blu solo neutro/, "I colori evitano errori pericolosi: blu solo per il neutro, giallo-verde solo per la terra.", "Usa marrone, nero o grigio per fasi e ritorni."],
  [/circuito esistente/, "Un punto senza circuito resta fuori dal calcolo: niente tubo, cavi o protezione.", "Apri il punto e scegli il circuito, oppure lascia «Automatico» e rifai Calcola."],
  [/organizzazione circuiti/, "Luci e prese su circuiti diversi: se salta una presa non resti al buio.", "Sposta il punto sul circuito giusto."],
  [/morsetti dei frutti/, "I morsetti di prese e interruttori accettano di solito cavi fino a 4 mm².", "Tieni la dorsale grossa fino alla scatola e scendi alla presa con 2,5 mm²."],
  [/Pulsante che non/, "Un pulsante scollegato occupa un filo e un ingresso del modulo senza fare niente.", "Apri il pulsante e scegli cosa comanda, oppure toglilo."],
  [/Pulsante e luci su/, "Il filo del pulsante entra in un modulo del quadro e deve portare la stessa fase del modulo. Con due circuiti diversi si mescolano due salvavita: possono scattare e, staccandone uno, sul modulo resta tensione.",
    "Metti il pulsante sul circuito delle luci che comanda. Se comanda luci di due circuiti, il filo va a un modulo e le altre si accendono con un'azione nell'app Shelly."],
  [/Interruttori non assegnati/, "Un interruttore senza circuito occupa posto e può far credere protetta una linea che non lo è.", "Assegnalo a un circuito o toglilo."],
  [/Comandi luci/, "Ogni luce e ogni tapparella deve avere almeno un comando, e ogni tasto deve comandare qualcosa.", "Apri il punto e scegli l'interruttore."],
  [/Standard impianto/, "Le impostazioni generali (sezioni, tubi, caduta di tensione) devono stare nei limiti di norma.", "Controlla le impostazioni dell'impianto."],
  [/Dotazione/, "La CEI 64-8 (cap. 37) chiede un numero minimo di prese, luci e prese TV per ogni stanza, secondo i metri quadri e il livello dell'impianto. Conta il punto (la scatola), non quante prese ci sono dentro. Per le stanze sotto 8 m² e i locali tecnici la norma non dà numeri: l'app chiede almeno 1 presa e 1 luce.",
    "Aggiungi i punti che mancano. Se la stanza è di un altro tipo, cambialo qui sotto."],
  [/Numero di circuiti/, "Con più circuiti un guasto spegne solo una parte della casa. Il minimo dipende dai metri quadri e dal livello. Le linee dedicate (induzione, wallbox, boiler…) e quelle di box, cantina e soffitta non contano.", "Dividi luci e prese in più circuiti, per esempio zona giorno e zona notte."],
  [/Luce di emergenza/, "Se va via la corrente, una luce che si accende da sola fa trovare il quadro e l'uscita. Il minimo è 1 punto fino a 100 m² e 2 oltre (uno in più ai livelli 2 e 3).", "Aggiungi una lampada di emergenza, per esempio nel corridoio vicino al quadro."],
  [/Interruttore dietro la porta/, "Con la porta aperta l'anta copre l'interruttore: per accendere la luce bisogna entrare al buio e richiudere.", "Mettilo accanto alla porta, dalla parte della maniglia."],
  [/nel vuoto di una porta/, "Dove c'è una porta o una finestra non c'è muro, quindi non si può montare niente.", "Sposta il punto sul muro accanto, oppure sposta la porta o la finestra se è disegnata nel posto sbagliato."],
  [/Altezza delle prese/, "Il centro della presa va ad almeno 17,5 cm dal pavimento, per tenerla lontana da acqua e urti.", "Alza la presa: di solito si mette a 30 cm."],
  [/Linea dedicata/, "La norma chiede un circuito dedicato per ogni apparecchio fisso oltre 1.000 W: piano a induzione, scaldacqua, condizionatore. Così la protezione non scatta quando ne usi due insieme.", "Crea un circuito solo per questo apparecchio."],
  [/Tubo delle dorsali/, "Con tubi più larghi i cavi si infilano meglio e resta posto per aggiungerne altri. Per i tratti finali, fino a prese e luci, basta Ø 20."],
  [/Presa accanto a TV/, "TV, modem e computer hanno bisogno di corrente nello stesso punto: la norma chiede una presa accanto a ogni presa TV, dati o telefono. La distanza di 1 m è una scelta dell'app.", "Metti una presa vicino."],
  [/Tante prese/, "Non è un limite di norma, ma con molti punti presa sullo stesso circuito è facile superare i 16 A.", "Dividi le prese in due circuiti."],
  [/Interruttore generale/, "Serve un solo comando per togliere corrente a tutta la casa in caso di pericolo o di lavori."],
  [/Scaricatore/, "Lo scaricatore manda a terra le sovratensioni dei fulmini e della rete prima che arrivino agli apparecchi."],
  [/Ogni circuito ha/, "Ogni linea deve avere la sua protezione, della corrente giusta per il suo cavo."],
  [/Protezione adatta/, "Se la protezione è più grande della portata del cavo, il cavo si scalda senza che scatti niente."],
  [/Protezione troppo/, "La protezione è più piccola del carico previsto: scatterebbe spesso.", "Controlla il carico del circuito, oppure alza protezione e sezione del cavo insieme."],
  [/Differenziale a monte/, "Il magnetotermico protegge il cavo, non le persone: per la scossa serve sempre un differenziale da 30 mA prima di lui."],
  [/[Tt]ipo (dei|F|B)|tipo B/, "Gli apparecchi con elettronica producono correnti di guasto che un differenziale di tipo AC può non vedere. Tipo A va bene quasi ovunque, F è raccomandato dalla norma per lavatrice e climatizzatore fisso ed è una buona scelta anche per l'induzione, B per la ricarica dell'auto."],
  [/Almeno 2 salvavita/, "Con almeno due differenziali un guasto non lascia al buio tutta la casa."],
  [/3 kW/, "Con 3 kW non si possono usare insieme piano a induzione e forno. Il distacco carichi spegne da solo quello meno importante."],
  [/Componenti e fornitura/, "Con la trifase generale e scaricatore devono lavorare su tre fasi e neutro insieme, quindi sono a 4 poli. Con la monofase ne bastano 2.", "Scegli la fornitura giusta nel quadro, poi fai mettere all'app i componenti adatti."],
  [/linee trifase|Linee trifase/, "Una linea trifase porta 400 V: la sua protezione deve staccare insieme le tre fasi e il neutro, e sulla stessa linea non si collegano prese o luci a 230 V.", "Usa una protezione a 4 poli e lascia sulla linea solo apparecchi trifase."],
  [/Sezionatore e potenza/, "Il sezionatore deve reggere tutta la corrente della fornitura, altrimenti si scalda.", "Scegli un sezionatore più grande."],
  [/Fasi equilibrate/, "Se quasi tutti i circuiti stanno sulla stessa fase, quella si sovraccarica mentre le altre restano scariche.", "Fai dividere i circuiti all'app, oppure cambia la fase toccando l'interruttore nel quadro."],
  [/Generale/, "Il generale va scelto in base alla potenza del contatore e non può essere più piccolo di uno dei circuiti a valle."],
  [/riserva|troppo piccolo/, "La norma chiede quadri più grandi del 30 % rispetto ai moduli installati (minimo 2 posti liberi) per aggiungere linee in futuro."],
  [/domotic|tapparelle/, "Ogni luce e ogni tapparella comandata dal quadro occupa una uscita dei moduli. Un modulo può comandare solo il circuito da cui prende fase e neutro.", "Aggiungi al quadro i moduli del circuito in cui mancano."],
];

/* ---------- guida alle prove in cantiere ---------- */
const GUIDA_PROVE = [
  { k: "vista", t: "1 · Esame a vista", s: "Impianto spento. Occhi e cacciavite.", passi: [
    "Confronta il quadro con lo schema: stesse protezioni, stesse correnti, circuiti etichettati.",
    "Controlla i colori: blu solo neutro, giallo-verde solo terra.",
    "Tira leggermente ogni filo nei morsetti: non deve sfilarsi e non si deve vedere rame scoperto.",
    "Controlla che scatole e placche siano chiuse e che i tubi di segnale siano separati da quelli della 230 V.",
    "Bagno: nessuna presa o interruttore entro 60 cm dal bordo di vasca e doccia (zone 0, 1 e 2)."], ok: "Tutto corrisponde al progetto e nessuna parte in tensione si può toccare." },
  { k: "pe", t: "2 · Continuità della terra", s: "Impianto spento. Strumento per continuità con almeno 0,2 A (il multimetro dà solo un'indicazione).", passi: [
    "Azzera i puntali, oppure misura la resistenza del cavo di prolunga e sottraila.",
    "Metti un puntale sul nodo di terra del quadro.",
    "Con l'altro tocca il contatto di terra di ogni presa e la terra di ogni luce.",
    "Controlla anche i collegamenti a tubi metallici di acqua e gas."], ok: "Valore basso e stabile, di solito sotto 1 Ω. Se il valore è infinito la terra è interrotta." },
  { k: "iso", t: "3 · Isolamento", s: "Impianto spento. Misuratore di isolamento a 500 V in continua.", passi: [
    "Stacca gli apparecchi, le lampade a LED, i moduli domotici e lo scaricatore (SPD): la prova li può rovinare.",
    "Chiudi gli interruttori delle luci, così provi anche i ritorni.",
    "Per ogni circuito unisci fase e neutro e misura tra loro e la terra a 500 V.",
    "Scrivi il valore nella scheda Collaudo.",
    "Alla fine ricollega tutto, SPD compreso."], ok: "Almeno 1 MΩ. Un impianto nuovo di solito supera di molto questo valore." },
  { k: "pol", t: "4 · Polarità", s: "Con il tester, a cavi collegati.", passi: [
    "Controlla che ogni interruttore di luce interrompa la fase e mai il neutro.",
    "Nel quadro controlla che fase e neutro siano sui morsetti giusti (N è segnato).",
    "Controlla che il neutro di ogni circuito torni sotto la sua protezione: scambiato con un altro fa scattare il differenziale."], ok: "Con l'interruttore spento non c'è tensione sul portalampada." },
  { k: "terra", t: "5 · Resistenza di terra", s: "Con un misuratore di terra o di anello di guasto.", passi: [
    "Nelle case con contatore in bassa tensione (sistema TT) la terra lavora insieme al differenziale.",
    "Misura la resistenza del dispersore con i picchetti ausiliari, oppure la resistenza dell'anello di guasto da una presa.",
    "Scrivi il valore nella scheda Collaudo: il limite lo calcola l'app dal tuo quadro."], ok: "50 V diviso la corrente del differenziale: 1666 Ω con 30 mA, 166 Ω con 300 mA. Meglio comunque restare sotto 100 Ω." },
  { k: "diff", t: "6 · Differenziali", s: "Impianto in tensione. Prova da installatore.", passi: [
    "Premi il tasto T di ogni differenziale: deve scattare subito.",
    "Con lo strumento, da una presa, prova alla corrente nominale (30 mA) e misura il tempo.",
    "Prova anche a metà corrente: non deve scattare.",
    "Ripeti la prova del tasto T come indicato dal costruttore, di solito ogni sei mesi."], ok: "A 30 mA scatta entro 300 ms; a 15 mA non scatta." },
  { k: "fun", t: "7 · Funzionamento", s: "Impianto in tensione.", passi: [
    "Accendi un circuito alla volta e controlla che si accenda solo quello che dice l'etichetta.",
    "Prova ogni luce da tutti i suoi comandi e ogni tapparella in salita e in discesa.",
    "Spegni il generale: la luce di emergenza si deve accendere."], ok: "Ogni comando fa quello che dice il progetto." },
];
const A_MANO = [
  ["equi", "Bagno: tubi metallici che entrano collegati a terra", "Se entrano tubi di metallo (acqua, gas, riscaldamento), vanno collegati alla terra con il collegamento equipotenziale supplementare."],
  ["terra", "La terra arriva direttamente al quadro", "Il conduttore di protezione dell'impianto di terra deve raggiungere il quadro di casa, anche per lo scaricatore (art. 37.4.1)."],
  ["cassette", "Scatole di derivazione con spazio libero", "Dopo cavi e morsetti deve restare libero circa il 30 % del volume (art. 37.2)."],
  ["porte", "Interruttori dal lato di apertura della porta", "Controlla sulla piantina che nessun interruttore finisca dietro una porta aperta."],
  ["entraesci", "Prese collegate una all'altra", "Se una presa prende corrente dai morsetti di un'altra, si può fare fino a 2 punti presa. Dentro la stessa stanza non c'è limite (art. 37.3.3)."],
  ["tv6", "Una postazione TV pronta per 6 prese", "Accanto ad almeno una presa TV della casa servono tubi e scatole già pronti per 6 prese di corrente (art. 37.5)."],
  ["spia", "Spia sui comandi delle luci esterne", "Il comando interno di una luce esterna, o di una luce che da lì non si vede, deve avere una spia che dice se è accesa (art. 37.5)."],
  ["gas", "Prese e comandi lontani dai tubi del gas", "Controlla sulla pianta degli impianti idraulici dove passano gas e acqua prima di fare le tracce."],
  ["mobili", "Prese raggiungibili con i mobili al loro posto", "Quelle di forno, lavastoviglie e frigorifero devono restare raggiungibili, o avere un comando accessibile."],
];

/* va alla piantina e apre l'elemento: k = r stanza, p punto, b scatola */
function vaiA(k, id) {
  const ed = App.editor;
  chiudiFoglio(); mostra("editor"); ed.ridimensiona();
  const o = ed.oggetto({ t: k, id });
  if (!o) return toast("Non c'è più nel disegno");
  const [x, y] = k === "r" ? Stanza.centro(o) : [o.x, o.y];
  if (!["sel", "stanza"].includes(ed.strumento)) scegliStrumento("sel");
  ed.k = Math.max(ed.k, k === "r" ? ed.k : 0.9);
  Piani.vai(Piani.di(x), false);
  ed.ox = ed.W / 2 - (x - ed.fx) * ed.k; ed.oy = ed.H * 0.35 - y * ed.k;
  ed.seleziona({ t: k, id });
}

const SEGNO = { ATTENZIONE: "!", VERIFICA: "?" };
const Norme = {
  spiega: t => (Spagna.attiva() && SPIEGA_ES.find(([re]) => re.test(t))) || SPIEGA.find(([re]) => re.test(t)) || [null, "", ""],
  /* controlli fatti dall'app sul disegno, sempre aggiornati (non serve rifare il calcolo) */
  dalVivo(st) {
    const out = [], add = (regola, ogg, det, extra = {}) => out.push({ esito: "ATTENZIONE", regola, ogg, det, ...extra });
    for (const x of Dotazioni.righe(st)) if (!x.ok) add("Dotazione minima della stanza", x.r.nome, Dotazioni.testoManca(x), { stanza: x.r.nome, manca: x.manca });
    const liv = Dotazioni.livello(st), mq = st.locali.filter(r => !["esterno", "box", "escludi"].includes(Dotazioni.classe(r))).reduce((s, r) => s + Dotazioni.area(r), 0), es = Spagna.attiva(st), casa = !Officina.lavoro(st) && !es;   // i minimi qui sotto sono della CEI 64-8
    const usati = st.circuiti.filter(c => st.punti.some(p => p.circuito === c.id));
    const boxClassi = new Set(st.locali.filter(r => Dotazioni.classe(r) === "box").map(r => r.nome)), pesanti = p => Dedicati.serve(p) || p.tipo === "CAL" || boxClassi.has(p.locale);   // non contano nemmeno i circuiti di box, cantina e soffitta
    const dedicati = usati.filter(c => st.punti.filter(p => p.circuito === c.id && p.tipo !== "PU").every(pesanti));
    const min = CIRCUITI_MIN.find(([lim]) => mq <= lim)[1][liv - 1], n = usati.length - dedicati.length;
    if (casa && mq && usati.length && n < min) add("Numero di circuiti", `${num(mq)} m²`, `Ce ne sono ${n} (senza le linee dedicate e quelle di box o cantina), al livello ${liv} ne servono almeno ${min}.`, { azioni: [["Apri i circuiti", () => { vaiEditor(); circuiti(); }]] });
    const em = st.punti.filter(p => p.tipo === "EM").length, emMin = (mq > 100 ? 2 : 1) + (liv > 1 ? 1 : 0);
    if (casa && mq && em < emMin) add("Luce di emergenza", `${em} su ${emMin}`, `Al livello ${liv} ${emMin === 1 ? "serve almeno 1 punto" : `servono almeno ${emMin} punti`}.`, { azioni: [["Mettila sulla piantina", () => { vaiEditor(); scegliStrumento("EM"); }]] });
    for (const p of st.punti) if (["P", "PD", "LC", "MM", "LAN"].includes(p.tipo) && p.contenitore !== "PAV" && p.z < 0.175) add("Altezza delle prese", p.id, `È a ${Math.round(p.z * 100)} cm dal pavimento.`, { punto: p.id, azioni: [["Portala a 30 cm", () => { App.editor.cambia(() => { p.z = 0.3; }); toast(`${p.id} ora è a 30 cm`); mostraRisultati(); }]] });
    for (const v of Aperture.verifiche(st)) add(v.regola, v.ogg, v.det, v.extra);
    for (const p of st.punti) if (!es && Dedicati.serve(p) && p.circuito && st.punti.some(q => q !== p && q.circuito === p.circuito && q.tipo !== "PU" && !(p.tipo === "AC" && q.tipo === "AC"))) {   // più unità dello stesso clima stanno insieme
      const sicuro = Dedicati.sicuri(p), nome = p.descrizione || TIPI[p.tipo][0];
      add("Linea dedicata", p.id, sicuro ? `${nome}: divide il circuito ${p.circuito} con altri punti, ma vuole un circuito tutto suo.` : `${nome}: divide il circuito ${p.circuito} con altri punti. Se supera 1.000 W vuole un circuito tutto suo.`, { punto: p.id, ...(sicuro ? { esito: "NO" } : {}) });
    }
    const sole = st.punti.filter(p => ["MM", "LAN"].includes(p.tipo) && p.z < 1.5 && !(p.frutti || []).some(f => PRESE_230.test(f.c || f)) && !st.punti.some(q => ["P", "PD"].includes(q.tipo) && q.locale === p.locale && Math.hypot(q.x - p.x, q.y - p.y) / S_PX <= 1));
    if (casa && sole.length) add("Presa accanto a TV e rete", sole.map(p => p.id).join(", "), "Entro 1 m non vedo una presa di corrente: accanto a ogni presa TV o dati ne serve almeno una.", { azioni: [["＋ Presa", () => { vaiEditor(); scegliStrumento("P"); }]] });
    if (!es && +st.d_min_dorsali === 20) add("Tubo delle dorsali", "Ø 20", "Nelle impostazioni il tubo minimo delle dorsali è Ø 20, ma per montanti e dorsali la norma parte da Ø 25.", { azioni: [["Passa a Ø 25", () => { App.editor.cambia(() => { App.st.d_min_dorsali = 25; }); toast("Dorsali da Ø 25: premi Calcola"); mostraRisultati(); }]] });
    for (const c of st.circuiti) { const k = st.punti.filter(p => p.circuito === c.id && ["P", "PD"].includes(p.tipo)).length; if (k > 12 && !es) add("Tante prese sullo stesso circuito", c.id, `${k} punti presa su ${c.descrizione}.`, { circuito: c.id }); }
    if (es) {
      for (const p of st.punti) if (AUTO.test(inItaliano(p.descrizione)) && p.circuito && st.punti.some(q => q !== p && q.circuito === p.circuito && q.tipo !== "PU"))
        add("Linea dedicata", p.id, `${p.descrizione || TIPI[p.tipo][0]}: divide il circuito ${p.circuito} con altri punti.`, { punto: p.id });
      Spagna.dalVivo(st, add);
    }
    if (st.sistema === "stella") for (const p of st.punti) if (p.tipo === "PU") {
      const can = Logica.canali(p), vuoti = can.filter(c => !c.ut.length).length;
      if (vuoti) add("Pulsante che non comanda niente", p.id, vuoti === can.length ? "Non è collegato a nessuna luce o tapparella." : `${vuoti === 1 ? "Un tasto non è collegato" : `${vuoti} tasti non sono collegati`} a niente.`, { punto: p.id });
      const circ = can.map(c => c.ut.map(u => (st.punti.find(q => q.id === u) || {}).circuito).filter(Boolean)), tutti = circ.flat();
      if (!p.circuito || !tutti.length) continue;
      const piu = tutti.reduce((a, b) => (tutti.filter(x => x === b).length > tutti.filter(x => x === a).length ? b : a));
      const solo = circ.some(l => l.length && !l.includes(p.circuito)), sposta = piu !== p.circuito;
      if (sposta || solo) add("Pulsante e luci su circuiti diversi", p.id, `Prende la fase da ${p.circuito}, ma comanda ${can.flatMap(c => c.ut).filter(u => (st.punti.find(q => q.id === u) || {}).circuito !== p.circuito).join(", ")} su ${[...new Set(tutti.filter(c => c !== p.circuito))].join(", ")}.`,
        { punto: p.id, azioni: sposta ? [[`Metti il pulsante su ${piu}`, () => { App.editor.cambia(() => { p.circuito = piu; }); toast(`${p.id} ora è su ${piu}: premi Calcola`); }]] : [] });
    }
    return out;
  },
  daCalcolo(f) {
    return dati(f).ver.filter(r => r[0] !== "OK").map(r => ({ esito: r[0], regola: r[1], ogg: String(r[2] || ""), det: String(r[3] || "") }));
  },
  delQuadro() { return Quadro.verifiche(Quadro.attuale()).filter(v => v[0] !== "OK").map(v => ({ esito: v[0], regola: v[1], ogg: "Quadro", det: v[2], quadro: true })); },
  tutte(f) { const o = { NO: 0, ATTENZIONE: 1, VERIFICA: 2 }; return [...this.daCalcolo(f), ...this.dalVivo(App.st), ...this.delQuadro(), ...CEI.verifiche().filter(v => v.esito !== "OK")].sort((a, b) => o[a.esito] - o[b.esito]); },
  azioni(v) {
    const st = App.st, a = [...(v.azioni || [])];
    if (v.dati) a.push(["Inserisci i dati", () => CEI.scheda(() => mostraRisultati(true))]);
    if (v.conferma && !v.fatta) a.push(["✔ L'ho verificato", () => { CEI.conferma(v); mostraRisultati(true); }]);
    if (v.punto) a.push(["Vedi sulla piantina", () => vaiA("p", v.punto)]);
    if (v.scatola) a.push(["Vedi sulla piantina", () => vaiA("b", v.scatola)]);
    if (v.cei && !v.quadro) return a;
    if (v.quadro) {
      for (const [t, fn] of Quadro.rimedi(v.regola)) a.push([t, () => { if (!st.quadro || !(st.quadro.comp || []).length) App.editor.cambia(() => { st.quadro = Quadro.proponi(); }); App.editor.cambia(() => { fn(); Quadro.normalizza(); }); toast("Fatto: quadro aggiornato"); if ($("#quadro").classList.contains("attivo")) disegnaQuadro(); else mostraRisultati(true); }]);
      if (!$("#quadro").classList.contains("attivo")) a.push(["Apri il quadro", apriQuadro]);
      return a;
    }
    if (v.stanza) {
      const m = v.manca || {};
      if (m.piano) a.push(["＋ Prese sul piano di lavoro", () => { vaiA("r", v.stanza); chiudiFoglio(); scegliStrumento("P", { z: 1.1, descrizione: "Presa piano lavoro" }); }]);
      else if (m.prese) a.push(["＋ Metti le prese", () => { vaiA("r", v.stanza); chiudiFoglio(); scegliStrumento("P"); }]);
      if (m.luci) a.push(["＋ Metti le luci", () => { vaiA("r", v.stanza); chiudiFoglio(); scegliStrumento("L"); }]);
      if (m.tv) a.push(["＋ Metti la presa TV", () => { vaiA("r", v.stanza); chiudiFoglio(); scegliStrumento("MM"); }]);
      a.push(["Vedi la stanza", () => vaiA("r", v.stanza)]);
      return a;
    }
    const punto = st.punti.find(p => p.id === v.ogg.split(" #")[0]) || st.punti.find(p => v.ogg.split(", ").includes(p.id));
    if (punto && !v.punto) a.push(["Vedi sulla piantina", () => vaiA("p", punto.id)]);
    const ic = st.circuiti.findIndex(c => c.id === (v.circuito || v.ogg));
    if (ic >= 0) a.push(["Apri il circuito", () => { vaiEditor(); modificaCircuito(ic); }]);
    const tubo = !punto && Cantiere.dati() && Cantiere.dati().tubi.find(t => t.tratto === v.ogg && t.path);
    if (tubo) a.push(["Vedi il tubo", () => { chiudiFoglio(); apriCantiere(); centraTubo(tubo); }]);
    if (/Standard impianto/.test(v.regola)) a.push(["Apri le impostazioni", () => { vaiEditor(); impostazioni(); }]);
    return a;
  },
  apri(v) {
    const [, cosa, come] = v.cosa ? [0, v.cosa, v.come] : this.spiega(v.regola), az = v.fatta ? [["Togli la conferma", () => { CEI.togliConferma(v); mostraRisultati(true); }]] : v.esito === "OK" ? [] : this.azioni(v), stanza = v.stanza && App.st.locali.find(r => r.nome === v.stanza);
    foglio(`<h3><span class="esito ${v.esito}">${SEGNO[v.esito] || v.esito}</span>${esc(v.regola.replace(/<=/g, "≤").replace(/>=/g, "≥").replace("piu'", "più"))}</h3>
      ${v.esito === "OK" ? "" : `<div class="avviso ${v.esito === "NO" ? "errore" : ""}"><b>${esc(v.ogg)}</b><br>${esc(v.det)}</div>`}
      ${(v.quadro || v.cei) && v.esito === "OK" ? `<p class="descr">${esc(v.det)}</p>` : ""}
      ${cosa ? `<p class="titolo-sez">Che cosa vuol dire</p><p class="descr">${esc(cosa)}</p>` : ""}
      ${come && v.esito !== "OK" ? `<p class="titolo-sez">Come si sistema</p><p class="descr">${esc(come)}</p>` : ""}
      <p class="titolo-sez">Articolo e fonte</p>${CEI.rifHTML(v)}
      ${stanza ? `<div class="campo"><label>Tipo di stanza</label><select id="nv-tipo">${opzioni(Object.entries(CLASSI_STANZA), stanza.classe || "")}</select></div>` : ""}
      <div class="lista" style="margin-top:14px">${az.map(([t], i) => `<button class="bottone ${i ? "" : "primario"}" data-az="${i}">${esc(t)}</button>`).join("")}
      <button class="bottone" id="nv-chiudi">Chiudi</button></div>`, {
      dopo: el => {
        $("#nv-chiudi", el).onclick = chiudiFoglio;
        el.querySelectorAll("[data-az]").forEach(b => b.onclick = () => { chiudiFoglio(); az[+b.dataset.az][1](); });
        if (stanza) $("#nv-tipo", el).onchange = e => { impostaClasse(stanza, e.target.value); chiudiFoglio(); mostraRisultati(true); };
      } });
  },
  apriQuadro(v) { this.apri({ esito: v[0], regola: v[1], ogg: "Quadro", det: v[2], quadro: true }); },
  pagina(f) {
    const st = App.st, prob = this.tutte(f), ok = [...dati(f).ver.filter(r => r[0] === "OK").map(r => ({ esito: "OK", regola: r[1], ogg: "", det: "" })),
      ...Quadro.verifiche(Quadro.attuale()).filter(v => v[0] === "OK").map(v => ({ esito: "OK", regola: v[1], ogg: "Quadro", det: v[2], quadro: true })), ...CEI.verifiche().filter(v => v.esito === "OK")];
    const liv = Dotazioni.livello(st), fatti = App.rec.controlli || {}, aMano = Spagna.attiva() ? A_MANO.filter(([k]) => !["entraesci", "tv6", "spia"].includes(k)) : A_MANO;   // queste tre sono della CEI 64-8
    this._voci = [...prob, ...ok];
    const riga = (v, i) => `<button class="voce voce-bottone" data-ver="${i}"><span class="esito ${v.esito}">${SEGNO[v.esito] || v.esito}</span>
      <div class="testo">${esc(v.regola.replace(/<=/g, "≤").replace(/>=/g, "≥").replace("piu'", "più"))}${v.esito === "OK" ? "" : `<small>${esc(v.ogg)}: ${esc(v.det)}</small>`}</div><span class="qta">›</span></button>`;
    const ver = prob.filter(v => v.esito === "VERIFICA").length, sis = prob.length - ver;   // «da verificare» sono sempre in fondo
    const manca = Mancanti.elenco(st).length;
    return `${manca ? `<button class="bottone primario largo" data-azione="manca">➕ Aggiungi ciò che manca</button>` : ""}<div class="riga-bottoni"><button class="bottone ${manca ? "" : "primario"}" data-ceidati="1">✎ Dati per la verifica</button><button class="bottone" data-ceirep="1">⇪ Report</button></div>
      ${sis ? `<div class="riquadro"><h4>Da sistemare o controllare <span class="conta">${sis}</span></h4>${prob.slice(0, sis).map(riga).join("")}</div>` : `<div class="avviso">✔ Nessun problema trovato.</div>`}
      ${ver ? `<div class="riquadro"><h4>Da verificare <span class="conta">${ver}</span></h4><p class="descr" style="padding:0 14px">Manca un dato, oppure va guardato sul posto o sulla scheda del prodotto.</p>${prob.slice(sis).map((v, i) => riga(v, sis + i)).join("")}</div>` : ""}
      <div class="riquadro solo-cei"><h4>Livello dell'impianto (CEI 64-8 cap. 37)</h4><div style="padding:0 14px 12px"><div class="segmenti" id="nv-liv">${Object.entries(LIVELLI).map(([k, v]) => `<button data-v="${k}" class="${+k === liv ? "attivo" : ""}">${v[0]}</button>`).join("")}</div>
        <p class="descr">${LIVELLI[liv][1]} Da questo dipendono prese, luci e circuiti minimi.</p></div></div>
      <div class="riquadro"><h4>Dotazioni per stanza</h4>${Dotazioni.righe(st).map(x => `<button class="voce voce-bottone" data-stanza="${esc(x.r.nome)}"><span class="esito ${x.ok ? "OK" : "ATTENZIONE"}">${x.ok ? "OK" : "!"}</span>
        <div class="testo">${esc(x.r.nome)} · ${num(x.area, 1)} m²<small>${x.req ? `prese ${x.ha.prese} su ${x.req.prese} · luci ${x.ha.luci} su ${x.req.luci}${x.req.tv ? ` · TV ${x.ha.tv} su ${x.req.tv}` : ""}${x.req.piano ? ` · piano lavoro ${x.ha.piano} su ${x.req.piano}` : ""}` : "scegli il tipo di stanza"}</small></div><span class="qta">›</span></button>`).join("") || `<div class="voce"><div class="testo"><small>Nessuna stanza disegnata</small></div></div>`}</div>
      <div class="riquadro"><h4>Da controllare a mano <span class="conta">${aMano.filter(a => fatti[a[0]]).length}/${aMano.length}</span></h4>${aMano.map(([k, t, d]) => `<label class="voce ${fatti[k] ? "fatta" : ""}"><input type="checkbox" data-mano="${k}" ${fatti[k] ? "checked" : ""}><div class="testo">${esc(t)}<small>${esc(d)}</small></div></label>`).join("")}</div>
      <div class="riquadro"><h4>Prove a impianto finito</h4><button class="voce voce-bottone" data-guida="1"><span class="et-icona">📖</span><div class="testo">Come si fanno le prove<small>passo per passo, con strumenti e valori giusti</small></div><span class="qta">›</span></button>
        <button class="voce voce-bottone" data-collaudo="1"><span class="et-icona">✅</span><div class="testo">Scheda di collaudo<small>segna i risultati e crea il verbale</small></div><span class="qta">›</span></button></div>
      <div class="riquadro"><h4>Verifiche superate <span class="conta">${ok.length}</span></h4>${ok.map((v, i) => riga(v, prob.length + i)).join("")}</div>
      <p class="nota">${Spagna.attiva() ? "Le soglie vengono dal regolamento spagnolo REBT (RD 842/2002) in vigore e dalle sue guide tecniche. Tocca una voce per vedere articolo e fonte. Controlli indicativi: non sostituiscono la memoria tecnica o il progetto e il certificato di un'impresa installatrice abilitata." : `Edizione di riferimento: CEI 64-8 nona edizione, in vigore dal 1° novembre 2024. Le soglie vengono da documenti pubblici e dal progetto di norma CEI in inchiesta, non dal testo ufficiale, che è a pagamento. Tocca una voce per vedere articolo e fonte. Controlli indicativi: non sostituiscono il progetto e la dichiarazione di conformità di un'impresa abilitata (DM 37/08).`}</p>`;
  },
  lega(el) {
    const rifai = () => { const y = el.scrollTop; mostraRisultati(); el.scrollTop = y; };
    el.querySelectorAll("[data-ver]").forEach(b => b.onclick = () => this.apri(this._voci[+b.dataset.ver]));
    el.querySelectorAll("#nv-liv button").forEach(b => b.onclick = () => { App.editor.cambia(() => { App.st.livello_cei = +b.dataset.v; }); rifai(); });
    el.querySelectorAll("[data-stanza]").forEach(b => b.onclick = () => {
      const x = Dotazioni.righe(App.st).find(r => r.r.nome === b.dataset.stanza);
      this.apri({ esito: x.ok ? "OK" : "ATTENZIONE", regola: "Dotazione minima della stanza", ogg: x.r.nome, det: x.ok ? "" : Dotazioni.testoManca(x), stanza: x.r.nome, manca: x.manca });
    });
    el.querySelectorAll("[data-mano]").forEach(c => c.onchange = async () => { (App.rec.controlli ||= {})[c.dataset.mano] = c.checked; await salvaRec(); rifai(); });
    el.querySelector("[data-ceidati]").onclick = () => CEI.scheda(rifai);
    el.querySelector("[data-ceirep]").onclick = () => CEI.report(this._voci);
    el.querySelector("[data-guida]").onclick = () => this.guida();
    el.querySelector("[data-collaudo]").onclick = () => { Cantiere.scheda = "collaudo"; apriCantiere(); };
  },
  guida(k) {
    foglio(`<h3>📖 Come si fanno le prove</h3><p class="descr">Nell'ordine della CEI 64-8 parte 6. Se una prova non va, sistema il difetto e rifai anche quelle prima. Le prove con strumenti e in tensione le fa l'installatore abilitato.</p>
      ${GUIDA_PROVE.map(g => `<details class="riquadro avanzate" data-prova="${g.k}" ${g.k === k ? "open" : ""}><summary>${esc(g.t)}</summary><div style="padding:0 14px 12px"><p class="descr"><b>${esc(g.s)}</b></p>
        <ol class="elenco-report">${g.passi.map(p => `<li>${esc(p)}</li>`).join("")}</ol><div class="avviso">✔ Va bene se: ${esc(g.ok)}</div></div></details>`).join("")}
      <div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">Chiudi</button></div>`, { dopo: el => { const x = k && el.querySelector(`[data-prova="${k}"]`); if (x) x.scrollIntoView({ block: "start" }); } });
  },
};
function vaiEditor() { chiudiFoglio(); mostra("editor"); }
function impostaClasse(r, v) { App.editor.cambia(() => { if (v) r.classe = v; else delete r.classe; }); }
