/* Paese del progetto. Le verifiche complete ci sono per l'Italia (CEI 64-8) e la Spagna (REBT, js/spagna.js); per gli altri Paesi l'app disegna e conta
   tubi, cavi e materiali, e dice chiaramente che le regole locali non sono controllate.
   Per aggiungere le regole di un Paese si parte da questa scheda. norma: il riferimento da controllare; presa: tipo di spina. */
const PAESI = {
  IT: { nome: "Italia", norma: "CEI 64-8", presa: "tipo F/L", moneta: "€", verifiche: true },
  AT: { nome: "Austria", norma: "OVE E 8101", presa: "tipo F", moneta: "€" },
  BE: { nome: "Belgio", norma: "AREI / RGIE", presa: "tipo E", moneta: "€" },
  FR: { nome: "Francia", norma: "NF C 15-100", presa: "tipo E", moneta: "€" },
  DE: { nome: "Germania", norma: "DIN VDE 0100", presa: "tipo F", moneta: "€" },
  IE: { nome: "Irlanda", norma: "I.S. 10101", presa: "tipo G", moneta: "€" },
  NL: { nome: "Paesi Bassi", norma: "NEN 1010", presa: "tipo F", moneta: "€" },
  PT: { nome: "Portogallo", norma: "RTIEBT", presa: "tipo F", moneta: "€" },
  GB: { nome: "Regno Unito", norma: "BS 7671", presa: "tipo G", moneta: "£" },
  ES: { nome: "Spagna", norma: "REBT", presa: "tipo F", moneta: "€", verifiche: true },
  CH: { nome: "Svizzera", norma: "NIN (SN 411000)", presa: "tipo J", moneta: "CHF" },
  XX: { nome: "Altro Paese a 230 V", norma: "", presa: "tipo locale", moneta: "" },
};
const PAESI_NO = [["US", "Stati Uniti (120 V): non ancora"], ["CA", "Canada (120 V): non ancora"]];

const Paese = {
  /* preferenza per i progetti nuovi; chi usava già l'app è in Italia */
  predefinito() {
    const m = Mem.get(CHIAVI.paese);
    if (PAESI[m]) return m;
    if (Mem.get(CHIAVI.avvertenze)) return "IT";
    const l = navigator.language || "", r = (/-([A-Z]{2})\b/i.exec(l) || [])[1];
    if (r) return PAESI[r.toUpperCase()] ? r.toUpperCase() : "XX";
    return { it: "IT", de: "DE", fr: "FR", es: "ES", nl: "NL", pt: "PT" }[l.slice(0, 2).toLowerCase()] || "XX";
  },
  /* fuori da un progetto vale la preferenza */
  codice(st = App.st) { return st ? (PAESI[st.paese] ? st.paese : "IT") : this.predefinito(); },
  dati(st) { return PAESI[this.codice(st)]; },
  italia(st) { return typeof App === "undefined" || this.codice(st) === "IT"; },
  /* l'app ha le regole di questo Paese */
  verificato(st) { return typeof App === "undefined" || !!this.dati(st).verifiche; },
  sigla(st) { return this.italia(st) ? "CEI 64-8" : this.dati(st).norma; },
  dvMax(st = App.st) { return this.codice(st) === "ES" ? 3 : 4; },   // caduta di tensione ammessa (%)
  cambia(st, v) { st.paese = v; Spagna.cambia(st); },
  applica() { document.body.classList.toggle("estero", !this.verificato()); document.body.classList.toggle("non-italia", !this.italia()); },
  opzioni(v) {
    return Object.entries(PAESI).map(([k, p]) => `<option value="${k}" ${k === v ? "selected" : ""}>${esc(p.nome)}</option>`).join("") + PAESI_NO.map(([k, n]) => `<option value="${k}" disabled>${esc(n)}</option>`).join("");
  },
  /* i nomi italiani dei materiali diventano quelli armonizzati o generici */
  testo(s) {
    if (this.italia() || typeof s !== "string") return s;
    if (this.codice() === "ES") s = s.replace(/^(\s*)([\s\S]*?)(\s*)$/, (t, a, x, b) => { const n = TESTI_ES[x.replace(/\s+/g, " ")]; return n ? a + n + b : t; });
    const g = `Presa di corrente (${this.dati().presa})`;
    return s.replace(/\bFS17\b/g, "H07V-K").replace(/Presa Schuko \/ bipasso 16A|Presa bipasso 10\/16A|Presa 10A \(P11\)|Presa 16A \(P17\)/g, g).replace("Presa Schuko + USB-C", g + " + USB-C");
  },
  nota(st) {
    const p = this.dati(st);
    if (this.codice(st) === "ES") return "Le verifiche seguono il regolamento spagnolo (REBT, RD 842/2002). Sono indicative: falle confermare da un'impresa installatrice abilitata.";
    return p.norma ? `Le regole locali (${p.norma}) non sono controllate: falle verificare a un elettricista abilitato del posto.` : "Le regole locali non sono controllate: falle verificare a un elettricista abilitato del posto.";
  },
  avviso(st) { return `<div class="avviso" data-paese-avviso><b>⚠ ${this.verificato(st) ? "Regole spagnole" : "Verifiche locali non disponibili"}</b><br>${esc(this.nota(st))}</div>`; },
  /* al posto delle verifiche */
  pagina(st) {
    const p = this.dati(st);
    return `<div class="avviso errore" data-paese-avviso><b>Verifiche locali non disponibili</b><br>${esc(this.nota(st))}</div>
      <div class="riquadro"><h4>Che cosa fa l'app per questo Paese</h4>
        <div class="voce"><span class="esito OK">OK</span><div class="testo">Disegno, tubi, cavi e lista dei materiali<small>quantità e lunghezze calcolate dal tuo disegno</small></div></div>
        <div class="voce"><span class="esito OK">OK</span><div class="testo">Mappa ed etichette per il cantiere<small>tubi numerati, cavi e colori</small></div></div></div>
      <div class="riquadro"><h4>Che cosa devi far controllare</h4>${[
        ["Protezioni e quadro", "interruttori, differenziali e numero di circuiti cambiano da Paese a Paese"],
        ["Sezioni dei cavi e caduta di tensione", "i valori di partenza sono quelli usati in Italia: si cambiano in ⚙ Impostazioni impianto"],
        ["Altezze e numero di prese", "le altezze proposte sono quelle italiane"],
        ["Bagno ed esterni", "distanze da vasca e doccia, protezione dall'acqua"],
        ["Scatole e spine", `le scatole sono nel formato italiano; qui le spine sono di ${p.presa}`],
      ].map(([t, d]) => `<div class="voce"><span class="esito VERIFICA">?</span><div class="testo">${esc(t)}<small>${esc(d)}</small></div></div>`).join("")}</div>
      ${p.norma ? `<p class="nota">Riferimento da consultare: ${esc(p.norma)}.</p>` : ""}`;
  },
};
