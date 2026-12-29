/* Riconoscimento delle stanze da una piantina, tutto sul telefono: l'immagine non viene mai spedita.
   Come funziona: 1) segno scuro separato dal fondo, anche con ombre; 2) muri = segni spessi, oppure coppie di linee vicine;
   3) porte e finestre chiuse tra uno spigolo di muro e l'altro; 4) ogni spazio rimasto chiuso è una stanza, ridotta a pochi angoli.
   Si provano più modi di leggere i muri e si tiene il più credibile. Misure in metri: serve la scala. */
const Riconosci = (() => {
  /* ---------- maschere: Uint8Array w×h, 1 = pieno ---------- */
  const gira = (m, w, h) => { const o = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0, i = y * w; x < w; x++, i++) o[x * h + y] = m[i]; return o; };
  /* finestra k×k: n = quanti pieni servono perché il centro sia pieno (tutti = erosione, uno = dilatazione); fuori bordo = vuoto */
  function finestra(m, w, h, k, tutti, sposta = 0) {
    const a = (k - 1 >> 1) + sposta, b = k - 1 - a, uno = (s, W, H) => {
      const o = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) {
        let n = 0; const r = y * W;
        for (let x = 0; x < b; x++) n += s[r + x] || 0;
        for (let x = 0; x < W; x++) { if (x + b < W) n += s[r + x + b]; if (x - a - 1 >= 0) n -= s[r + x - a - 1]; o[r + x] = tutti ? +(n === k) : +(n > 0); }
      }
      return o;
    };
    return gira(uno(gira(uno(m, w, h), w, h), h, w), h, w);
  }
  const apre = (m, w, h, k) => (k < 2 ? m : finestra(finestra(m, w, h, k, true), w, h, k, false, k % 2 ? 0 : 1));
  /* zone collegate (4 vicini) dei pixel dove m vale v */
  function zone(m, w, h, v) {
    const id = new Int32Array(w * h), pila = new Int32Array(w * h), z = [null];
    for (let s = 0; s < id.length; s++) {
      if (id[s] || m[s] !== v) continue;
      const n = z.length, c = { n, area: 0, x0: w, y0: h, x1: 0, y1: 0, bordo: false };
      let t = 0; pila[t++] = s; id[s] = n;
      while (t) {
        const i = pila[--t], x = i % w, y = (i - x) / w;
        c.area++;
        if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) c.bordo = true;
        if (x > 0 && !id[i - 1] && m[i - 1] === v) { id[i - 1] = n; pila[t++] = i - 1; }
        if (x < w - 1 && !id[i + 1] && m[i + 1] === v) { id[i + 1] = n; pila[t++] = i + 1; }
        if (y > 0 && !id[i - w] && m[i - w] === v) { id[i - w] = n; pila[t++] = i - w; }
        if (y < h - 1 && !id[i + w] && m[i + w] === v) { id[i + w] = n; pila[t++] = i + w; }
      }
      z.push(c);
    }
    return { id, z };
  }
  /* distanza dal pieno più vicino (3-4, divisa per 3) */
  function distanza(m, w, h) {
    const d = new Uint16Array(w * h);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      if (m[i]) continue;
      let v = Math.min(x, y, w - 1 - x, h - 1 - y) * 3 + 3;
      if (x) v = Math.min(v, d[i - 1] + 3);
      if (y) { v = Math.min(v, d[i - w] + 3); if (x) v = Math.min(v, d[i - w - 1] + 4); if (x < w - 1) v = Math.min(v, d[i - w + 1] + 4); }
      d[i] = v;
    }
    for (let y = h - 1, i = w * h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--, i--) {
      let v = d[i]; if (!v) continue;
      if (x < w - 1) v = Math.min(v, d[i + 1] + 3);
      if (y < h - 1) { v = Math.min(v, d[i + w] + 3); if (x) v = Math.min(v, d[i + w - 1] + 4); if (x < w - 1) v = Math.min(v, d[i + w + 1] + 4); }
      d[i] = v;
    }
    return d;
  }

  /* ---------- 1. chiaro/scuro rispetto al foglio lì vicino (ombre e fondi colorati non contano) ---------- */
  function normalizza(g, w, h, ppm) {
    const b = Math.max(16, Math.round(ppm)), nx = Math.ceil(w / b), ny = Math.ceil(h / b), f = new Float32Array(nx * ny);
    for (let by = 0; by < ny; by++) for (let bx = 0; bx < nx; bx++) {
      const isto = new Uint32Array(256); let n = 0;
      for (let y = by * b; y < Math.min(h, by * b + b); y += 2) for (let x = bx * b; x < Math.min(w, bx * b + b); x += 2) { isto[g[y * w + x]]++; n++; }
      let v = 255, s = 0; while (v > 0 && (s += isto[v]) < n * 0.15) v--;
      f[by * nx + bx] = v;
    }
    // un riquadro tutto dentro un muro prenderebbe il muro per foglio: vale almeno il 92% del più chiaro dei vicini
    const f2 = f.map((v, i) => { const x = i % nx, y = (i - x) / nx; let m = v; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) if (x + p >= 0 && x + p < nx && y + q >= 0 && y + q < ny) m = Math.max(m, f[(y + q) * nx + x + p]); return Math.max(v, m * 0.92, 40); });
    const o = new Uint8Array(w * h);
    for (let y = 0, i = 0; y < h; y++) {
      const v = Math.max(0, Math.min(ny - 1, (y + 0.5) / b - 0.5)), y0 = Math.floor(v), y1 = Math.min(ny - 1, y0 + 1), ty = v - y0;
      for (let x = 0; x < w; x++, i++) {
        const u = Math.max(0, Math.min(nx - 1, (x + 0.5) / b - 0.5)), x0 = Math.floor(u), x1 = Math.min(nx - 1, x0 + 1), tx = u - x0;
        const s = (f2[y0 * nx + x0] * (1 - tx) + f2[y0 * nx + x1] * tx) * (1 - ty) + (f2[y1 * nx + x0] * (1 - tx) + f2[y1 * nx + x1] * tx) * ty;
        o[i] = Math.min(255, g[i] / s * 200);   // 200 = colore del foglio
      }
    }
    return o;
  }
  function sfoca(g, w, h) {   // media 3×3: toglie la grana delle foto
    const o = g.slice();
    for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) o[i] = (g[i - w - 1] + g[i - w + 1] + g[i + w - 1] + g[i + w + 1] + 2 * (g[i - 1] + g[i + 1] + g[i - w] + g[i + w]) + 4 * g[i]) / 16;
    return o;
  }
  /* via le parole già lette, ma non i muri e le linee lunghe che ci passano sotto */
  function cancella(g, w, h, ppm, scritte) {
    const o = g.slice();
    // gruppi di lettere trovati da scritte(): si sa quali punti sono loro
    for (const t of scritte) if (t.altri) for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) if (!t.altri[y * t.w + x]) o[(y + t.y) * w + x + t.x] = 200;
    g = o.slice();
    for (let [x0, y0, x1, y1] of scritte.filter(Array.isArray)) {
      const alt = Math.min(y1 - y0, x1 - x0); x0 = Math.max(0, Math.floor(x0 - 0.15 * alt)); y0 = Math.max(0, Math.floor(y0 - 0.15 * alt)); x1 = Math.min(w, Math.ceil(x1 + 0.15 * alt)); y1 = Math.min(h, Math.ceil(y1 + 0.15 * alt));
      const W = x1 - x0, H = y1 - y0; if (W < 3 || H < 3) continue;
      const isto = new Uint32Array(256); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) isto[g[y * w + x]]++;
      let f = 255, s = 0; while (f > 0 && (s += isto[f]) < 0.25 * W * H) f--;
      const m = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m[y * W + x] = +(g[(y + y0) * w + x + x0] < 0.88 * f);
      const spesso = apre(m, W, H, Math.max(4, Math.round(0.085 * ppm))), tieni = new Uint8Array(W * H), lungo = 1.15 * alt;
      const corse = (N, K, P) => { for (let a = 0; a < N; a++) for (let b = 0, n = 0; b <= K; b++) { if (b < K && m[P(a, b)]) n++; else { if (n > lungo) for (let q = b - n; q < b; q++) tieni[P(a, q)] = 1; n = 0; } } };
      corse(H, W, (a, b) => a * W + b); corse(W, H, (a, b) => b * W + a);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (!spesso[i] && !tieni[i]) o[(y + y0) * w + x + x0] = Math.max(f, o[(y + y0) * w + x + x0]); }
    }
    return o;
  }
  /* di quanti gradi è storto il disegno (−15…15), dalle direzioni dei bordi netti */
  function inclinazione(g, w, h) {
    const punti = [], isto = new Float64Array(180);   // mezzo grado, modulo 90°
    for (let y = 2; y < h - 2; y += 2) for (let x = 2; x < w - 2; x += 2) {
      const i = y * w + x, a = g[i - w - 2] + 2 * g[i - 2] + g[i + w - 2], b = g[i - w + 2] + 2 * g[i + 2] + g[i + w + 2],
        c = g[i - 2 * w - 1] + 2 * g[i - 2 * w] + g[i - 2 * w + 1], d = g[i + 2 * w - 1] + 2 * g[i + 2 * w] + g[i + 2 * w + 1];
      const gx = b - a, gy = d - c, m = Math.hypot(gx, gy);
      if (m > 160) punti.push([x, y, Math.abs(gy) > Math.abs(gx)]), isto[Math.round(((Math.atan2(gy, gx) * 180 / Math.PI + 360) % 90) * 2) % 180] += m;
    }
    const v = i => { let s = 0; for (let j = -2; j <= 2; j++) s += isto[(i + j + 180) % 180] * (3 - Math.abs(j)); return s; };
    let grosso = 0; for (let i = -30; i <= 30; i++) if (v(i) > v(grosso)) grosso = i;
    // fino: con l'angolo giusto i punti dei bordi dritti cadono tutti sulle stesse righe
    const passo = Math.max(1, Math.floor(punti.length / 30000)), tot = new Float64Array(2 * (w + h)); let best = 0, top = -1;
    for (let q = -20; q <= 20; q++) {
      const a = (grosso / 2 + q / 10) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); let voto = 0;
      for (const oriz of [true, false]) {
        tot.fill(0);
        for (let i = 0; i < punti.length; i += passo) { const [x, y, o] = punti[i]; if (o === oriz) tot[Math.round(oriz ? y * c - x * s : x * c + y * s) + h] += 1; }
        for (const t of tot) voto += t * t;
      }
      if (voto > top) { top = voto; best = grosso / 2 + q / 10; }
    }
    return punti.length ? best : 0;
  }
  function ruota(g, w, h, gradi) {   // raddrizza attorno al centro, stessa misura del foglio
    const c = Math.cos(gradi * Math.PI / 180), s = Math.sin(gradi * Math.PI / 180), o = new Uint8Array(w * h).fill(255), cx = w / 2, cy = h / 2;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const u = cx + (x - cx) * c - (y - cy) * s, v = cy + (x - cx) * s + (y - cy) * c, a = Math.max(0, Math.min(w - 2, Math.floor(u))), b = Math.max(0, Math.min(h - 2, Math.floor(v)));
      const p = Math.max(0, Math.min(1, u - a)), q = Math.max(0, Math.min(1, v - b)), j = b * w + a;
      o[i] = (g[j] * (1 - p) + g[j + 1] * p) * (1 - q) + (g[j + w] * (1 - p) + g[j + w + 1] * p) * q;
    }
    return { g: o, dietro: ([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c], avanti: ([x, y]) => [cx + (x - cx) * c + (y - cy) * s, cy - (x - cx) * s + (y - cy) * c] };
  }

  /* ---------- 2. muri ---------- */
  function senzaPezzetti(m, w, h, minimo) {   // scritte, pilastrini, macchie
    const { id, z } = zone(m, w, h, 1), o = new Uint8Array(w * h);
    for (let i = 0; i < o.length; i++) if (id[i]) { const c = z[id[i]]; o[i] = +(Math.max(c.x1 - c.x0, c.y1 - c.y0) >= minimo); }
    return o;
  }
  /* segno più scuro della soglia, senza le scritte: pezzi piccoli o bassi e lunghi, non pieni come lo è un tratto di muro */
  function scuro(n, soglia, w, h, ppm) {
    const m = n.map(v => +(v < soglia * 200)), { id, z } = zone(m, w, h, 1), grosso = apre(m, w, h, Math.max(4, Math.round(0.08 * ppm))), g = new Uint32Array(z.length);
    for (let i = 0; i < m.length; i++) if (grosso[i]) g[id[i]]++;
    const via = z.map((c, i) => { if (!c || g[i] > 0.6 * c.area) return false; const a = c.x1 - c.x0 + 1, b = c.y1 - c.y0 + 1, lungo = Math.max(a, b) / ppm, basso = Math.min(a, b) / ppm; return (lungo < 0.45 || (basso < 0.4 && lungo < 2.5)); });
    for (let i = 0; i < m.length; i++) if (id[i] && via[id[i]]) m[i] = 0;
    return m;
  }
  /* quanto del bordo di ogni zona è fatto di tratti dritti (0-1): i muri sì, gli archi delle porte no */
  function dritte(id, z, w, h, ppm) {
    const tot = new Uint32Array(z.length), dr = new Uint32Array(z.length), min = Math.max(4, 0.12 * ppm), I = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : id[y * w + x]);
    for (const [A, B, P, d] of [[w, h, (a, b) => [a, b], [0, -1]], [w, h, (a, b) => [a, b], [0, 1]], [h, w, (a, b) => [b, a], [-1, 0]], [h, w, (a, b) => [b, a], [1, 0]]])
      for (let b = 0; b < B; b++) for (let a = 0, n = 0, ora = 0; a <= A; a++) {
        const [x, y] = P(a, b), q = a < A ? I(x, y) : 0, k = q > 0 && I(x + d[0], y + d[1]) !== q ? q : 0;
        if (k !== ora) { if (ora) { tot[ora] += n; if (n >= min) dr[ora] += n; } ora = k; n = 0; }
        if (k) n++;
      }
    return i => (tot[i] ? dr[i] / tot[i] : 0);
  }
  /* solo i tratti dritti lunghi almeno 30 cm, ricuciti dove la linea è interrotta: via archi delle porte, lettere, macchie */
  function dritti(m, w, h, ppm) {
    const L = Math.round(0.3 * ppm), o = finestra(m, w, h, 5, false), corse = (s, W, H) => {
      const t = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0, n = 0; x <= W; x++) { if (x < W && s[y * W + x]) n++; else { if (n >= L) t.fill(1, y * W + x - n, y * W + x); n = 0; } }
      return t;
    };
    const a = corse(o, w, h), b = gira(corse(gira(o, w, h), h, w), h, w), r = a.map((v, i) => v | b[i]);
    return finestra(r, w, h, 3, true);
  }
  const MODI = {
    pieni: (n, w, h, ppm, { soglia, k }) => senzaPezzetti(apre(scuro(n, soglia, w, h, ppm), w, h, k), w, h, 0.35 * ppm),
    /* muro disegnato con due linee: lo spazio stretto fra loro è muro */
    doppi(n, w, h, ppm, { soglia, k, dritte: soloDritte }) {
      const s0 = scuro(n, soglia, w, h, ppm), segno = soloDritte ? dritti(s0, w, h, ppm) : s0, linee = soloDritte ? segno : finestra(segno, w, h, 2, false), { id, z } = zone(linee, w, h, 0), d = distanza(linee, w, h), raggio = new Uint16Array(z.length), dritta = dritte(id, z, w, h, ppm);
      for (let i = 0; i < d.length; i++) if (d[i] > raggio[id[i]]) raggio[id[i]] = d[i];
      // stretta, dritta e più lunga che larga (non il quadratino fra due porte aperte)
      const stretta = z.map((c, i) => { const l = raggio[i] / 3 * 2 / ppm; return !!c && !c.bordo && l < 0.5 && dritta(i) > 0.6 && (l < 0.2 || c.area > 1.8 * (l * ppm) ** 2); });
      const muro = segno.map((s, i) => +(s || linee[i] || stretta[id[i]]));
      return senzaPezzetti(apre(muro, w, h, k), w, h, 0.35 * ppm);
    },
    /* schizzo: ogni linea lunga è un muro */
    linee: (n, w, h, ppm, { soglia }) => senzaPezzetti(dritti(scuro(n, soglia, w, h, ppm), w, h, ppm), w, h, 0.35 * ppm),
  };

  /* ---------- 3. porte e finestre ---------- */
  /* testata di muro che guarda verso il vuoto in (x,y): quanto è larga e se il muro «gira dietro» ai due capi */
  function testata(m, w, h, x, y, verso, max) {
    let n = 1, liberi = 0;
    for (const s of [-1, 1]) {
      let cx = x, cy = y;
      for (;;) {
        const ny = cy + s; if (ny < 0 || ny >= h) break;
        let t = null;
        for (const dx of [0, -verso, verso, -2 * verso, 2 * verso]) { const X = cx + dx; if (X < 1 || X >= w - 1 || Math.abs(X - x) > 4) continue; if (m[ny * w + X] && !m[ny * w + X + verso]) { t = X; break; } }
        if (t === null) { const X = cx - 3 * verso; if (X >= 0 && X < w && !m[ny * w + X]) liberi++; break; }
        cx = t; cy = ny;
        if (++n > max) return null;
      }
    }
    return { n, liberi };
  }
  function chiudiVerso(m, segno, w, h, ppm, largo, out, girato) {
    const max = 0.62 * ppm, min = Math.max(3, 0.04 * ppm);
    for (let y = 0; y < h; y++) {
      let ult = -1;
      for (let x = 0; x < w; x++) {
        if (!m[y * w + x]) continue;
        const L = x - ult - 1;
        if (ult >= 0 && L > 2 && L <= 4.5 * ppm) {
          const a = testata(m, w, h, ult, y, 1, max), b = testata(m, w, h, x, y, -1, max), A = a && a.n >= min && a.liberi, B = b && b.n >= min && b.liberi;
          let ok = false;
          // nicchia sotto una finestra: due spallette uguali e poco profonde
          if (A && B && L <= 2.6 * ppm && Math.abs(a.n - b.n) <= 0.05 * ppm && a.n <= 0.32 * ppm) ok = true;
          else if (A || B) {
            if (L <= largo * ppm) ok = Math.max(A || 0, B || 0) === 2;
            else if (A && B && A + B > 2) {
              ok = L <= 1.6 * largo * ppm;
              if (!ok) {   // finestre e porte-finestre larghe: lungo il vuoto corre una linea
                let s = 0;
                for (let i = ult + 1; i < x; i++) { let t = 0; for (let q = -3; q <= 3 && !t; q++) { const Y = y + q; if (Y >= 0 && Y < h) t = segno[Y * w + i]; } s += t; }
                ok = s > 0.85 * L;
              }
            }
          }
          if (ok) for (let i = ult + 1; i < x; i++) out[girato ? i * h + y : y * w + i] = 1;
        }
        ult = x;
      }
    }
  }
  function chiudi(m, segno, w, h, ppm, largo = 1.15) {
    const o = m.slice();
    chiudiVerso(m, segno, w, h, ppm, largo, o, false);
    chiudiVerso(gira(m, w, h), gira(segno, w, h), h, w, ppm, largo, o, true);
    return o;
  }

  /* ---------- 4. dallo spazio chiuso agli angoli ---------- */
  function contorno(m, w, h) {   // bordo esterno della zona più grande, sugli spigoli dei pixel
    const { id, z } = zone(m, w, h, 1); if (z.length < 2) return null;
    const c = z.slice(1).reduce((a, b) => (b.area > a.area ? b : a)), pieno = (x, y) => x >= 0 && y >= 0 && x < w && y < h && id[y * w + x] === c.n;
    let x = c.x0, y = c.y0; while (!pieno(x, y)) x++;
    const D = [[1, 0], [0, 1], [-1, 0], [0, -1]], x0 = x, y0 = y, pt = [[x, y]]; let d = 0;
    for (let giri = 0; giri < 4 * w * h; giri++) {
      x += D[d][0]; y += D[d][1];
      if (x === x0 && y === y0) break;
      // davanti a sinistra e a destra del nuovo spigolo
      const sx = [[0, -1], [0, 0], [-1, 0], [-1, -1]][d], dx = [[0, 0], [-1, 0], [-1, -1], [0, -1]][d];
      const s = pieno(x + sx[0], y + sx[1]), r = pieno(x + dx[0], y + dx[1]), prima = d;
      if (s && r) d = (d + 3) % 4; else if (!r) d = (d + 1) % 4;
      if (d !== prima) pt.push([x, y]);
    }
    return pt;
  }
  function semplifica(v, eps) {   // Douglas-Peucker su linea chiusa
    const dist = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)) : 0; return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
    const dp = (i, j, o) => { let k = -1, m = eps; for (let q = i + 1; q < j; q++) { const d = dist(v[q], v[i], v[j]); if (d > m) { m = d; k = q; } } if (k > 0) { dp(i, k, o); o.push(v[k]); dp(k, j, o); } };
    let lon = 0; v.forEach((p, i) => { if (Math.hypot(p[0] - v[0][0], p[1] - v[0][1]) > Math.hypot(v[lon][0] - v[0][0], v[lon][1] - v[0][1])) lon = i; });
    v = [...v, v[0]]; const o = [v[0]]; dp(0, lon, o); o.push(v[lon]); dp(lon, v.length - 1, o);
    return o;
  }
  /* lati quasi dritti → dritti; gradini più piccoli di «min» tolti */
  function squadra(v, min) {
    const verso = (a, b) => { const g = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0])) * 180 / Math.PI, L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = L < 4 * min ? 25 : 10; return Math.min(g, 180 - g) < t ? "o" : Math.abs(g - 90) < t ? "v" : "s"; };
    for (let giro = 0; giro < 60 && v.length > 4; giro++) {
      const n = v.length;
      const lati = v.map((a, i) => { const b = v[(i + 1) % n], t = verso(a, b), L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, t, L, q: t === "o" ? (a[1] + b[1]) / 2 : (a[0] + b[0]) / 2 }; });
      let l2 = [];   // lati consecutivi con lo stesso verso e quasi in linea: uno solo
      for (const l of lati) {
        const p = l2[l2.length - 1];
        if (p && p.t === l.t && l.t !== "s" && Math.abs(p.q - l.q) < min) { p.q = (p.q * p.L + l.q * l.L) / (p.L + l.L); p.L += l.L; p.b = l.b; } else l2.push({ ...l });
      }
      if (l2.length > 3) { const p = l2[l2.length - 1], l = l2[0]; if (p.t === l.t && l.t !== "s" && Math.abs(p.q - l.q) < min) { l.q = (p.q * p.L + l.q * l.L) / (p.L + l.L); l.L += p.L; l.a = p.a; l2.pop(); } }
      // il gradino più corto fra due lati paralleli sparisce: i due lati diventano uno
      let corto = -1;
      l2.forEach((l, i) => { const p = l2[(i - 1 + l2.length) % l2.length], s = l2[(i + 1) % l2.length]; if (l.L < min && p.t === s.t && p.t !== "s" && l2.length > 4 && (corto < 0 || l.L < l2[corto].L)) corto = i; });
      if (corto >= 0) {
        const N = l2.length, p = l2[(corto - 1 + N) % N], s = l2[(corto + 1) % N];
        p.q = p.L >= s.L ? p.q : s.q; p.L += s.L; p.b = s.b; l2 = l2.filter(l => l !== l2[corto] && l !== s);
      }
      const r = [];
      l2.forEach((l, i) => {
        const p = l2[(i - 1 + l2.length) % l2.length];
        if (p.t === l.t && l.t !== "s") { if (l.t === "o") r.push([l.a[0], p.q], [l.a[0], l.q]); else r.push([p.q, l.a[1]], [l.q, l.a[1]]); return; }
        const su = (k, q) => (k.t === "o" ? [k.b[0] === k.a[0] ? q[0] : q[0], k.q] : k.t === "v" ? [k.q, q[1]] : q);
        r.push(p.t !== "s" && l.t !== "s" ? [p.t === "v" ? p.q : l.q, p.t === "o" ? p.q : l.q] : p.t !== "s" ? su(p, l.a) : su(l, l.a));
      });
      const uguale = r.length === v.length && r.every((q, i) => Math.hypot(q[0] - v[i][0], q[1] - v[i][1]) < 0.01);
      v = r;
      if (uguale) break;
    }
    return v;
  }
  const areaDi = v => { let a = 0; v.forEach((p, i) => { const q = v[(i + 1) % v.length]; a += p[0] * q[1] - q[0] * p[1]; }); return Math.abs(a / 2); };
  function forma(m, w, h, ppm) {   // maschera di una stanza → vertici
    const k = Math.max(3, Math.round(0.3 * ppm)), pulita = apre(m, w, h, k);
    const c = contorno(pulita, w, h) || contorno(m, w, h); if (!c || c.length < 4) return null;
    const v = squadra(semplifica(c, 0.06 * ppm), 0.13 * ppm);
    return v.length >= 3 ? v : null;
  }
  /* ritaglio della zona n con un bordo vuoto attorno */
  function ritaglia(id, w, c) {
    const W = c.x1 - c.x0 + 3, H = c.y1 - c.y0 + 3, m = new Uint8Array(W * H);
    for (let y = c.y0; y <= c.y1; y++) for (let x = c.x0; x <= c.x1; x++) if (id[y * w + x] === c.n) m[(y - c.y0 + 1) * W + x - c.x0 + 1] = 1;
    return { m, W, H };
  }
  function riempiti(m, w, h) { const { z } = zone(m, w, h, 0); return z.slice(1).filter(c => !c.bordo).reduce((s, c) => s + c.area, 0); }   // area dei buchi
  /* scale: almeno 5 righe parallele da un muro all'altro, a passo di gradino */
  function scala(t, segno, w, c, ppm) {
    for (const o of [true, false]) {
      const N = o ? t.H : t.W, K = o ? t.W : t.H; let righe = [], dentro = false;
      for (let i = 0; i < N; i++) {
        let n = 0, s = 0;
        for (let j = 0; j < K; j++) { const x = o ? j : i, y = o ? i : j; if (!t.m[y * t.W + x]) continue; n++; s += segno[(y + c.y0 - 1) * w + x + c.x0 - 1]; }
        const si = n > 0.5 * ppm && s > 0.8 * n; if (si && !dentro) righe.push(i); dentro = si;
      }
      const passi = righe.slice(1).map((r, i) => (r - righe[i]) / ppm).filter(p => p > 0.18 && p < 0.42);
      if (passi.length >= 4) return true;
    }
    return false;
  }
  function stanzeDa(m, segno, w, h, ppm) {
    const { id, z } = zone(m, w, h, 0), d = distanza(m, w, h), raggio = new Uint16Array(z.length), out = [];
    for (let i = 0; i < d.length; i++) if (d[i] > raggio[id[i]]) raggio[id[i]] = d[i];
    for (const c of z.slice(1)) {
      const mq = c.area / ppm / ppm;
      if (c.bordo || mq < 0.7 || mq > 250 || raggio[c.n] / 3 < 0.3 * ppm) continue;
      const t = ritaglia(id, w, c), buchi = riempiti(t.m, t.W, t.H) / ppm / ppm;
      if (buchi > 0.35 * mq + 1) continue;   // gira attorno alla casa: è fuori
      const v = forma(t.m, t.W, t.H, ppm); if (!v) continue;
      const a = areaDi(v) / ppm / ppm; if (a < 0.6) continue;
      out.push({ pt: v.map(([x, y]) => [x + c.x0 - 1, y + c.y0 - 1]), mq: a, bonta: Math.max(0, 1 - Math.abs(a - mq - buchi) / mq) * Math.max(0.2, 1 - Math.max(0, v.length - 6) / 24), scale: scala(t, segno, w, c, ppm) });
    }
    return out;
  }
  /* foto sgranata? si guarda quanto cambia il fondo chiaro togliendo la grana */
  function grana(a, b) { let s = 0, n = 0; for (let i = 0; i < a.length; i += 7) if (b[i] > 185) { s += Math.abs(a[i] - b[i]); n++; } return s / Math.max(1, n) > 1.5; }
  const voto = (ss, peso) => peso * ss.reduce((s, r) => s + Math.min(r.mq, 40) ** 0.7 * r.bonta ** 2 * (r.mq < 1.5 ? 0.4 : 1), 0);

  /* pezzetti di muro staccati da tutto: tanti = sono scritte o mobili scambiati per muri */
  const briciole = (m, w, h, ppm) => zone(m, w, h, 1).z.slice(1).filter(c => Math.max(c.x1 - c.x0, c.y1 - c.y0) < 1.2 * ppm).length;

  const PROVE = [["pieni", { soglia: 0.86, k: 0.07 }, 1], ["pieni", { soglia: 0.86, k: 0.1 }, 1], ["pieni", { soglia: 0.55, k: 0.07 }, 1], ["pieni", { soglia: 0.55, k: 0.1 }, 1],
    ["doppi", { soglia: 0.86, k: 0.07 }, 0.85], ["doppi", { soglia: 0.7, k: 0.07 }, 0.85], ["doppi", { soglia: 0.93, k: 0.08, dritte: true, riserva: true }, 0.8], ["linee", { soglia: 0.9, riserva: true }, 0.9]];
  /* g: grigi 0-255 (w×h), ppm: pixel per metro. Foglio raddrizzato e reso uniforme: qui si cercano i muri e si leggono le scritte */
  function prepara(g, w, h, ppm) {
    const gradi = inclinazione(g, w, h), giro = Math.abs(gradi) > 0.25 ? ruota(g, w, h, gradi) : null;
    const n0 = normalizza(giro ? giro.g : g, w, h, ppm), n1 = sfoca(n0, w, h);
    return { n: grana(n0, n1) ? n1 : n0, w, h, ppm, gradi, avanti: giro ? giro.avanti : q => q, dietro: giro ? giro.dietro : q => q };
  }
  /* dove ci sono scritte orizzontali: lettere vicine, alte uguali e in fila. Restituisce [{q: riquadro, alto, grigi, w, h}],
     con il ritaglio già ripulito dalle linee che gli passano accanto */
  function scritte(f) {
    const { n, w, h, ppm } = f, m = n.map(v => +(v < 150)), { id, z } = zone(m, w, h, 1), L = [];
    for (const c of z.slice(1)) {
      const a = c.x1 - c.x0 + 1, b = c.y1 - c.y0 + 1;
      if (b >= Math.max(6, 0.07 * ppm) && b <= 0.5 * ppm && a <= 11 * b && a >= 0.08 * b && c.area < 0.85 * a * b + 12) L.push({ x0: c.x0, y0: c.y0, x1: c.x1 + 1, y1: c.y1 + 1, n: [c.n], larga: a / b });
    }
    L.sort((a, b) => a.x0 - b.x0);
    for (let cambia = true; cambia;) {
      cambia = false;
      for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const a = L[i], b = L[j], ha = a.y1 - a.y0, hb = b.y1 - b.y0, H = Math.max(ha, hb);
        if (Math.min(ha, hb) < 0.6 * H || Math.abs(a.y1 + a.y0 - b.y1 - b.y0) > 0.5 * H || Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1) > 0.85 * H) continue;
        L[i] = { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), n: a.n.concat(b.n), larga: 0 }; L.splice(j--, 1); cambia = true;
      }
    }
    return L.filter(g => (g.n.length > 1 || g.larga > 2.2) && g.x1 - g.x0 > 1.1 * (g.y1 - g.y0)).sort((a, b) => (b.x1 - b.x0) - (a.x1 - a.x0)).slice(0, 70).map(g => {
      const b = 3, x0 = Math.max(0, g.x0 - b), y0 = Math.max(0, g.y0 - b), W = Math.min(w, g.x1 + b) - x0, H = Math.min(h, g.y1 + b) - y0, grigi = new Uint8Array(W * H), altri = new Uint8Array(W * H), miei = new Set(g.n);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y + y0) * w + x + x0; altri[y * W + x] = +(id[i] && !miei.has(id[i])); grigi[y * W + x] = altri[y * W + x] ? 200 : n[i]; }
      return { q: [g.x0, g.y0, g.x1, g.y1], alto: g.y1 - g.y0, grigi, altri, x: x0, y: y0, w: W, h: H };
    });
  }
  /* scritte: quelle di scritte() e i riquadri [x0,y0,x1,y1] delle parole lette. Restituisce {stanze: [{pt, mq, scale}], …} con
     i vertici sempre sul foglio raddrizzato: dietro() li riporta sull'immagine */
  function analizza(f, scritte = [], quali = PROVE) {
    const { w, h, ppm } = f, n = scritte.length ? cancella(f.n, w, h, ppm, scritte) : f.n, segno = scuro(n, 0.86, w, h, ppm), mq = l => l.reduce((s, r) => s + r.mq, 0);
    let best = null; const letture = [];
    for (const [modo, o, peso] of quali) {
      const m = MODI[modo](n, w, h, ppm, { ...o, k: Math.max(3, Math.round((o.k || 0) * ppm)) }), ss = stanzeDa(chiudi(m, segno, w, h, ppm), segno, w, h, ppm);
      const v = voto(ss, peso) - 0.5 * Math.max(0, briciole(m, w, h, ppm) - 3), l = { modo, o, muri: m, stanze: ss, voto: v };
      letture.push(l);
      // i modi di riserva (ogni linea è un muro, linee ricucite) solo quando gli altri non vedono la casa: se no anche quote e mobili farebbero stanze
      if (o.riserva && best && mq(best.stanze) > 0.6 * mq(ss)) continue;
      if (!best || v > best.voto) best = l;
    }
    return { ...f, segno, letture: letture.sort((a, b) => (b === best) - (a === best) || b.voto - a.voto), stanze: best.stanze, modo: best.modo };
  }
  /* tocco dentro una stanza non trovata: si allargano man mano i passaggi da chiudere. «piene» = stanze già disegnate */
  function daTocco(a, x, y, piene = []) {
    const { w, h, ppm, segno } = a, i = Math.floor(y) * w + Math.floor(x);
    if (x < 0 || y < 0 || x >= w || y >= h) return null;
    for (const largo of [1.15, 2, 3]) for (const l of a.letture.slice(0, 5)) {
      const m = l.muri.slice(); for (const pt of piene) riempi(m, w, h, pt);
      if (m[i]) continue;
      const { id, z } = zone(chiudi(m, segno, w, h, ppm, largo), w, h, 0), c = z[id[i]];
      if (!c || c.bordo || c.area < 0.6 * ppm * ppm || c.area > 150 * ppm * ppm) continue;
      const t = ritaglia(id, w, c); if (riempiti(t.m, t.W, t.H) > 0.35 * c.area + ppm * ppm) continue;
      const v = forma(t.m, t.W, t.H, ppm); if (v) return v.map(([p, q]) => [p + c.x0 - 1, q + c.y0 - 1]);
    }
    return null;
  }

  /* ---------- unire e dividere stanze già disegnate (poligoni) ---------- */
  function riempi(m, w, h, pt) {
    for (let y = Math.max(0, Math.floor(Math.min(...pt.map(q => q[1])))); y < Math.min(h, Math.max(...pt.map(q => q[1]))); y++) {
      const xs = []; pt.forEach((a, i) => { const b = pt[(i + 1) % pt.length], Y = y + 0.5; if ((a[1] > Y) !== (b[1] > Y)) xs.push(a[0] + (Y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])); });
      xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.round(xs[k])); x < Math.min(w, Math.round(xs[k + 1])); x++) m[y * w + x] = 1;
    }
  }
  function tela(poligoni, ppm) {   // maschera dei poligoni, con un metro di margine
    const xs = poligoni.flat().map(q => q[0]), ys = poligoni.flat().map(q => q[1]), dx = Math.min(...xs) - ppm, dy = Math.min(...ys) - ppm, w = Math.ceil(Math.max(...xs) - dx + ppm), h = Math.ceil(Math.max(...ys) - dy + ppm), m = new Uint8Array(w * h);
    for (const p of poligoni) riempi(m, w, h, p.map(([x, y]) => [x - dx, y - dy]));
    return { m, w, h, dx, dy };
  }
  /* due stanze vicine in una sola: il muro fra loro (fino a mezzo metro) sparisce. null se non si toccano */
  function unisci(p, q, ppm) {
    const { m, w, h, dx, dy } = tela([p, q], ppm);
    for (const k of [0.15, 0.3, 0.55]) {
      const K = 2 * Math.round(k * ppm / 2) + 1, u = finestra(finestra(m, w, h, K, false), w, h, K, true);
      if (zone(u, w, h, 1).z.length !== 2) continue;
      const v = forma(u, w, h, ppm); return v && v.map(([x, y]) => [x + dx, y + dy]);
    }
    return null;
  }
  /* una stanza in due, lungo la riga a-b (dritta se è quasi dritta). null se la riga non la attraversa */
  function dividi(p, a, b, ppm) {
    const g = Math.abs(Math.atan2(b[1] - a[1], b[0] - a[0])) * 180 / Math.PI;
    if (Math.min(g, 180 - g) < 12) a = [a[0], (a[1] + b[1]) / 2], b = [b[0], a[1]]; else if (Math.abs(g - 90) < 12) a = [(a[0] + b[0]) / 2, a[1]], b = [a[0], b[1]];
    const { m, w, h, dx, dy } = tela([p], ppm), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, piu = 0.6 * ppm, s = 0.05 * ppm;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const X = x + 0.5 + dx - a[0], Y = y + 0.5 + dy - a[1], t = X * ux + Y * uy; if (t > -piu && t < L + piu && Math.abs(X * uy - Y * ux) < s) m[y * w + x] = 0; }
    const { id, z } = zone(m, w, h, 1), cc = z.slice(1).filter(c => c.area > 0.5 * ppm * ppm); if (cc.length !== 2) return null;
    const vv = cc.map(c => { const t = ritaglia(id, w, c), v = forma(t.m, t.W, t.H, ppm); return v && v.map(([x, y]) => [x + c.x0 - 1 + dx, y + c.y0 - 1 + dy]); });
    return vv.every(Boolean) ? vv : null;
  }
  return { prepara, scritte, analizza, daTocco, unisci, dividi };
})();
if (typeof module !== "undefined") module.exports = Riconosci;
