/* Editor della piantina per telefono: stanze, punti, scatole e collegamenti comando → luce.
   Coordinate = pixel della piantina a 73,8 px/m (come il programma per PC: i progetti si scambiano). */
const S_PX = 73.8;
const M = 40;   // margine del foglio a quadretti (come piantina_bianca del programma per PC)

// tipo: [nome, simbolo, colore, sigla sul disegno, quota m]
const TIPI = {
  L: ["Luce a soffitto", "💡", "#FFD60A", "", 2.7],
  P: ["Presa", "🔌", "#FFB347", "", 0.3],
  PU: ["Interruttore", "⏻", "#FFFFFF", "", 1.1],
  T: ["Tapparella", "⇅", "#8E8E93", "T", 2.8],
  PD: ["Presa dedicata", "⚡", "#FF9F43", "D", 0.3],
  IND: ["Piano induzione", "🍳", "#B35AD9", "IND", 0.9],
  AC: ["Climatizzatore", "❄️", "#FF9F43", "AC", 2.4],
  CAL: ["Caldaia / pompa di calore", "🔥", "#FF9F43", "CA", 1.5],
  FAN: ["Aspiratore bagno", "🌀", "#AADCFF", "V", 2.4],
  EM: ["Luce di emergenza", "🚨", "#2E9E57", "E", 2.4],
  LC: ["Presa comandata (lampada)", "🛋️", "#FFF096", "c", 0.6],
  LED: ["Striscia LED (alimentatore)", "✨", "#FFD60A", "LED", 2.8],
  AUX: ["Alimentazione fissa", "🔋", "#FF9F43", "A", 1.0],
  PRS: ["Sensore di presenza", "👁️", "#E678E6", "PS", 2.7],
  MM: ["Presa TV + rete", "📺", "#2F6FED", "TV", 0.3],
  LAN: ["Presa di rete", "🌐", "#00A0DC", "R", 0.3],
  AP: ["Access point Wi-Fi", "📶", "#00A0DC", "AP", 2.6],
  VCI: ["Videocitofono", "🔔", "#00A0DC", "VC", 1.5],
  CAMP: ["Campanello esterno", "🛎️", "#00A0DC", "CP", 1.4],
  CAM: ["Telecamera", "📷", "#00A0DC", "C", 2.6],
  TZ: ["Termostato", "🌡️", "#00968C", "TH", 1.5],
  SPK: ["Cassa audio", "🔊", "#5A5A5A", "♪", 2.7],
  PIR: ["Sensore allarme", "🛡️", "#C8008C", "R", 2.4],
  ALC: ["Contatto porta/finestra", "🚪", "#C8008C", "k", 2.2],
  TAS: ["Tastiera allarme", "🔢", "#C8008C", "TS", 1.4],
  SIR: ["Sirena allarme", "📢", "#C8008C", "S", 2.6],
  TIR: ["Tirante allarme bagno", "🆘", "#FF5050", "!", 2.2],
  PRJ: ["Proiettore", "📽️", "#2F6FED", "PJ", 2.7],
};
const SEGNALI = ["CAMP", "MM", "CAM", "AP", "LAN", "VCI", "ALC", "PIR", "TAS", "SIR", "TZ", "SPK", "PRJ", "TVP1"];
const CARICHI_LUCE = ["L", "LED", "FAN", "LC"];
const BOX = { SD: ["Scatola di derivazione", "#D93A3A"], SS: ["Scatola segnali", "#2F6FED"], Q: ["Quadro", "#F2A516"],
  CM: ["Centralino rete/TV", "#2F6FED"], AZ: ["Centrale clima", "#00968C"], M: ["Montante", "#000"] };
const CMD = { CMD_L: ["L", 1], PLS_L: ["L", 1], PLS_L2: ["L", 2], CMD_T: ["T", 1], PLS_T: ["T", 1] };
const FRUTTO_DEF = { EM: "EMERG", TZ: "TERMOST", LAN: "RJ45", CAMP: "SUON", PD: "SCHUKO", LC: "SCHUKO", IND: "USCITA",
  AC: "USCITA", CAL: "USCITA", AUX: "USCITA", PRJ: "USCITA" };
// frutti che l'utente può mettere nelle scatole (stessi codici del catalogo del programma per PC): nome, moduli, gruppo
const CAT_FR = {
  SCHUKO: ["Presa Schuko / bipasso 16A", 2, "Prese"], SCHUKO_USB: ["Presa Schuko + USB-C", 2, "Prese"],
  BIPASSO: ["Presa bipasso 10/16A", 1, "Prese"], P10: ["Presa 10A (P11)", 1, "Prese"], P16: ["Presa 16A (P17)", 1, "Prese"],
  USB: ["Caricatore USB A+C", 1, "Prese"], USB_C: ["Caricatore USB-C veloce", 1, "Prese"],
  RJ45: ["Presa di rete RJ45", 1, "Rete, TV e telefono"], RJ11: ["Presa telefono RJ11", 1, "Rete, TV e telefono"],
  TV: ["Presa TV", 1, "Rete, TV e telefono"], TV_SAT: ["Presa TV + SAT", 1, "Rete, TV e telefono"], HDMI: ["Presa HDMI", 1, "Rete, TV e telefono"],
  INT2P: ["Interruttore bipolare 16A", 1, "Comandi e protezioni"], INT_SPIA: ["Interruttore bipolare con spia (boiler, forno)", 1, "Comandi e protezioni"],
  MT_FRUTTO: ["Magnetotermico da frutto", 2, "Comandi e protezioni"],
  CEE5_16: ["Presa industriale 400 V 16 A (3P+N+T)", 3, "Prese industriali"], CEE5_32: ["Presa industriale 400 V 32 A (3P+N+T)", 3, "Prese industriali"],
  CEE3_16: ["Presa industriale 230 V 16 A (2P+T)", 3, "Prese industriali"], CEE3_32: ["Presa industriale 230 V 32 A (2P+T)", 3, "Prese industriali"],
  USCITA: ["Uscita cavo (apparecchio fisso)", 1, "Altro"], SUON: ["Pulsante campanello", 1, "Altro"], RONZ: ["Ronzatore / suoneria", 1, "Altro"],
  EMERG: ["Lampada di emergenza estraibile", 3, "Altro"], LUCE_NOTTE: ["Luce notturna LED", 1, "Altro"],
  TERMOST_G: ["Termostato / cronotermostato", 3, "Altro"], TERMOST: ["Termostato Airzone", 0, "Altro"],
  RIVEL_GAS: ["Rivelatore gas / CO", 3, "Altro"], COPRI: ["Copriforo", 1, "Altro"],
};
const CONT_SCELTE = [["503", "503 · 3 moduli"], ["504", "504 · 4 moduli"], ["506", "506 · 6 moduli"], ["507", "507 · 7 moduli"],
  ["IP55", "Stagna IP55 (esterno, bagno)"], ["CEE", "Presa industriale da parete"], ["PAV", "Torretta a pavimento"], ["503N", "503 senza placca"], ["TONDA", "Tonda (uscita cavo)"]];
function contenitoreModuli(frutti) {
  const m = (frutti || []).reduce((s, f) => s + ((CAT_FR[f.c] || [0, 1])[1]), 0);
  return m <= 3 ? "503" : m === 4 ? "504" : m <= 6 ? "506" : "507";
}

function categoria(t) {
  if (SEGNALI.includes(t)) return "S";
  if (t === "IND") return "E6";
  if (["P", "PD", "AC", "CAL"].includes(t)) return "E25";
  return "E15";
}
function contenitoreDef(t, z) {
  if (["L", "LED", "PRS"].includes(t)) return z < 2.3 ? "APPL" : "SOFF";
  if (["TZ", "VCI", "TAS"].includes(t)) return "503N";
  if (t === "CAMP") return "IP55";
  if (t === "T") return "CASS";
  if (["P", "PD", "LC", "IND", "AC", "CAL", "AUX", "PRJ", "EM", "LAN", "MM", "PU"].includes(t)) return "503";
  return "TONDA";
}
const copia = o => JSON.parse(JSON.stringify(o));
const quadretto = v => +(M + Math.round((v - M) / (S_PX / 10)) * (S_PX / 10)).toFixed(1);   // 10 cm, allineato alle righe del foglio

/* stanze: rettangolo {x0,y0,x1,y1} oppure, se non è rettangolare, anche pt = vertici [[x,y],…] (x0..y1 = il loro
   ingombro, così il programma per PC e i progetti vecchi continuano a funzionare). Stesse regole di modello.py. */
const Stanza = {
  vertici(r) { return r.pt && r.pt.length >= 3 ? r.pt : [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]]; },
  segmento(q, a, b) {   // [distanza, punto più vicino, t]
    const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    const t = L2 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2)) : 0;
    const c = [a[0] + t * dx, a[1] + t * dy];
    return [Math.hypot(q[0] - c[0], q[1] - c[1]), c, t];
  },
  distBordo(r, x, y) { const v = Stanza.vertici(r); return Math.min(...v.map((a, i) => Stanza.segmento([x, y], a, v[(i + 1) % v.length])[0])); },
  contiene(r, x, y, tol = 0) {
    if (x < Math.min(r.x0, r.x1) - tol || x > Math.max(r.x0, r.x1) + tol || y < Math.min(r.y0, r.y1) - tol || y > Math.max(r.y0, r.y1) + tol) return false;
    if (!r.pt || r.pt.length < 3) return true;
    if (Stanza.distBordo(r, x, y) <= Math.max(0.5, tol)) return true;
    let dentro = false;
    const v = r.pt;
    for (let i = 0; i < v.length; i++) {
      const [xa, ya] = v[i], [xb, yb] = v[(i + 1) % v.length];
      if ((ya > y) !== (yb > y) && x < xa + (y - ya) * (xb - xa) / (yb - ya)) dentro = !dentro;
    }
    return dentro;
  },
  areaSegno(v) { let a = 0; for (let i = 0; i < v.length; i++) { const [xa, ya] = v[i], [xb, yb] = v[(i + 1) % v.length]; a += xa * yb - xb * ya; } return a / 2; },
  area(r) { return Math.abs(Stanza.areaSegno(Stanza.vertici(r))); },
  rientra(pt, k) {   // vertici spostati di k px verso l'interno
    let v = pt.map(q => [+q[0], +q[1]]);
    if (Stanza.areaSegno(v) < 0) v = v.reverse();
    const n = v.length, lati = v.map((a, i) => {
      const b = v[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
      return [[a[0] - dy * k, a[1] + dx * k], [dx, dy]];
    });
    return lati.map((l2, j) => {
      const [p1, d1] = lati[(j - 1 + n) % n], [p2, d2] = l2, cr = d1[0] * d2[1] - d1[1] * d2[0];
      if (Math.abs(cr) < 1e-9) return p2;
      const t = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / cr;
      return [p1[0] + t * d1[0], p1[1] + t * d1[1]];
    });
  },
  centro(r) {
    if (!r.pt || r.pt.length < 3) return [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];
    const v = r.pt, a = Stanza.areaSegno(v);
    if (Math.abs(a) < 1e-9) return [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];
    let cx = 0, cy = 0;
    for (let i = 0; i < v.length; i++) { const [xa, ya] = v[i], [xb, yb] = v[(i + 1) % v.length], f = xa * yb - xb * ya; cx += (xa + xb) * f; cy += (ya + yb) * f; }
    cx /= 6 * a; cy /= 6 * a;
    if (Stanza.contiene(r, cx, cy)) return [cx, cy];
    const q = Stanza.rientra(v, 0.5 * Math.sqrt(Math.abs(a)) / 2);
    const cand = q.map((c, i) => [(c[0] + q[(i + 1) % q.length][0]) / 2, (c[1] + q[(i + 1) % q.length][1]) / 2]).filter(c => Stanza.contiene(r, c[0], c[1]));
    return (cand.length ? cand : [v[0]]).reduce((b, c) => (Math.hypot(c[0] - cx, c[1] - cy) < Math.hypot(b[0] - cx, b[1] - cy) ? c : b));
  },
  /* ingombro dai vertici; via doppioni e vertici in linea; un rettangolo dritto torna rettangolo semplice */
  sistema(r) {
    if (!r.pt) return r;
    let v = r.pt.map(q => [+(+q[0]).toFixed(1), +(+q[1]).toFixed(1)]);
    let cambiato = true;
    while (cambiato && v.length > 3) {
      cambiato = false;
      for (let i = 0; i < v.length && v.length > 3; i++) {
        const a = v[(i - 1 + v.length) % v.length], b = v[i], c = v[(i + 1) % v.length];
        const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
        if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 3 || Math.abs(cr) < 0.02 * Math.hypot(c[0] - a[0], c[1] - a[1]) ** 2 / 4) { v.splice(i, 1); cambiato = true; break; }
      }
    }
    const xs = v.map(q => q[0]), ys = v.map(q => q[1]);
    Object.assign(r, { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) });
    const dritto = v.length === 4 && v.every((q, i) => { const b = v[(i + 1) % 4]; return (q[0] === b[0]) !== (q[1] === b[1]); }) &&
      v.every(q => (q[0] === r.x0 || q[0] === r.x1) && (q[1] === r.y0 || q[1] === r.y1));
    if (dritto) delete r.pt; else r.pt = v;
    return r;
  },
  incrociata(v) {   // lati che si tagliano (forma non valida)
    const n = v.length, x = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      const a = v[i], b = v[(i + 1) % n], c = v[j], d = v[(j + 1) % n];
      if (x(a, b, c) * x(a, b, d) < 0 && x(c, d, a) * x(c, d, b) < 0) return true;
    }
    return false;
  },
};

/* percorso del tubo scatola -> punto, uguale al motore (modello.percorso_collegamento): «breve» = L più corta,
   «muri» = lungo i muri della stanza del punto (a ~25 cm), «centro» = passando dal centro della stanza */
function percorsoCollegamento(o, d, r, modo = "breve", rientro = 18) {
  const L = (a, b) => [a, [b[0], a[1]], b];
  const pulisci = path => {
    const out = [];
    for (const q of path) {
      const b = out[out.length - 1], a = out[out.length - 2];
      if (b && Math.abs(q[0] - b[0]) + Math.abs(q[1] - b[1]) < 0.5) continue;
      if (a && ((a[0] === b[0] && b[0] === q[0] && (b[1] - a[1]) * (q[1] - b[1]) > 0) ||
                (a[1] === b[1] && b[1] === q[1] && (b[0] - a[0]) * (q[0] - b[0]) > 0))) { out[out.length - 1] = q; continue; }
      out.push(q);
    }
    return out.length >= 2 ? out : [path[0], path[path.length - 1]];
  };
  if (!r || !["muri", "centro"].includes(modo)) return Math.abs(o[0] - d[0]) > 3 ? L(o, d) : [o, d];
  if (r.pt && r.pt.length >= 3) {
    if (modo === "centro") { const c = Stanza.centro(r); return pulisci([...L(o, c), ...L(c, d).slice(1)]); }
    const v = r.pt, n = v.length;
    const corto = Math.min(...v.map((a, i) => Math.hypot(v[(i + 1) % n][0] - a[0], v[(i + 1) % n][1] - a[1])));
    const q = Stanza.rientra(v, Math.max(0, Math.min(rientro, corto / 4)));
    const lun = q.map((a, i) => Math.hypot(q[(i + 1) % n][0] - a[0], q[(i + 1) % n][1] - a[1]));
    const cum = lun.map((_, i) => lun.slice(0, i).reduce((s, x) => s + x, 0)), per = lun.reduce((s, x) => s + x, 0);
    if (per <= 0) return Math.abs(o[0] - d[0]) > 3 ? L(o, d) : [o, d];
    const proietta = p => {
      let best = null;
      q.forEach((a, i) => { const s = Stanza.segmento(p, a, q[(i + 1) % n]); if (!best || s[0] < best[0]) best = [...s, i]; });
      return [best[1], cum[best[3]] + best[2] * lun[best[3]]];
    };
    const mod = x => ((x % per) + per) % per;
    const [pa, sa] = proietta(o), [pb, sb] = proietta(d), avanti = mod(sb - sa);
    const giro = (avanti <= per - avanti
      ? cum.map((s, i) => [mod(s - sa), q[i]]).filter(([t]) => t > 0 && t < avanti)
      : cum.map((s, i) => [mod(sa - s), q[i]]).filter(([t]) => t > 0 && t < per - avanti)).sort((a, b) => a[0] - b[0]);
    return pulisci([...L(o, pa), ...giro.map(g => g[1]), ...L(pb, d)]);
  }
  const x0 = Math.min(r.x0, r.x1), x1 = Math.max(r.x0, r.x1), y0 = Math.min(r.y0, r.y1), y1 = Math.max(r.y0, r.y1);
  if (modo === "centro") { const c = [(x0 + x1) / 2, (y0 + y1) / 2]; return pulisci([...L(o, c), ...L(c, d).slice(1)]); }
  const k = Math.max(0, Math.min(rientro, (x1 - x0) / 4, (y1 - y0) / 4));
  const X0 = x0 + k, Y0 = y0 + k, X1 = x1 - k, Y1 = y1 - k, w = X1 - X0, h = Y1 - Y0, per = 2 * (w + h);
  if (per <= 0) return Math.abs(o[0] - d[0]) > 3 ? L(o, d) : [o, d];
  const proietta = q => {
    let cx = Math.min(Math.max(q[0], X0), X1), cy = Math.min(Math.max(q[1], Y0), Y1);
    if (X0 < cx && cx < X1 && Y0 < cy && cy < Y1) {
      const lati = [[cy - Y0, 0], [X1 - cx, 1], [Y1 - cy, 2], [cx - X0, 3]].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      [cx, cy] = [[cx, Y0], [X1, cy], [cx, Y1], [X0, cy]][lati[0][1]];
    }
    const s = cy === Y0 ? cx - X0 : cx === X1 ? w + (cy - Y0) : cy === Y1 ? w + h + (X1 - cx) : 2 * w + h + (Y1 - cy);
    return [[cx, cy], s];
  };
  const mod = v => ((v % per) + per) % per;
  const [pa, sa] = proietta(o), [pb, sb] = proietta(d), avanti = mod(sb - sa);
  const angoli = [[0, [X0, Y0]], [w, [X1, Y0]], [w + h, [X1, Y1]], [2 * w + h, [X0, Y1]]];
  const giro = (avanti <= per - avanti
    ? angoli.map(([s, q]) => [mod(s - sa), q]).filter(([t]) => t > 0 && t < avanti)
    : angoli.map(([s, q]) => [mod(sa - s), q]).filter(([t]) => t > 0 && t < per - avanti)).sort((a, b) => a[0] - b[0]);
  return pulisci([...L(o, pa), ...giro.map(g => g[1]), ...L(pb, d)]);
}

/* ---------------- logica del progetto (indipendente dal disegno) ---------------- */
const Logica = {
  locale(st, x, y) {
    const r = st.locali.find(r => Stanza.contiene(r, x, y));
    if (r) return r.nome;
    let best = null, d = 1e18;
    for (const p of st.punti) { if (Piani.di(p.x) !== Piani.di(x)) continue; const dd = (p.x - x) ** 2 + (p.y - y) ** 2; if (dd < d) { d = dd; best = p; } }
    return best ? best.locale : T("Esterno");
  },
  nuovoId(st, tipo, locale) {
    const lettere = (locale || "X").replace(/[^A-Za-zÀ-ú]/g, "").slice(0, 2).toUpperCase() || "X";
    const cifre = ((locale || "").match(/\d+/) || [""])[0];
    const cod = lettere + cifre;
    const usati = new Set([...st.punti.map(p => p.id), ...st.scatole.map(b => b.id)]);
    let n = 1;
    while (usati.has(`${tipo}-${cod}${n}`)) n++;
    return `${tipo}-${cod}${n}`;
  },
  canali(p) {
    const out = [];
    (p.frutti || []).forEach((f, i) => {
      const c = CMD[f.c];
      if (!c) return;
      const [kind, nch] = c;
      let u = f.u || [];
      u = u.every(x => typeof x === "string") ? [u] : u.map(x => [...x]);
      while (u.length < nch) u.push([]);
      u.slice(0, nch).forEach((x, ch) => out.push({ i, ch, kind, ut: x }));
    });
    return out;
  },
  setUtenze(p, i, ch, ut) {
    const f = p.frutti[i];
    const [, nch] = CMD[f.c] || ["L", 1];
    if (nch === 1) { f.u = [...ut]; return; }
    const u = Logica.canali(p).filter(c => c.i === i).map(c => [...c.ut]);
    u[ch] = [...ut];
    f.u = u;
  },
  comandiDi(st, uid) {
    const out = [];
    for (const p of st.punti) if (p.tipo === "PU") for (const c of Logica.canali(p)) if (c.ut.includes(uid)) out.push({ pu: p.id, ...c });
    return out;
  },
  extra(p) {
    if (p.tipo === "PU") {
      const c = Logica.canali(p);
      return [c.filter(x => x.kind === "L").length || 0, c.filter(x => x.kind === "T").length];
    }
    if (p.tipo === "P") return [Math.max(1, (p.frutti || []).filter(f => (CAT_FR[f.c] || [])[2] === "Prese").length || 1), (Array.isArray(p.extra) && p.extra[1]) || ["drop"]];
    if (p.tipo === "MM") return [1, 1];
    return CARICHI_LUCE.includes(p.tipo) && p.extra === "par" ? "par" : null;
  },
  contenitorePresa(n) { return n <= 1 ? "503" : n === 2 ? "504" : n === 3 ? "506" : "507"; },
  contenitoreComandi(n) { return n <= 3 ? "503" : n === 4 ? "504" : n <= 6 ? "506" : "507"; },
  /* nome del dispositivo che il calcolo sceglierà (impianto tradizionale) */
  dispositivo(st, pu, i, ch) {
    const p = st.punti.find(q => q.id === pu);
    const me = p && Logica.canali(p).find(c => c.i === i && c.ch === ch);
    if (!me || !me.ut.length) return "da collegare";
    let n = 0;
    for (const q of st.punti) if (q.tipo === "PU") for (const c of Logica.canali(q)) if (c.kind === me.kind && c.ut.some(u => me.ut.includes(u))) n++;
    if (st.sistema === "stella") return me.kind === "T" ? "doppio pulsante su/giù (al quadro)" : "pulsante (al quadro)";
    if (me.kind === "T") return n === 1 && me.ut.length === 1 ? "commutatore" : "pulsante + centralina";
    if (n === 1) return "interruttore";
    if (n === 2) return "deviatore";
    return st.comandi_multipli === "invertitori" ? `invertitore (${n} punti)` : `pulsante + relè (${n} punti)`;
  },
  togliUtenza(st, vecchio, nuovo) {
    for (const p of st.punti) for (const f of p.frutti || []) {
      if (!f.u || !f.u.length) continue;
      const fix = arr => arr.filter(x => x !== vecchio || nuovo).map(x => (x === vecchio ? nuovo : x));
      f.u = f.u.every(x => typeof x === "string") ? fix(f.u) : f.u.map(fix);
    }
  },
  nuovoPunto(st, tipo, x, y, opz = {}) {
    const locale = Logica.locale(st, x, y);
    const z = opz.z ?? TIPI[tipo][4];
    const p = { id: Logica.nuovoId(st, tipo, locale), locale, tipo, x: Math.round(x), y: Math.round(y), z, box: "", circuito: "",
      descrizione: opz.descrizione ? T(opz.descrizione) : `${T(TIPI[tipo][0])} ${locale.toLowerCase()}`, extra: null,
      contenitore: contenitoreDef(tipo, z), frutti: [] };
    if (tipo === "P") { const n = opz.n || 2; p.frutti = Array.from({ length: n }, () => ({ c: "SCHUKO", f: "" })); p.contenitore = Logica.contenitorePresa(n); }
    else if (tipo === "PU") p.frutti = [{ c: opz.tapparella ? "CMD_T" : "CMD_L", f: opz.tapparella ? "tapparella" : "luce" }];
    else if (tipo === "MM") p.frutti = [{ c: "TV", f: "" }, { c: "RJ45", f: "" }];
    else if (FRUTTO_DEF[tipo]) p.frutti = [{ c: FRUTTO_DEF[tipo], f: "" }];
    if (opz.frutti) { p.frutti = opz.frutti.map(c => ({ c, f: "" })); p.contenitore = contenitoreModuli(p.frutti); }
    if (opz.cont) { p.contenitore = opz.cont; p.cont_fisso = true; }
    if (opz.applique) p.contenitore = "APPL";
    p.extra = Logica.extra(p);
    if (categoria(tipo) === "S") p.circuito = "-";
    st.punti.push(p);
    return p;
  },
  aggiornaLocali(st) {
    for (const p of st.punti) {
      const r = st.locali.find(r => Stanza.contiene(r, p.x, p.y));
      if (r && r.nome !== p.locale) { p.locale = r.nome; p.box = ""; }
    }
  },
  /* ---- collegamenti automatici: scatola di ogni punto e dorsali (come box_auto del programma per PC) ---- */
  auto(st) { return st.collegamenti_auto !== false; },
  dentro(st, nome, x, y) {
    const r = st.locali.find(r => r.nome === nome);
    return !!r && Stanza.contiene(r, x, y, 20);
  },
  /* il termostato a bus va alla centrale AZ, se il progetto ne ha una; altrimenti è un segnale come gli altri */
  famiglia(tipo, st) { return tipo === "TZ" && st.scatole.some(b => b.tipo === "AZ") ? ["AZ"] : categoria(tipo) === "S" ? ["SS", "CM"] : ["SD", "Q"]; },
  boxMigliore(st, p) {
    const fam = Logica.famiglia(p.tipo, st), cand = st.scatole.filter(b => fam.includes(b.tipo) && Piani.di(b.x) === Piani.di(p.x));   // mai un punto su una scatola di un altro piano
    if (!cand.length) return "";
    // conta la strada del tubo; passare in un'altra stanza (un muro da forare) vale come 1,2 m in più, arrivare
    // direttamente al quadro da un'altra stanza 3 m: così conviene solo quando il tubo si accorcia davvero
    const costo = b => Math.abs(b.x - p.x) + Math.abs(b.y - p.y) +
      (Logica.dentro(st, p.locale, b.x, b.y) ? 0 : (["Q", "CM"].includes(b.tipo) ? 3 : 1.2) * S_PX);
    return cand.reduce((a, b) => (costo(b) < costo(a) ? b : a)).id;
  },
  clona(st) { return copia(Piani.puro(st)); },
  /* stima in pianta (senza salite e scorte) dei metri di tubo e di filo: serve a confrontare due disposizioni */
  metri(st) {
    const box = new Map(st.scatole.map(b => [b.id, b])), lung = pts => pts.slice(1).reduce((s, q, i) => s + Piani.dist(st, pts[i], q), 0) / S_PX;
    const loc = new Map(st.locali.map(r => [r.nome, r])), circ = new Map(st.scatole.map(b => [b.id, new Set()])), segn = new Map();
    let tubo = 0, cavo = 0;
    for (const p of st.punti) {
      const b = box.get(p.box); if (!b) continue;
      const L = lung(percorsoCollegamento([b.x, b.y], [p.x, p.y], loc.get(p.locale), st.percorso_tubi));
      const s = categoria(p.tipo) === "S";
      tubo += L; cavo += L * (s ? 1 : p.tipo === "PU" ? Logica.canali(p).length + 1 : p.tipo === "T" ? 4 : 3);
      if (s) segn.set(b.id, (segn.get(b.id) || 0) + 1); else circ.get(b.id).add(p.circuito || p.tipo);
    }
    const su = new Map(st.dorsali.map(d => [d.a, d]));
    const tot = new Map([...circ].map(([k, v]) => [k, new Set(v)])), totS = new Map(segn);
    for (const id of box.keys()) {   // ogni circuito passa in tutte le dorsali fino al quadro
      let c = id; const visti = new Set();
      while (su.has(c) && !visti.has(c)) { visti.add(c); c = su.get(c).da; if (!tot.has(c)) break; circ.get(id).forEach(x => tot.get(c).add(x)); totS.set(c, (totS.get(c) || 0) + (segn.get(id) || 0)); }
    }
    for (const d of st.dorsali) {
      const a = box.get(d.da), b = box.get(d.a); if (!a || !b) continue;
      const L = lung([[a.x, a.y], ...(d.mid || []), [b.x, b.y]]), n = tot.get(d.a).size;
      tubo += L; cavo += L * ((n ? 2 * n + 1 : 0) + (totS.get(d.a) || 0));
    }
    return { tubo, cavo };
  },
  costo(st) { const m = Logica.metri(st); return m.tubo + 0.25 * m.cavo; },
  /* cosa cambia tra due disposizioni: punti passati a un'altra scatola e scatole alimentate da un'altra parte */
  differenze(prima, dopo) {
    const box = new Map(prima.punti.map(p => [p.id, p.box])), da = new Map(prima.dorsali.map(d => [d.a, d.da]));
    return { punti: dopo.punti.filter(p => box.has(p.id) && box.get(p.id) && box.get(p.id) !== p.box).map(p => ({ id: p.id, da: box.get(p.id), a: p.box })),
      dorsali: dopo.dorsali.filter(d => da.has(d.a) && da.get(d.a) !== d.da).map(d => ({ id: d.a, da: da.get(d.a), a: d.da })) };
  },
  /* posizione che accorcia di più tubi e fili: prova lungo i muri della stanza, a 25 cm, ogni mezzo metro */
  posizioneMigliore(st, stanza, prova) {
    const q = Stanza.rientra(Stanza.vertici(stanza).map(v => [...v]), 18);
    let best = null;
    q.forEach((a, i) => {
      const b = q[(i + 1) % q.length], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (S_PX / 2)));
      for (let j = 0; j < n; j++) {
        const x = Math.round(a[0] + (b[0] - a[0]) * j / n), y = Math.round(a[1] + (b[1] - a[1]) * j / n);
        if (!Stanza.contiene(stanza, x, y)) continue;
        const s = prova(x, y), c = Logica.costo(s);
        if (!best || c < best.c) best = { x, y, c, st: s };
      }
    });
    return best;
  },
  spostaAlMeglio(st, id) {
    const b = st.scatole.find(q => q.id === id), r = b && st.locali.find(l => Stanza.contiene(l, b.x, b.y));
    if (!r) return null;
    const m = Logica.posizioneMigliore(st, r, (x, y) => { const s = Logica.clona(st), k = s.scatole.find(q => q.id === id); k.x = x; k.y = y; s.collegamenti_auto = true; Logica.ottimizza(s); return s; });
    return m && m.c < Logica.costo(st) - 0.5 ? m : null;
  },
  nuovaScatola(st, tipo, x, y) {
    const loc = Logica.locale(st, x, y), id = Logica.nuovoId(st, tipo, loc);
    const b = { id, x: Math.round(x), y: Math.round(y), tipo, descrizione: `${tipo === "SD" ? "Scatola di derivazione" : "Scatola segnali"} ${loc.toLowerCase()}`, modello: tipo === "SD" ? "DER196" : "DER150" };
    st.scatole.push(b);
    return b;
  },
  /* conviene una scatola in più? Prova nelle stanze con almeno 3 punti lontani (> 2,5 m) dalla loro scatola */
  propostaScatola(st) {
    if (!Logica.auto(st)) return null;
    const box = new Map(st.scatole.map(b => [b.id, b])), prima = Logica.metri(st), c0 = Logica.costo(st);
    let best = null;
    for (const r of st.locali) {
      const lontani = st.punti.filter(p => p.locale === r.nome && categoria(p.tipo) !== "S" && !p.box_fisso && box.get(p.box) &&
        Math.abs(box.get(p.box).x - p.x) + Math.abs(box.get(p.box).y - p.y) > 2.5 * S_PX);
      if (lontani.length < 3) continue;
      const m = Logica.posizioneMigliore(st, r, (x, y) => { const s = Logica.clona(st); Logica.nuovaScatola(s, "SD", x, y); Logica.ottimizza(s); return s; });
      if (m && m.c < c0 && (!best || m.c < best.c)) best = { ...m, stanza: r.nome };
    }
    if (!best) return null;
    const m = Logica.metri(best.st);
    return prima.tubo - m.tubo >= 4 ? { ...best, tubo: m.tubo - prima.tubo, cavo: m.cavo - prima.cavo } : null;
  },
  /* angolo della dorsale a L: preferisce quello che cade dentro una stanza (non fuori casa); con il percorso
     «lungo i muri» quello più vicino a un muro, con «dal centro» quello più vicino al centro della stanza */
  angolo(st, a, b) {
    if (Piani.di(a.x) !== Piani.di(b.x)) return Piani.passaggio(st, a, b);
    if (Math.abs(a.x - b.x) < 8 || Math.abs(a.y - b.y) < 8) return [];
    const c1 = [a.x, b.y], c2 = [b.x, a.y];
    const stanza = c => st.locali.find(r => Stanza.contiene(r, c[0], c[1]));
    const r1 = stanza(c1), r2 = stanza(c2);
    if (!r1 || !r2) return [!r1 && r2 ? c2 : c1];
    const modo = st.percorso_tubi || "breve";
    if (modo === "breve") return [c1];
    const voto = (c, r) => { if (modo === "muri") return Stanza.distBordo(r, c[0], c[1]); const m = Stanza.centro(r); return Math.abs(c[0] - m[0]) + Math.abs(c[1] - m[1]); };
    return [voto(c2, r2) < voto(c1, r1) ? c2 : c1];
  },
  /* dorsali: albero dal quadro (e dal centralino per i segnali). Ogni scatola si attacca a quella già collegata che
     costa meno: metri di tubo + metri di cavo (ogni circuito della scatola fa tutta la strada dal quadro: ~½ del costo
     di un metro di tubo). Così i tubi restano corti senza far girare i cavi per tutta la casa.
     Le dorsali scelte a mano («fisso») restano. */
  ottimizzaDorsali(st) {
    const dist = (a, b) => Piani.dist(st, [a.x, a.y], [b.x, b.y]);
    const linee = b => {   // circuiti (energia) o cavi (segnali) che partono da questa scatola
      const pts = st.punti.filter(p => p.box === b.id);
      return Math.max(1, b.tipo === "SS" ? pts.length : new Set(pts.map(p => p.circuito || p.tipo)).size);
    };
    const usate = new Set(), nuove = [];
    for (const [fam, radice] of [[["SD", "Q"], "Q"], [["SS", "CM"], "CM"]]) {
      const nodi = st.scatole.filter(b => fam.includes(b.tipo));
      const ids = new Set(nodi.map(b => b.id));
      const vecchie = new Map(st.dorsali.filter(d => ids.has(d.a) && ids.has(d.da)).map(d => [d.a, d]));
      const conn = new Map(nodi.filter(b => b.tipo === radice).map(b => [b.id, 0]));
      if (!conn.size) continue;
      nodi.forEach(b => usate.add(b.id));
      let resto = nodi.filter(b => !conn.has(b.id)), liberi = false;
      while (resto.length) {
        let best = null;
        for (const b of resto) {
          const v = vecchie.get(b.id);
          if (v && v.fisso && !liberi) {
            if (conn.has(v.da)) { best = { b, pa: nodi.find(n => n.id === v.da), fisso: true }; break; }
            continue;
          }
          for (const pa of nodi) if (conn.has(pa.id)) {
            const d = dist(b, pa), c = d + 0.5 * linee(b) * (d + conn.get(pa.id));
            if (!best || c < best.c) best = { b, pa, c };
          }
        }
        if (!best) { liberi = true; continue; }    // scelte a mano che non arrivano al quadro: le ricalcolo
        conn.set(best.b.id, conn.get(best.pa.id) + dist(best.b, best.pa));
        nuove.push({ da: best.pa.id, a: best.b.id, mid: Logica.angolo(st, best.pa, best.b), ...(best.fisso ? { fisso: true } : {}) });
        resto = resto.filter(x => x !== best.b);
      }
    }
    st.dorsali = st.dorsali.filter(d => !usate.has(d.a)).concat(nuove);
  },
  /* tutto insieme; ritorna true se qualcosa è cambiato */
  ottimizza(st) {
    if (!Logica.auto(st)) return false;
    const prima = JSON.stringify([st.dorsali, st.punti.map(p => p.box)]);
    for (const p of st.punti) if (!p.box_fisso) p.box = Logica.boxMigliore(st, p);
    Logica.ottimizzaDorsali(st);
    return JSON.stringify([st.dorsali, st.punti.map(p => p.box)]) !== prima;
  },
  dimensioni(st) {   // larghezza/altezza in px della piantina del piano mostrato
    if (st._img) return [st._img.width, st._img.height];
    const f = Piani.foglio(st, Piani.att(st));
    return [Math.round(f.larg * S_PX) + 2 * M, Math.round(f.alt * S_PX) + 2 * M];
  },
};

/* ---------------- editor grafico ---------------- */
class Editor {
  constructor(canvas, cb) {
    this.cv = canvas;
    this.cx = canvas.getContext("2d");
    this.cb = cb;           // { cambiato(), seleziona(oggetto), stanzaDisegnata(stanza), puntoAggiunto(p), suggerisci(testo), poligono(vertici|null) }
    this.st = null;
    this.k = 0.5; this.ox = 0; this.oy = 0;
    this.strumento = "sel";
    this.opzStrumento = {};
    this.sel = null;        // {t:'p'|'b'|'r', id}
    this.collega = null;    // {pu, i, ch, kind} | {luce}
    this.undo = []; this.redo = [];
    this.puntatori = new Map();
    this.gesto = null;
    this.bozza = null;
    this.modoStanza = "rett";   // «rett» = trascina un rettangolo · «punti» = tocca gli angoli uno per uno
    this.poli = null;           // vertici della stanza che si sta disegnando per punti
    this.lente = null;          // {sx, sy}: ingrandimento sotto il dito mentre si posiziona un vertice
    const ro = new ResizeObserver(() => this.ridimensiona());
    ro.observe(canvas.parentElement);
    ["pointerdown", "pointermove", "pointerup", "pointercancel"].forEach(ev => canvas.addEventListener(ev, e => this[ev](e)));
    // presa persa senza sollevamento (gesti di sistema dell'iPad): il dito non deve restare «appoggiato»
    canvas.addEventListener("lostpointercapture", e => { if (this.puntatori.has(e.pointerId)) this.pointercancel(e); });
    canvas.addEventListener("wheel", e => { e.preventDefault(); this.zoomA(e.offsetX, e.offsetY, Math.max(0.8, Math.min(1.25, Math.exp(-e.deltaY * (e.deltaMode ? 0.045 : 0.0014))))); }, { passive: false });
  }

  carica(st) {
    this.st = st;
    this.poli = null; this.lente = null;
    this.sel = null; this.collega = null; this.undo = []; this.redo = [];
    this.ridimensiona(); this.adatta();
  }
  ridimensiona() {
    const r = this.cv.parentElement.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.W = r.width; this.H = r.height;
    this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr);
    this.cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.disegna();
  }
  adatta() {
    if (!this.st) return;
    const [w, h] = Logica.dimensioni(this.st);
    this.k = Math.min((this.W - 24) / w, (this.H - 24) / h);
    this.ox = (this.W - w * this.k) / 2; this.oy = (this.H - h * this.k) / 2;
    this.disegna();
  }
  zoomA(sx, sy, f) {
    const k = Math.max(0.05, Math.min(6, this.k * f));
    const wx = (sx - this.ox) / this.k, wy = (sy - this.oy) / this.k;
    this.k = k; this.ox = sx - wx * k; this.oy = sy - wy * k;
    this.disegna();
  }
  /* la piantina non può uscire dallo schermo: ne resta sempre visibile almeno un pezzo */
  limita() {
    if (!this.st) return;
    const [w, h] = Logica.dimensioni(this.st), mx = Math.min(120, this.W / 3), my = Math.min(120, this.H / 3);
    this.ox = Math.min(this.W - mx, Math.max(mx - w * this.k, this.ox));
    this.oy = Math.min(this.H - my, Math.max(my - h * this.k, this.oy));
  }
  get fx() { return this.st ? Piani.off(Piani.att(this.st)) : 0; }   // dove comincia il foglio del piano mostrato
  s2w(x, y) { return [(x - this.ox) / this.k + this.fx, (y - this.oy) / this.k]; }
  w2s(x, y) { return [(x - this.fx) * this.k + this.ox, y * this.k + this.oy]; }

  /* --- modifiche con annulla/ripeti --- */
  cambia(fn) {
    this.undo.push(this.istante());
    if (this.undo.length > 60) this.undo.shift();
    this.redo = [];
    const muri = (this.st.aperture || []).length ? copia(this.st.locali) : null;
    fn();
    Aperture.segui(this.st, muri);
    this.cb.cambiato();
    this.disegna();
  }
  datiStato() { return Piani.puro(this.st); }
  istante(n = Piani.att(this.st)) { return JSON.stringify({ ...this.datiStato(), ...(Piani.piu(this.st) ? { _piano: n } : {}) }); }   // per annullare tornando al piano della modifica
  ripristina(json) {
    const { _piano, ...d } = JSON.parse(json), prima = this.st._piano;
    for (const k of Object.keys(this.st)) if (k[0] !== "_") delete this.st[k];
    Object.assign(this.st, d);
    if (_piano !== undefined) this.st._piano = _piano;
    const n = Piani.att(this.st);
    if (n !== prima && prima !== undefined) { Piani.imposta(this.st, n); this.adatta(); }
    if (this.sel && !this.oggetto(this.sel)) this.sel = null;
    this.cb.cambiato(); this.cb.seleziona(this.sel); this.disegna();
  }
  annulla() { this.passo(this.undo, this.redo); }
  ripeti() { this.passo(this.redo, this.undo); }
  passo(da, a) {
    if (!da.length) return;
    const json = da.pop(), n = JSON.parse(json)._piano;
    a.push(this.istante(Piani.trova(this.st, n) ? n : undefined)); this.ripristina(json);
  }

  oggetto(s) {
    if (!s || !this.st) return null;
    if (s.t === "p") return this.st.punti.find(p => p.id === s.id);
    if (s.t === "b") return this.st.scatole.find(b => b.id === s.id);
    if (s.t === "r") return this.st.locali.find(r => r.nome === s.id);
    if (s.t === "z") return (this.st.sanitari || []).find(z => z.id === s.id);   // vasca o doccia
    if (s.t === "a") return Aperture.lista(this.st).find(a => a.id === s.id);   // porta o finestra
    if (s.t === "s") return Piani.piu(this.st) && Piani.trova(this.st, s.id) ? Piani.salita(this.st, s.id) : null;   // salita dei tubi
    return null;
  }
  seleziona(s) {
    const o = s && this.oggetto(s), n = o ? Piani.di(s.t === "r" ? o.x0 : o.x) : null;
    if (o && Piani.piu(this.st) && n !== Piani.att(this.st)) { this.sel = null; Piani.vai(n, false); }   // sta su un altro piano: si va lì
    this.sel = s; this.cb.seleziona(s); this.disegna();
  }
  impostaStrumento(t, opz = {}) {
    this.strumento = t; this.opzStrumento = opz;
    if (this.collega) this.fineCollega();
    if (t !== "stanza" && this.poli) this.poliAnnulla();
    const testi = {
      sel: "Tocca un elemento per modificarlo · trascinalo per spostarlo · due dita per zoom",
      stanza: this.modoStanza === "tocca" ? "Tocca dentro una stanza: il contorno lo trovo io"
        : this.modoStanza === "punti" ? "Tocca gli angoli della stanza uno dopo l'altro · tieni il dito e trascina per essere preciso"
        : "Trascina col dito per disegnare la stanza (un rettangolo)",
      PU: "Tocca dove metti l'interruttore, poi tocca le luci che accende",
    };
    testi.taglio = "Trascina il dito da un muro all'altro, dove vuoi dividere la stanza";
    this.cb.suggerisci(testi[t] || `Tocca la piantina dove vuoi: ${(TIPI[t] || SANITARI[t] || ["elemento"])[0].toLowerCase()}`);
  }

  /* --- collegamento comandi --- */
  iniziaCollega(pu, i, ch) {
    const p = this.st.punti.find(q => q.id === pu);
    if (!p) return;
    let can = Logica.canali(p);
    if (i == null) { if (!can.length) return; ({ i, ch } = can[0]); }
    const c = can.find(x => x.i === i && x.ch === ch) || can[0];
    this.collega = { pu, i: c.i, ch: c.ch, kind: c.kind };
    this.sel = { t: "p", id: pu };
    this.cb.collegamento(this.collega);
    this.disegna();
  }
  iniziaSceltaComando(uid, sostituisci = false) { this.collega = { luce: uid, sostituisci }; this.sel = { t: "p", id: uid }; this.cb.collegamento(this.collega); this.disegna(); }
  fineCollega() { this.collega = null; this.cb.collegamento(null); this.disegna(); }
  tocco(p) {
    const st = this.st, c = this.collega;
    if (c.luce) {
      if (p.tipo !== "PU") return this.cb.avviso(`${p.id} non è un interruttore: tocca un interruttore`);
      const kind = (st.punti.find(q => q.id === c.luce) || {}).tipo === "T" ? "T" : "L";
      if (Logica.canali(p).some(x => x.ut.includes(c.luce))) { this.fineCollega(); return this.cb.avviso(`Già comandata da ${p.id}`); }
      this.cambia(() => {
        if (c.sostituisci) Logica.togliUtenza(st, c.luce, null);   // cambio: il comando di prima la lascia
        const libero = Logica.canali(p).find(x => x.kind === kind && !x.ut.length);
        if (libero) Logica.setUtenze(p, libero.i, libero.ch, [c.luce]);
        else p.frutti.push({ c: kind === "L" ? "CMD_L" : "CMD_T", f: kind === "L" ? "luce" : "tapparella", u: [c.luce] });
        p.extra = Logica.extra(p);
        p.contenitore = Logica.contenitoreComandi(Logica.canali(p).length);
      });
      const luce = c.luce;
      this.fineCollega();
      this.seleziona({ t: "p", id: luce });
      return this.cb.avviso(`${luce} ora è comandata ${c.sostituisci ? "solo " : "anche "}da ${p.id}`);
    }
    if (p.id === c.pu) return this.fineCollega();
    const ok = c.kind === "L" ? CARICHI_LUCE.includes(p.tipo) : p.tipo === "T";
    if (!ok) return this.cb.avviso(c.kind === "L" ? "Tocca una luce" : "Tocca una tapparella");
    const pu = st.punti.find(q => q.id === c.pu);
    const att = (Logica.canali(pu).find(x => x.i === c.i && x.ch === c.ch) || { ut: [] }).ut;
    const ut = att.includes(p.id) ? att.filter(u => u !== p.id) : [...att, p.id];
    // una tapparella ha un solo comando su/giù: collegandola qui lascia quello di prima
    const prima = c.kind === "T" && !att.includes(p.id) ? Logica.comandiDi(st, p.id).map(x => x.pu) : [];
    this.cambia(() => { if (prima.length) Logica.togliUtenza(st, p.id, null); Logica.setUtenze(pu, c.i, c.ch, ut); });
    this.cb.collegamento(this.collega);
    if (prima.length) this.cb.avviso(`${p.id} passata da ${[...new Set(prima)].join(", ")} a ${pu.id}`);
  }

  /* --- stanza per punti --- */
  impostaModoStanza(m) {
    if (this.poli && m !== "punti") this.poliAnnulla();
    this.modoStanza = m;
    if (this.strumento === "stanza") this.impostaStrumento("stanza");
    this.cb.poligono && this.cb.poligono(this.poli);
  }
  /* aggancio: angoli delle altre stanze e primo angolo (14 px sullo schermo), muri delle altre stanze (9 px),
     dritto rispetto all'angolo precedente/successivo (entro ~7°), quadretti da 10 cm sul foglio bianco */
  aggancia(wx, wy, vicini = [], escludi = null, propri = []) {
    const tolV = 14 / this.k, tolM = 9 / this.k;
    let best = null, d = tolV;
    const altri = Piani.vista(this.st).locali.filter(r => r !== escludi);
    const cand = altri.flatMap(r => Stanza.vertici(r));
    if (this.poli && this.poli.length >= 3 && !escludi) cand.push(this.poli[0]);
    cand.push(...propri);
    for (const q of cand) { const dd = Math.hypot(q[0] - wx, q[1] - wy); if (dd < d) { d = dd; best = [q[0], q[1]]; } }
    if (best) return { p: best, tipo: "angolo" };
    let x = wx, y = wy, muro = null;
    for (const r of altri) {
      const v = Stanza.vertici(r);
      v.forEach((a, i) => { const s = Stanza.segmento([wx, wy], a, v[(i + 1) % v.length]); if (s[0] < tolM && (!muro || s[0] < muro[0])) muro = s; });
    }
    if (muro) { [x, y] = muro[1]; }
    else if (!this.st._img) { x = quadretto(x); y = quadretto(y); }
    let dritto = false;
    for (const q of vicini) {
      if (!q) continue;
      const a = Math.abs(Math.atan2(y - q[1], x - q[0])) * 180 / Math.PI;
      if (Math.min(a, 180 - a) < 7) { y = q[1]; dritto = true; }
      else if (Math.abs(a - 90) < 7) { x = q[0]; dritto = true; }
    }
    return { p: [+x.toFixed(1), +y.toFixed(1)], tipo: muro ? "muro" : dritto ? "dritto" : "" };
  }
  poliCursore(sx, sy) {
    const [wx, wy] = this.s2w(sx, sy);
    const a = this.aggancia(wx, wy, [this.poli[this.poli.length - 1]]);
    this.poliMira = a.p; this.poliAggancio = a.tipo;
  }
  poliAggiungi(q) {
    const v = this.poli;
    if (v.length >= 3 && Math.hypot(q[0] - v[0][0], q[1] - v[0][1]) < 1) return this.poliChiudi();
    if (v.length && Math.hypot(q[0] - v[v.length - 1][0], q[1] - v[v.length - 1][1]) < 2) return;
    v.push(q);
    this.cb.poligono && this.cb.poligono(v);
    this.disegna();
  }
  poliTogli() { if (!this.poli) return; this.poli.pop(); this.cb.poligono && this.cb.poligono(this.poli); this.disegna(); }
  poliAnnulla() { this.poli = null; this.poliMira = null; this.lente = null; this.cb.poligono && this.cb.poligono(null); this.disegna(); }
  poliChiudi() {
    const v = this.poli;
    if (!v || v.length < 3) return this.cb.avviso("Servono almeno 3 angoli");
    const r = Stanza.sistema({ pt: v.map(q => [...q]) });
    const pt = Stanza.vertici(r);
    if (Stanza.incrociata(v) || Stanza.incrociata(pt)) return this.cb.avviso("I muri si incrociano: togli l'ultimo angolo e riprova");
    if (Stanza.area(r) < 0.3 * S_PX * S_PX) return this.cb.avviso("Stanza troppo piccola");
    this.poli = null; this.poliMira = null;
    this.cb.poligono && this.cb.poligono(null);
    this.disegna();
    this.cb.stanzaDisegnata(r);
  }

  /* --- ricerca dell'oggetto sotto il dito --- */
  trova(sx, sy) {
    const st = Piani.vista(this.st), R = 22, vicini = [];
    const prova = (t, id, x, y) => { const [X, Y] = this.w2s(x, y), d = Math.hypot(X - sx, Y - sy); if (d < R) vicini.push({ t, id, d }); };
    const c = this.collega, p0 = c && (c.luce ? st.punti.find(p => p.id === c.luce) : null);
    if (c) {   // collegando i comandi vince l'elemento che si può collegare, anche se un altro è un po' più vicino
      const T_ = c.kind === "T" || (p0 && p0.tipo === "T");
      st.punti.filter(p => (c.luce ? p.tipo === "PU" : T_ ? p.tipo === "T" : CARICHI_LUCE.includes(p.tipo))).forEach(p => prova("p", p.id, p.x, p.y));
    }
    if (!vicini.length) {
      st.scatole.forEach(b => prova("b", b.id, b.x, b.y));
      st.punti.forEach(p => prova("p", p.id, p.x, p.y));
      if (Piani.piu(st)) { const n = Piani.att(st), s = Piani.salita(st, n); prova("s", n, s.x, s.y); }
    }
    if (vicini.length) {
      vicini.sort((a, b) => a.d - b.d);
      const [{ t, id, d }] = vicini;
      // elementi uno sull'altro: il disegno non li distingue, il tocco successivo passa a quello sotto
      return { t, id, sovrapposti: vicini.filter(v => v.d - d < 6).map(v => ({ t: v.t, id: v.id })) };
    }
    const r = this.sel && this.sel.t === "r" && this.oggetto(this.sel);
    if (r && !r.pt) {
      const ang = [["x0", "y0"], ["x1", "y0"], ["x0", "y1"], ["x1", "y1"]];
      for (const [ax, ay] of ang) { const [X, Y] = this.w2s(r[ax], r[ay]); if ((X - sx) ** 2 + (Y - sy) ** 2 < 26 * 26) return { t: "angolo", id: r.nome, ax, ay }; }
    }
    if (r) {
      const v = Stanza.vertici(r);
      if (r.pt) for (let i = 0; i < v.length; i++) { const [X, Y] = this.w2s(...v[i]); if ((X - sx) ** 2 + (Y - sy) ** 2 < 24 * 24) return { t: "vertice", id: r.nome, i }; }
      for (let i = 0; i < v.length; i++) {   // «+» a metà di ogni muro: trascinalo per aggiungere un angolo
        const b = v[(i + 1) % v.length], [X, Y] = this.w2s((v[i][0] + b[0]) / 2, (v[i][1] + b[1]) / 2);
        if ((X - sx) ** 2 + (Y - sy) ** 2 < 20 * 20) return { t: "meta", id: r.nome, i };
      }
    }
    const [wx, wy] = this.s2w(sx, sy);
    const a = Aperture.lista(st).find(a => { const [u, v] = Aperture.locale(a, wx, wy); return Math.abs(u) <= a.l / 2 && Math.abs(v) * S_PX * this.k <= Math.max(14, 0.15 * S_PX * this.k); });
    if (a) return { t: "a", id: a.id };
    const z = [...(st.sanitari || [])].reverse().find(z => CEI.distanza(z, wx, wy) <= (z.tipo === "DOCCIAF" ? z.l / 2 : 0));
    if (z) return { t: "z", id: z.id };
    const stanza = [...st.locali].reverse().find(r => Stanza.contiene(r, wx, wy));
    return stanza ? { t: "r", id: stanza.nome, sfondo: true } : null;
  }

  /* --- gesti --- */
  pos(e) { const r = this.cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  /* quanto può scivolare un tocco prima di diventare trascinamento: il polpastrello si allarga e su iPad scivola
     facilmente di una decina di pixel, il mouse no */
  static SCARTO = { touch: 16, pen: 10 };
  pointerdown(e) {
    // Apple Pencil: la mano appoggiata sullo schermo non conta. Nuovo primo dito: quelli rimasti in memoria non ci sono più
    if (e.pointerType === "touch" && this.penna != null && this.puntatori.has(this.penna)) return;
    if (this.puntatori.size && (e.pointerType === "pen" || (e.pointerType === "touch" && e.isPrimary))) { this.interrompi(); this.puntatori.clear(); }
    this.penna = e.pointerType === "pen" ? e.pointerId : null;
    const [x, y] = this.pos(e);
    this.puntatori.set(e.pointerId, { x, y });
    try { this.cv.setPointerCapture(e.pointerId); } catch (_) { /* dito già sollevato */ }
    if (this.puntatori.size === 2) { this.interrompi(); this.iniziaPinch(); return; }
    if (this.puntatori.size > 2) return;
    this.gesto = { tipo: "forse", x0: x, y0: y, x, y, bersaglio: this.trova(x, y), scarto: Editor.SCARTO[e.pointerType] || 7 };
  }
  iniziaPinch() {
    const [a, b] = [...this.puntatori.values()];
    this.gesto = { tipo: "pinch", d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
  }
  /* il gesto in corso finisce qui: uno spostamento già fatto resta valido (e si può annullare), un disegno a metà si butta */
  interrompi() {
    const g = this.gesto;
    this.gesto = null;
    if (g && ["sposta", "vertice", "angolo"].includes(g.tipo)) this.concludi(g, "pointercancel");
    this.bozza = this.riga = this.lente = this.poliMira = null;
  }
  pointermove(e) {
    if (!this.puntatori.has(e.pointerId)) return;
    const [x, y] = this.pos(e);
    this.puntatori.set(e.pointerId, { x, y });
    const g = this.gesto;
    if (!g) return;
    if (g.tipo === "pinch" && this.puntatori.size >= 2) {
      const [a, b] = [...this.puntatori.values()];
      const d = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      this.ox += cx - g.cx; this.oy += cy - g.cy;
      this.zoomA(cx, cy, d / g.d);
      Object.assign(g, { d, cx, cy });
      return;
    }
    if (g.tipo === "forse" && Math.hypot(x - g.x0, y - g.y0) > g.scarto) {
      const b = g.bersaglio;
      if (this.strumento === "stanza" && this.modoStanza === "punti") {
        if (!this.poli) this.poli = [];
        g.tipo = "mira";
      } else if (["sel", "stanza"].includes(this.strumento) && !this.collega && b && (b.t === "vertice" || b.t === "meta")) {
        const r = this.oggetto({ t: "r", id: b.id });
        this.undo.push(this.istante()); this.redo = [];
        if (!r.pt) r.pt = Stanza.vertici(r).map(q => [...q]);
        g.prima = r.pt.map(q => [...q]);
        if (b.t === "meta") { r.pt.splice(b.i + 1, 0, [...r.pt[b.i]]); g.i = b.i + 1; } else g.i = b.i;
        g.tipo = "vertice";
      } else if (this.strumento === "taglio") g.tipo = "taglio";
      else if (this.strumento === "stanza" && this.modoStanza !== "tocca") g.tipo = "stanza";
      else if (this.strumento === "sel" && !this.collega && b && ["p", "b", "z", "a", "s"].includes(b.t)) {
        // mentre si trascina la piantina resta libera: niente pannello, si apre solo toccando l'elemento
        g.tipo = "sposta"; const o = this.oggetto(b), [px, py] = this.s2w(g.x0, g.y0);
        g.dx = o.x - px; g.dy = o.y - py;   // l'elemento segue il dito da dove era, senza saltarci sotto
        g.prima = Logica.clona(this.st); g.metri = Logica.metri(this.st);
        this.undo.push(this.istante()); this.redo = []; this.sel = { t: b.t, id: b.id };
        this.cb.mossa && this.cb.mossa({ fase: "inizio" });
      } else if (this.strumento === "sel" && b && b.t === "angolo") {
        g.tipo = "angolo"; this.undo.push(this.istante()); this.redo = [];
      } else g.tipo = "pan";
    }
    if (g.tipo === "pan") { this.ox += x - g.x; this.oy += y - g.y; this.limita(); this.disegna(); }
    else if (g.tipo === "mira") { this.poliCursore(x, y); this.lente = { sx: x, sy: y }; this.disegna(); }
    else if (g.tipo === "vertice") {
      const r = this.oggetto({ t: "r", id: g.bersaglio.id }), n = r.pt.length;
      const [wx, wy] = this.s2w(x, y);
      const vic = [r.pt[(g.i - 1 + n) % n], r.pt[(g.i + 1) % n]];
      r.pt[g.i] = this.aggancia(wx, wy, vic, r, vic).p;   // sopra l'angolo vicino = angolo tolto
      const xs = r.pt.map(q => q[0]), ys = r.pt.map(q => q[1]);
      Object.assign(r, { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) });
      this.lente = { sx: x, sy: y };
      this.disegna();
    }
    else if (g.tipo === "sposta") {
      const o = this.oggetto(g.bersaglio);
      const [wx, wy] = this.s2w(x, y);
      if (g.bersaglio.t === "a") { Aperture.trascina(this.st, o, wx + g.dx, wy + g.dy); g.x = x; g.y = y; return this.disegna(); }
      o.x = Math.round(wx + g.dx); o.y = Math.round(wy + g.dy);
      if (g.bersaglio.t === "p" && Logica.auto(this.st)) {
        const loc = Logica.locale(this.st, o.x, o.y); if (loc !== o.locale) o.locale = loc;
      }
      if (g.bersaglio.t === "z") { /* i sanitari non cambiano tubi e collegamenti */ }
      else if (g.bersaglio.t === "s") Piani.rifaiSalite(this.st);
      else if (Logica.auto(this.st)) Logica.ottimizza(this.st);
      else if (g.bersaglio.t === "b") for (const d of this.st.dorsali) if (d.a === o.id || d.da === o.id) {
        const a = this.oggetto({ t: "b", id: d.da }), b = this.oggetto({ t: "b", id: d.a });
        if (a && b) d.mid = Logica.angolo(this.st, a, b);
      }
      if (g.bersaglio.t === "b" && this.cb.mossa) this.cb.mossa({ fase: "muove", id: o.id, prima: g.metri, dopo: Logica.metri(this.st) });
      this.disegna();
    } else if (g.tipo === "angolo") {
      const r = this.oggetto({ t: "r", id: g.bersaglio.id });
      const [wx, wy] = this.s2w(x, y).map(quadretto);
      r[g.bersaglio.ax] = +wx.toFixed(1); r[g.bersaglio.ay] = +wy.toFixed(1);
      this.disegna();
    } else if (g.tipo === "taglio") {
      this.riga = [this.s2w(g.x0, g.y0), this.s2w(x, y)]; this.disegna();
    } else if (g.tipo === "stanza") {
      const [ax, ay] = this.s2w(g.x0, g.y0).map(quadretto), [bx, by] = this.s2w(x, y).map(quadretto);
      this.bozza = { x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by) };
      this.disegna();
    }
    g.x = x; g.y = y;
  }
  pointerup(e) {
    if (!this.puntatori.delete(e.pointerId)) return;
    const g = this.gesto;
    if (!g) return;
    if (g.tipo === "pinch") {   // tolto un dito dopo lo zoom, con l'altro si continua a scorrere la mappa
      if (this.puntatori.size === 1) { const [q] = this.puntatori.values(); this.gesto = { tipo: "pan", x: q.x, y: q.y }; }
      else if (this.puntatori.size) this.iniziaPinch();   // restano due dita: si riparte dalla loro distanza, senza scatti
      else this.gesto = null;
      this.limita(); this.disegna();
      return;
    }
    this.gesto = null;
    this.concludi(g, e.type === "pointerup" ? "pointerup" : "pointercancel");
  }
  pointercancel(e) { this.pointerup(e); }
  concludi(g, evento) {
    this.lente = null;
    const riga = this.riga; this.riga = null;
    if (g.tipo === "taglio") { this.disegna(); if (riga && evento === "pointerup") this.cb.taglio(...riga); return; }
    if (evento === "pointercancel" && !["sposta", "vertice", "angolo"].includes(g.tipo)) { this.poliMira = this.bozza = null; this.disegna(); return; }
    if (g.tipo === "mira") { const q = this.poliMira; this.poliMira = null; if (q) this.poliAggiungi(q); else this.disegna(); return; }
    if (g.tipo === "vertice") {
      const r = this.oggetto({ t: "r", id: g.bersaglio.id });
      Stanza.sistema(r);
      if (Stanza.incrociata(Stanza.vertici(r)) || Stanza.area(r) < 0.3 * S_PX * S_PX) {
        this.ripristina(this.undo.pop());
        return this.cb.avviso("Così i muri si incrociano: angolo rimesso dov'era");
      }
      this.muriSpostati();
      if (Logica.auto(this.st)) Logica.ottimizza(this.st);
      this.cb.cambiato(); this.cb.seleziona(this.sel); this.disegna();
      return;
    }
    if (g.tipo === "forse") return this.tap(g.x0, g.y0, g.bersaglio);
    if (g.tipo === "sposta") {
      const o = this.oggetto(g.bersaglio);
      if (g.bersaglio.t === "s") Piani.rifaiSalite(this.st);
      if (["z", "a", "s"].includes(g.bersaglio.t)) { this.cb.cambiato(); this.disegna(); return; }
      if (g.bersaglio.t === "p") {
        const loc = Logica.locale(this.st, o.x, o.y); if (loc !== o.locale) o.locale = loc;
        if (!o.box_fisso) o.box = "";
      }
      Logica.ottimizza(this.st);
      this.cb.cambiato(); this.disegna();
      this.cb.mossa && this.cb.mossa({ fase: "fine", t: g.bersaglio.t, id: o.id, prima: g.metri, dopo: Logica.metri(this.st), cambi: Logica.differenze(g.prima, this.st) });
      const c = g.bersaglio.t === "p" && Aperture.consiglio(this.st, o); if (c) this.cb.avviso(c);
    } else if (g.tipo === "angolo") {
      const r = this.oggetto({ t: "r", id: g.bersaglio.id });
      [r.x0, r.x1] = [Math.min(r.x0, r.x1), Math.max(r.x0, r.x1)]; [r.y0, r.y1] = [Math.min(r.y0, r.y1), Math.max(r.y0, r.y1)];
      this.muriSpostati();
      this.cb.cambiato();
    } else if (g.tipo === "stanza" && this.bozza) {
      const b = this.bozza; this.bozza = null;
      if (b.x1 - b.x0 > S_PX * 0.6 && b.y1 - b.y0 > S_PX * 0.6) this.cb.stanzaDisegnata(b);
      this.disegna();
    }
  }
  /* fine del trascinamento di un muro: punti e aperture si rimettono al loro posto */
  muriSpostati() { Logica.aggiornaLocali(this.st); if (this.undo.length) Aperture.segui(this.st, JSON.parse(this.undo[this.undo.length - 1]).locali); }
  tap(sx, sy, b) {
    const [wx, wy] = this.s2w(sx, sy);
    if (this.collega) {
      if (b && b.t === "p") this.tocco(this.st.punti.find(p => p.id === b.id));
      return;
    }
    const t = this.strumento;
    if (t === "stanza" && this.modoStanza === "punti") {
      if (!this.poli) this.poli = [];
      const a = this.aggancia(wx, wy, [this.poli[this.poli.length - 1]]);
      const v0 = this.poli[0];
      if (v0 && this.poli.length >= 3) { const [X, Y] = this.w2s(...v0); if (Math.hypot(X - sx, Y - sy) < 22) return this.poliChiudi(); }
      return this.poliAggiungi(a.p);
    }
    if (t === "taglio") return this.cb.avviso("Trascina il dito da un muro all'altro, dove vuoi dividere");
    if (t === "stanza" && this.modoStanza === "tocca" && !b) return this.cb.toccaStanza(wx, wy);
    if (t === "sel" || t === "stanza") {
      if (b && (b.t === "angolo" || b.t === "vertice")) return;
      if (b && b.t === "meta") return this.seleziona({ t: "r", id: b.id });
      if (b && b.sovrapposti && this.sel) {
        const i = b.sovrapposti.findIndex(v => v.t === this.sel.t && v.id === this.sel.id);
        if (i >= 0) b = b.sovrapposti[(i + 1) % b.sovrapposti.length];
      }
      return this.seleziona(b ? { t: b.t, id: b.id } : null);
    }
    if (t === "SD" || t === "SS") {
      let p;
      this.cambia(() => {
        p = Logica.nuovaScatola(this.st, t, wx, wy);
        const id = p.id;
        const padri = this.st.scatole.filter(q => (t === "SD" ? ["SD", "Q"] : ["SS", "CM"]).includes(q.tipo) && q.id !== id);
        if (Logica.ottimizza(this.st) || Logica.auto(this.st)) { /* collegata da sola alla scatola migliore */ }
        else if (padri.length) {
          const d = q => Piani.dist(this.st, [q.x, q.y], [wx, wy]), pa = padri.reduce((a, q) => (d(q) < d(a) ? q : a));
          this.st.dorsali.push({ da: pa.id, a: id, mid: Piani.di(pa.x) === Piani.di(p.x) ? [[pa.x, Math.round(wy)]] : Logica.angolo(this.st, pa, p) });
        }
      });
      return this.cb.puntoAggiunto(p, true);
    }
    if (SANITARI[t]) {
      const st = this.st, [, l, p] = SANITARI[t], ids = new Set((st.sanitari || []).map(z => z.id)); let n = 1;
      while (ids.has(t + n)) n++;
      this.cambia(() => { (st.sanitari ||= []).push({ id: t + n, tipo: t, x: Math.round(wx), y: Math.round(wy), l, p, rot: 0 }); });
      this.cb.sanitario && this.cb.sanitario({ t: "z", id: t + n });
      return;
    }
    if (Aperture.TIPI[t]) {
      if (b && b.t === "a") return this.cb.sanitario({ t: "a", id: b.id });
      if (!this.st.locali.length) return this.cb.avviso("Prima disegna le stanze: porte e finestre vanno sui muri");
      const o = Aperture.nuova({ ...this.st, aperture: copia(this.st.aperture || []) }, t, wx, wy);   // di prova: se non c'è un muro non si tocca niente
      if (!o) return this.cb.avviso("Tocca un muro: porte e finestre vanno lì");
      this.cambia(() => { (this.st.aperture ||= []).push(o); });
      return this.cb.avviso(`${Aperture.TIPI[t][0]} aggiunta · tocca un altro muro, oppure toccala per cambiarla`);
    }
    if (!TIPI[t]) return;
    let p;
    this.cambia(() => { p = Logica.nuovoPunto(this.st, t, wx, wy, this.opzStrumento); if (this.opzStrumento.linea) Officina.nuova(this.st, p, this.opzStrumento.linea); });
    this.sel = { t: "p", id: p.id };
    if (t === "PU") { this.iniziaCollega(p.id, 0, 0); }
    this.cb.puntoAggiunto(p);
    this.disegna();
  }

  /* --- disegno --- */
  disegna() {
    const cx = this.cx;
    if (!cx || !this.W) return;
    cx.clearRect(0, 0, this.W, this.H);
    if (!this.st) return;
    const st = Piani.vista(this.st), qui = Piani.att(st), tutte = this.st.scatole;
    const k = this.k, D = Tema.d;
    this._scritte = null;
    cx.save();
    cx.translate(this.ox, this.oy); cx.scale(k, k);
    const [W, H] = Logica.dimensioni(st);
    cx.fillStyle = D.foglio; cx.shadowColor = D.ombra; cx.shadowBlur = 12 / k;
    cx.fillRect(0, 0, W, H); cx.shadowBlur = 0;
    if (st._img) cx.drawImage(Tema.immagine(st._img), 0, 0);
    else {
      cx.strokeStyle = D.griglia; cx.lineWidth = 1 / k;
      cx.beginPath();
      for (let x = M; x <= W - M + 0.5; x += S_PX) { cx.moveTo(x, M); cx.lineTo(x, H - M); }
      for (let y = M; y <= H - M + 0.5; y += S_PX) { cx.moveTo(M, y); cx.lineTo(W - M, y); }
      cx.stroke();
      cx.strokeStyle = D.bordo; cx.lineWidth = 2 / k; cx.strokeRect(M, M, W - 2 * M, H - 2 * M);
    }
    cx.translate(-this.fx, 0);   // da qui le coordinate sono quelle del progetto
    // stanze
    for (const r of st.locali) {
      const on = this.sel && this.sel.t === "r" && this.sel.id === r.nome;
      const v = Stanza.vertici(r);
      cx.beginPath(); v.forEach((q, i) => (i ? cx.lineTo(...q) : cx.moveTo(...q))); cx.closePath();
      cx.fillStyle = on ? D.sceltaF : D.stanza; cx.fill();
      cx.strokeStyle = on ? D.scelta : D.muro; cx.lineWidth = Math.max(5, 2.5 / k); cx.lineJoin = "miter"; cx.stroke();
    }
    Aperture.disegna(cx, k, st, this.sel);
    CEI.disegna(cx, k, st, this.sel);
    if (this.sel && this.sel.t === "r" && !this.collega) {   // maniglie della stanza selezionata
      const r = this.oggetto(this.sel);
      if (r) {
        const v = Stanza.vertici(r), R = 9 / k;
        cx.lineWidth = 2 / k;
        v.forEach((a, i) => {
          const b = v[(i + 1) % v.length], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) * k > 36) {
            cx.fillStyle = "#fff"; cx.strokeStyle = "#2F6FED";
            cx.beginPath(); cx.arc(mx, my, R * 0.8, 0, 7); cx.fill(); cx.stroke();
            cx.beginPath(); cx.moveTo(mx - R * 0.45, my); cx.lineTo(mx + R * 0.45, my); cx.moveTo(mx, my - R * 0.45); cx.lineTo(mx, my + R * 0.45); cx.stroke();
          }
          cx.fillStyle = "#2F6FED"; cx.strokeStyle = "#fff";
          cx.beginPath(); cx.arc(a[0], a[1], R, 0, 7); cx.fill(); cx.stroke();
        });
      }
    }
    if (this.riga) { cx.strokeStyle = D.dorsale; cx.lineWidth = 4 / k; cx.setLineDash([10 / k, 6 / k]); cx.beginPath(); cx.moveTo(...this.riga[0]); cx.lineTo(...this.riga[1]); cx.stroke(); cx.setLineDash([]); }
    if (this.poli) this.disegnaPoli(cx, k);
    if (this.bozza) {
      const b = this.bozza;
      cx.setLineDash([10 / k, 6 / k]); cx.strokeStyle = D.scelta; cx.lineWidth = 3 / k;
      cx.strokeRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); cx.setLineDash([]);
      cx.fillStyle = D.scelta; cx.font = `600 ${14 / k}px -apple-system, Segoe UI, sans-serif`;
      cx.fillText(`${((b.x1 - b.x0) / S_PX).toFixed(1)} × ${((b.y1 - b.y0) / S_PX).toFixed(1)} m`, b.x0 + 6 / k, b.y1 - 8 / k);
    }
    // dorsali
    const box = Object.fromEntries(tutte.map(b => [b.id, b]));
    const traccia = (a, d, b) => { for (const p of Piani.pezzi([[a.x, a.y], ...(d.mid || []), [b.x, b.y]], qui)) { cx.beginPath(); p.forEach((q, i) => (i ? cx.lineTo(...q) : cx.moveTo(...q))); cx.stroke(); } };   // una dorsale tra piani si ferma alla salita
    cx.lineWidth = 3 / k; cx.strokeStyle = D.dorsale; cx.globalAlpha = 0.55;
    for (const d of this.senzaDorsali ? [] : st.dorsali) {
      const a = box[d.da], b = box[d.a];
      if (!a || !b) continue;
      traccia(a, d, b);
    }
    cx.globalAlpha = 1;
    const bsel = !this.senzaDorsali && this.sel && this.sel.t === "b" ? st.scatole.find(b => b.id === this.sel.id) : null;
    if (bsel) {   // scatola scelta: la sua dorsale (rosso pieno) e i tubi verso i punti che arrivano qui (blu)
      cx.save(); cx.lineCap = "round"; cx.lineJoin = "round";
      cx.lineWidth = 5 / k; cx.strokeStyle = D.dorsale;
      for (const d of st.dorsali) if (d.a === bsel.id || d.da === bsel.id) {
        const a = box[d.da], b = box[d.a];
        if (!a || !b) continue;
        traccia(a, d, b);
      }
      cx.beginPath();
      for (const p of st.punti) if (p.box === bsel.id) {
        const path = percorsoCollegamento([bsel.x, bsel.y], [p.x, p.y], st.locali.find(r => r.nome === p.locale), st.percorso_tubi);
        cx.moveTo(...path[0]); for (const q of path.slice(1)) cx.lineTo(...q);
      }
      cx.strokeStyle = D.alone; cx.lineWidth = 7 / k; cx.stroke();
      cx.strokeStyle = D.scelta; cx.lineWidth = 3.5 / k; cx.stroke();
      cx.restore();
    }
    if (this.disegnaSotto) this.disegnaSotto(cx, k);   // es. corrugati nella modalità cantiere
    cx.restore();
    this.misuraSimboli();
    // collegamenti comando -> utenza (in coordinate schermo)
    this.cartelli = [];
    if (!this.senzaDorsali) this.disegnaComandi();
    Piani.disegnaSalita(this);
    for (const b of st.scatole) this.simboloBox(b);
    for (const p of st.punti) this.simbolo(p);
    this.cartelli.forEach((c, i) => this.cartello(...c, i));   // sopra ai simboli
    if (bsel) {   // cerchio attorno a ogni utilizzatore collegato alla scatola scelta
      cx.save(); cx.strokeStyle = D.scelta; cx.lineWidth = 3;
      for (const p of st.punti) if (p.box === bsel.id) { const [X, Y] = this.w2s(p.x, p.y), r = this.raggio(p) * 1.75; cx.beginPath(); cx.arc(X, Y, r, 0, 7); cx.stroke(); }
      cx.restore();
    }
    this.disegnaNomi();
    this.disegnaSigle();
    if (this.lente) this.disegnaLente();
  }
  disegnaPoli(cx, k) {
    const v = this.poli, m = this.poliMira, f = `600 ${13 / k}px -apple-system, Segoe UI, sans-serif`;
    const quota = (a, b) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) / S_PX;
      if (L < 0.05) return;
      const t = `${L.toFixed(2).replace(".", ",")} m`;
      cx.font = f; const w = cx.measureText(t).width + 8 / k;
      const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
      cx.fillStyle = Tema.d.alone; cx.fillRect(x - w / 2, y - 10 / k, w, 20 / k);
      cx.fillStyle = Tema.d.scelta; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(t, x, y + 1 / k);
      cx.textAlign = "left"; cx.textBaseline = "alphabetic";
    };
    if (v.length) {
      cx.beginPath(); v.forEach((q, i) => (i ? cx.lineTo(...q) : cx.moveTo(...q)));
      if (v.length >= 3) { cx.fillStyle = "rgba(47,111,237,.08)"; cx.save(); cx.closePath(); cx.fill(); cx.restore(); }
      cx.strokeStyle = Tema.d.scelta; cx.lineWidth = 3 / k; cx.stroke();
      if (m) { cx.setLineDash([8 / k, 6 / k]); cx.beginPath(); cx.moveTo(...v[v.length - 1]); cx.lineTo(...m); cx.stroke(); cx.setLineDash([]); }
      for (let i = 1; i < v.length; i++) quota(v[i - 1], v[i]);
      if (m) quota(v[v.length - 1], m);
      v.forEach((q, i) => {
        cx.fillStyle = i === 0 && v.length >= 3 ? "#2E9E57" : "#2F6FED"; cx.strokeStyle = "#fff"; cx.lineWidth = 2 / k;
        cx.beginPath(); cx.arc(q[0], q[1], (i === 0 ? 9 : 6) / k, 0, 7); cx.fill(); cx.stroke();
      });
    }
    if (m) {
      cx.strokeStyle = this.poliAggancio === "angolo" ? "#2E9E57" : this.poliAggancio ? "#F2A516" : "#D93A3A"; cx.lineWidth = 2 / k;
      cx.beginPath(); cx.arc(m[0], m[1], 8 / k, 0, 7); cx.stroke();
    }
  }
  /* lente: ingrandisce ×3 quello che c'è sotto il dito, in un cerchio sopra il dito (o sotto, vicino al bordo) */
  disegnaLente() {
    const { sx, sy } = this.lente, cx = this.cx, dpr = window.devicePixelRatio || 1, R = 58, Z = 3;
    const lx = Math.min(Math.max(sx, R + 6), this.W - R - 6), ly = sy - 120 < R + 6 ? sy + 120 : sy - 120;
    const src = (R / Z) * dpr;
    cx.save();
    cx.beginPath(); cx.arc(lx, ly, R, 0, 7); cx.closePath();
    cx.fillStyle = Tema.d.foglio; cx.fill(); cx.clip();
    try { cx.drawImage(this.cv, sx * dpr - src, sy * dpr - src, 2 * src, 2 * src, lx - R, ly - R, 2 * R, 2 * R); } catch (e) { /* niente lente */ }
    cx.strokeStyle = "#D93A3A"; cx.lineWidth = 1.5;
    cx.beginPath(); cx.moveTo(lx - 14, ly); cx.lineTo(lx - 4, ly); cx.moveTo(lx + 4, ly); cx.lineTo(lx + 14, ly);
    cx.moveTo(lx, ly - 14); cx.lineTo(lx, ly - 4); cx.moveTo(lx, ly + 4); cx.lineTo(lx, ly + 14); cx.stroke();
    cx.restore();
    cx.save(); cx.strokeStyle = Tema.d.sigla; cx.lineWidth = 3; cx.beginPath(); cx.arc(lx, ly, R, 0, 7); cx.stroke(); cx.restore();
  }
  disegnaComandi() {
    const st = this.st, cx = this.cx;
    let coppie = [];
    const pid = this.collega ? (this.collega.pu || null) : (this.sel && this.sel.t === "p" ? this.sel.id : null);
    const p = pid && st.punti.find(q => q.id === pid);
    if (p && p.tipo === "PU") coppie = Logica.canali(p).flatMap(c => c.ut.map(u => [p.id, u, !this.collega || (c.i === this.collega.i && c.ch === this.collega.ch)]));
    else if (p) coppie = Logica.comandiDi(st, p.id).map(c => [c.pu, p.id, true]);
    const pos = Object.fromEntries(st.punti.map(q => [q.id, q]));
    for (const [a, b, forte] of coppie) {
      if (!pos[a] || !pos[b]) continue;
      // uno dei due è su un altro piano: la linea va alla salita dei tubi, con scritto dove continua
      const qui = Piani.att(st), fuori = [pos[a], pos[b]].filter(q => Piani.di(q.x) !== qui), s = fuori.length ? Piani.salita(st, qui) : null;
      if (fuori.length > 1) continue;
      const dove = q => (fuori.includes(q) ? this.w2s(s.x, s.y) : this.w2s(q.x, q.y)), [X0, Y0] = dove(pos[a]), [X1, Y1] = dove(pos[b]);
      if (s) this.cartelli.push([this.w2s(s.x, s.y), `${fuori[0].id} · ${Piani.nomeDi(st, fuori[0].x)}`]);
      cx.save();
      cx.globalAlpha = forte ? 1 : 0.4; cx.strokeStyle = Tema.d.comando; cx.lineWidth = forte ? 3 : 2; cx.setLineDash([8, 6]);
      cx.beginPath(); cx.moveTo(X0, Y0); cx.lineTo(X1, Y1); cx.stroke();
      const ang = Math.atan2(Y1 - Y0, X1 - X0), r = 16;
      cx.setLineDash([]); cx.fillStyle = cx.strokeStyle;
      cx.beginPath(); cx.moveTo(X1 - r * Math.cos(ang), Y1 - r * Math.sin(ang));
      cx.lineTo(X1 - (r + 11) * Math.cos(ang - .35), Y1 - (r + 11) * Math.sin(ang - .35));
      cx.lineTo(X1 - (r + 11) * Math.cos(ang + .35), Y1 - (r + 11) * Math.sin(ang + .35)); cx.fill();
      cx.restore();
    }
  }
  /* ---- leggibilità: icone vicine più piccole, scritte solo dove non coprono altro ---- */
  /* quanto è grande ogni icona: dove sono fitte si stringono fino a toccarsi appena, mai sotto 7 punti di raggio */
  misuraSimboli() {
    const R = this.dimSimbolo(), st = Piani.vista(this.st), o = [...st.punti, ...st.scatole.filter(b => b.tipo !== "Q" && b.tipo !== "CM")];
    this._r = new Map();
    for (const a of o) {
      let d = Infinity;
      for (const b of o) if (b !== a) { const v = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)); if (v < d) d = v; }
      this._r.set(a.id, Math.max(Math.min(7, R), Math.min(R, d * this.k * 0.5)));
    }
  }
  raggio(o) { return (this._r && this._r.get(o.id)) || this.dimSimbolo(); }
  /* rettangoli già occupati sullo schermo: prima le icone, poi ogni scritta messa */
  occupati() {
    if (this._scritte) return this._scritte;
    const out = [], st = Piani.vista(this.st);
    for (const p of st.punti) { const [X, Y] = this.w2s(p.x, p.y), r = this.raggio(p), b = opzIcona(p).n > 1 ? r * 0.95 + Math.max(5.5, r * 0.55) : r; out.push([X - r, Y - b, X + b, Y + r]); }
    for (const b of st.scatole) { const [X, Y] = this.w2s(b.x, b.y), r = this.raggio(b), g = b.tipo === "Q" || b.tipo === "CM"; out.push([X - r * (g ? 2.2 : 1), Y - r * (g ? 0.75 : 1), X + r * (g ? 2.2 : 1), Y + r * (g ? 0.75 : 1)]); }
    return (this._scritte = out);
  }
  /* il primo posto libero tra quelli proposti ([x, y] = angolo in alto a sinistra), segnato come occupato; null se non ce n'è */
  posto(proposte, w, h) {
    const oc = this.occupati();
    for (const [x, y] of proposte) if (!oc.some(q => x < q[2] && x + w > q[0] && y < q[3] && y + h > q[1])) { oc.push([x, y, x + w, y + h]); return [x, y]; }
    return null;
  }
  scritta(t, x, y, colore) {   // con un alone del colore del foglio, per leggerla anche sopra muri e tubi
    const cx = this.cx;
    cx.lineWidth = 3.5; cx.lineJoin = "round"; cx.strokeStyle = Tema.d.alone; cx.strokeText(t, x, y);
    cx.fillStyle = colore; cx.fillText(t, x, y);
  }
  /* nome e metri quadri delle stanze, dove non ci sono icone; se la stanza è piccola la scritta si stringe o resta solo il nome */
  disegnaNomi() {
    const cx = this.cx, D = Tema.d, dim = Math.max(13, 15 * this.k), font = (p, f) => `${p} ${f}px -apple-system, Segoe UI, sans-serif`;
    cx.save(); cx.textAlign = "left"; cx.textBaseline = "top";
    for (const r of Piani.vista(this.st).locali) {
      const v = Stanza.vertici(r).map(q => this.w2s(...q)), xx = v.map(q => q[0]), yy = v.map(q => q[1]);
      const x0 = Math.min(...xx) + 6, y0 = Math.min(...yy) + 6, x1 = Math.max(...xx) - 6, y1 = Math.max(...yy) - 6;
      const mq = (Stanza.area(r) / S_PX / S_PX).toFixed(1).replace(".", ",") + " m²";
      cx.font = font(600, dim); const largo = cx.measureText(r.nome).width, f = Math.max(11, Math.min(dim, dim * (x1 - x0) / largo)), w = largo * f / dim;
      cx.font = font(400, f - 1); const wm = cx.measureText(mq).width;
      const dentro = (x, y, W, H) => !r.pt || [[x, y], [x + W, y], [x, y + H], [x + W, y + H]].every(([a, b]) => Stanza.contiene(r, ...this.s2w(a, b)));
      const proposte = (W, H) => { const o = []; for (let y = y0; y + H <= y1 + 1; y += 7) for (let x = x0; x + W <= x1 + 1; x += 12) if (dentro(x, y, W, H)) o.push([x, y]); return o; };
      const W = Math.max(w, wm), H = f * 2.3;
      let p = this.posto(proposte(W, H), W, H), due = !!p;
      if (!p) p = this.posto(proposte(w, f), w, f);
      if (!p) {   // stanza piena di icone: il nome serve comunque, al centro e sopra le icone
        const [a, b] = this.w2s(...Stanza.centro(r)); p = [a - w / 2, b - f / 2]; this.occupati().push([p[0], p[1], p[0] + w, p[1] + f]);
      }
      if (this.st._img) { cx.fillStyle = D.alone; cx.fillRect(p[0] - 4, p[1] - 3, (due ? W : w) + 8, (due ? H : f) + 6); }   // la piantina ha già le sue scritte
      cx.font = font(600, f); this.scritta(r.nome, p[0], p[1], D.nome);
      if (due) { cx.font = font(400, f - 1); this.scritta(mq, p[0], p[1] + f * 1.25, D.nome); }
    }
    cx.restore();
  }
  sogliaSigle() { return 0.6; }   // con tutta la casa nello schermo del telefono restano solo le icone: le sigle compaiono ingrandendo
  disegnaSigle() {
    const cx = this.cx, scelto = p => !!this.sel && this.sel.t === "p" && this.sel.id === p.id, tutte = this.k >= this.sogliaSigle();
    const pp = Piani.vista(this.st).punti.filter(p => tutte || scelto(p)).sort((a, b) => scelto(b) - scelto(a));
    cx.save(); cx.textAlign = "left"; cx.textBaseline = "top"; const h = 13;
    for (const p of pp) {
      const on = scelto(p), [X, Y] = this.w2s(p.x, p.y), r = this.raggio(p) + 3;
      cx.font = `${on ? 700 : 500} 12px -apple-system, Segoe UI, sans-serif`;
      const w = cx.measureText(p.id).width;
      const dove = [[X + r, Y + r - h], [X + r, Y - h / 2], [X - w / 2, Y + r], [X - r - w, Y - h / 2], [X - w / 2, Y - r - h], [X + r, Y + r - 2], [X - r - w, Y + r - 2], [X + r, Y - r - h], [X - r - w, Y - r - h]];
      const q = this.posto(dove, w, h) || (on ? dove[0] : null);
      if (q) this.scritta(p.id, q[0], q[1], on ? Tema.d.scelta : Tema.d.sigla);
    }
    cx.restore();
  }
  cartello([x, y], testo, riga) {
    const cx = this.cx; cx.save();
    cx.font = "600 12px -apple-system, Segoe UI, sans-serif"; cx.textBaseline = "middle";
    const w = cx.measureText(testo).width + 12, X = Math.min(x + 18, this.W - w - 4), Y = y - 24 - riga * 22;
    cx.fillStyle = Tema.d.comando; cx.beginPath(); cx.roundRect ? cx.roundRect(X, Y - 10, w, 20, 6) : cx.rect(X, Y - 10, w, 20); cx.fill();
    cx.fillStyle = Tema.scuro ? "#1C1C1E" : "#fff"; cx.fillText(testo, X + 6, Y + 1); cx.restore();
  }
  dimSimbolo() { return Math.max(8, Math.min(18, 22 * this.k)); }   // proporzionato alla piantina (≈27 cm), il tocco resta largo 22 px
  simboloBox(b) {
    const cx = this.cx, [X, Y] = this.w2s(b.x, b.y), r = this.raggio(b);
    const on = this.sel && this.sel.t === "b" && this.sel.id === b.id;
    const col = (BOX[b.tipo] || ["", "#888"])[1];
    cx.save();
    if (b.tipo === "Q" || b.tipo === "CM") {
      const w = r * 4.4, h = r * 1.5;
      cx.fillStyle = col; cx.strokeStyle = on ? Tema.d.scelta : "#1C1C1E"; cx.lineWidth = on ? 3 : 1.5;
      cx.beginPath(); cx.roundRect ? cx.roundRect(X - w / 2, Y - h / 2, w, h, 5) : cx.rect(X - w / 2, Y - h / 2, w, h); cx.fill(); cx.stroke();
      cx.fillStyle = b.tipo === "Q" ? "#1C1C1E" : "#fff"; cx.font = `700 ${r * 0.85}px -apple-system, Segoe UI, sans-serif`;
      cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(b.tipo === "Q" ? "QUADRO" : "RETE/TV", X, Y + 1);
    } else {
      Icone.disegna(cx, b.tipo, X, Y, r, { scelto: on });
    }
    cx.restore();
  }
  simbolo(p) {
    const cx = this.cx, [X, Y] = this.w2s(p.x, p.y), r = this.raggio(p);
    const on = this.sel && this.sel.t === "p" && this.sel.id === p.id;
    const c = this.collega;
    const inCollega = c && c.pu && (() => { const pu = this.st.punti.find(q => q.id === c.pu); const ch = pu && Logica.canali(pu).find(x => x.i === c.i && x.ch === c.ch); return ch && ch.ut.includes(p.id); })();
    const candidato = c && ((c.pu && (c.kind === "L" ? CARICHI_LUCE.includes(p.tipo) : p.tipo === "T")) || (c.luce && p.tipo === "PU"));
    cx.save();
    if (on || inCollega) { cx.fillStyle = inCollega ? "rgba(155,77,214,.25)" : "rgba(47,111,237,.22)"; cx.beginPath(); cx.arc(X, Y, r * 1.9, 0, 7); cx.fill(); }
    if (candidato && !inCollega) { cx.strokeStyle = "rgba(155,77,214,.7)"; cx.lineWidth = 2; cx.setLineDash([4, 3]); cx.beginPath(); cx.arc(X, Y, r * 1.6, 0, 7); cx.stroke(); cx.setLineDash([]); }
    Icone.disegna(cx, p.tipo, X, Y, r, { ...opzIcona(p), scelto: on });
    // «!» arancione: tasto senza utenza, oppure luce/tapparella senza comando
    if (p.tipo === "PU" ? Logica.canali(p).some(ch => !ch.ut.length)
      : (CARICHI_LUCE.includes(p.tipo) || p.tipo === "T") && p.extra !== "par" && !Logica.comandiDi(this.st, p.id).length) Icone.avviso(cx, X, Y, r);
    cx.restore();
  }
}
