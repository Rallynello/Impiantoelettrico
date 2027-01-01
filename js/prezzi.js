/* Prezzi modificabili, modo di acquisto (a metri o a rotoli), lista della spesa con totale e stima dei morsetti Wago.
   Prima vale il prezzo scritto a mano, poi quello trovato nei negozi (listino.js, con link e data); i BASE_ qui sotto sono solo stime
   e nella lista compaiono come «da verificare». I prezzi scritti a mano valgono per tutti i progetti e finiscono nel backup. */
const CHIAVE_PREZZI = "ie-prezzi", CHIAVE_ACQUISTO = "ie-acquisto";
const BASE_TUBO = { 20: 0.48, 25: 0.67, 32: 1, 40: 1.4, 50: 1.9, 63: 2.8 };
const BASE_CAVO = { "FS17 1,5": 0.27, "FS17 2,5": 0.42, "FS17 4": 0.74, "FS17 6": 1.02, "FS17 10": 1.8 };
const BASE_CAVO_ALTRI = [[/^UTP/, 0.45], [/^Coax/, 0.33], [/^Allarme/, 0.45], [/^FG16.*3G6/, 4], [/^FG16.*3G10/, 6.5], [/^FG16.*3G16/, 10], [/^FG16.*5G6/, 6.5], [/^FG16.*5G10/, 10.5], [/^FG16.*5G16/, 16], [/^FG16.*5G25/, 25], [/^FG16.*5G35/, 35], [/^HDMI/, 5]];
const BASE_SCATOLA = [[/196x152/, 3.5], [/150x110/, 8.9], [/100x100/, 6.9], [/503/, 0.3], [/504/, 0.9], [/506|507/, 1.2], [/IP55/, 6], [/tonda/i, 0.35]];
const WAGO = { "221-412": ["Wago 221-412 · 2 fili fino a 4 mm²", 0.35], "221-413": ["Wago 221-413 · 3 fili fino a 4 mm²", 0.4], "221-415": ["Wago 221-415 · 5 fili fino a 4 mm²", 0.6],
  "221-612": ["Wago 221-612 · 2 fili fino a 6 mm²", 0.7], "221-613": ["Wago 221-613 · 3 fili fino a 6 mm²", 0.9], "221-615": ["Wago 221-615 · 5 fili fino a 6 mm²", 1.3] };
const euro = (v, d = 2) => `${Number(v || 0).toLocaleString(Lingua.loc(), { minimumFractionDigits: d, maximumFractionDigits: d })} ${Paese.dati().moneta}`.trim();
const daLista = (l, t, def) => (l.find(([re]) => re.test(t)) || [0, def])[1];

const Prezzi = {
  _leggi(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } },
  _scrivi(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* modalità privata */ } },
  miei() { return this._leggi(CHIAVE_PREZZI); },
  chiave: k => (Paese.italia() ? k : `${Paese.codice()}|${k}`),   // ogni Paese ha i suoi prezzi
  di(k, base) { const v = this.miei()[this.chiave(k)]; return v == null ? base : v; },
  mio(k) { return this.miei()[this.chiave(k)] != null; },
  imposta(k, v) { const m = this.miei(); k = this.chiave(k); if (v == null) delete m[k]; else m[k] = v; this._scrivi(CHIAVE_PREZZI, m); },
  acquisto() { return { tubi: 0, cavi: 0, negozio: "", ...this._leggi(CHIAVE_ACQUISTO) }; },
  impostaAcquisto(k, v) { this._scrivi(CHIAVE_ACQUISTO, { ...this.acquisto(), [k]: v }); },
  esporta() { return { prezzi: this.miei(), acquisto: this.acquisto() }; },
  importa(d) { if (!d) return; this._scrivi(CHIAVE_PREZZI, { ...(d.prezzi || {}), ...this.miei() }); if (d.acquisto && !localStorage.getItem(CHIAVE_ACQUISTO)) this._scrivi(CHIAVE_ACQUISTO, d.acquisto); },
  modifica(k, nome, unita, base, dopo, colore) {
    foglio(`<h3>Prezzo</h3><p class="descr">${esc(nome)}</p>
      <div class="campo"><label>${Paese.dati().moneta || "Prezzo"} al ${unita === "m" ? "metro" : "pezzo"}</label><input id="pz-v" type="text" inputmode="decimal" value="${String(this.di(k, base)).replace(".", ",")}"></div>
      <p class="descr" style="margin-top:10px">Il tuo prezzo vale per tutti i progetti.${this.mio(k) && Paese.italia() ? ` Quello dell'app è ${euro(base)}.` : ""}</p>${Paese.italia() ? Listino.html(k, colore) : ""}
      <div class="azioni">${this.mio(k) ? `<button class="bottone" id="pz-no">${Paese.italia() ? "Torna a quello dell'app" : "Togli il prezzo"}</button>` : ""}<button class="bottone primario" id="pz-ok">Salva</button></div>`, {
      dopo: el => {
        $("#pz-ok", el).onclick = () => {
          const v = parseFloat($("#pz-v", el).value.replace(",", "."));
          if (!(v >= 0)) return toast("Scrivi un prezzo, per esempio 0,35");
          this.imposta(k, v); chiudiFoglio(); dopo();
        };
        if ($("#pz-no", el)) $("#pz-no", el).onclick = () => { this.imposta(k, null); chiudiFoglio(); dopo(); };
      } });
  },
};

/* ===================== morsetti Wago ===================== */
const UNICI = ["F", "L1", "L2", "L3", "N", "PE"];   // fili dello stesso tipo che si uniscono in un morsetto solo
const Wago = {
  /* n fili insieme: un morsetto da 2, 3 o 5; oltre 5, più morsetti da 5 uniti da un ponticello */
  per(n, grande) {
    const s = grande ? "221-61" : "221-41";
    if (n < 2) return {};
    if (n <= 3) return { [s + n]: 1 };
    return { [s + 5]: n <= 5 ? 1 : Math.ceil((n - 2) / 3) };
  },
  /* fili che si incontrano in ogni scatola di derivazione energia, dal contenuto dei tubi calcolato */
  scatole() {
    const d = App.ris && App.ris.cantiere, st = App.st;
    if (!d || !st) return [];
    return st.scatole.filter(b => b.tipo === "SD").map(b => {
      const nodi = {};
      for (const t of d.tubi) {
        if (t.a !== b.id && t.b !== b.id) continue;
        for (const r of t.contenuto) {
          const sez = /^FS17 /.test(r.cavo) ? parseFloat(r.cavo.slice(5).replace(",", ".")) : 0;
          if (!sez) continue;
          const tipo = /^fase L/.test(r.ruolo) ? r.ruolo.slice(5) : /^fase/.test(r.ruolo) ? "F" : r.ruolo === "neutro" ? "N" : /PE/.test(r.ruolo) ? "PE" : r.ruolo;
          const k = tipo === "PE" ? "PE" : `${r.circ}|${tipo}`;
          const n = nodi[k] ||= { circ: tipo === "PE" ? "" : r.circ, tipo, fili: 0, sez: 0, soloDorsali: true };
          n.fili += r.n; n.sez = Math.max(n.sez, sez); if (!t.dorsale) n.soloDorsali = false;
        }
      }
      const pezzi = {}, dettagli = [];
      for (const n of Object.values(nodi)) {
        if (n.fili < 2) continue;
        if (n.soloDorsali && (n.fili === 2 || !UNICI.includes(n.tipo))) continue;   // solo di passaggio: filo tirato intero
        const unico = UNICI.includes(n.tipo), grande = n.sez > 4;
        const w = unico ? this.per(n.fili, grande) : { [(grande ? "221-61" : "221-41") + 2]: Math.ceil(n.fili / 2) };   // ritorni: ogni filo ha il suo morsetto
        for (const [k, q] of Object.entries(w)) pezzi[k] = (pezzi[k] || 0) + q;
        dettagli.push({ ...n, w, grosso: n.sez > 6 });
      }
      return { id: b.id, pezzi, dettagli };
    }).filter(b => b.dettagli.length);
  },
  totale() {
    const t = {};
    for (const b of this.scatole()) for (const [k, q] of Object.entries(b.pezzi)) t[k] = (t[k] || 0) + q;
    return Object.fromEntries(Object.entries(t).sort().map(([k, q]) => [k, Math.ceil(q * 1.1)]));
  },
  html(b) {
    const nomi = { F: "fase", L1: "fase L1", L2: "fase L2", L3: "fase L3", N: "neutro", PE: "terra" };
    return b.dettagli.map(n => `<div class="voce"><div class="testo">${esc(n.circ ? n.circ + " · " : "")}${esc(nomi[n.tipo] || n.tipo)}<small>${n.fili} fili fino a ${num(n.sez, 1)} mm²${n.grosso ? " · oltre 6 mm² serve un morsetto più grande" : ""}</small></div>
      <span class="qta">${Object.entries(n.w).map(([k, q]) => `${q} × ${k}`).join(", ")}</span></div>`).join("");
  },
  mostra() {
    foglio(`<h3>Morsetti per scatola</h3><p class="descr">Stima dai fili che si incontrano in ogni scatola. I fili che passano soltanto si tirano interi e non contano. Con più di 5 fili si uniscono più morsetti da 5 con un ponticello.</p>
      ${this.scatole().map(b => `<div class="riquadro"><h4>${esc(b.id)}</h4>${this.html(b)}</div>`).join("") || `<p class="vuoto">Rifai Calcola per avere la stima.</p>`}
      <div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">Chiudi</button></div>`);
  },
};

/* ===================== lista della spesa ===================== */
const Spesa = {
  /* [{gruppo, voci: [{k, nome, sotto, unita, qta, testoQta, prezzo, base, chiave, colore}]}] */
  gruppi(f) {
    const d = dati(f), acq = Prezzi.acquisto(), out = [];
    const metri = (k, nome, sotto, m, base, conf, colore) => {
      const pz = conf ? Math.ceil(m / conf - 1e-9) : 0, q = conf ? pz * conf : Math.ceil(m);
      return { k, chiave: k.split("#")[0], nome, sotto: conf ? `${sotto} · ne servono ${num(Math.ceil(m))} m` : sotto, unita: "m", qta: q, base, colore,
        testoQta: conf ? `${pz} × ${conf} m` : `${num(q)} m` };
    };
    const pezzi = (k, nome, sotto, n, base) => ({ k, chiave: k.split("#")[0], nome, sotto, unita: "pz", qta: n, base, testoQta: `${num(n)} pz` });
    out.push({ gruppo: "Tubi corrugati", tipo: "tubi", voci: d.tubi.map(r => {
      const D = String(r[2]).replace(/\D/g, ""), pes = /PESANTE/i.test(r[1]);
      return metri(`tubo ${D}${pes ? " pesante" : ""}#${r[0]}`, `Corrugato Ø${D} ${pes ? "pesante" : "leggero"}`, r[0], +r[3], +((BASE_TUBO[D] || 1) * (pes ? 1.5 : 1)).toFixed(2), acq.tubi);
    }) });
    const cc = sezione(f["Cavi per colore"] || [], "Cavo", () => false).filter(r => r[0]);
    out.push({ gruppo: "Cavi", tipo: "cavi", voci: [
      ...cc.map(r => metri(`cavo ${r[0]}#${r[1]}`, `${r[0].replace("FS17 ", "Cavo FS17 ")} mm²`, r[1], +r[2], BASE_CAVO[r[0]] || 1, acq.cavi, COLORI[r[1]])),
      ...d.cavi.filter(r => !/^FS17/.test(r[1])).map(r => metri(`cavo ${r[1]}`, r[1], "segnali e altri cavi", +r[3], daLista(BASE_CAVO_ALTRI, r[1], 0.8), acq.cavi))] });
    out.push({ gruppo: "Scatole", voci: d.scatole.map(r => pezzi(`scatola ${r[1]}`, r[1], "", +r[3], daLista(BASE_SCATOLA, r[1], 2))) });
    out.push({ gruppo: "Morsetti", tipo: "wago", voci: Object.entries(Wago.totale()).map(([k, q]) => pezzi(`wago ${k}`, WAGO[k][0], "stima, con il 10 % di scorta", q, WAGO[k][1])) });
    out.push({ gruppo: "Frutti e placche", voci: d.serie.map(r => pezzi(`frutto ${r[1]}`, r[2], r[0], +r[4] || 0, +r[5] || 0)) });
    const it = Paese.italia(), q = Quadro.attuale(), m = new Map();
    for (const x of q.comp) {
      if (x.c === "RIS" || !CATQ[x.c]) continue;
      const sotto = [x.In && inQ(x) + " A", x.tipo && "tipo " + x.tipo, x.idn].filter(Boolean).join(" · "), k = `quadro ${q.marca || "generico"} ${x.c}${x.In ? " " + x.In : ""}${x.tipo ? " " + x.tipo : ""}${x.idn && x.idn !== "30 mA" ? " " + x.idn : ""}`;
      const v = m.get(k) || pezzi(k, Quadro.nome(x, q), sotto, 0, Quadro.base(x, q));
      v.qta++; v.testoQta = `${v.qta} pz`; m.set(k, v);
    }
    const ce = Quadro.centralino(q);
    if (Paese.verificato()) out.push({ gruppo: "Quadro elettrico", voci: [pezzi(ce.chiave, ce.nome, "", 1, ce.base), ...m.values()] });
    if (Paese.verificato()) out.push({ gruppo: "Accessori del quadro", voci: Accessori.voci(q).filter(v => v.qta > 0).map(v => ({ k: v.chiave, chiave: v.chiave, nome: v.nome, sotto: "", unita: v.unita, qta: v.qta, base: v.base, testoQta: `${num(v.qta)} ${v.unita}` })) });
    for (const g of out) { for (const v of g.voci) { const col = (v.k.split("#")[1] || ""); v.colFonte = col; v.fonte = it ? Listino.di(v.chiave, col) : null; if (v.fonte) v.base = v.fonte.prezzo; if (!it) v.base = 0; v.prezzo = Prezzi.di(v.chiave, v.base); v.totale = v.prezzo * v.qta; } g.totale = g.voci.reduce((s, v) => s + v.totale, 0); }
    return out.filter(g => g.voci.length);
  },
  /* quanti articoli ha ogni negozio, e quanto costano quelli che hanno tutti e due */
  confronto(gg) {
    const vv = gg.flatMap(g => g.voci), o = vv.map(v => NEGOZI.map(n => Listino.offerta(v.chiave, v.colFonte, n))), tot = NEGOZI.map(() => 0); let n = 0;
    o.forEach((c, i) => { if (c.every(Boolean)) { n++; c.forEach((x, k) => { tot[k] += x.prezzo * vv[i].qta; }); } });
    return NEGOZI.map((g, k) => `${g}: ${o.filter(c => c[k]).length} articoli su ${vv.length}.`).join(" ") + (n ? ` I ${n} che hanno tutti e due costano ${NEGOZI.map((g, k) => `${euro(tot[k])} da ${g}`).join(" e ")}.` : "");
  },
  totale(f) { return this.gruppi(f).reduce((s, g) => s + g.totale, 0); },
  html(f) {
    const gg = this.gruppi(f), acq = Prezzi.acquisto(), tot = gg.reduce((s, g) => s + g.totale, 0);
    const dubbi = gg.flatMap(g => g.voci).filter(v => !v.fonte && !Prezzi.mio(v.chiave)), euroDubbi = dubbi.reduce((s, v) => s + v.totale, 0);
    const spuntato = gg.flatMap(g => g.voci).filter(v => App.ris.spesa[v.k]).reduce((s, v) => s + v.totale, 0);
    const scelta = (k, voci) => `<div class="segmenti piccoli" data-acq="${k}" style="margin:0 14px 8px">${voci.map(([v, t]) => `<button data-v="${v}" class="${acq[k] === v ? "attivo" : ""}">${t}</button>`).join("")}</div>`;
    const it = Paese.italia(), altrove = acq.negozio ? gg.flatMap(g => g.voci).filter(v => v.fonte && !Prezzi.mio(v.chiave) && v.fonte.negozio !== acq.negozio).length : 0;
    return `${it ? "" : Paese.avviso()}<div class="totale-spesa"><div><small>Totale materiali</small><b>${euro(tot)}</b></div><div><small>Ancora da comprare</small><b>${euro(tot - spuntato)}</b></div></div>
      <p class="descr">${it ? "Spunta quello che hai già. Tocca un prezzo per vedere da dove viene, aprire il prodotto o mettere il tuo." : "Spunta quello che hai già. Per questo Paese non ho prezzi: tocca «＋ prezzo» e scrivi quello del tuo negozio. Scatole e placche sono nel formato italiano: prendi quelle equivalenti del posto. Il quadro non è compreso." .replace(Paese.verificato() ? " Il quadro non è compreso." : "\0", "")}</p>
      ${it ? `<div class="riquadro"><h4>Negozio</h4>${scelta("negozio", [["", "Il più basso"], ...NEGOZI.map(n => [n, n])])}<p class="descr">${this.confronto(gg)}${altrove ? ` ${altrove} articoli non li ho trovati da ${acq.negozio}: per quelli vedi il prezzo dell'altro negozio.` : ""}</p></div>` : ""}
      ${it && dubbi.length ? `<div class="avviso">⚠ ${dubbi.length} prezzi sono <b>da verificare</b> (${euro(euroDubbi)} del totale): sono stime, non li ho trovati su Tecnomat o Leroy Merlin.</div>` : ""}${campoCerca("Cerca nella lista: 2,5, corrugato, placca…")}
      ${gg.map(g => `<div class="riquadro"><h4>${esc(g.gruppo)} <span class="conta">${euro(g.totale)}</span></h4>
        ${g.tipo === "tubi" ? scelta("tubi", [[0, "A metri"], [25, "Rotoli 25"], [50, "50"], [100, "100"]]) : g.tipo === "cavi" ? scelta("cavi", [[0, "A metri"], [100, "Matasse 100 m"]]) : ""}
        ${g.voci.map(v => { const on = !!App.ris.spesa[v.k]; return `<label class="voce ${on ? "fatta" : ""}"><input type="checkbox" data-spesa="${esc(v.k)}" ${on ? "checked" : ""}>
          ${v.colore ? `<span class="pallino" style="background:${v.colore}"></span>` : ""}<div class="testo">${esc(v.nome)}${v.sotto ? `<small>${esc(v.sotto)}</small>` : ""}</div>
          <span class="qta-prezzo"><b>${esc(v.testoQta)}</b><button type="button" class="prezzo ${Prezzi.mio(v.chiave) ? "mio" : v.fonte ? "trovato" : "dubbio"}" data-prezzo="${esc(v.k)}">${it || Prezzi.mio(v.chiave) ? `${euro(v.prezzo)}/${v.unita}` : "＋ prezzo"}</button>${it || Prezzi.mio(v.chiave) ? `<small>${Prezzi.mio(v.chiave) ? "tuo prezzo · " : v.fonte ? (acq.negozio === v.fonte.negozio ? "" : v.fonte.negozio + " · ") : "da verificare · "}${euro(v.totale)}</small>` : ""}</span></label>`; }).join("")}
        ${g.tipo === "wago" ? `<button class="voce voce-bottone" data-wago="1"><div class="testo">Quali servono in ogni scatola</div><span class="qta">›</span></button>` : ""}</div>`).join("")}
      <div class="riga-bottoni"><button class="bottone" id="sp-csv">⇪ Condividi la lista con i prezzi</button></div>
      <p class="nota">Le quantità hanno già la scorta. Esclusi manodopera, lampade ed elettrodomestici.</p>`;
  },
  lega(el, f) {
    const voci = this.gruppi(f).flatMap(g => g.voci), rifai = () => { const y = el.scrollTop; mostraRisultati(); el.scrollTop = y; };
    el.querySelectorAll("[data-prezzo]").forEach(b => b.onclick = e => { e.preventDefault(); const v = voci.find(x => x.k === b.dataset.prezzo); Prezzi.modifica(v.chiave, v.nome, v.unita, v.base, rifai, v.colFonte); });
    el.querySelectorAll("[data-acq] button").forEach(b => b.onclick = () => { Prezzi.impostaAcquisto(b.parentElement.dataset.acq, b.parentElement.dataset.acq === "negozio" ? b.dataset.v : +b.dataset.v); rifai(); });
    el.querySelectorAll("[data-wago]").forEach(b => b.onclick = () => Wago.mostra());
    $("#sp-csv", el).onclick = () => {
      // in inglese i fogli di calcolo vogliono la virgola tra le colonne e il punto nei decimali
      const en = Lingua.att === "en", sep = en ? "," : ";", mon = Paese.dati().moneta;
      const n = v => String(Math.round(v * 100) / 100).replace(".", en ? "." : ","), t = v => `"${mostrato(String(v || "")).replace(/"/g, '""')}"`;
      const righe = [["Gruppo", "Materiale", "Dettaglio", "Quantità", "Unità", "Prezzo unitario", "Totale", "Fonte", "Data"].map((x, i) => t(x).replace(/"$/, [5, 6].includes(i) && mon ? ` ${mon}"` : '"')).join(sep),
        ...this.gruppi(f).flatMap(g => g.voci.map(v => [t(g.gruppo), t(v.nome), t(v.sotto), n(v.qta), v.unita, v.prezzo ? n(v.prezzo) : "", v.prezzo ? n(v.totale) : "", t(Prezzi.mio(v.chiave) ? "prezzo inserito a mano" : v.fonte ? v.fonte.url : "da verificare"), t(!Prezzi.mio(v.chiave) && v.fonte ? v.fonte.data : "")].join(sep))), [t("Totale"), "", "", "", "", "", n(this.totale(f))].join(sep)];
      condividi(new Blob(["\ufeff" + righe.join("\r\n")], { type: "text/csv" }), nomeFile(App.rec.nome) + `_${nomeFile(T("spesa"))}.csv`, T("Lista della spesa"));
    };
  },
};
