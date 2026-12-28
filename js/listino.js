/* Prezzi trovati sui siti dei negozi: ogni voce ha articolo, link e data in cui la pagina mostrava quel prezzo.
   Quello che non è qui dentro resta «da verificare» nella lista della spesa. Per aggiornarlo: cambiare prezzo e data qui.
   Voce: [prezzo della confezione, quantità nella confezione, articolo, negozio, indirizzo, data, nota] */
const LM = "https://www.leroymerlin.it/prodotti/", TM = "https://www.tecnomat.it/it/", SH = "https://www.shelly.com/it/";
const OGGI_L = "28/12/2026", L_ = "Leroy Merlin", T_ = "Tecnomat";
const LISTINO = {
  "tubo 20": [12.1, 25, "Corrugato Ø20, matassa 25 m", T_, TM + "tubo-corrugato-o-20mm-matassa-da-25-m-25055378/", OGGI_L],
  "tubo 25": [16.7, 25, "Corrugato Ø25, matassa 25 m", T_, TM + "tubo-corrugato-o-25mm-matassa-da-25-m-25055379/", "21/10/2026"],
  "tubo 32": [25.1, 25, "Corrugato Ø32 con sonda, matassa 25 m", T_, TM + "tubo-corr-c-sonda-tirafilo-o32-mat-25m-25045814/", OGGI_L],
  "cavo FS17 1,5": [26.5, 100, "FS17 1x1,5 marrone, 100 m", L_, LM + "filo-elettrico-baldassari-cavi-fs17-1x1-5-mm2-l-100-m-marrone-36298262.html", "02/12/2026"],
  "cavo FS17 1,5#blu": [25.6, 100, "FS17 1x1,5 blu, 100 m", T_, TM + "cavo-uni-cpr-fs17-1x1-5-blu-100m-10073473/", OGGI_L],
  "cavo FS17 1,5#giallo-verde": [30.8, 100, "FS17 1x1,5 giallo/verde, 100 m", L_, LM + "filo-elettrico-baldassari-cavi-fs17-1x1-5-mm2-l-100-m-giallo-verde-36298206.html", "26/12/2026"],
  "cavo FS17 1,5#grigio": [27.9, 100, "FS17 1x1,5 grigio, 100 m", T_, TM + "cavo-uni-cpr-fs17-1x1-5-grigio-100m-10073474/", "20/10/2026"],
  "cavo FS17 2,5": [48.4, 100, "FS17 1x2,5 marrone, 100 m", L_, LM + "filo-elettrico-baldassari-cavi-fs17-1x2-5-mm2-l-100-m-marrone-36298416.html", "19/12/2026"],
  "cavo FS17 2,5#blu": [41.9, 100, "FS17 1x2,5 blu, 100 m", L_, LM + "filo-elettrico-baldassari-cavi-fs17-1x2-5-mm2-l-100-m-blu-36298353.html", OGGI_L],
  "cavo FS17 2,5#giallo-verde": [48.4, 100, "FS17 1x2,5 giallo/verde, 100 m", L_, LM + "filo-elettrico-baldassari-cavi-fs17-1x2-5-mm2-l-100-m-giallo-verde-36298381.html", OGGI_L],
  "cavo FS17 4": [73.9, 100, "FS17 1x4 marrone, 100 m", L_, LM + "filo-elettrico-baldassari-cavi-fs17-1x4-mm2-l-100-m-marrone-36298521.html", "12/12/2026"],
  "cavo FS17 6": [51, 50, "FS17 1x6 marrone, 50 m", L_, LM + "filo-elettrico-baldassari-cavi-fs17-1x6-mm2-l-50-m-marrone-87417597.html", "13/12/2026"],
  "cavo FS17 10": [149, 100, "FS17 1x10 nero, 100 m", L_, LM + "filo-elettrico-baldassari-cavi-fs17-1x10-mm2-l-100-m-nero-36330875.html", OGGI_L],
  "cavo Coax SAT": [32.9, 100, "Coassiale Ø6,8, 100 m", T_, TM + "cavo-antenna-coassiale-o6-8mm-64-fili-10052232/", "09/10/2026"],
  "scatola 503": [0.3, 1, "Scatola KML 3 moduli", T_, TM + "scatola-deriv-incasso-rettangolare-3m-12085813/", "15/10/2026"],
  "scatola 504": [0.9, 1, "Scatola KML 4 moduli", T_, TM + "scolola-deriv-incasso-rettangolare-4m-12085814/", "06/10/2026"],
  "scatola 506": [1.2, 1, "Scatola KML 6 moduli", T_, TM + "scolola-deriv-incasso-rettangolare-6m-12085815/", "13/10/2026"],
  "scatola tonda": [0.35, 1, "Scatola tonda da incasso Ø65", T_, TM + "scatola-deriv-incasso-tonda-o-65x42-mm-12085811/", OGGI_L],
  "scatola 196x152": [4.4, 1, "Cassetta 196x152x70 (2,40 €) e coperchio (2,00 €)", T_, TM + "scatola-derivazione-incasso-196x152x70-m-12085829/", OGGI_L],
  "scatola 100x100": [6.9, 1, "Scatola Gewiss IP55 100x100x50", T_, TM + "scatola-gewiss-est-100x100x50mm-6-pass-25011820/", OGGI_L, "È una scatola da esterno: se la vuoi da incasso il prezzo cambia."],
  "scatola 150x110": [8.9, 1, "Scatola Gewiss IP55 150x110x70", T_, TM + "scatola-gewiss-est-150x110x70mm-10-pass-25011821/", OGGI_L, "È una scatola da esterno: se la vuoi da incasso il prezzo cambia."],
  "wago 221-413": [29.14, 50, "Wago 221-413, 50 pezzi", L_, LM + "morsetto-a-leva-wago-per-tutti-i-tipi-di-conduttori-3-x-4-mm2-50-pezzi-221-413-81899939.html", "09/12/2026"],
  "wago 221-415": [25.08, 25, "Wago 221-415, 25 pezzi", L_, LM + "morsetto-a-leva-wago-per-tutti-i-tipi-di-conduttori-5-x-4-mm2-25-pezzi-221-415-81899941.html", "09/11/2026"],
  "frutto SCHUKO": [19.35, 1, "Vimar Linea, presa universale 2 moduli", L_, LM + "presa-di-alimentazione-universale-vimar-linea-2m-nera-89266354.html", "21/12/2026"],
  "frutto BIPASSO": [9.9, 1, "Vimar Linea, presa 2P+T 10/16 A 1 modulo", L_, LM + "presa-di-alimentazione-vimar-linea-1m-presa-2p-t-10-16-a-bianca-89266346.html", "21/12/2026"],
  "frutto P10": [7.45, 1, "Vimar Linea, presa 2P+T 10 A", L_, LM + "presa-di-alimentazione-vimar-linea-presa-2p-t-10-a-1m-bianca-89266345.html", "26/12/2026"],
  "frutto USB": [31, 1, "Vimar Linea, USB A + USB C 3 A", L_, LM + "presa-di-alimentazione-vimar-linea-1m-usb-a-usb-c-3a-canapa-92062805.html", "26/12/2026"],
  "frutto INT1": [8.35, 1, "Vimar Linea, interruttore 1P 10 AX", L_, LM + "interruttore-1p-10ax-allineato-linea-vimar-nero-88522278.html", "21/12/2026"],
  "frutto DEV1": [10.49, 1, "Vimar Linea, deviatore 1P 10 AX", L_, LM + "deviatore-1p-10ax-assiale-linea-vimar-nero-89285268.html", "26/12/2026"],
  "frutto INV1": [17.3, 1, "Vimar Linea, invertitore 1P 10 AX", L_, LM + "invertitore-1p-10ax-allineato-linea-vimar-bianco-88522236.html", "26/12/2026"],
  "frutto PLS1": [9.8, 1, "Vimar Linea, pulsante 1P NO 10 A", L_, LM + "interruttore-a-pulsante-1p-no-10a-linea-vimar-bianco-89329181.html", "26/12/2026"],
  "frutto PLS1T": [24.05, 1, "Vimar Linea, doppio pulsante interbloccato NO+NO", L_, LM + "interruttore-a-pulsante-interbloccato-no-no-10a-linea-vimar-canapa-89329191.html", "26/12/2026"],
  "frutto INT2P": [15.25, 1, "Vimar Linea, interruttore bipolare 20 AX", L_, LM + "interruttore-bipolare-2p-20ax-linea-vimar-canapa-89329173.html", "21/12/2026"],
  "frutto RJ45": [11.85, 1, "Vimar Linea, presa RJ45", L_, LM + "presa-multimediale-rj45-vimar-linea-1m-nera-88522160.html", "26/12/2026"],
  "frutto COPRI": [4, 2, "Vimar Linea, falso polo, 2 pezzi", L_, LM + "falso-polo-copriforo-vimar-linea-bianco-2-pezzi-89329155.html", "21/12/2026"],
  "frutto 503": [7.25, 1, "Vimar Linea: placca nera (5,40 €) e supporto 3 moduli (1,85 €)", L_, LM + "placca-vimar-serie-linea-3-moduli-in-policarbonato-nero-opaco-88522260.html", "21/12/2026"],
  "frutto 504": [16.64, 1, "Vimar Linea: placca canapa lucida (12,49 €) e supporto 4 moduli (4,15 €)", L_, LM + "placca-vimar-serie-linea-4-moduli-in-policarbonato-reflex-canapa-lucido-89283105.html", "26/12/2026"],
  "centralino 12": [9.49, 1, "Centralino da incasso Olan 12 moduli", L_, LM + "quadro-elettrico-vuoto-a-incasso-olan-12-moduli-ip40-in-abs-bianco-35875966.html", "21/10/2026"],
  "centralino 18": [18.46, 1, "Quadro da incasso Solera 18 moduli", L_, LM + "quadro-elettrico-18-elementi-da-incasso-classico-bianco-solera-685b-92886873.html", "21/10/2026"],
  "centralino 24": [21.4, 1, "Centralino da incasso Olan 24 moduli", L_, LM + "quadro-elettrico-vuoto-a-incasso-olan-24-moduli-ip40-in-abs-bianco-35875994.html", "21/10/2026"],
  "centralino 36": [61.9, 1, "Centralino da incasso Gewiss GW40239TB 36 moduli", L_, LM + "quadro-elettrico-vuoto-a-incasso-gewiss-gw40239tb-36-moduli-in-policarbonato-bianco-85804810.html", "06/11/2026"],
  "centralino 54": [81.44, 1, "Centralino da incasso Gewiss 54 moduli", L_, LM + "quadro-elettrico-vuoto-a-incasso-gewiss-54-moduli-ip40-in-pvc-grigio-argento-85810041.html", "21/10/2026"],
  "quadro generico RCBO 16 A": [45.14, 1, "Electraline 87014, 1P+N C16 30 mA tipo A", L_, LM + "electraline-87014-interruttore-magnetotermico-differenziale-rcbo-16a-tipo-a-curva-c-sensibilita-30ma-connessione-1p-n-76950784.html", OGGI_L],
  "quadro generico MT 16": [10.7, 1, "Chint NXB-40 1P+N C16", L_, LM + "interruttore-magnetotermico-nxb-40-1p-n-c16-4-5ka-chint-817017-96554624.html", OGGI_L],
  "quadro generico SPD": [16.9, 1, "Scaricatore tipo 2, 2 poli", L_, LM + "scaricatore-t2-2-poli-66985948.html", OGGI_L],
  "quadro bticino RCBO 16 A": [51.9, 1, "BTicino 1P+N C16 30 mA tipo A, 4,5 kA", L_, LM + "interruttore-magnetotermico-differenziale-1p-n-16a-4-5ka-a-2m-bticino-72730299.html", OGGI_L, "Il sito non riporta il codice BTicino: confrontalo prima di comprare."],
  "quadro bticino DIFF 40 A": [79, 1, "BTicino 2P 40 A 30 mA tipo A", L_, LM + "differenziale-salvavita-2p-40a-30ma-a-2m-bticino-72730337.html", "14/11/2026"],
  "quadro bticino MT 16": [19.13, 1, "BTicino SFC881C16 1P+N", L_, LM + "bticino-sfc881c16-fp-btdin45-interruttore-magnetotermico-c16-1p-n-1-m-4500-a-16-a-91442926.html", OGGI_L],
  "quadro bticino MT2P 16": [18.17, 1, "BTicino FC820C16 2P", L_, LM + "bticino-fc820c16-interruttore-magnetotermico-c16-2p-2m-4500a-85111458.html", OGGI_L],
  "quadro abb RCBO 16 A": [51, 1, "ABB DS201 1P+N C16 30 mA tipo A", T_, TM + "diff-magnetoterm-abb-4-5ka-1p-n-16a-30ma-10058099/", "18/10/2026"],
  "quadro abb DIFF 40 A": [70.32, 1, "ABB F202 A-40/0,03", L_, LM + "differenziale-salvavita-2p-40a-30ma-a-2m-abb-f202-a-40-0-03-82217887.html", "01/11/2026"],
  "quadro abb MT2P 16": [14.5, 1, "ABB ELS202L-C16 2P", L_, LM + "interruttore-magnetotermico-2p-16a-4-5-ka-c-2m-abb-els202l-c16-30182880.html", OGGI_L],
  "quadro schneider RCBO 16 A": [57, 1, "Schneider 1P+N C16 30 mA tipo A", T_, TM + "int-magn-diff-schneider-1p-n-16a-30ma-a-25016582/", "23/10/2026"],
  "quadro schneider DIFF 40 A": [171, 1, "Schneider 2P 40 A 30 mA tipo A", L_, LM + "differenziale-salvavita-2p-40a-30ma-a-2m-schneider-electric-82796932.html", OGGI_L],
  "quadro schneider MT 16": [14.81, 1, "Schneider Acti9 iC40a 1P+N C16", L_, LM + "magnetotermico-schneider-acti9-1p-n-16a-4-5ka-c-1m-ic40a-82638409.html", OGGI_L],
  "quadro * SH4PM": [117.9, 1, "Shelly Pro 4PM", "Shelly", SH + "products/shelly-pro-4pm", OGGI_L],
  "quadro * SHDC": [105.9, 1, "Shelly Pro Dual Cover PM", "Shelly", SH + "collections/smart-professional-devices", OGGI_L],
  "quadro * SH1PM": [75.9, 1, "Shelly Pro 1PM", "Shelly", SH + "collections/smart-professional-devices", OGGI_L],
  "quadro * SH2PM": [99.9, 1, "Shelly Pro 2PM", "Shelly", SH + "collections/smart-professional-devices", OGGI_L],
  "accessorio pettine": [7.7, 1, "Pettine Gewiss 2P 63 A, 12 moduli", T_, TM + "pettine-di-collegamento-2p-63a-12-moduli-10979794/", OGGI_L, "È della Gewiss: con interruttori di un'altra marca serve il pettine di quella marca."],
  "accessorio puntalini 2,5": [23.79, 100, "Puntalini isolati 2,5 mm², 100 pezzi", L_, LM + "100-pezzi-di-capicorda-blu-da-2-5-mm2-puntalini-per-cavi-isolati-puntalini-flessibili-per-fili-elettrici-connettori-per-cavi-2-5-mm2-x-8-mm-75132899.html", OGGI_L],
};
Object.assign(LISTINO, { "frutto P16": LISTINO["frutto BIPASSO"], "frutto PLS_L": LISTINO["frutto PLS1"], "frutto PLS_T": LISTINO["frutto PLS1T"], "frutto PLS_L2": LISTINO["frutto PLS1T"] });
for (const s of [6, 10]) for (const c of ["marrone", "blu"]) LISTINO[`accessorio filo ${s} ${c}`] = LISTINO[`cavo FS17 ${s}`];

const Listino = {
  /* {prezzo, articolo, negozio, url, data, nota} per la voce; null = prezzo da verificare. colore solo per i fili */
  di(chiave, colore = "") {
    let v = LISTINO[`${chiave}#${colore}`] || LISTINO[chiave] || LISTINO[chiave.replace(/^quadro \S+/, "quadro *")];
    if (!v && /^scatola /.test(chiave)) { const t = (chiave.match(/\b(503|504|506|196x152|150x110|100x100|tonda)\b/) || [])[1]; v = t && !/IP55/.test(chiave) && LISTINO["scatola " + t]; }
    if (!v) return null;
    const [conf, q, articolo, negozio, url, data, nota] = v;
    return { prezzo: Math.round(conf / q * 1000) / 1000, conf, q, articolo, negozio, url, data, nota };
  },
  base(chiave, stima, colore) { const l = this.di(chiave, colore); return l ? l.prezzo : stima; },
  html(chiave, colore) {
    const l = this.di(chiave, colore);
    if (!l) return `<div class="avviso">⚠ Prezzo <b>da verificare</b>: non l'ho trovato sui siti dei negozi, quello proposto è solo una stima.</div>`;
    return `<div class="fonte"><b>${esc(l.articolo)}</b>: ${euro(l.conf)}<br>${esc(l.negozio)}, prezzo del ${esc(l.data)}. ${l.nota ? esc(l.nota) : ""}<br><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">Apri sul sito ›</a></div>`;
  },
};
