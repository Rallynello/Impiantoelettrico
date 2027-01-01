/* Garage, officine e laboratori: prese industriali CEE, motori trifase con salvamotore e verifiche dei luoghi di lavoro.
   Un motore sta su una linea trifase tutta sua: c.mot = {kw, inv}. Le prese sono punti «PD» con un frutto CEE5_… (400 V) o CEE3_… (230 V). */

/* corrente a 400 V dei motori più comuni (ABB, Quaderno tecnico 7, tabella 10, 400/415 V): la targa del motore vale di più */
const MOTORI_A = { 0.37: 1.1, 0.55: 1.5, 0.75: 1.9, 1.1: 2.8, 1.5: 3.5, 2.2: 5, 3: 6.6, 4: 8.6, 5.5: 11.5, 7.5: 15.2, 11: 22, 15: 28.5, 18.5: 36 };
/* campi di taratura dei salvamotori più venduti: cambiano poco da marca a marca */
const TARATURE = { 1.6: 1, 2.5: 1.6, 4: 2.5, 6.3: 4, 10: 6.3, 16: 10, 20: 16, 25: 20, 32: 24, 40: 32 };
const CEE_RE = /^CEE([35])_(\d+)$/;

const Officina = {
  lavoro: (st = App.st) => !!st && (st.cei || {}).uso === "lavoro",
  /* da chiamare dentro App.editor.cambia */
  imposta(uso, st = App.st) {
    const c = st.cei || (st.cei = {});
    if (uso === "lavoro") { c.uso = uso; if (st.quadro) st.quadro.parete = true; } else { delete c.uso; if (st.quadro) delete st.quadro.parete; }
  },
  info: st => (Officina.lavoro(st) ? "Garage, officina o laboratorio: non controllo le dotazioni minime delle case, ma aggiungo le verifiche dei luoghi di lavoro." : "Casa o box di casa: controllo anche prese, luci e circuiti minimi della CEI 64-8."),
  mq: st => st.locali.filter(r => !["esterno", "escludi"].includes(Dotazioni.classe(r))).reduce((s, r) => s + Dotazioni.area(r), 0),

  /* ---- motori ---- */
  taratura: A => +Object.keys(TARATURE).map(Number).sort((a, b) => a - b).find(v => v >= A) || 40,
  campo: v => `${num(TARATURE[v] || 0, 1)}–${num(v, 1)}`,
  /* assegna (o toglie) il motore a una linea trifase: corrente, protezione e cavi; il margine copre tre linee nello stesso tubo */
  motore(c, kw, inv) {
    if (!kw) { delete c.mot; return; }
    if (!c.tri) Fornitura.linea(c, true);
    c.mot = { kw: +kw, ...(inv ? { inv: true } : {}) }; c.Ib = MOTORI_A[kw];
    c.In_A = [16, 20, 25, 32, 40].find(v => v >= this.taratura(c.Ib)); c.tipo = inv ? "B" : "A";
    c.sez_r = SEZ_C.slice(1).find(s => IZ3[s] >= c.In_A) || "10"; c.sez_d = SEZ_C.slice(1).find(s => IZ3[s] * 0.7 >= c.In_A) || "10";
  },
  /* nel quadro: in fondo, un differenziale a 4 poli e sotto i salvamotori. Chi ha l'inverter ha il suo differenziale di tipo B */
  nelQuadro(q, st = App.st) {
    const tri = Fornitura.tri(st), mot = tri ? st.circuiti.filter(c => c.mot) : [], ok = x => mot.some(c => c.id === x.circ);
    q.comp = q.comp.filter(x => !(x.c === "SALVAM" && x.circ && !ok(x)) && !(x.c !== "SALVAM" && isProtQ(x) && ok(x)));
    const fine = () => { let i = q.comp.length; while (i && ["RIS", "MORS"].includes(q.comp[i - 1].c)) i--; return i; };
    for (const c of mot) {
      const x = q.comp.find(y => y.c === "SALVAM" && y.circ === c.id);
      if (x) { const d = this.sopra(q, x); if (x.In < c.Ib || TARATURE[x.In] > c.Ib) x.In = this.taratura(c.Ib); if (!d || !c.mot.inv || d.tipo === "B") continue; q.comp.splice(q.comp.indexOf(x), 1); }
      const s = Quadro.nuovo("SALVAM", { In: this.taratura(c.Ib), circ: c.id, et: c.descrizione }), d = !c.mot.inv && q.comp.find(y => y.mot && y.tipo !== "B");
      if (d) { let i = q.comp.indexOf(d) + 1; while (q.comp[i] && q.comp[i].c === "SALVAM") i++; q.comp.splice(i, 0, s); }
      else q.comp.splice(fine(), 0, Object.assign(Quadro.nuovo("DIFF4", { In: 40, tipo: c.mot.inv ? "B" : "A", et: T("Motori") }), { mot: true }), s);
    }
    q.comp = q.comp.filter((x, i) => !x.mot || (q.comp[i + 1] && q.comp[i + 1].c === "SALVAM"));
    for (const d of q.comp.filter(x => x.mot)) {   // la portata del differenziale copre i motori che ha sotto
      let A = 0; for (let i = q.comp.indexOf(d) + 1; q.comp[i] && q.comp[i].c === "SALVAM"; i++) A += +(st.circuiti.find(c => c.id === q.comp[i].circ) || {}).Ib || 0;
      d.In = Math.max(d.In, CATQ.DIFF4.In.find(v => v >= A) || 63);
    }
    return q;
  },
  sopra: (q, x) => q.comp.slice(0, q.comp.indexOf(x)).reverse().find(isDiffQ),

  /* ---- prese e motori sulla piantina: ogni apparecchio nasce con la sua linea ---- */
  LINEE: { CEE5_16: [16, "4", "4"], CEE5_32: [32, "10", "6"], CEE3_16: [16, "4", "2,5"], CEE3_32: [32, "10", "6"] },
  nuova(st, p, tipo) {
    let k = 1; while (st.circuiti.some(c => c.id === `C${String(k).padStart(2, "0")}`)) k++;
    const c = { id: `C${String(k).padStart(2, "0")}`, descrizione: p.descrizione, In_A: 16, tipo: "A", sez_d: "4", sez_r: "4", Ib: 16 }, l = this.LINEE[tipo];
    if (l) { [c.In_A, c.sez_d, c.sez_r] = l; c.Ib = l[0]; if (/^CEE5/.test(tipo)) { c.tri = true; c.mono = { In_A: l[0], Ib: l[0] }; } }
    else this.motore(c, 2.2);
    st.circuiti.push(c); p.circuito = c.id;
    if (st.quadro && (st.quadro.comp || []).length) {
      if (l) { let i = st.quadro.comp.findIndex(x => x.mot || ["MORS", "RIS"].includes(x.c)); if (i < 0) i = st.quadro.comp.length; st.quadro.comp.splice(i, 0, Quadro.nuovo(c.tri ? "RCBO4" : "RCBO", { In: c.In_A, tipo: "A", circ: c.id, et: c.descrizione })); }
      this.nelQuadro(st.quadro, st); Quadro.normalizza(st.quadro);
    }
  },
  /* chiede la trifase prima di mettere un apparecchio a 400 V */
  async pronta(o) {
    if (!o || !o.tri || Fornitura.tri()) return true;
    if (!await conferma("Serve la trifase", "Questo apparecchio funziona a 400 V, ma il progetto ha una fornitura monofase a 230 V. Passo alla trifase? Il quadro si adatta da solo.", "Passa alla trifase")) return false;
    App.editor.cambia(() => Fornitura.imposta("tri")); return true;
  },
  prese: p => (p.frutti || []).map(f => CEE_RE.exec(f.c)).filter(Boolean).map(m => ({ tre: m[1] === "5", A: +m[2] })),

  /* ---- verifiche ---- */
  verifiche(st, q, add) {
    const tri = Fornitura.tri(st), kw = +q.kw || 3, R = this.R, prot = id => q.comp.find(x => isProtQ(x) && x.circ === id);
    for (const p of st.punti) for (const pr of this.prese(p)) {
      const c = st.circuiti.find(k => k.id === p.circuito), nome = p.descrizione || p.id, x = c && prot(c.id), d = x && (ruoloQ(x) === "rcbo" ? x : this.sopra(q, x)); let male = false;
      if (!c) continue;
      const no = (reg, det, r) => { male = true; add("NO", reg, p.id, det, { ...r, punto: p.id }); };
      if (pr.tre !== !!(tri && c.tri)) no("Prese industriali: tensione giusta", `${nome}: è una presa a ${pr.tre ? "400 V (cinque fili) ma la linea è monofase" : "230 V ma la linea è trifase"}. Spostala su una linea adatta.`, R.cee);
      if (+c.In_A > pr.A) no("Prese industriali: protezione", `${nome}: la presa è da ${pr.A} A ma la linea ${c.id} è protetta a ${num(c.In_A)} A.`, R.cee);
      if (d && !salvavitaQ(d)) no("Prese industriali: salvavita da 30 mA", `${nome}: il differenziale è da 300 mA. Le prese fino a 32 A ne vogliono uno da 30 mA.`, R.cee30);
      if (!male) add("OK", "Prese industriali", p.id, `${nome}: tensione, protezione e salvavita giusti`, R.cee30);
    }
    const mot = tri ? st.circuiti.filter(c => c.mot) : [];
    for (const c of mot) {
      const x = prot(c.id), A = num(c.Ib, 1), d = x && this.sopra(q, x), n = st.punti.filter(p => p.circuito === c.id && p.tipo !== "PU").length, vai = { circuito: c.id };
      const giusto = x && x.c === "SALVAM" && x.In >= c.Ib && TARATURE[x.In] <= c.Ib;
      add(giusto ? "OK" : "NO", "Motori e salvamotori", c.id, giusto ? `${c.descrizione}: ${num(c.mot.kw, 2)} kW, circa ${A} A. Salvamotore ${this.campo(x.In)} A, da tarare sulla corrente di targa.`
        : `${c.descrizione}: assorbe circa ${A} A e serve un salvamotore da ${this.campo(this.taratura(c.Ib))} A.`, { ...R.mot, quadro: !giusto });
      if (c.mot.inv) add(d && d.tipo === "B" ? "OK" : "NO", "Motore con inverter: differenziale di tipo B", c.id, d && d.tipo === "B" ? "C'è un differenziale di tipo B" : "Un inverter trifase può dare correnti di guasto continue, che i tipi A e F possono non vedere.", { ...R.inv, quadro: !(d && d.tipo === "B") });
      if (n > 1) add("ATTENZIONE", "Una linea per ogni motore", c.id, `Su ${c.id} ci sono ${n} punti: il salvamotore va tarato su un motore solo.`, { ...R.mot, ...vai });
    }
    if (mot.length) {
      add("VERIFICA", "Macchine: ripartenza e arresto di emergenza", "Motori", "Dopo un'interruzione di corrente la macchina non deve ripartire da sola. Il salvamotore da solo non basta: serve un contattore con marcia e arresto, già presente su molte macchine.", { ...R.riavvio, conferma: "riavvio " + mot.length });
      add("VERIFICA", "Motori: mancanza di una fase", "Motori", "Se manca una fase il motore può bruciarsi. Controlla sulla scheda che il salvamotore intervenga anche in questo caso, oppure aggiungi il relè di controllo fasi.", { ...R.fase, conferma: "fase " + mot.length });
    }
    if (tri) {
      const In = this.linea(q), sez = st.mont_sez || "10", iz = IZ_MONT3[sez];
      add(In <= iz ? "OK" : "NO", "Cavo dal contatore al quadro", "Montante", In <= iz ? `${sez} mm² porta ${iz} A, la linea è da ${In} A.` : `${sez} mm² porta ${iz} A, ma la linea è da ${In} A: serve da ${this.sezMont(In)} mm².`, { ...R.mont, dati: In > iz });
    }
    if (!this.lavoro(st)) return;
    const mq = this.mq(st), serve = kw > 6 || mq > 200;
    add(serve ? "ATTENZIONE" : "OK", "Progetto di un professionista", "Luogo di lavoro", serve ? `${kw > 6 ? `Con ${num(kw)} kW` : `Con ${num(mq)} m²`} il progetto deve essere firmato da un professionista iscritto all'albo.` : "Fino a 6 kW e 200 m² può farlo il responsabile tecnico dell'impresa.", R.dm);
    add("VERIFICA", "Denuncia dell'impianto di terra", "Luogo di lavoro", "Se ci lavorano dipendenti, entro 30 giorni dall'avvio va inviata la dichiarazione di conformità, poi l'impianto va verificato ogni 5 anni (ogni 2 se c'è più rischio d'incendio).", { ...R.terra, conferma: "dpr462" });
    add("VERIFICA", "Rischio d'incendio", "Luogo di lavoro", "Con molto legno, vernici, carta o altro materiale che brucia (carico d'incendio oltre 450 MJ/m²) valgono regole più severe, che l'app non controlla.", { ...R.fuoco, conferma: "fuoco" });
    add("VERIFICA", "Norma del quadro", "Quadro", "Chiedi a chi monta il quadro con quale norma lo dichiara: la CEI 23-51 vale per uso domestico e similare fino a 125 A, negli altri casi serve la CEI EN 61439.", { ...R.quadro, conferma: "norma quadro" });
  },
  /* corrente per cui va scelta la linea dal contatore */
  linea(q) { const g = q.comp.find(x => baseQ(x) === "GEN"), k = KW_IN3[q.kw] || 16; return g && g.In ? g.In : k; },
  sezMont: In => Object.keys(IZ_MONT3).sort((a, b) => a - b).find(s => IZ_MONT3[s] >= In) || "35",
  R: {
    cee: { art: "433 e CEI EN 60309", fonte: ["sovr", "p7"], cosa: "Una presa industriale è fatta per una tensione e una corrente precise: rossa a cinque poli per 400 V, blu a tre poli per 230 V.", come: "Dai a ogni presa la sua linea, con una protezione non più grande della presa." },
    cee30: { art: "411.3.3", fonte: ["p4"], cosa: "Le prese di uso generale fino a 32 A devono avere un differenziale da 30 mA, anche quelle industriali.", come: "Nel quadro scegli 30 mA sul differenziale di quella linea." },
    mot: { art: "433", fonte: ["sovr", "abb7"], cosa: "Un motore bloccato o sforzato assorbe molto più del normale e si brucia. Il salvamotore si regola sulla corrente scritta sulla targa. All'avviamento il motore può chiedere circa 7 volte la sua corrente: un magnetotermico normale può scattare per sbaglio.", come: "Apri il quadro e metti il salvamotore con il campo giusto, poi regolalo sulla targa." },
    inv: { art: "", fonte: ["tipoB"], cosa: "L'inverter trasforma la corrente in continua: in caso di guasto un differenziale normale può restare bloccato.", come: "Usa un differenziale di tipo B solo per quel motore, oppure quello indicato dal costruttore dell'inverter." },
    riavvio: { art: "D.Lgs. 81/08, allegato V, punti 2.2 e 2.4", fonte: ["d81"], cosa: "Una macchina si rimette in moto solo con un comando voluto, qualunque sia il motivo dell'arresto. Dove serve ci vuole anche l'arresto di emergenza.", come: "Guarda il manuale della macchina. Se manca, aggiungi un contattore con pulsanti di marcia e arresto." },
    fase: { art: "CEI 0-21, 5.2.3", fonte: ["cc"], cosa: "La protezione degli apparecchi trifase quando manca una fase è a carico di chi usa l'impianto.", come: "Nel quadro trovi «Relè mancanza e sequenza fasi»." },
    mont: { art: "433.2", fonte: ["portate", "sovr"], cosa: "Il cavo dal contatore deve portare tutta la corrente della fornitura. Conto un cavo a cinque fili isolato in gomma, in tubo.", come: "Scegli una sezione più grande." },
    dm: { art: "DM 37/08, art. 5", fonte: ["dm37"], cosa: "Nei luoghi di lavoro il progetto di un professionista serve oltre 6 kW o oltre 200 m², e sempre se c'è più rischio d'incendio o di esplosione.", come: "Contatta un perito o un ingegnere." },
    terra: { art: "DPR 462/01, art. 2 e 4", fonte: ["d462"], cosa: "Dove ci sono lavoratori l'impianto di terra va denunciato e fatto controllare da un ente abilitato.", come: "Chiedi all'installatore la dichiarazione di conformità e al tuo consulente della sicurezza come inviarla." },
    fuoco: { art: "751", fonte: ["marci"], cosa: "Questi locali si chiamano ambienti a maggior rischio in caso di incendio: cambiano cavi, apparecchi e protezioni.", come: "Fai valutare il rischio da un professionista. Se è alto, segnalo in «Dati per la verifica»." },
    quadro: { art: "CEI 23-51 e CEI EN 61439", fonte: ["q2351"], cosa: "Chi assembla il quadro deve provarlo e dichiararlo secondo la norma adatta." },
  },
};
