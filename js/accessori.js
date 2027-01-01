/* Accessori per cablare il quadro: pettini, puntalini, filo, morsettiere, copriforo… Quantità stimate dal quadro composto;
   ogni quantità si può cambiare a mano (resta in App.st.quadro.acc) e il prezzo pure. */
const Accessori = {
  /* gruppi di protezioni 1P+N affiancate sulla stessa fila: ognuno si alimenta con un pettine (moduli occupati) */
  pettini(q) {
    const out = [], ff = Fornitura.tri() ? Quadro.fasi(q) : new Map();   // trifase: un pettine per ogni gruppo sulla stessa fase
    for (const f of Quadro.disponi(q, Quadro.barra(Quadro.taglia(q))).file) {
      let n = 0, m = 0, fase = "";
      const chiudi = () => { if (n > 1) out.push(Object.assign(new Number(m), { fase })); n = m = 0; };
      for (const e of f) if (e.x && ["RCBO", "MT", "FUS"].includes(e.x.c)) { const k = (ff.get(e.x) || {}).fase || ""; if (k !== fase) chiudi(); fase = k; n++; m += CATQ[e.x.c].m; } else chiudi();
      chiudi();
    }
    return out;
  },
  voci(q) {
    const vere = q.comp.filter(x => x.c !== "RIS"), out = [], t = Quadro.taglia(q), marca = Quadro.marca(q).nome;
    const add = (k, nome, perche, qta, base, unita = "pz") => {
      const mio = (q.acc || {})[k], n = mio == null ? qta : mio;
      base = Listino.base(`accessorio ${k}`, base);
      if (qta > 0 || mio != null) out.push({ k, chiave: `accessorio ${k}`, nome, perche, auto: qta, qta: n, mio: mio != null, unita, base, prezzo: Prezzi.di(`accessorio ${k}`, base) });
    };
    const pet = this.pettini(q), pezzi = pet.reduce((s, m) => s + Math.ceil(m / 12), 0);
    add("pettine", "Pettine 1P+N da 12 moduli", `Porta fase e neutro alle protezioni affiancate (${pet.join(" + ")} moduli). Si taglia a misura. Prendilo della stessa serie degli interruttori${marca !== "Generica" ? ` (${marca})` : ""}: gli attacchi cambiano da marca a marca.`, pezzi, 9);
    add("tappi", "Tappi isolanti per pettine", "Chiudono le estremità tagliate: senza, il rame resta scoperto.", pezzi * 2, 0.5);
    add("alimentazione", "Morsetto di alimentazione per pettine", "Collega il filo del generale al pettine quando il morsetto dell'interruttore non ha posto per tutti e due.", pet.length, 3.5);
    // filo tra generale, scaricatore, differenziali e pettini: circa 40 cm a collegamento, per fase e neutro
    const gen = vere.find(isGenQ), sez = gen && gen.In > 80 ? 35 : gen && gen.In > 63 ? 25 : gen && gen.In > 40 ? 16 : gen && gen.In > 32 ? 10 : 6;
    const arrivi = pet.length + vere.filter(x => ["DIFF", "DIFF_RIARMO", "SPD", "PROT_V", "DISTACCO", "MISURA"].includes(x.c)).length + (gen ? 1 : 0);
    const metri = Math.ceil(arrivi * 0.4), pf = { 6: 1.02, 10: 1.8, 16: 2.8, 25: 4.4, 35: 6.2 }[sez];
    if (Fornitura.tri()) return this.trifase(q, vere, sez, pf, pet, add), this.fine(q, vere, t, add), out;
    add(`filo ${sez} marrone`, `Filo di cablaggio ${sez} mm² marrone`, `Fase dal generale agli altri apparecchi: ${arrivi} collegamenti da circa 40 cm.`, metri, pf, "m");
    add(`filo ${sez} blu`, `Filo di cablaggio ${sez} mm² blu`, `Neutro dal generale agli altri apparecchi: ${arrivi} collegamenti da circa 40 cm.`, metri, pf, "m");
    add("puntalini cablaggio", `Puntalini a tubetto ${sez} mm²`, "Uno a ogni capo dei fili di cablaggio (cavo flessibile).", arrivi * 4, 0.08);
    this.fine(q, vere, t, add);
    return out;
  },
  /* cablaggio trifase: chi è a 4 poli prende tre fasi e neutro, gli altri solo la loro fase (circa 40 cm a collegamento) */
  trifase(q, vere, sez, pf, pet, add) {
    const ff = Quadro.fasi(q), n = { L1: 0, L2: 0, L3: 0, N: 0 }, conPettine = new Set();
    const filo = f => { n.N++; for (const k of FASI_Q) if (f === "3" || f === k) n[k]++; };
    pet.forEach(p => filo(p.fase));
    for (const f of Quadro.disponi(q, Quadro.barra(Quadro.taglia(q))).file) f.forEach((e, i) => {   // gli affiancati sulla stessa fase li alimenta il pettine
      const pu = y => y && y.x && ["RCBO", "MT", "FUS"].includes(y.x.c), fa = y => (ff.get(y.x) || {}).fase;
      if (pu(e) && [f[i - 1], f[i + 1]].some(y => pu(y) && fa(y) === fa(e))) conPettine.add(e.x);
    });
    for (const x of vere) {
      const v = ff.get(x);
      if (x.c === "RIPART" || isGenQ(x) || ["SPD", "PROT_V"].includes(baseQ(x))) filo("3");
      else if (v && !conPettine.has(x) && v.sotto !== 2) filo(v.fase);
    }
    for (const [k, c] of [["L1", "marrone"], ["L2", "nero"], ["L3", "grigio"]]) add(`filo ${sez} ${c}`, `Filo di cablaggio ${sez} mm² ${c}`, `Fase ${k}: ${n[k]} collegamenti da circa 40 cm.`, Math.ceil(n[k] * 0.4), pf, "m");
    add(`filo ${sez} blu`, `Filo di cablaggio ${sez} mm² blu`, `Neutro dal generale agli altri apparecchi: ${n.N} collegamenti da circa 40 cm.`, Math.ceil(n.N * 0.4), pf, "m");
    add("puntalini cablaggio", `Puntalini a tubetto ${sez} mm²`, "Uno a ogni capo dei fili di cablaggio (cavo flessibile).", 2 * (n.L1 + n.L2 + n.L3 + n.N), 0.08);
  },
  /* puntalini dei circuiti, morsettiere, copriforo e minuteria */
  fine(q, vere, t, add) {
    const st = App.st;
    // puntalini dei circuiti in arrivo: fase e neutro nella protezione, terra nella morsettiera
    const per = {};
    for (const c of st.circuiti) if (vere.some(x => isProtQ(x) && x.circ === c.id)) per[c.sez_d] = (per[c.sez_d] || 0) + (c.tri && Fornitura.tri() ? 5 : 3);
    if (vere.some(x => x.c === "BOBINA")) add("fungo", "Pulsante di emergenza a fungo", "Si mette fuori dal quadro, in vista. Premendolo la bobina stacca il generale.", 1, 17);
    for (const [s, n] of Object.entries(per).sort((a, b) => mmq(a[0]) - mmq(b[0]))) add(`puntalini ${s}`, `Puntalini a tubetto ${s} mm²`, "Fase, neutro e terra di ogni circuito, con il 10 % di scorta. Di solito in buste da 100.", Math.ceil(n * 1.1), 0.05);
    if (!vere.some(x => x.c === "MORS")) {
      add("barra PE", "Morsettiera di terra (PE)", "Raccoglie le terre di tutti i circuiti e quella del dispersore.", 1, 7);
      if (vere.some(x => isDiffQ(x))) add("barra N", "Morsettiera dei neutri", "Con un differenziale per più circuiti i neutri vanno tenuti separati per gruppo.", vere.filter(isDiffQ).length, 7);
    }
    add("copriforo", "Copriforo (a modulo)", "Chiudono i posti liberi: senza, si possono toccare parti in tensione.", Math.max(0, t - Quadro.moduli(q) + Quadro.libere(q)), 0.6);
    const d = App.ris && App.ris.cantiere, tubi = d ? d.tubi.filter(x => x.a === "QPT" || x.b === "QPT") : [], diam = {};
    for (const x of tubi) { const [, n, D] = String(x.diam).match(/(?:(\d+)\s*[×x]\s*)?Ø?\s*(\d+)/) || []; if (D) diam[D] = (diam[D] || 0) + (+n || 1); }
    for (const [D, n] of Object.entries(diam)) add(`raccordo ${D}`, `Raccordo tubo-quadro Ø${D}`, "Blocca il corrugato al foro del quadro. Uno per ogni tubo che arriva.", n, 0.6);
    add("etichette", "Etichette per i circuiti (foglio)", "Ogni protezione va etichettata: è richiesto dalla norma.", 1, 4);
    add("fascette", "Fascette per cavi (busta da 100)", "Per tenere in ordine i fili dentro il quadro.", 1, 3);
  },
  totale(q) { return this.voci(q).reduce((s, v) => s + v.qta * v.prezzo, 0); },
  html(q) {
    const vv = this.voci(q);
    return `<div class="riquadro"><h4>Accessori per il cablaggio <span class="conta">${euro(this.totale(q))}</span></h4>${vv.map((v, i) => `<button class="voce voce-bottone" data-acc="${i}"><div class="testo">${esc(v.nome)}<small>${esc(v.perche)}</small></div>
      <span class="qta">${num(v.qta)} ${v.unita}${v.mio ? " ✎" : ""}</span></button>`).join("")}</div>`;
  },
  apri(q, v) {
    foglio(`<h3>${esc(v.nome)}</h3><p class="descr">${esc(v.perche)}</p>
      <div class="campo"><label>Quantità (${v.unita})</label><input id="ac-n" type="text" inputmode="numeric" value="${v.qta}"></div>
      <div class="campo"><label>€ al ${v.unita === "m" ? "metro" : "pezzo"}</label><input id="ac-p" type="text" inputmode="decimal" value="${String(v.prezzo).replace(".", ",")}"></div>
      <p class="descr" style="margin-top:10px">Stima dell'app: ${num(v.auto)} ${v.unita}. Metti 0 se non ti serve.</p>${Listino.html(v.chiave)}
      <div class="azioni">${v.mio ? `<button class="bottone" id="ac-auto">Torna alla stima</button>` : ""}<button class="bottone primario" id="ac-ok">Salva</button></div>`, {
      dopo: el => {
        $("#ac-ok", el).onclick = () => {
          const n = parseFloat($("#ac-n", el).value.replace(",", ".")), p = parseFloat($("#ac-p", el).value.replace(",", "."));
          if (!(n >= 0) || !(p >= 0)) return toast("Scrivi quantità e prezzo");
          if (p !== v.prezzo) Prezzi.imposta(v.chiave, p);
          chiudiFoglio();
          cambiaQuadro(() => { q.acc = { ...q.acc }; if (n === v.auto) delete q.acc[v.k]; else q.acc[v.k] = n; });
        };
        if ($("#ac-auto", el)) $("#ac-auto", el).onclick = () => { chiudiFoglio(); cambiaQuadro(() => { q.acc = { ...q.acc }; delete q.acc[v.k]; }); };
      } });
  },
};
