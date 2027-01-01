/* Lingua dell'app. I testi nel codice restano in italiano; js/en.js, es.js, fr.js e de.js danno la traduzione di ognuno e qui si
   applica a tutto quello che compare: pagina, disegni su canvas, documenti. Nelle voci «{}» sta per un pezzo variabile.
   Un testo nuovo va aggiunto in tutti i dizionari (la prova «dizionari» lo controlla); dove manca si vede l'inglese.
   Va caricato per primo: contiene anche Mem (memoria del telefono), usata da tutti. */
const Mem = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) { /* modalità privata */ } },
};
const CHIAVI = { avvertenze: "ie-avvertenze-1", backup: "ie-ultimo-backup", primo: "ie-primo-uso", home: "ie-consiglio-home", lingua: "ie-lingua", paese: "ie-paese", modo: "ie-modo", condizioni: "ie-condizioni" };
const LINGUE = { it: "Italiano", en: "English", es: "Español", fr: "Français", de: "Deutsch" };

const Lingua = {
  /* chi usava già l'app resta in italiano; chi arriva ora ha la lingua del telefono */
  att: LINGUE[Mem.get(CHIAVI.lingua)] ? Mem.get(CHIAVI.lingua) : Mem.get(CHIAVI.avvertenze) || /^it/i.test(navigator.language || "") ? "it" : (/^(es|fr|de)/i.exec(navigator.language || "") || ["en"])[0].toLowerCase(),
  loc() { return { en: "en-GB", es: "es-ES", fr: "fr-FR", de: "de-DE" }[this.att] || "it-IT"; },
  imposta(l) { Mem.set(CHIAVI.lingua, l); location.reload(); },
  _diz: {},
  diz(l = this.att) {
    if (l === "it" || typeof DIZ_EN === "undefined") return null;
    return (this._diz[l] ||= l === "es" ? { ...DIZ_EN, ...DIZ_ES } : l === "fr" ? { ...DIZ_EN, ...DIZ_FR } : l === "de" ? { ...DIZ_EN, ...DIZ_DE } : DIZ_EN);
  },
  _memo: new Map(), _mod: null, mancano: new Set(),
  modelli() {
    if (this._mod) return this._mod;
    const q = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return (this._mod = Object.entries(this.diz()).filter(([k]) => k.includes("{}")).map(([k, v]) => {
      const pezzi = k.split("{}"), fisso = pezzi.join("").length;
      return { re: new RegExp("^" + pezzi.map(q).join("([\\s\\S]*?)") + "$"), v, fisso, primo: pezzi.reduce((a, b) => (b.length > a.length ? b : a)) };
    }).sort((a, b) => b.fisso - a.fisso));
  },
  /* traduzione di un testo; quello che non è nel dizionario (nomi scritti da chi usa l'app, codici) resta com'è */
  t(s, prof = 0) {
    const D = this.diz();
    if (!D || typeof s !== "string" || !/[A-Za-zÀ-ú]|\d,\d/.test(s)) return s;
    const gia = this._memo.get(s);
    if (gia !== undefined) return gia;
    const [, prima, x, dopo] = /^(\s*)([\s\S]*?)(\s*)$/.exec(s), chiave = x.replace(/\s+/g, " ");
    const r = prima + this._cerca(D, chiave, prof) + dopo;
    if (this._memo.size > 6000) this._memo.clear();
    this._memo.set(s, r);
    return r;
  },
  _cerca(D, x, prof) {
    if (Object.hasOwn(D, x)) return D[x];
    if (prof < 5) {
      const modello = corti => {   // le frasi lunghe prima di spezzare il testo, i modelli corti («{} di {}») dopo
        for (const m of this.modelli()) {
          if (m.fisso < 9 !== corti || !x.includes(m.primo)) continue;
          const g = m.re.exec(x);
          if (!g) continue;
          let i = 0;
          const usa = n => this.t(g[n], prof + 1);
          return /\{\d\}/.test(m.v) ? m.v.replace(/\{(\d)\}/g, (_, n) => usa(+n)) : m.v.replace(/\{\}/g, () => usa(++i));
        }
        return null;
      };
      if (/^C\d+: .*; C\d+: /.test(x)) return x.split(/; (?=C\d+: )/).map(p => this.t(p, prof + 1)).join("; ");   // elenco di circuiti: una frase per ognuno
      const lungo = modello(false);
      if (lungo !== null) return lungo;
      const simbolo = /^([^A-Za-zÀ-ú0-9«"'(]+)([\s\S]+)$/.exec(x);   // «⚡ Quadro elettrico», «✓ Pronta»
      if (simbolo) { const t = this.t(simbolo[2], prof + 1); if (t !== simbolo[2]) return simbolo[1] + t; }
      const quanti = /^(\d+ )(\D.*)$/.exec(x);   // «3 punti luce»
      if (quanti && Object.hasOwn(D, quanti[2])) return quanti[1] + D[quanti[2]];
      const coda = /^([\s\S]*[^\s])( ›| \d+%| [A-Z]{1,4}-[A-Z]{2,3}\d+| [CTR]\d{1,3}| QPT| CM| S[DS]-\w+)$/.exec(x) || /^([^\d]*[^\s\d])( \d{1,2})$/.exec(x);   // «Tapparella T-SO1», «Prese zona giorno 2», «Avvio… 62%»
      if (coda) { const t = this.t(coda[1], prof + 1); if (t !== coda[1]) return t + coda[2]; }
      // elenchi: ogni pezzo per conto suo
      for (const sep of [" · ", "; ", " → ", ": ", ", ", " (", " + "]) if (x.includes(sep)) {
        const i = x.indexOf(sep), pp = sep === ": " ? [x.slice(0, i), x.slice(i + 2)] : x.split(sep), tt = pp.map(p => (p.endsWith(")") && sep === " (" ? this.t(p.slice(0, -1), prof + 1) + ")" : this.t(p, prof + 1)));
        if (tt.some((t, i) => t !== pp[i])) return tt.join(sep);
      }
      const corto = modello(true);
      if (corto !== null) return corto;
    }
    if (prof === 0 && /[A-Za-zÀ-ú]{3}/.test(x)) this.mancano.add(x);   // lo legge la prova automatica
    return this.att === "en" ? x.replace(/(\d),(\d{1,2})(?!\d)/g, "$1.$2") : x;
  },
};
const T = s => Lingua.t(s);
/* stanze e apparecchi si riconoscono dal nome, che qui è cercato in italiano: a un nome straniero si aggiunge la parola
   italiana. Valgono sempre tutte le lingue, perché un progetto può passare di mano. La stessa tabella va al motore
   Python (py/lingua.py), quindi solo espressioni che capiscono tutti e due. */
const PAROLE = [
  // inglese
  ["kitchenette", "angolo cottura"], ["kitchen", "cucina"], ["laundry", "lavanderia"], ["toilet|cloakroom", "wc"], ["bathroom|shower|en-suite", "bagno"],
  ["hallway|hall|corridor|entrance|landing", "corridoio"], ["storage|store ?room|closet|wardrobe|pantry|larder", "ripostiglio"], ["utility room", "locale tecnico"],
  ["cellar|basement|attic|loft", "cantina"], ["outdoors?|outside|balcony|terrace|garden|porch|patio", "esterno"], ["bedroom|nursery", "camera"],
  ["living room|lounge|sitting room|dining room", "soggiorno"], ["study|office", "studio"], ["oven", "forno"], ["dishwasher", "lavastoviglie"],
  ["fridge|refrigerator|freezer", "frigorifero congelatore"], ["washing machine", "lavatrice"], ["dryer", "asciugatrice"], ["water heater", "boiler scaldabagno"],
  ["(?:car|ev) charg(?:ing|er)|charging station", "wallbox ricarica auto"], ["gate", "cancello"], ["garage door", "basculante"], ["irrigation", "irrigazione"],
  ["submersible pump|well pump|well", "pompa sommersa"], ["cooker hood|hood", "cappa"], ["towel (?:rail|warmer)", "scaldasalviette"], ["ventilation", "ventilazione"], ["thermostat", "termostato"],
  // spagnolo
  ["cocina americana", "angolo cottura"], ["cocina", "cucina"], ["lavadero|cuarto de lavado", "lavanderia"], ["aseo|inodoro", "wc"], ["(?:ante)?baños?|cuarto de baño|ducha", "bagno"],
  ["pasillo|recibidor|vestíbulo|vestibulo|distribuidor|entrada|hall", "corridoio"], ["trastero|despensa|vestidor|armario|almacén|almacen", "ripostiglio"], ["cuarto técnico|sala de máquinas|cuarto de instalaciones", "locale tecnico"],
  ["sótano|sotano|desván|desvan|bodega|buhardilla", "cantina"], ["exterior|exteriores|terraza|balcón|balcon|jardín|jardin|porche|galería|galeria", "esterno"], ["dormitorio|habitación|habitacion|cuarto de los niños", "camera"],
  ["salón|salon|comedor|sala de estar|cuarto de estar", "soggiorno"], ["despacho|estudio|oficina", "studio"], ["sala de juegos", "taverna"], ["garaje|cochera", "garage"], ["horno", "forno"], ["placa de cocción|vitrocerámica", "piano cottura"], ["lavavajillas", "lavastoviglie"],
  ["frigorífico|frigorifico|nevera|congelador", "frigorifero congelatore"], ["lavadora", "lavatrice"], ["secadora", "asciugatrice"], ["termo(?: eléctrico)?|calentador", "boiler scaldabagno"],
  ["(?:cargador|carga|recarga|punto de recarga)(?: del?)? (?:coche|auto|vehículo|ve)(?: eléctrico)?", "wallbox ricarica auto"], ["puerta del garaje", "basculante"], ["cancela|puerta corredera exterior|verja", "cancello"], ["riego", "irrigazione"],
  ["bomba sumergible|bomba de pozo|pozo", "pompa sommersa"], ["campana(?: extractora)?", "cappa"], ["toallero", "scaldasalviette"], ["ventilación", "ventilazione"], ["termostato", "termostato"],
  // francese
  ["coin cuisine|cuisine ouverte", "angolo cottura"], ["cuisine", "cucina"], ["buanderie", "lavanderia"], ["toilettes", "wc"], ["salle de bains?|salle d['’]eau|douche", "bagno"],
  ["couloir|entrée|dégagement|palier", "corridoio"], ["cellier|dressing|débarras|placard|rangement", "ripostiglio"], ["local technique", "locale tecnico"],
  ["cave|sous-sol|grenier|combles", "cantina"], ["extérieure?s?|terrasse|balcon|jardin|véranda", "esterno"], ["chambre", "camera"],
  ["séjour|salon|salle à manger", "soggiorno"], ["bureau", "studio"], ["salle de jeux", "taverna"], ["four", "forno"], ["plaque(?: de cuisson)?", "piano cottura"], ["lave-vaisselle", "lavastoviglie"],
  ["réfrigérateur|congélateur", "frigorifero congelatore"], ["lave-linge|machine à laver", "lavatrice"], ["sèche-linge", "asciugatrice"], ["chauffe-eau|ballon d['’]eau chaude", "boiler scaldabagno"],
  ["(?:borne de recharge|recharge|borne)(?: (?:de la |du |pour )?(?:voiture|véhicule|ve))?(?: électrique)?", "wallbox ricarica auto"], ["porte de garage", "basculante"], ["portail", "cancello"], ["arrosage", "irrigazione"],
  ["pompe immergée|pompe de puits|puits", "pompa sommersa"], ["hotte", "cappa"], ["sèche-serviettes", "scaldasalviette"], ["vmc", "ventilazione"],
  // tedesco: le parole si attaccano, quindi vale anche la fine di una parola più lunga
  ["kochnische", "angolo cottura"], ["(?:(?!wasch)[a-zäöüß])*küche", "cucina"], ["waschküche|hauswirtschaftsraum|waschraum", "lavanderia"], ["[a-zäöüß]*toilette", "wc"], ["[a-zäöüß]*(?:bad|badezimmer|dusche)", "bagno"],
  ["[a-zäöüß]*(?:flur|diele|eingang)|treppenhaus", "corridoio"], ["abstellraum|abstellkammer|speisekammer|ankleide|vorratsraum", "ripostiglio"], ["technikraum|hausanschlussraum", "locale tecnico"],
  ["[a-zäöüß]*(?:keller|dachboden)", "cantina"], ["außen[a-zäöüß]*|balkon|terrasse|garten|loggia", "esterno"], ["schlafzimmer|kinderzimmer|gästezimmer", "camera"],
  ["wohnzimmer|esszimmer|wohn-esszimmer|wohnbereich", "soggiorno"], ["büro|arbeitszimmer", "studio"], ["hobbyraum", "taverna"], ["[a-zäöüß]*garage", "garage"], ["backofen|ofen", "forno"], ["kochfeld", "piano cottura"], ["geschirrspüler|spülmaschine", "lavastoviglie"],
  ["kühlschrank|gefrierschrank|gefriertruhe", "frigorifero congelatore"], ["waschmaschine", "lavatrice"], ["wäschetrockner|trockner", "asciugatrice"], ["warmwasserspeicher|boiler|warmwasserbereiter", "boiler scaldabagno"],
  ["ladestation|wandladestation|autoladung|autoladen|auto laden", "wallbox ricarica auto"], ["garagentor", "basculante"], ["hoftor|einfahrtstor|tor", "cancello"], ["bewässerung|gartenbewässerung", "irrigazione"],
  ["tauchpumpe|brunnenpumpe|brunnen", "pompa sommersa"], ["dunstabzug(?:shaube)?|dunstabzugshaube", "cappa"], ["handtuchheizkörper", "scaldasalviette"], ["[a-zäöüß]*lüftung", "ventilazione"], ["[a-zäöüß]*thermostat", "termostato"],
];
const PAROLE_RE = PAROLE.map(([x, it]) => [new RegExp("(?<![a-zà-ÿ])(?:" + x + ")(?![a-zà-ÿ])", "i"), it]);
const inItaliano = s => PAROLE_RE.reduce((r, [re, it]) => (re.test(s || "") ? r + " " + it : r), String(s || ""));
/* i nomi dei circuiti proposti da «Calcola», nelle altre lingue: cambiando lingua non si fanno doppioni */
const CIRCUITI_LINGUE = {
  "Luci zona giorno": ["Living area lights", "Luces zona de día", "Éclairage zone jour", "Leuchten Wohnbereich"],
  "Luci zona notte": ["Sleeping area lights", "Luces zona de noche", "Éclairage zone nuit", "Leuchten Schlafbereich"],
  "Prese zona giorno": ["Living area sockets", "Enchufes zona de día", "Prises zone jour", "Steckdosen Wohnbereich"],
  "Prese zona notte": ["Sleeping area sockets", "Enchufes zona de noche", "Prises zone nuit", "Steckdosen Schlafbereich"],
  "Prese cucina / piano lavoro": ["Kitchen / worktop sockets", "Enchufes cocina / encimera", "Prises cuisine / plan de travail", "Steckdosen Küche / Arbeitsplatte"],
  "Forno e lavastoviglie": ["Oven and dishwasher", "Horno y lavavajillas", "Four et lave-vaisselle", "Backofen und Geschirrspüler"],
  "Lavatrice e asciugatrice": ["Washing machine and dryer", "Lavadora y secadora", "Lave-linge et sèche-linge", "Waschmaschine und Trockner"],
  "Piano induzione": ["Induction hob", "Placa de inducción", "Plaque à induction", "Induktionskochfeld"],
  "Bagni ed esterni": ["Bathrooms and outdoors", "Baños y exteriores", "Salles de bain et extérieurs", "Bäder und Außenbereich"],
  "Climatizzazione / caldaia": ["Air conditioning / boiler", "Climatización / caldera", "Climatisation / chaudière", "Klima / Heizung"],
  "Ricarica auto (wallbox)": ["Car charging (wallbox)", "Cargador de coche (wallbox)", "Borne de recharge voiture (wallbox)", "Ladestation fürs Auto (Wallbox)"],
  "Boiler / scaldabagno": ["Water heater", "Termo eléctrico", "Chauffe-eau", "Warmwasserspeicher"],
  "Esterni, cancello e irrigazione": ["Outdoors, gate and irrigation", "Exteriores, puerta y riego", "Extérieurs, portail et arrosage", "Außenbereich, Tor und Bewässerung"],
  "Luci (C1)": ["Lights (C1)", "Iluminación (C1)", "Éclairage (C1)", "Leuchten (C1)"],
  "Prese e frigorifero (C2)": ["Sockets and fridge (C2)", "Enchufes y frigorífico (C2)", "Prises et réfrigérateur (C2)", "Steckdosen und Kühlschrank (C2)"],
  "Cucina e forno (C3)": ["Cooker and oven (C3)", "Cocina y horno (C3)", "Cuisinière et four (C3)", "Herd und Backofen (C3)"],
  "Lavatrice (C4)": ["Washing machine (C4)", "Lavadora (C4)", "Lave-linge (C4)", "Waschmaschine (C4)"],
  "Lavastoviglie (C4)": ["Dishwasher (C4)", "Lavavajillas (C4)", "Lave-vaisselle (C4)", "Geschirrspüler (C4)"],
  "Scaldabagno (C4)": ["Water heater (C4)", "Termo eléctrico (C4)", "Chauffe-eau (C4)", "Warmwasserspeicher (C4)"],
  "Prese bagno e piano cucina (C5)": ["Bathroom and worktop sockets (C5)", "Enchufes de baño y encimera (C5)", "Prises salle de bain et plan de travail (C5)", "Steckdosen Bad und Arbeitsplatte (C5)"],
  "Climatizzazione (C9)": ["Air conditioning (C9)", "Aire acondicionado (C9)", "Climatisation (C9)", "Klimaanlage (C9)"],
  "Asciugatrice (C10)": ["Dryer (C10)", "Secadora (C10)", "Sèche-linge (C10)", "Wäschetrockner (C10)"],
  "Ricarica auto (C13)": ["Car charging (C13)", "Recarga del coche (C13)", "Recharge voiture (C13)", "Autoladen (C13)"],
  "Ricarica auto trifase (11 kW)": ["EV charger, three-phase (11 kW)", "Cargador de coche trifásico (11 kW)", "Recharge voiture triphasée (11 kW)", "Autoladen Drehstrom (11 kW)"],
  "Ricarica auto trifase (22 kW)": ["EV charger, three-phase (22 kW)", "Cargador de coche trifásico (22 kW)", "Recharge voiture triphasée (22 kW)", "Autoladen Drehstrom (22 kW)"],
  "Pompa di calore trifase": ["Heat pump, three-phase", "Bomba de calor trifásica", "Pompe à chaleur triphasée", "Wärmepumpe Drehstrom"],
  "Piano induzione trifase": ["Induction hob, three-phase", "Placa de inducción trifásica", "Plaque à induction triphasée", "Induktionskochfeld Drehstrom"],
};
/* quello che serve al motore per scrivere Excel, tavole ed etichette nella lingua e per il Paese scelti */
const perMotore = () => JSON.stringify({ lingua: Lingua.att, diz: Lingua.diz() || (typeof DIZ_EN !== "undefined" ? DIZ_EN : {}), parole: PAROLE, circuiti: CIRCUITI_LINGUE, paese: Paese.codice(), presa: Paese.dati().presa });
/* spagnolo, francese e tedesco si scaricano solo se servono */
if (["es", "fr", "de"].includes(Lingua.att)) document.write(`<script src="js/${Lingua.att}.js"><\/script>`);
/* testo da mostrare: prima i nomi del Paese (spine, cavi), poi la lingua */
const mostrato = s => T(typeof Paese !== "undefined" ? Paese.testo(s) : s);
const daTradurre = () => !!Lingua.diz() || (typeof Paese !== "undefined" && !Paese.italia());

/* tutto quello che entra nella pagina passa di qui, prima di essere disegnato */
const Traduttore = {
  ATTR: ["placeholder", "aria-label", "title", "alt"], fatti: new WeakMap(),
  testo(n) {
    if (this.fatti.get(n) === n.data || (n.parentElement && n.parentElement.closest("script, style, textarea, [data-originale]"))) return;
    const t = mostrato(n.data);
    this.fatti.set(n, t);
    if (t !== n.data) n.data = t;
  },
  attr(el) { for (const a of this.ATTR) { const v = el.getAttribute(a); if (v) { const t = mostrato(v); if (t !== v) el.setAttribute(a, t); } } },
  nodo(n) {
    if (n.nodeType === 3) return this.testo(n);
    if (n.nodeType !== 1 && n.nodeType !== 9) return;
    if (n.nodeType === 1) this.attr(n);
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let x; (x = w.nextNode());) x.nodeType === 3 ? this.testo(x) : this.attr(x);
  },
  /* un documento HTML intero (verbale, report) */
  documento(html) {
    if (!daTradurre()) return html;
    const d = new DOMParser().parseFromString(html, "text/html");
    this.nodo(d.documentElement); d.documentElement.lang = Lingua.att;
    return "<!doctype html>" + d.documentElement.outerHTML;
  },
  avvia() {
    document.documentElement.lang = Lingua.att;
    new MutationObserver(mm => {
      if (!daTradurre()) return;
      for (const m of mm) {
        if (m.type === "childList") m.addedNodes.forEach(n => this.nodo(n));
        else if (m.type === "characterData") this.testo(m.target);
        else { const v = m.target.getAttribute(m.attributeName); if (v) { const t = mostrato(v); if (t !== v) m.target.setAttribute(m.attributeName, t); } }
      }
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: this.ATTR });
    if (daTradurre()) this.nodo(document.documentElement);
    for (const f of ["fillText", "strokeText", "measureText"]) {
      const vero = CanvasRenderingContext2D.prototype[f];
      CanvasRenderingContext2D.prototype[f] = function (t, ...a) { return vero.call(this, typeof t === "string" && daTradurre() ? mostrato(t) : t, ...a); };
    }
  },
};
