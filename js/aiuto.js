/* Per chi usa l'app per la prima volta: avvertenze e privacy, backup dei progetti, stato del motore
   (download e uso senza rete) e guida passo passo sul primo progetto. */
const GIORNO = 864e5;

/* ===================== avvertenze e privacy ===================== */
const avvertenze = () => `<ul class="elenco-report">
  <li><b>È un aiuto alla progettazione.</b> ${Paese.verificato() && !Paese.italia() ? `Tubi, cavi, protezioni e verifiche seguono il regolamento spagnolo REBT, ma i risultati sono <b>indicativi</b>: controllali sempre.` : Paese.italia() ? `Tubi, cavi, protezioni e verifiche si basano su documenti pubblici sulla norma CEI 64-8 e i risultati
    sono <b>indicativi</b>: controllali sempre.` : `Per il Paese scelto l'app calcola disegno, tubi, cavi e materiali ma <b>non controlla le regole locali</b>. I risultati sono <b>indicativi</b>.`}</li>
  <li><b>L'impianto va realizzato e certificato da un'impresa abilitata</b>${Paese.italia() ? `, che rilascia la Dichiarazione di Conformità
    (DM 37/08)` : Paese.verificato() ? ", che rilascia il certificato di installazione" : ""}. L'app non la sostituisce e chi la usa resta responsabile delle proprie scelte.</li>
  <li><b>I progetti restano su questo telefono.</b> Niente account, nessun dato inviato. Per non perderli fai ogni tanto un
    <b>💾 Backup</b> e salvalo in File o iCloud Drive.</li>
</ul>`;
const sceltaLinguaPaese = id => `<div class="campo-scelta"><label>🌐 Lingua · Language<select id="${id}-lingua" data-originale>${Object.entries(LINGUE).map(([k, n]) => `<option value="${k}" ${k === Lingua.att ? "selected" : ""}>${n}</option>`).join("")}</select></label>
    <label>📍 Paese<select id="${id}-paese">${Paese.opzioni(Paese.predefinito())}</select></label></div>
    <p class="descr" style="font-size:13px;margin-top:8px">${Paese.italia({ paese: Paese.predefinito() }) ? "" : "⚠ " + esc(Paese.nota({ paese: Paese.predefinito() }))}</p>`;
function legaLinguaPaese(id, rifai) {
  $(`#${id}-lingua`).onchange = e => Lingua.imposta(e.target.value);
  $(`#${id}-paese`).onchange = e => { Mem.set(CHIAVI.paese, e.target.value); Paese.applica(); rifai(); };
}
/* lingua, Paese dei progetti nuovi e modalità */
function preferenze() {
  const m = Modo.attuale();
  foglio(`<h3>Preferenze</h3>${sceltaLinguaPaese("pf")}
    <p class="descr" style="font-size:13px">Il Paese vale per i progetti nuovi. Per uno già fatto si cambia dal menu ⋯ › Impostazioni impianto.</p>
    <p class="descr" style="margin-top:14px">Aspetto</p>
    <div class="segmenti" id="pf-tema">${[["auto", "Come il telefono"], ["chiaro", "Chiaro"], ["scuro", "Scuro"]].map(([v, t]) => `<button data-v="${v}" class="${v === Tema.scelto ? "attivo" : ""}">${t}</button>`).join("")}</div>
    <p class="descr" style="margin-top:14px">Quante scelte vuoi vedere?</p>
    <div class="segmenti" id="pf-modo"><button data-v="semplice" class="${m === "semplice" ? "attivo" : ""}">Semplice</button><button data-v="pro" class="${m === "pro" ? "attivo" : ""}">Professionista</button></div>
    <p class="descr" style="font-size:13px">${m === "pro" ? "Tutte le scelte: circuiti, scatole, sezioni dei cavi, frutti e comandi." : "Solo l'essenziale: circuiti, scatole e sezioni dei cavi li sceglie l'app. Gli avvisi restano tutti."}</p>
    <div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">Fatto</button></div>`, { dopo: el => {
      legaLinguaPaese("pf", preferenze);
      el.querySelectorAll("#pf-tema button").forEach(b => b.onclick = () => { Tema.imposta(b.dataset.v); preferenze(); });
      el.querySelectorAll("#pf-modo button").forEach(b => b.onclick = () => { Modo.imposta(b.dataset.v); preferenze(); });
    } });
}
function benvenuto() {
  foglio(`<h3>Benvenuto 👋</h3>
    <p class="descr">Disegni luci, prese e interruttori della casa: tubi, cavi, quadro e materiali li calcola l'app.</p>
    ${sceltaLinguaPaese("bv")}
    ${avvertenze()}
    <p class="descr" style="font-size:13px">📄 <button class="link" data-legale="condizioni">Condizioni d'uso</button> · <button class="link" data-legale="privacy">Privacy</button></p>
    <label class="spunta"><input type="checkbox" id="bv-ok"> Ho letto le avvertenze e accetto le condizioni d'uso</label>
    <div class="azioni"><button class="bottone primario" id="bv-via" disabled>Inizia</button></div>`, {
    chiusura: () => { if (!Mem.get(CHIAVI.avvertenze)) setTimeout(benvenuto, 60); },
    dopo: el => {
      legaLinguaPaese("bv", benvenuto); Legale.legami(el, benvenuto);
      $("#bv-ok").onchange = e => { $("#bv-via").disabled = !e.target.checked; };
      $("#bv-via").onclick = () => {
        Mem.set(CHIAVI.lingua, Lingua.att); Mem.set(CHIAVI.paese, Paese.predefinito()); Mem.set(CHIAVI.modo, Modo.attuale());
        Mem.set(CHIAVI.avvertenze, Date.now()); Legale.accetta(); Modo.applica();
        if (!Mem.get(CHIAVI.primo)) Mem.set(CHIAVI.primo, Date.now());
        proteggiArchivio();
        chiudiFoglio();
        home();
      };
    } });
}
/* chiede al browser di non cancellare da solo l'archivio (Safari lo concede soprattutto all'app sulla schermata Home) */
async function proteggiArchivio() {
  try { if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch (e) { /* non supportato */ }
}
async function info() {
  let versione = "", protetto = "non so (il browser non lo dice)", spazio = "";
  try { versione = ((await caches.keys()).find(k => /^impianto-[0-9a-f]+$/.test(k)) || "").replace("impianto-", ""); } catch (e) { /* senza cache */ }
  try {
    if (navigator.storage && navigator.storage.persisted) protetto = (await navigator.storage.persisted()) ? "sì"
      : "no: se manca spazio o non apri l'app per settimane il telefono potrebbe cancellarli. Tienila sulla schermata Home e fai i backup";
    if (navigator.storage && navigator.storage.estimate) spazio = num((await navigator.storage.estimate()).usage / 1048576, 1) + " MB";
  } catch (e) { /* non supportato */ }
  const ub = +Mem.get(CHIAVI.backup);
  foglio(`<h3>Info, avvertenze e privacy</h3>
    <p class="titolo-sez">Avvertenze</p>${avvertenze()}
    <p class="titolo-sez">Privacy</p>
    <p class="descr">L'app non chiede registrazioni e non raccoglie dati: progetti, piantine e foto restano nella memoria di questo
      telefono ed escono solo quando li condividi tu (Excel, PDF, backup, file per il PC). Nel quadro elettrico, solo se scegli la
      vista «Foto», le immagini arrivano dai siti dei produttori (BTicino, Shelly), che vedono l'indirizzo IP come ogni sito. Niente pubblicità, niente statistiche di utilizzo.
      Il sito che ospita l'app, come ogni sito, può registrare per sicurezza l'indirizzo IP di chi la scarica.</p>
    <p class="descr"><button class="link" data-legale="privacy">Leggi tutta la privacy</button> · <button class="link" data-legale="condizioni">Condizioni d'uso</button></p>
    <p class="titolo-sez">I tuoi dati</p>
    <p class="descr">Protetti dalla pulizia automatica: <b>${esc(protetto)}</b>${spazio ? `<br>Spazio usato: <b>${spazio}</b>` : ""}
      <br>Ultimo backup: <b>${ub ? new Date(ub).toLocaleDateString(Lingua.loc(), { day: "numeric", month: "long", year: "numeric" }) : "mai"}</b></p>
    <div class="riga-bottoni"><button class="bottone" id="in-bk">💾 Fai il backup</button><button class="bottone" id="in-rp">⇩ Ripristina</button></div>
    <div class="riga-bottoni"><button class="bottone" onclick="Segnala.apri()">💬 Segnala un problema</button></div>
    <p class="titolo-sez">Software usato</p>
    <p class="descr" style="font-size:13px">Python e Pyodide (MPL 2.0), SQLite (pubblico dominio), openpyxl (MIT), Pillow (HPND),
      pdf.js e Tesseract (Apache 2.0), font Liberation (SIL OFL 1.1).${versione ? `<br>Versione ${esc(versione)}` : ""}</p>
    <p class="descr"><button class="link" data-legale="licenze">Licenze e componenti</button></p>
    <div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">Chiudi</button></div>`, {
    dopo: el => {
      Legale.legami(el, info);
      $("#in-bk").onclick = () => { chiudiFoglio(); Backup.salva(); };
      $("#in-rp").onclick = () => { chiudiFoglio(); Backup.ripristina(); };
    } });
}

/* ===================== backup di tutti i progetti in un file ===================== */
const Backup = (() => {
  const FORMATO = "impianto-elettrico-backup";
  const base64 = blob => new Promise((ok, ko) => {
    const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => ko(r.error); r.readAsDataURL(blob);
  });
  const bytes = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  async function inTesto(v) {   // i Blob (piantina, tavole, Excel) diventano testo base64
    if (v instanceof Blob) return { __b64: await base64(v), tipo: v.type };
    if (Array.isArray(v)) return Promise.all(v.map(inTesto));
    if (v && typeof v === "object" && v.constructor === Object) {
      const o = {};
      for (const [k, x] of Object.entries(v)) o[k] = await inTesto(x);
      return o;
    }
    return v;
  }
  function daTesto(v) {
    if (Array.isArray(v)) return v.map(daTesto);
    if (v && typeof v === "object") {
      if (typeof v.__b64 === "string") return new Blob([bytes(v.__b64)], { type: v.tipo || "" });
      const o = {};
      for (const [k, x] of Object.entries(v)) o[k] = daTesto(x);
      return o;
    }
    return v;
  }
  const pacco = async (progetti, risultati) => new Blob([JSON.stringify({ formato: FORMATO, versione: 1, data: Date.now(), progetti: await inTesto(progetti), risultati: await inTesto(risultati), prezzi: Prezzi.esporta(), foto: Dispositivi.mie() })], { type: "application/json" });
  /* solo il progetto aperto, com'è adesso sullo schermo: serve quando non si riesce a salvarlo */
  async function uno() {
    try {
      const { _img, ...stato } = App.st;
      await condividi(await pacco([{ ...App.rec, aggiornato: Date.now(), stato }], App.ris ? [App.ris] : []), nomeFile(App.rec.nome) + ".json", App.rec.nome);
    } catch (e) { errore(e); }
  }
  const due = n => String(n).padStart(2, "0");
  async function salva() {
    try {
      if (App.rec) await salvaOra();
      const progetti = await Archivio.tutti();
      if (!progetti.length) return toast("Nessun progetto da salvare");
      attesa(true, "Preparo il backup…", 30);
      const risultati = (await Promise.all(progetti.map(p => Archivio.leggiRisultati(p.id)))).filter(Boolean);
      const blob = await pacco(progetti, risultati);
      attesa(false);
      const d = new Date();
      const fatto = await condividi(blob, `Backup_Impianto_${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}.json`, T("Backup progetti impianto"));
      if (!fatto) return;
      Mem.set(CHIAVI.backup, Date.now());
      toast(`Backup di ${progetti.length} ${progetti.length === 1 ? "progetto" : "progetti"} pronto: tienilo in File o iCloud Drive`, 3500);
      if ($("#home").classList.contains("attivo")) home();
    } catch (e) { attesa(false); errore(e); }
  }
  function ripristina() {
    const inp = document.createElement("input");
    inp.type = "file"; inp.accept = ".json,application/json";
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      try {
        attesa(true, "Leggo il backup…", 30);
        let d;
        try { d = JSON.parse(await f.text()); } catch (e) { d = null; }
        if (!d || d.formato !== FORMATO || !Array.isArray(d.progetti)) throw new Error("Questo file non è un backup di Impianto elettrico.");
        Prezzi.importa(d.prezzi);
        for (const [k, u] of Object.entries(d.foto || {})) if (!Dispositivi.mie()[k] && /^data:image\//.test(u)) Dispositivi.imposta(k, u);
        const progetti = daTesto(d.progetti), ris = new Map(daTesto(d.risultati || []).map(r => [r.id, r]));
        const presenti = new Map((await Archivio.tutti()).map(p => [p.id, p]));
        let nuovi = 0, aggiornati = 0, tenuti = 0;
        for (const p of progetti) {
          if (!p || !p.id || !p.stato) continue;
          const qui = presenti.get(p.id);
          if (qui && (qui.aggiornato || 0) >= (p.aggiornato || 0)) { tenuti++; continue; }
          await Archivio.salva(p);
          if (ris.has(p.id)) await Archivio.salvaRisultati(ris.get(p.id));
          qui ? aggiornati++ : nuovi++;
        }
        attesa(false);
        await home();
        foglio(`<h3>Backup ripristinato</h3>
          <p class="descr">Backup del ${new Date(d.data).toLocaleDateString(Lingua.loc(), { day: "numeric", month: "long", year: "numeric" })}</p>
          <ul class="elenco-report"><li>${nuovi} ${nuovi === 1 ? "progetto aggiunto" : "progetti aggiunti"}</li>
          ${aggiornati ? `<li>${aggiornati} riportati alla versione del backup</li>` : ""}
          ${tenuti ? `<li>${tenuti} lasciati come sono: sul telefono c'era già la stessa versione o una più recente</li>` : ""}</ul>
          <div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">OK</button></div>`);
      } catch (e) { attesa(false); errore(e); }
    };
    inp.click();
  }
  return { salva, uno, ripristina };
})();

/* ===================== home: promemoria backup, consiglio «schermata Home», stato del motore ===================== */
const suIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const comeApp = () => navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
function dopoHome(lista) {
  const el = $("#avvisi-home");
  if (!el) return;
  let html = Mem.get(CHIAVI.avvertenze) ? Legale.avviso() : "";
  const ub = +Mem.get(CHIAVI.backup) || 0, ultima = Math.max(0, ...lista.map(r => r.aggiornato || 0));
  const da = ub || +Mem.get(CHIAVI.primo) || ultima;
  if (lista.length && ultima > ub && Date.now() - da >= 3 * GIORNO) {
    const gg = Math.floor((Date.now() - ub) / GIORNO);
    html += `<div class="avviso" id="av-backup"><b>💾 ${ub ? `Ultimo backup ${gg} ${gg === 1 ? "giorno" : "giorni"} fa` : "Non hai ancora fatto un backup"}</b><br>
      I progetti sono solo su questo telefono: salvane una copia in File o iCloud Drive.
      <div class="av-azioni"><button class="bottone primario piccolo" data-av="backup">Fai il backup</button></div></div>`;
  }
  if (suIOS && !comeApp() && !Mem.get(CHIAVI.home)) {
    html += `<div class="avviso" id="av-home"><b>📲 Mettila sulla schermata Home</b><br>
      In Safari tocca <b>Condividi</b> (il quadrato con la freccia) e poi <b>«Aggiungi alla schermata Home»</b>: si apre come un'app,
      funziona senza rete e i progetti sono più al sicuro.
      <div class="av-azioni"><button class="bottone piccolo" data-av="home">Ho capito</button></div></div>`;
  }
  el.innerHTML = html;
  el.querySelectorAll("[data-av]").forEach(b => b.onclick = () => {
    if (b.dataset.av === "backup") Backup.salva();
    else if (b.dataset.av === "legale") { Legale.accetta(); dopoHome(lista); }
    else { Mem.set(CHIAVI.home, Date.now()); dopoHome(lista); }
  });
  Legale.legami(el);
  StatoApp.disegna();
}
const StatoApp = {
  perc: 0, testo: "", errore: false, offline: false,
  avanzamento(t, p) { this.testo = t; this.perc = p; this.errore = false; this.disegna(); if (p >= 100) this.controllaOffline(); },
  erroreRete() { this.errore = true; this.disegna(); },
  async controllaOffline() {
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage("completa-offline");
      const file = ["index.html", "py/bridge.py", "pyodide/pyodide.asm.wasm", "pyodide/python_stdlib.zip", "pyodide/pillow-10.2.0-cp312-cp312-pyodide_2024_0_wasm32.whl"];
      for (let i = 0; i < 40; i++) {
        const ok = "caches" in self && (await Promise.all(file.map(f => caches.match(new URL(f, location.href).href, { ignoreSearch: true })))).every(Boolean);
        if (ok) { this.offline = true; return this.disegna(); }
        await new Promise(r => setTimeout(r, 1500));
      }
    } catch (e) { /* senza cache: resta «pronta» */ }
  },
  disegna() {
    const el = $("#stato-app");
    if (!el) return;
    if (Motore.pronto) {
      el.className = "stato-app ok";
      el.innerHTML = this.offline ? "✓ Pronta · funziona anche senza rete" : "✓ Pronta";
    } else if (this.errore) {
      el.className = "stato-app errore";
      el.innerHTML = `⚠ Non riesco a scaricare il motore di calcolo: serve internet la prima volta. <button class="link" id="sa-riprova">Riprova</button>`;
      $("#sa-riprova").onclick = () => avviaMotore();
    } else {
      el.className = "stato-app";
      el.innerHTML = `<span>${esc(this.testo || "Preparo il motore di calcolo…")} ${this.perc ? Math.round(this.perc) + "%" : ""}</span>
        <div class="barra-prog"><div style="width:${this.perc || 2}%"></div></div>`;
    }
  },
};
async function avviaMotore() {
  StatoApp.errore = false; StatoApp.disegna();
  // prima il service worker (così anche i file del motore finiscono nella memoria per l'uso senza rete)
  try {
    if (navigator.serviceWorker && !navigator.serviceWorker.controller && location.protocol !== "file:")
      await Promise.race([new Promise(r => navigator.serviceWorker.addEventListener("controllerchange", r, { once: true })), new Promise(r => setTimeout(r, 5000))]);
  } catch (e) { /* senza service worker */ }
  try { await Motore.avvia(); StatoApp.disegna(); StatoApp.controllaOffline(); }
  catch (e) { StatoApp.erroreRete(); }
}

/* ===================== guida passo passo sul primo progetto ===================== */
function offriGuida() {
  foglio(`<h3>Ti guido io?</h3>
    <p class="descr">In 6 passi: stanze, quadro, luci, prese, interruttori e calcolo. Ti dico cosa fare e vado avanti quando l'hai fatto.</p>
    <div class="azioni"><button class="bottone" id="og-no">Faccio da solo</button><button class="bottone primario" id="og-si">Sì, guidami</button></div>`, {
    dopo: () => {
      $("#og-si").onclick = () => { chiudiFoglio(); Guida.inizia(); };
      $("#og-no").onclick = () => { chiudiFoglio(); primiPassi(); };
    } });
}
const Guida = (() => {
  const conta = (st, t) => st.punti.filter(p => p.tipo === t).length;
  const PASSI = [
    { t: "stanza", tit: "Disegna le stanze", testo: "Trascina il dito per fare una stanza e scegli il nome. Forma non rettangolare? «⬠ Per punti» qui sotto.",
      ok: st => st.locali.length > 0, fatto: st => `${st.locali.length} ${st.locali.length === 1 ? "stanza" : "stanze"}` },
    { t: "sel", tit: "Metti il quadro al suo posto", testo: "Trascina il rettangolo giallo ⚡ dove sarà il quadro elettrico (di solito vicino all'ingresso).",
      ok: (st, g) => { const q = st.scatole.find(b => b.id === "QPT"); return !!q && Math.hypot(q.x - g.qx, q.y - g.qy) > S_PX * 0.3; }, fatto: () => "spostato" },
    { t: "L", tit: "Luci", testo: "Tocca dove vuoi un punto luce: ogni tocco ne aggiunge uno. Sopra la barra scegli se a soffitto o a parete.",
      ok: st => conta(st, "L") > 0, fatto: st => `${conta(st, "L")} luci` },
    { t: "P", tit: "Prese", testo: "Tocca dove vuoi le prese. Poi, toccando una presa, scegli quante e di che tipo.",
      ok: st => conta(st, "P") > 0, fatto: st => `${conta(st, "P")} prese` },
    { t: "PU", tit: null, testo: null,
      ok: st => st.punti.some(p => p.tipo === "PU" && Logica.canali(p).some(c => c.ut.length)), fatto: () => "collegato" },
    { t: "sel", tit: "Calcola", testo: "Premi «Calcola» in alto a destra: aggiungo scatole, circuiti e quello che manca, poi calcolo tubi, cavi e materiali.",
      ok: () => false },
  ];
  const testi = i => {
    const p = PASSI[i], stella = App.st && App.st.sistema === "stella";
    if (p.tit) return p;
    return { ...p, tit: stella ? "Pulsanti" : "Interruttori",
      testo: `Metti ${stella ? "il pulsante" : "l'interruttore"} vicino alla porta, poi tocca le luci che accende e premi «Fatto».` };
  };
  const g = () => App.rec && App.rec.guida;
  function vai(i) {
    const st = App.st, q = st.scatole.find(b => b.id === "QPT") || { x: 0, y: 0 };
    App.rec.guida = { ...(g() || { qx: q.x, qy: q.y }), passo: i };
    salvaPresto();
    if (i >= PASSI.length) return fine();
    scegliStrumento(PASSI[i].t);
    if (PASSI[i].t === "PU" && !conta(st, "L")) toast("Prima metti almeno una luce");
    aggiorna();
  }
  function aggiorna() {
    const el = $("#guida");
    if (!el) return;
    const gg = g();
    if (!gg || !App.st || gg.passo >= PASSI.length) { el.classList.add("nascosto"); return; }
    const i = gg.passo, p = testi(i), ok = p.ok(App.st, gg), ultimo = i === PASSI.length - 1;
    el.classList.remove("nascosto");
    el.innerHTML = `<div class="g-testa"><span>Passo ${i + 1} di ${PASSI.length}</span><button class="icona" id="g-chiudi" aria-label="Chiudi la guida">✕</button></div>
      <b>${esc(p.tit)}</b><p>${esc(p.testo)}</p>
      <div class="g-azioni">${i ? `<button class="bottone piccolo" id="g-indietro">‹</button>` : ""}
        ${ok ? `<span class="g-ok">✓ ${esc(p.fatto(App.st, gg))}</span>` : "<span></span>"}
        ${ultimo ? "" : `<button class="bottone piccolo ${ok ? "primario" : ""}" id="g-avanti">${ok ? "Avanti ›" : "Salta ›"}</button>`}</div>`;
    $("#g-chiudi").onclick = () => { App.rec.guida = { ...gg, passo: PASSI.length }; salvaPresto(); aggiorna(); toast("Guida chiusa: la riapri dal menu ⋯ › Come si fa"); };
    if ($("#g-avanti")) $("#g-avanti").onclick = () => vai(i + 1);
    if ($("#g-indietro")) $("#g-indietro").onclick = () => vai(i - 1);
  }
  function fine() {
    aggiorna();
    foglio(`<h3>🎉 Il tuo primo impianto è pronto</h3>
      <ul class="elenco-report">
        <li><b>Tavole</b> e <b>Lista della spesa</b>: tubi, cavi, scatole e frutti da comprare.</li>
        <li class="solo-it"><b>⚡ Quadro elettrico</b> (menu ⋯): interruttori e differenziali proposti, da modificare come vuoi.</li>
        <li><b>🚧 Modalità cantiere</b>: tubi e cavi da posare, etichette da stampare e collaudo.</li>
        <li>Torna al disegno con ‹ per aggiungere o spostare: poi rifai Calcola.</li>
      </ul>
      <div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">Perfetto</button></div>`);
  }
  return {
    inizia() { if (App.rec) App.rec.guida = null; vai(0); },
    aggiorna,
    calcolato() { const gg = g(); if (gg && gg.passo < PASSI.length) { App.rec.guida = { ...gg, passo: PASSI.length }; salvaOra(); fine(); } },
  };
})();

/* ===================== avvio ===================== */
Modo.applica();
$("#b-pref").onclick = preferenze;
$("#b-info").onclick = info;
$("#b-backup").onclick = () => Backup.salva();
$("#b-ripristina").onclick = () => Backup.ripristina();
if (!Mem.get(CHIAVI.avvertenze)) benvenuto(); else proteggiArchivio();
setTimeout(avviaMotore, 1200);
