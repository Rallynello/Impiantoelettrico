/* Case su più piani. Tutti i piani stanno nelle stesse tabelle del progetto e nelle stesse coordinate, uno accanto
   all'altro: il foglio del piano n comincia a x = n · PASSO. Così stanze, punti e verifiche funzionano come con un piano
   solo; qui c'è quello che cambia: piano mostrato, distanze tra piani (stesse regole di py/modello.py) e pannelli.
   st.piani = [{n, nome, h, salita:{x,y}, larg, alt}] dal più basso al più alto; manca se la casa ha un piano solo.
   h = metri dal pavimento a quello del piano sopra; salita = dove passano i tubi tra i piani. Le misure del foglio 0 sono st.larg e st.alt.
   st._piano, st._img, st._imgs (piano e piantine mostrati) non si salvano: vedi Piani.puro. */
const Piani = {
  PASSO: 140 * S_PX,   // multiplo di 10 cm, così i quadretti tornano su ogni foglio; il foglio più grande è 6000 px
  MAX: 6,
  NOMI: ["Seminterrato", "Piano terra", "Primo piano", "Secondo piano", "Terzo piano", "Mansarda"],
  puro(st) { return Object.fromEntries(Object.entries(st).filter(([k]) => k[0] !== "_")); },
  lista(st) { return st.piani && st.piani.length ? st.piani : [{ n: 0, nome: "", h: 3 }]; },
  piu(st) { return !!st && this.lista(st).length > 1; },
  di(x) { return Math.floor(x / this.PASSO + 0.25); },
  off(n) { return n * this.PASSO; },
  trova(st, n) { return this.lista(st).find(p => p.n === n); },
  nome(st, n) { return (this.trova(st, n) || {}).nome || ""; },
  nomeDi(st, x) { return this.piu(st) ? this.nome(st, this.di(x)) : ""; },
  /* il piano mostrato: se non è scelto (o non c'è più) quello del quadro */
  att(st) {
    if (st._piano !== undefined && this.trova(st, st._piano)) return st._piano;
    const q = st.scatole.find(b => b.tipo === "Q"), n = q ? this.di(q.x) : 0;
    return this.trova(st, n) ? n : this.lista(st)[0].n;
  },
  foglio(st, n) { return n ? this.trova(st, n) : st; },   // l'oggetto che ha larg e alt
  quota(st, n) { let q = 0; for (const p of this.lista(st)) { if (p.n === n) return q; q += +p.h || 3; } return 0; },
  /* solo quello che sta sul piano mostrato */
  vista(st) {
    if (!this.piu(st)) return st;
    const n = this.att(st), qui = o => this.di(o.x) === n;
    return { ...st, punti: st.punti.filter(qui), scatole: st.scatole.filter(qui), locali: this.stanze(st, n), aperture: (st.aperture || []).filter(qui), sanitari: (st.sanitari || []).filter(qui) };
  },
  stanze(st, n) { return st.locali.filter(r => this.di(r.x0) === n); },
  salita(st, n) { const p = this.trova(st, n); return (p && p.salita) || { x: this.off(n) + M, y: M }; },
  /* pixel tra due punti [x, y]: su piani diversi passando dalla salita, con il dislivello */
  dist(st, a, b) {
    if (st.piani) {
      const na = this.di(a[0]), nb = this.di(b[0]);
      if (na !== nb) {
        const A = this.salita(st, na), B = this.salita(st, nb);
        return Math.abs(a[0] - A.x) + Math.abs(a[1] - A.y) + Math.abs(b[0] - B.x) + Math.abs(b[1] - B.y) + Math.abs(this.quota(st, na) - this.quota(st, nb)) * S_PX;
      }
    }
    return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);
  },
  /* vertici intermedi di una dorsale che cambia piano */
  passaggio(st, a, b) {
    const A = this.salita(st, this.di(a.x)), B = this.salita(st, this.di(b.x));
    return [...Logica.angolo(st, a, A), [A.x, A.y], [B.x, B.y], ...Logica.angolo(st, B, b)];
  },
  /* dorsali tra piani da rifare quando si sposta la salita (con i collegamenti automatici ci pensa Logica.ottimizza) */
  rifaiSalite(st) {
    if (Logica.ottimizza(st)) return;
    const box = new Map(st.scatole.map(b => [b.id, b]));
    for (const d of st.dorsali) { const a = box.get(d.da), b = box.get(d.a); if (a && b && this.di(a.x) !== this.di(b.x)) d.mid = this.passaggio(st, a, b); }
  },
  /* i pezzi di un percorso che stanno sul piano n */
  pezzi(path, n) {
    const out = []; let p = [];
    for (const q of path) { if (this.di(q[0]) === n) p.push(q); else { out.push(p); p = []; } }
    return [...out, p].filter(x => x.length > 1);
  },
  /* ---- cambio del piano mostrato ---- */
  async carica(rec, st) {
    st._imgs = {};
    if (rec.piantina) st._imgs[0] = await caricaImmagine(rec.piantina);
    for (const [n, b] of Object.entries(rec.piantine || {})) {
      if (this.trova(st, +n)) st._imgs[n] = await caricaImmagine(b); else delete rec.piantine[n];   // piano tolto: non serve più
    }
    st._piano = this.ultimo && this.ultimo.id === rec.id && this.trova(st, this.ultimo.n) ? this.ultimo.n : this.att(st);
    st._img = st._imgs[st._piano];
  },
  imposta(st, n) { st._piano = n; st._img = (st._imgs || {})[n]; this.ultimo = { id: st.id, n }; },
  vai(n, adatta = true) {
    const st = App.st, ed = App.editor;
    if (!this.trova(st, n) || n === this.att(st)) return;
    if (ed.poli) ed.poliAnnulla();
    if (ed.sel && !ed.collega) { ed.seleziona(null); chiudiFoglio(); }   // collegando un comando si può toccare una luce di un altro piano
    this.imposta(st, n);
    ed.modoStanza = st._img ? "tocca" : "rett";
    if (adatta) ed.adatta(); else ed.disegna();
    this.barra(); barraStanza();
  },
  scelte(st) { const n = this.att(st); return this.lista(st).map(p => `<button data-piano="${p.n}" class="${p.n === n ? "attivo" : ""}" aria-pressed="${p.n === n}" data-originale>${esc(p.nome)}</button>`).join(""); },
  barra() {
    const el = $("#piani"), st = App.st, on = this.piu(st);
    el.classList.toggle("nascosto", !on);
    if (!on) return;
    const t = this.scelte(st);
    if (el.dataset.t === t) return;
    el.dataset.t = t;
    el.innerHTML = `<div class="segmenti">${t}</div><button class="icona" id="pi-gestisci" aria-label="Piani della casa">⚙</button>`;
    el.querySelectorAll("[data-piano]").forEach(b => b.onclick = () => this.vai(+b.dataset.piano));
    $("#pi-gestisci").onclick = () => this.gestisci();
    const a = el.querySelector(".attivo"); if (a) a.scrollIntoView({ block: "nearest", inline: "center" });
  },
  /* ---- pannello «Piani della casa» ---- */
  libero(st, nome) { let n = nome, i = 2; while (this.lista(st).some(p => p.nome === n)) n = `${nome} ${i++}`; return n; },
  metri(v) { const x = parseFloat(String(v).replace(",", ".")); return x >= 2 && x <= 8 ? Math.round(x * 100) / 100 : null; },
  gestisci() {
    const st = App.st, ll = [...this.lista(st)].reverse(), uno = !this.piu(st);
    foglio(`<h3>🏠 Piani della casa</h3>
      <p class="descr">${uno ? "Ora la casa ha un piano solo. Aggiungi gli altri: il quadro, i circuiti e la lista della spesa restano in comune." : "Dal più alto al più basso. Quadro, circuiti e lista della spesa sono di tutta la casa."}</p>
      ${uno ? "" : ll.map((p, i) => `<div class="riquadro piano"><div class="campo"><label>Nome</label><input type="text" data-nome="${p.n}" value="${esc(p.nome)}"></div>
        ${i ? `<div class="campo"><label>Altezza fino al piano sopra (m)</label><input type="text" inputmode="decimal" data-h="${p.n}" value="${num(p.h, 2)}"></div>` : ""}
        <div class="riga-bottoni"><small class="descr">${this.stanze(st, p.n).length} stanze · ${st.punti.filter(q => this.di(q.x) === p.n).length} punti</small><button class="bottone piccolo pericolo" data-via="${p.n}">🗑 Togli</button></div></div>`).join("")}
      ${uno ? "" : `<p class="descr">Sul disegno, il cerchio con la doppia freccia è la <b>salita dei tubi</b>: trascinalo dove i tubi passano da un piano all'altro.</p>`}
      <div class="azioni">${ll.length < this.MAX ? `<button class="bottone" id="pi-nuovo">＋ Aggiungi un piano</button>` : ""}<button class="bottone primario" onclick="chiudiFoglio()">Fatto</button></div>`, {
      dopo: el => {
        el.querySelectorAll("[data-nome]").forEach(x => x.onchange = () => {
          const p = this.trova(st, +x.dataset.nome), n = x.value.trim();
          if (!n || this.lista(st).some(q => q !== p && q.nome === n)) { x.value = p.nome; return toast(n ? "C'è già un piano con questo nome" : "Scrivi il nome del piano"); }
          App.editor.cambia(() => { this.trova(st, +x.dataset.nome).nome = n; }); this.barra();
        });
        el.querySelectorAll("[data-h]").forEach(x => x.onchange = () => {
          const p = this.trova(st, +x.dataset.h), h = this.metri(x.value);
          if (!h) { x.value = num(p.h, 2); return toast("Altezza tra 2 e 8 metri"); }
          App.editor.cambia(() => { this.trova(st, +x.dataset.h).h = h; Logica.ottimizza(st); });
        });
        el.querySelectorAll("[data-via]").forEach(b => b.onclick = () => this.togli(+b.dataset.via));
        if ($("#pi-nuovo")) $("#pi-nuovo").onclick = () => this.nuovo();
      } });
  },
  nuovo() {
    const st = App.st, uno = !st.piani, s = { dove: "sopra", come: this.stanze(st, this.att(st)).length ? "copia" : "foglio" };
    const proposto = () => {   // il nome che viene dopo (o prima) nell'elenco
      const ll = this.lista(st), rif = uno ? T("Piano terra") : ll[s.dove === "sopra" ? ll.length - 1 : 0].nome;
      const i = this.NOMI.findIndex(x => T(x) === rif), n = i < 0 ? null : this.NOMI[i + (s.dove === "sopra" ? 1 : -1)];
      return this.libero(st, n ? T(n) : `${T("Piano")} ${ll.length + 1}`);
    };
    const seg = (id, val, voci) => `<div class="segmenti" id="${id}">${voci.map(([v, t]) => `<button data-v="${v}" class="${v === val ? "attivo" : ""}">${t}</button>`).join("")}</div>`;
    foglio(`<h3>Nuovo piano</h3>
      ${uno ? `<div class="campo"><label>Il piano che hai già disegnato è</label><input type="text" id="pn-base" value="${esc(T("Piano terra"))}"></div>` : ""}
      <p class="descr">Il nuovo piano sta</p>${seg("pn-dove", s.dove, [["sopra", "Sopra agli altri"], ["sotto", "Sotto agli altri"]])}
      <div class="campo"><label>Nome</label><input type="text" id="pn-nome" value="${esc(proposto())}"></div>
      <div class="campo"><label>Altezza tra i due pavimenti (m)</label><input type="text" inputmode="decimal" id="pn-h" value="${num(3, 2)}"></div>
      <p class="descr">Di solito circa 3 m: la stanza più il solaio. Serve per la lunghezza dei tubi che salgono.</p>
      <p class="descr">Da dove parto</p>${seg("pn-come", s.come, [...(this.stanze(st, this.att(st)).length ? [["copia", "Stessi muri"]] : []), ["foglio", "Foglio vuoto"], ["foto", "Foto o PDF"]])}
      <p class="descr" id="pn-come-d"></p>
      <div class="azioni"><button class="bottone" id="pn-no">Annulla</button><button class="bottone primario" id="pn-ok">Aggiungi</button></div>`, {
      dopo: el => {
        const spiega = () => { $("#pn-come-d").textContent = { copia: "Copio le stanze del piano che vedi ora, senza luci e prese: poi cambi nomi e muri.", foglio: "Un foglio a quadretti grande come il piano che vedi ora.", foto: "Scegli la foto della pianta di questo piano e indichi una misura che conosci." }[s.come]; };
        spiega();
        el.querySelectorAll("#pn-dove button, #pn-come button").forEach(b => b.onclick = () => {
          const k = b.parentElement.id === "pn-dove" ? "dove" : "come", era = proposto();
          b.parentElement.querySelectorAll("button").forEach(x => x.classList.toggle("attivo", x === b)); s[k] = b.dataset.v;
          if (k === "dove" && $("#pn-nome").value === era) $("#pn-nome").value = proposto();
          spiega();
        });
        $("#pn-no").onclick = () => chiudiFoglio();
        $("#pn-ok").onclick = () => {
          const base = uno ? $("#pn-base").value.trim() : "", nome = $("#pn-nome").value.trim(), h = this.metri($("#pn-h").value);
          if (!nome || uno && !base) return toast("Scrivi il nome del piano");
          if (nome === base || this.lista(st).some(p => p.nome === nome)) return toast("C'è già un piano con questo nome");
          if (!h) return toast("Altezza tra 2 e 8 metri");
          const dati = { ...s, base, nome, h };
          chiudiFoglio();
          if (s.come === "foto") return scegliPiantina(img => calibra(img, async pxm => { const x = await immagineInScala(img, S_PX / pxm); await this.aggiungi({ ...dati, ...x }); Riconoscimento.avvia(); }));
          this.aggiungi(dati);
        };
      } });
  },
  /* {base, nome, h, dove, come} e, da una foto, {W, H, blob} */
  async aggiungi({ base, nome, h, dove = "sopra", come = "foglio", W, H, blob }) {
    const st = App.st, ed = App.editor, da = this.att(st), img = blob && await caricaImmagine(blob);
    const usati = [...this.lista(st).map(p => p.n), ...Object.keys(st._imgs || {}).map(Number)], n = Math.max(...usati) + 1;
    const [w, a] = blob ? [W, H] : Logica.dimensioni(st);
    if (blob) { App.rec.piantine = { ...(App.rec.piantine || {}), [n]: blob }; (st._imgs ||= {})[n] = img; }
    ed.cambia(() => {
      if (!st.piani) {
        const q = st.scatole.find(b => b.tipo === "Q") || { x: M, y: M };
        st.piani = [{ n: 0, nome: base || T("Piano terra"), h: 3, salita: { x: Math.round(Math.max(M, q.x - 0.5 * S_PX)), y: q.y } }];
      }
      const vicino = st.piani[dove === "sopra" ? st.piani.length - 1 : 0], da0 = this.off(n) - this.off(vicino.n), s = this.salita(st, vicino.n);
      const p = { n, nome, h, larg: (w - 2 * M) / S_PX, alt: (a - 2 * M) / S_PX,
        salita: { x: Math.round(Math.min(s.x + da0, this.off(n) + w - M)), y: Math.round(Math.min(s.y, a - M)) } };
      if (dove === "sopra") { vicino.h = h; st.piani.push(p); } else st.piani.unshift(p);
      if (come === "copia") {
        const dx = this.off(n) - this.off(da), sposta = v => +(v + dx).toFixed(1);
        for (const r of this.stanze(st, da)) {
          const nuova = copia(r);
          nuova.nome = Riconoscimento._libero(r.nome.replace(/ \d{1,2}$/, ""), st);
          nuova.x0 = sposta(r.x0); nuova.x1 = sposta(r.x1); if (r.pt) nuova.pt = r.pt.map(([x, y]) => [sposta(x), y]);
          st.locali.push(nuova);
        }
      }
    });
    this.vai(n);
    if (blob) await salvaOra();
    toast(`${nome}: ${come === "copia" ? "controlla i nomi delle stanze, poi metti luci e prese" : "disegna le stanze, poi metti luci e prese"}`, 5000);
  },
  async togli(n) {
    const st = App.st, p = this.trova(st, n), qui = o => this.di(o.x) === n;
    if (st.scatole.some(b => (b.tipo === "Q" || b.tipo === "CM") && qui(b))) return toast("Su questo piano c'è il quadro o il centralino: toccalo sul disegno e spostalo su un altro piano, poi togli questo", 6000);
    const np = st.punti.filter(qui).length;
    if (!(await conferma("Togliere il piano?", `«${p.nome}»: spariscono le sue ${this.stanze(st, n).length} stanze e i suoi ${np} punti. Puoi annullare con ↶.`, "Togli", true))) return;
    App.editor.cambia(() => {
      for (const x of st.punti.filter(qui)) Logica.togliUtenza(st, x.id, null);
      const via = new Set(st.scatole.filter(qui).map(b => b.id)), i = st.piani.findIndex(x => x.n === n);
      for (const k of ["punti", "scatole", "aperture", "sanitari"]) if (st[k]) st[k] = st[k].filter(o => !qui(o));
      st.locali = st.locali.filter(r => this.di(r.x0) !== n);
      const su = new Map(st.dorsali.map(d => [d.a, d.da])), box = new Map(st.scatole.map(b => [b.id, b]));   // chi passava da qui si attacca alla scatola prima
      st.dorsali = st.dorsali.filter(d => !via.has(d.a)).map(d => {
        let da = d.da; while (via.has(da)) da = su.get(da);
        return da === d.da || !box.get(da) ? d : { da, a: d.a, mid: Logica.angolo(st, box.get(da), box.get(d.a)) };
      }).filter(d => box.has(d.da));
      if (i > 0 && i < st.piani.length - 1) st.piani[i - 1].h = +(st.piani[i - 1].h + st.piani[i].h).toFixed(2);   // piano in mezzo: gli altri restano alla loro altezza
      st.piani.splice(i, 1);
      this.imposta(st, this.att(st));
      Logica.ottimizza(st);
    });
    App.editor.seleziona(null); App.editor.adatta(); this.barra(); this.gestisci();
  },
  /* quadro e centralino si possono portare su un altro piano, nello stesso punto del foglio */
  sposta(b, n) {
    const st = App.st, ed = App.editor;
    ed.cambia(() => { b.x = Math.round(b.x + this.off(n) - this.off(this.di(b.x))); Logica.ottimizza(st); if (!Logica.auto(st)) for (const d of st.dorsali) if (d.da === b.id || d.a === b.id) d.mid = Logica.angolo(st, st.scatole.find(q => q.id === d.da), st.scatole.find(q => q.id === d.a)); });
    ed.seleziona({ t: "b", id: b.id });
  },
  pannelloSalita(n) {
    const st = App.st, i = st.piani.findIndex(p => p.n === n), vicini = [st.piani[i - 1], st.piani[i + 1]].filter(Boolean);
    foglio(`<h3>${this.simbolo()}Salita dei tubi <button class="icona" style="margin-left:auto" id="ps-chiudi" aria-label="Chiudi">✕</button></h3>
      <p class="descr">Da qui i tubi passano agli altri piani: un cavedio, il vano scala o una traccia nel muro. Trascina il cerchio nel punto vero, su ogni piano.</p>
      <div class="riga-bottoni">${vicini.map(p => `<button class="bottone piccolo" data-vai="${p.n}">Vedi su «${esc(p.nome)}»</button>`).join("")}<button class="bottone piccolo" id="ps-piani">🏠 Piani della casa</button></div>`, {
      modale: false,
      dopo: el => {
        requestAnimationFrame(() => { const s = App.editor.sel; if (s && s.t === "s") inquadra(s); });
        $("#ps-chiudi").onclick = () => { App.editor.seleziona(null); chiudiFoglio(); };
        el.querySelectorAll("[data-vai]").forEach(b => b.onclick = () => App.editor.seleziona({ t: "s", id: +b.dataset.vai }));
        $("#ps-piani").onclick = () => { App.editor.seleziona(null); this.gestisci(); };
      } });
  },
  simbolo() { return `<svg width="26" height="26" viewBox="-14 -14 28 28" aria-hidden="true"><circle r="12" fill="#fff" stroke="#1C1C1E" stroke-width="2.5"/><path d="M0-8 5-2H-5ZM0 8 5 2H-5Z" fill="#1C1C1E"/></svg>`; },
  disegnaSalita(ed) {
    const st = ed.st; if (!this.piu(st)) return;
    const n = this.att(st), s = this.salita(st, n), cx = ed.cx, [X, Y] = ed.w2s(s.x, s.y), r = ed.dimSimbolo(), on = ed.sel && ed.sel.t === "s";
    cx.save();
    if (on) { cx.fillStyle = "rgba(47,111,237,.22)"; cx.beginPath(); cx.arc(X, Y, r * 1.9, 0, 7); cx.fill(); }
    cx.fillStyle = "#fff"; cx.strokeStyle = on ? "#2F6FED" : "#1C1C1E"; cx.lineWidth = 2.5;
    cx.beginPath(); cx.arc(X, Y, r, 0, 7); cx.fill(); cx.stroke();
    cx.fillStyle = cx.strokeStyle;
    for (const v of [-1, 1]) { cx.beginPath(); cx.moveTo(X, Y + v * r * 0.72); cx.lineTo(X - r * 0.45, Y + v * r * 0.18); cx.lineTo(X + r * 0.45, Y + v * r * 0.18); cx.fill(); }
    cx.restore();
  },
};
