/* Dalla piantina alle stanze già disegnate: lettura delle scritte (tesseract, sul telefono), nomi, riepilogo da correggere.
   I muri li cerca js/stanze.js. Niente esce dal telefono. */

/* nome da dare alla stanza ← come può essere scritto sulla piantina (inizi di parola con «*», in maiuscolo senza accenti) */
const NOMI_SCRITTI = [
  ["Angolo cottura", ["COTTURA", "KITCHENETTE"]], ["Cucina", ["CUCINA", "CUC", "CUCININO", "CUCINOTTO", "KITCHEN"]], ["Soggiorno", ["SOGGIORNO", "SOGG", "SOGGIOR*", "LIVING", "LOUNGE"]],
  ["Sala da pranzo", ["PRANZO", "DINING"]], ["Salotto", ["SALOTTO", "SALONE", "SALA"]], ["Cameretta", ["CAMERETTA"]], ["Camera", ["CAMERA", "CAM", "LETTO", "MATRIMONIALE", "MATRIM", "MATR", "BEDROOM", "BED"]],
  ["Antibagno", ["ANTIBAGNO"]], ["Bagno", ["BAGNO", "BAGNETTO", "BATHROOM", "BATH", "SHOWER"]], ["WC", ["WC", "TOILET"]], ["Disimpegno", ["DISIMPEGNO", "DIS", "DISIMP", "DISIMP*"]],
  ["Corridoio", ["CORRIDOIO", "CORR", "CORRIDOR", "HALLWAY"]], ["Ingresso", ["INGRESSO", "INGR", "ATRIO", "ENTRANCE", "HALL"]], ["Studio", ["STUDIO", "UFFICIO", "STUDY", "OFFICE"]],
  ["Lavanderia", ["LAVANDERIA", "LAVAND", "LAV", "LAUNDRY"]], ["Ripostiglio", ["RIPOSTIGLIO", "RIP", "RIPOST", "RIPOST*", "DISPENSA", "STORAGE", "STORE", "PANTRY"]], ["Cabina armadio", ["ARMADIO", "GUARDAROBA", "SPOGLIATOIO", "WARDROBE", "CLOSET"]],
  ["Balcone", ["BALCONE", "BALCONY"]], ["Terrazzo", ["TERRAZZO", "TERRAZZA", "TERRACE"]], ["Portico", ["PORTICO", "PORCH"]], ["Loggia", ["LOGGIA"]], ["Garage", ["GARAGE", "AUTORIMESSA", "BOX"]],
  ["Cantina", ["CANTINA", "CELLAR"]], ["Taverna", ["TAVERNA"]], ["Soffitta", ["SOFFITTA", "ATTIC"]], ["Locale tecnico", ["TECNICO", "CALDAIA", "UTILITY"]], ["Scale", ["SCALA", "SCALE", "STAIRS"]],
];
const NomiStanze = {
  pulita: t => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z]/g, ""),
  /* lettere da cambiare per passare da a a b */
  errori(a, b) {
    let r = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) n[j] = Math.min(r[j] + 1, n[j - 1] + 1, r[j - 1] + (a[i - 1] !== b[j - 1])); r = n; }
    return r[b.length];
  },
  /* {nome, sicuro} o null. Nelle parole lunghe si perdona una lettera letta male ogni quattro */
  di(testo) {
    const p = this.pulita(testo); if (p.length < 2) return null;
    let best = null;
    for (const [nome, forme] of NOMI_SCRITTI) for (const f of forme) {
      const inizio = f.endsWith("*"), g = inizio ? f.slice(0, -1) : f;
      const e = inizio ? (p.startsWith(g) ? 0 : 9) : p === g ? 0 : g.length >= 5 && Math.abs(p.length - g.length) < 3 ? this.errori(p, g) : 9;
      if (e <= (g.length >= 5 ? g.length / 4 : 0) && (!best || e < best.e)) best = { nome, e };
    }
    return best;
  },
  /* due nomi nella stessa stanza (cucina e soggiorno senza muro): tutti e due */
  insieme(parole) {
    const nn = [...new Set(parole.map(p => p.nome))], via = (a, b) => nn.includes(b) && nn.includes(a) && nn.splice(nn.indexOf(a), 1);
    via("Cucina", "Angolo cottura");
    return nn.slice(0, 2);
  },
};

/* tesseract: solo caratteri, sul telefono; i file (5,8 MB) si scaricano la prima volta e poi restano */
const Lettore = {
  _w: null,
  async avvia() {
    if (this._w) return this._w;
    await caricaScript("ocr/tesseract.min.js");
    const u = f => new URL("ocr/" + f, location.href).href;
    return (this._w = await Tesseract.createWorker("ita", 1, { workerPath: u("worker.min.js"), corePath: u("tesseract-core-lstm.wasm.js"), langPath: u("").replace(/\/$/, ""), workerBlobURL: false, cacheMethod: "none", gzip: true, errorHandler: () => {} }));
  },
  async chiudi() { const w = this._w; this._w = null; if (w) await w.terminate(); },
  _tela(W, H) { const c = document.createElement("canvas"); c.width = Math.round(W); c.height = Math.round(H); const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = "high"; return [c, x]; },
  _grigi(g, w, h) {
    const [c, cx] = this._tela(w, h), im = cx.createImageData(w, h);
    for (let i = 0, j = 0; i < w * h; i++, j += 4) { im.data[j] = im.data[j + 1] = im.data[j + 2] = Math.min(255, g[i] * 1.32); im.data[j + 3] = 255; }
    cx.putImageData(im, 0, 0); return c;
  },
  async _parole(c, modo) {
    const w = await this.avvia(); await w.setParameters({ tessedit_pageseg_mode: modo });
    const r = await w.recognize(c, {}, { blocks: true, text: false });
    return (r.data.blocks || []).flatMap(b => b.paragraphs).flatMap(p => p.lines).flatMap(l => l.words).map(p => ({ t: p.text, conf: p.confidence, b: p.bbox }));
  },
  /* le scritte trovate, ricopiate pulite una sotto l'altra e lette in una volta → [{t, conf, q}] sul foglio */
  async righe(gruppi) {
    const alto = 34, passo = 78, k = g => alto / g.alto, out = [];
    for (let i = 0; i < gruppi.length; i += 24) {
      const gg = gruppi.slice(i, i + 24), [c, x] = this._tela(Math.max(...gg.map(g => g.w * k(g))) + 60, gg.length * passo + 30);
      gg.forEach((g, j) => x.drawImage(this._grigi(g.grigi, g.w, g.h), 30, j * passo + 30, g.w * k(g), g.h * k(g)));
      for (const p of await this._parole(c, "6")) { const g = gg[Math.floor(((p.b.y0 + p.b.y1) / 2 - 8) / passo)]; if (g) out.push({ t: p.t, conf: p.conf, q: g.q }); }
    }
    return out;
  },
  /* tutto il foglio insieme: trova anche le scritte attaccate a linee e mobili */
  async foglio(f) { const c = this._grigi(f.n, f.w, f.h); return (await this._parole(c, "11")).map(p => ({ t: p.t, conf: p.conf, q: [p.b.x0, p.b.y0, p.b.x1, p.b.y1] })); },
  async zona(f, [x0, y0, x1, y1], per = 2) {
    const c = this._grigi(f.n, f.w, f.h), [d, x] = this._tela((x1 - x0) * per, (y1 - y0) * per); x.drawImage(c, x0, y0, x1 - x0, y1 - y0, 0, 0, d.width, d.height);
    return (await this._parole(d, "11")).map(p => ({ t: p.t, conf: p.conf, q: [p.b.x0 / per + x0, p.b.y0 / per + y0, p.b.x1 / per + x0, p.b.y1 / per + y0] }));
  },
};

const Riconoscimento = {
  memo: null,   // {img, a: analisi, f: px dell'app → px del foglio, parole}
  _grigi(img) {
    const f = Math.min(1, 2200 / Math.max(img.width, img.height)), w = Math.round(img.width * f), h = Math.round(img.height * f), c = document.createElement("canvas");
    c.width = w; c.height = h; const cx = c.getContext("2d", { willReadFrequently: true }); cx.fillStyle = "#fff"; cx.fillRect(0, 0, w, h); cx.drawImage(img, 0, 0, w, h);
    const d = cx.getImageData(0, 0, w, h).data, g = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = Math.min(d[j] * 0.3 + d[j + 1] * 0.6 + d[j + 2] * 0.1, 255);
    return { g, w, h, f };
  },
  /* una parola letta serve se è un nome di stanza o se è letta con sicurezza (quote, sigle) */
  _buone: pp => pp.map(p => { const n = p.conf > 25 ? NomiStanze.di(p.t) : null; return { ...p, nome: n && n.nome }; }).filter(p => p.nome || (p.conf > 70 && /[\p{L}\d]{2}/u.test(p.t))),
  async analisi(img, dillo = () => {}) {
    if (this.memo && this.memo.img === img) return this.memo;
    const respiro = () => new Promise(ok => setTimeout(ok, 30));   // lascia disegnare l'avanzamento
    dillo("Guardo la piantina…", 10); await respiro();
    const { g, w, h, f } = this._grigi(img), foglio = Riconosci.prepara(g, w, h, S_PX * f);
    let parole = [], letto = true;
    dillo("Leggo i nomi delle stanze…", 30);
    const entro = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error("tempo scaduto")), ms); })]).finally(() => clearTimeout(t)); };
    const gruppi = Riconosci.scritte(foglio), leggi = p => entro(p, 60000).then(this._buone);
    try {
      const tutte = [...await leggi(Lettore.righe(gruppi)), ...await leggi(Lettore.foglio(foglio))];
      // la stessa parola letta due volte vale una
      for (const p of tutte) if (!p.nome || !parole.some(a => a.nome && a.q[0] < p.q[2] && p.q[0] < a.q[2] && a.q[1] < p.q[3] && p.q[1] < a.q[3])) parole.push(p);
    } catch (e) { console.warn("lettura dei nomi", e); letto = false; }   // senza nomi le stanze si trovano lo stesso
    dillo("Cerco i muri…", 60); await respiro();
    const a = Riconosci.analizza(foglio, [...gruppi, ...parole.map(p => p.q)]);
    const dentro = (s, p) => Stanza.contiene({ pt: s.pt, x0: -1e9, y0: -1e9, x1: 1e9, y1: 1e9 }, (p.q[0] + p.q[2]) / 2, (p.q[1] + p.q[3]) / 2);
    for (const s of a.stanze) s.parole = parole.filter(p => p.nome && dentro(s, p));
    dillo("Do un nome alle stanze…", 85);
    for (const s of a.stanze) if (letto && !s.parole.length && !s.scale) {   // senza nome: si riguarda da vicino
      const xs = s.pt.map(q => q[0]), ys = s.pt.map(q => q[1]);
      try { s.parole = (await leggi(Lettore.zona(foglio, [Math.max(0, Math.min(...xs)), Math.max(0, Math.min(...ys)), Math.min(w, Math.max(...xs)), Math.min(h, Math.max(...ys))]))).filter(p => p.nome && dentro(s, p)); }
      catch (e) { letto = false; }
      parole.push(...s.parole);
    }
    Lettore.chiudi().catch(() => {});
    return (this.memo = { img, a, f, parole, letto });
  },
  /* vertici sul foglio → stanza nelle coordinate dell'app */
  _stanza(pt) { return Stanza.sistema({ pt: pt.map(q => this.memo.a.dietro(q).map((v, i) => +(v / this.memo.f + (i ? 0 : App.editor.fx)).toFixed(1))) }); },
  _libero(nome, st = App.st) { let n = nome, i = 2; while (st.locali.some(r => r.nome === n)) n = `${nome} ${i++}`; return n; },
  _nomi(pp) { return NomiStanze.insieme(pp).map(T).join(" - "); },
  _coperta(r, st) {   // quanto è già coperta da stanze disegnate
    let n = 0, c = 0; const p = 0.25 * S_PX;
    for (let x = r.x0 + p / 2; x < r.x1; x += p) for (let y = r.y0 + p / 2; y < r.y1; y += p) if (Stanza.contiene(r, x, y)) { n++; c += st.locali.some(l => Stanza.contiene(l, x, y)); }
    return n ? c / n : 1;
  },
  async avvia() {
    const st = App.st; if (!st || !st._img) return;
    chiudiFoglio(); attesa(true, "Guardo la piantina…", 5);
    let m;
    try { m = await this.analisi(st._img, (t, p) => attesa(true, t, p, "Resta tutto sul telefono")); }
    catch (e) { console.warn(e); attesa(false); return this.niente(); }
    attesa(false);
    if (App.st !== st) return;   // nel frattempo è stato aperto un altro progetto
    const nuove = m.a.stanze.map(s => ({ s, r: this._stanza(s.pt) })).filter(({ r }) => !Stanza.incrociata(Stanza.vertici(r)) && this._coperta(r, st) < 0.3);
    if (!nuove.length) return st.locali.length ? toast("Non trovo altre stanze: aggiungile con ▭ Stanza", 4000) : this.niente();
    // dall'alto in basso, da sinistra a destra
    nuove.sort((a, b) => Math.round((a.r.y0 - b.r.y0) / S_PX / 2) || a.r.x0 - b.r.x0);
    const messe = [];
    App.editor.cambia(() => {
      for (const { s, r } of nuove) {
        const nome = s.parole.length ? this._nomi(s.parole) : s.scale ? T("Scale") : "";
        r.nome = this._libero(nome || T("Stanza")); const c = s.scale && !s.parole.length ? "escludi" : s.parole.length && { Antibagno: "wc", Scale: "escludi" }[s.parole[0].nome]; if (c) r.classe = c;
        st.locali.push({ nome: r.nome, ...r }); messe.push({ nome: r.nome, letto: !!nome, due: NomiStanze.insieme(s.parole).length > 1 });
      }
      Logica.aggiornaLocali(st);
    });
    scegliStrumento("sel"); aggiornaBarra();
    this.riepilogo(messe);
  },
  niente() {
    foglio(`<h3>Non riconosco i muri</h3><p class="descr">Succede con foto buie, muri molto sottili o piantine piene di mobili e retini. Puoi provare con un'immagine più nitida o il PDF, oppure disegnare tu le stanze.</p>
      <div class="azioni"><button class="bottone" onclick="chiudiFoglio()">Chiudi</button><button class="bottone primario" onclick="chiudiFoglio();scegliStrumento('stanza')">Disegno io</button></div>`);
  },
  /* messe: [{nome, letto, due}] appena aggiunte: qui si cambiano i nomi e si tolgono quelle sbagliate */
  riepilogo(messe) {
    const st = App.st, vive = messe.filter(m => st.locali.some(r => r.nome === m.nome)), trova = m => st.locali.find(r => r.nome === m.nome);
    if (!vive.length) return chiudiFoglio();
    const dubbie = vive.filter(m => !m.letto).length;
    foglio(`<h3>${vive.length === 1 ? "Ho trovato 1 stanza" : `Ho trovato ${vive.length} stanze`}</h3>
      <p class="descr">Controlla che i contorni seguano i muri. ${dubbie ? "Dove il nome manca, scrivilo tu. " : ""}Per correggere una stanza chiudi e toccala: puoi spostare gli angoli, unirla o dividerla.</p>
      <div class="riquadro">${vive.map((m, i) => `<div class="voce"><div class="testo"><input type="text" class="ric-nome" data-i="${i}" data-originale list="ric-nomi" aria-label="Nome della stanza" value="${esc(m.letto ? m.nome : "")}" placeholder="${esc(m.nome)}">
        ${m.due ? "<small>Due nomi senza un muro in mezzo: se vuoi, dividila.</small>" : ""}</div>
        <span class="qta">${num(Stanza.area(trova(m)) / S_PX / S_PX, 1)} m²</span><button class="icona" data-via="${i}" aria-label="Togli la stanza">✕</button></div>`).join("")}</div>
      <datalist id="ric-nomi">${NOMI_STANZE.map(n => `<option value="${esc(T(n))}">`).join("")}</datalist>
      <div class="azioni"><button class="bottone" id="ric-manca">➕ Metti luci e prese</button><button class="bottone primario" id="ric-ok">Va bene</button></div>`, {
      modale: false, chiave: "riepilogo stanze",   // il titolo cambia con il numero di stanze
      dopo: el => {
        $("#suggerimento").textContent = ""; this._inVista();
        el.querySelectorAll(".ric-nome").forEach(x => x.onchange = () => {
          const m = vive[+x.dataset.i], n = x.value.trim(); if (!n || n === m.nome) return;
          const nuovo = this._libero(n), r = trova(m); if (!r) return;
          App.editor.cambia(() => { const old = r.nome; r.nome = nuovo; delete r.classe; st.punti.forEach(p => { if (p.locale === old) p.locale = nuovo; }); });
          m.nome = nuovo; m.letto = true; x.value = nuovo; aggiornaBarra();
        });
        el.querySelectorAll("[data-via]").forEach(b => b.onclick = () => { const m = vive[+b.dataset.via]; App.editor.cambia(() => { App.st.locali = App.st.locali.filter(r => r.nome !== m.nome); }); aggiornaBarra(); this.riepilogo(vive); });
        $("#ric-ok").onclick = () => { chiudiFoglio(); if (!(App.rec.guida)) offriGuida(); };
        $("#ric-manca").onclick = () => { chiudiFoglio(); Mancanti.mostra(); };
      } });
  },
  /* tutta la piantina nello spazio libero sopra il riepilogo */
  _inVista() {
    const ed = App.editor; ed.ridimensiona(); ed.adatta();
    const libero = Math.max(160, $("#foglio").offsetTop - ed.cv.getBoundingClientRect().top) - 12, l = Piani.vista(App.st).locali.map(r => ({ x0: r.x0 - ed.fx, x1: r.x1 - ed.fx, y0: r.y0, y1: r.y1 }));
    const x0 = Math.min(...l.map(r => r.x0)) - 40, y0 = Math.min(...l.map(r => r.y0)) - 40, x1 = Math.max(...l.map(r => r.x1)) + 40, y1 = Math.max(...l.map(r => r.y1)) + 40;
    ed.k = Math.min(ed.W / (x1 - x0), libero / (y1 - y0)); ed.ox = (ed.W - (x0 + x1) * ed.k) / 2; ed.oy = (libero - (y0 + y1) * ed.k) / 2; ed.disegna();
  },
  /* «Tocca»: un dito dentro la stanza e il contorno si trova da solo */
  async tocca(x, y) {
    const st = App.st; if (!st._img) return;
    let m = this.memo;
    if (!m || m.img !== st._img) {
      attesa(true, "Guardo la piantina…", 5);
      try { m = await this.analisi(st._img, (t, p) => attesa(true, t, p, "Resta tutto sul telefono")); } catch (e) { m = null; }
      attesa(false); if (!m || App.st !== st) return this.niente();
    }
    const fx = App.editor.fx, q = p => m.a.avanti([(p[0] - fx) * m.f, p[1] * m.f]), [X, Y] = q([x, y]);
    const v = Riconosci.daTocco(m.a, X, Y, Piani.vista(st).locali.map(r => Stanza.vertici(r).map(q))), r = v && this._stanza(v);
    if (!r || Stanza.incrociata(Stanza.vertici(r))) return toast("Qui i muri non si chiudono: disegnala con ▭ Rettangolo o ⬠ Per punti", 4500);
    const dentro = m.parole.filter(p => { const c = m.a.dietro([(p.q[0] + p.q[2]) / 2, (p.q[1] + p.q[3]) / 2]).map((z, i) => z / m.f + (i ? 0 : fx)); return p.nome && Stanza.contiene(r, ...c); });
    nomeStanza({ ...r, nome: dentro.length ? this._libero(this._nomi(dentro)) : "" });
  },
  /* stanze confinanti: a meno di 60 cm */
  vicine(r) {
    return App.st.locali.filter(l => l !== r && (Stanza.vertici(l).some(q => Stanza.distBordo(r, ...q) < 0.6 * S_PX) || Stanza.vertici(r).some(q => Stanza.distBordo(l, ...q) < 0.6 * S_PX)));
  },
  unisci(r, l) {
    const v = Riconosci.unisci(Stanza.vertici(r), Stanza.vertici(l), S_PX), n = v && Stanza.sistema({ pt: v.map(q => [...q]) });
    if (!n || Stanza.incrociata(Stanza.vertici(n))) return toast("Queste due stanze sono troppo lontane per unirle");
    App.editor.cambia(() => { const st = App.st; delete r.pt; Object.assign(r, n); st.locali = st.locali.filter(x => x !== l); st.punti.forEach(p => { if (p.locale === l.nome) p.locale = r.nome; }); Logica.aggiornaLocali(st); });
    aggiornaBarra(); App.editor.seleziona({ t: "r", id: r.nome }); toast(`${l.nome} unita a ${r.nome}`);
  },
  iniziaTaglio(r) { this.daTagliare = r.nome; scegliStrumento("taglio"); toast("Trascina il dito da un muro all'altro, dove vuoi dividere", 5000); },
  taglia(a, b) {
    const st = App.st, r = st.locali.find(x => x.nome === this.daTagliare); scegliStrumento("sel"); if (!r) return;
    const vv = Riconosci.dividi(Stanza.vertici(r), a, b, S_PX), nn = vv && vv.map(v => Stanza.sistema({ pt: v }));
    if (!nn || nn.some(n => Stanza.incrociata(Stanza.vertici(n)))) { App.editor.seleziona({ t: "r", id: r.nome }); return toast("La riga deve attraversare la stanza da un muro all'altro", 4000); }
    let nuova;
    App.editor.cambia(() => {
      // con due nomi letti («Cucina - Soggiorno») ogni parte prende il suo
      const pezzi = r.nome.split(" - "), m = this.memo && this.memo.img === st._img ? this.memo : null, vecchio = r.nome;
      const nomeDi = n => { const p = m && m.parole.find(p => p.nome && Stanza.contiene(n, ...m.a.dietro([(p.q[0] + p.q[2]) / 2, (p.q[1] + p.q[3]) / 2]).map((z, i) => z / m.f + (i ? 0 : App.editor.fx)))); return p ? T(p.nome) : ""; };
      const [x, y] = Stanza.area(nn[0]) >= Stanza.area(nn[1]) ? nn : [nn[1], nn[0]];
      delete r.pt; Object.assign(r, x); r.nome = "\u0000";
      r.nome = this._libero(pezzi.length > 1 ? nomeDi(x) || pezzi[0] : vecchio);
      nuova = { nome: this._libero(pezzi.length > 1 ? nomeDi(y) || pezzi[1] : T("Stanza")), ...y }; st.locali.push(nuova);
      st.punti.forEach(p => { if (p.locale === vecchio) p.locale = r.nome; }); Logica.aggiornaLocali(st);
    });
    aggiornaBarra(); App.editor.seleziona({ t: "r", id: nuova.nome }); toast("Stanza divisa: controlla i due nomi");
  },
};
