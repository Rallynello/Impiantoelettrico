/* Piantine inventate per provare il riconoscimento delle stanze: la stessa casa disegnata in tanti modi.
   Gira nella pagina: usa MODELLI e S_PX dell'app. Restituisce il disegno e le stanze vere, in metri. */
module.exports = (stile = {}, casa = "tri") => {
  const m = MODELLI[casa], B = 1.5, scala = stile.scala || S_PX, est = 0.3, int = 0.1;
  const cv = document.createElement("canvas"); cv.width = Math.round((m.larg + 2 * B) * scala); cv.height = Math.round((m.alt + 2 * B) * scala);
  const cx = cv.getContext("2d"); cx.fillStyle = stile.foglio || "#fff"; cx.fillRect(0, 0, cv.width, cv.height);
  let seme = 7; const caso = () => ((seme = (seme * 16807) % 2147483647) / 2147483647 - 0.5);
  const X = v => (v + B) * scala, linea = Math.max(1, (stile.tratto || 0.015) * scala);
  const riga = (...p) => { cx.beginPath(); p.forEach(([x, y], i) => (i ? cx.lineTo(X(x), X(y)) : cx.moveTo(X(x), X(y)))); cx.stroke(); };
  // muri: segmenti [x0,y0,x1,y1] sull'asse, interrotti da porte e finestre
  const fuori = v => v === 0 || v === m.larg || v === m.alt, muri = new Map();
  for (const [, x0, y0, x1, y1] of m.stanze) for (const [o, q, a, b] of [["o", y0, x0, x1], ["o", y1, x0, x1], ["v", x0, y0, y1], ["v", x1, y0, y1]]) { const k = o + q; muri.set(k, [...(muri.get(k) || []), [a, b]]); }
  const pezzi = [], vuoti = [];
  const luce = [];   // finestre: una per stanza, in mezzo al primo lato esterno
  for (const [n, x0, y0, x1, y1] of m.stanze) {
    const l = [["o", 0, y0 === 0, x0, x1], ["o", m.alt, y1 === m.alt, x0, x1], ["v", 0, x0 === 0, y0, y1], ["v", m.larg, x1 === m.larg, y0, y1]].find(q => q[2] && q[4] - q[3] > 1.6 && !(n === "Ingresso"));
    if (l) { const c = (l[3] + l[4]) / 2, r = l[4] - l[3] > 3.5 ? 0.9 : 0.5; luce.push([l[0], l[1], c - r, c + r]); }
  }
  for (const [k, tratti] of muri) {
    const o = k[0], q = +k.slice(1), s = fuori(q) && (q === 0 || q === (o === "o" ? m.alt : m.larg)) ? est : int; tratti.sort((a, b) => a[0] - b[0]);
    const uniti = []; for (const [a, b] of tratti) { const u = uniti[uniti.length - 1]; if (u && a <= u[1]) u[1] = Math.max(u[1], b); else uniti.push([a, b]); }
    const porte = m.porte.filter(([x, y]) => (o === "o" ? y : x) === q).map(([x, y]) => { const c = o === "o" ? x : y; return [c - 0.4, c + 0.4, "porta"]; });
    const fin = luce.filter(l => l[0] === o && l[1] === q).map(l => [l[2], l[3], "finestra"]);
    for (const [a, b] of uniti) {
      let t = a - s / 2; const tagli = [...porte, ...fin].filter(p => p[0] > a - 0.3 && p[1] < b + 0.3).sort((p, r) => p[0] - r[0]);
      for (const p of tagli) { pezzi.push([o, q, t, p[0], s]); vuoti.push([o, q, p[0], p[1], s, p[2]]); t = p[1]; }
      pezzi.push([o, q, t, b + s / 2, s]);
    }
  }
  const rett = ([o, q, a, b, s]) => (o === "o" ? [a, q - s / 2, b, q + s / 2] : [q - s / 2, a, q + s / 2, b]);
  const riempi = (l, c) => { cx.fillStyle = c; for (const p of l) { const [x0, y0, x1, y1] = rett(p); cx.fillRect(X(x0), X(y0), X(x1) - X(x0), X(y1) - X(y0)); } };
  if (stile.colori) m.stanze.forEach(([, x0, y0, x1, y1], i) => { cx.fillStyle = ["#F3E3C8", "#D9E7F2", "#E6E0EE", "#DDEBD5"][i % 4]; cx.fillRect(X(x0), X(y0), X(x1) - X(x0), X(y1) - X(y0)); });
  cx.strokeStyle = "#222"; cx.lineWidth = linea;
  const G = [];   // mobili: rettangoli in metri
  if (stile.mobili) for (const [n, x0, y0, x1, y1] of m.stanze) {
    if (/Camer/.test(n)) G.push([x0 + 0.5, y1 - 2.4, x0 + 2.1, y1 - 0.4], [x0 + 0.6, y1 - 0.8, x0 + 1.2, y1 - 0.45], [x0 + 0.2, y0 + 0.2, x0 + 2.2, y0 + 0.8]);
    if (n === "Soggiorno") G.push([x0 + 1, y0 + 1, x0 + 3.2, y0 + 1.9], [x0 + 1.6, y0 + 2.6, x0 + 3, y0 + 3.5], [x0 + 1.8, y0 + 2.2, x0 + 2.2, y0 + 2.55]);
    if (n === "Cucina") G.push([x0 + 0.2, y1 - 0.8, x1 - 0.1, y1 - 0.2], [x0 + 0.9, y1 - 0.7, x0 + 1.4, y1 - 0.3], [x0 + 0.2, y0 + 0.8, x0 + 0.8, y1 - 0.8]);
    if (/Bagno/.test(n)) { G.push([x1 - 0.9, y1 - 1, x1 - 0.1, y1 - 0.2]); cx.beginPath(); cx.ellipse(X(x0 + 0.5), X(y1 - 0.6), 0.2 * scala, 0.28 * scala, 0, 0, 7); cx.stroke(); }
  }
  for (const [a, b, c, d] of G) { if (stile.mobili === "pieni") { cx.fillStyle = "#C9B79C"; cx.fillRect(X(a), X(b), (c - a) * scala, (d - b) * scala); } cx.strokeRect(X(a), X(b), (c - a) * scala, (d - b) * scala); }
  if (stile.muri === "doppi") {   // contorno: prima nero largo, poi bianco dentro
    const g = pezzi.map(([o, q, a, b, s]) => [o, q, a, b, s]); riempi(g, "#222");
    const dentro = linea / scala; cx.fillStyle = "#fff"; for (const p of g) { const [x0, y0, x1, y1] = rett(p); cx.fillRect(X(x0 + dentro), X(y0 + dentro), (x1 - x0 - 2 * dentro) * scala, (y1 - y0 - 2 * dentro) * scala); }
  } else if (stile.muri === "linea") {
    cx.lineWidth = 0.035 * scala;
    for (const [o, q, a, b] of pezzi) { cx.beginPath(); for (let t = 0; t <= 1.001; t += 0.1) { const u = a + (b - a) * t, z = q + caso() * 0.05; cx.lineTo(...(o === "o" ? [X(u), X(z)] : [X(z), X(u)])); } cx.stroke(); }
  } else riempi(pezzi, stile.muri || "#111");
  cx.lineWidth = linea;
  for (const p of vuoti) {
    const [o, q, a, b, s, cosa] = p, P = (u, v) => (o === "o" ? [u, v] : [v, u]);
    if (cosa === "finestra") for (const v of [q - s / 2, q, q + s / 2]) riga(P(a, v), P(b, v));
    else if (stile.porte !== false) { riga(P(a, q), P(a, q + (b - a))); cx.beginPath(); o === "o" ? cx.arc(X(a), X(q), (b - a) * scala, 0, Math.PI / 2) : cx.arc(X(q), X(a), (b - a) * scala, 0, Math.PI / 2); cx.stroke(); }
  }
  if (stile.quote) {
    riga([0.15, 0.7], [m.stanze[0][3], 0.7]); riga([0.7, 0.15], [0.7, m.stanze[0][4]]); riga([0, -0.8], [m.larg, -0.8]); riga([-0.8, 0], [-0.8, m.alt]);
    riga([-1.3, -1.3], [m.larg + 1.3, -1.3], [m.larg + 1.3, m.alt + 1.3], [-1.3, m.alt + 1.3], [-1.3, -1.3]);
  }
  if (stile.nomi !== false) {
    cx.fillStyle = "#111"; cx.textAlign = "center"; cx.font = `${Math.round(0.24 * scala)}px sans-serif`;
    for (const [n, x0, y0, x1, y1] of m.stanze) { const t = (stile.nomi || (s => s.toUpperCase()))(n); cx.fillText(t, X((x0 + x1) / 2), X((y0 + y1) / 2) + (stile.mobili ? 0.1 * scala : 0)); }
  }
  let fine = cv;
  if (stile.foto) {   // foto col telefono: storta, con un'ombra, sgranata
    const f = document.createElement("canvas"); f.width = cv.width; f.height = cv.height; const c = f.getContext("2d", { willReadFrequently: true });
    c.fillStyle = "#e9e6df"; c.fillRect(0, 0, f.width, f.height); c.translate(f.width / 2, f.height / 2); c.rotate((stile.foto.gradi || 0) * Math.PI / 180); c.filter = "blur(0.8px)"; c.drawImage(cv, -f.width / 2, -f.height / 2); c.setTransform(1, 0, 0, 1, 0, 0); c.filter = "none";
    const d = c.getImageData(0, 0, f.width, f.height), D = d.data;
    for (let i = 0; i < D.length; i += 4) { const x = i / 4 % f.width, y = (i / 4 - x) / f.width, o = 0.95 - 0.45 * (x + y) / (f.width + f.height), r = caso() * 26; for (let k = 0; k < 3; k++) D[i + k] = D[i + k] * o + r; }
    c.putImageData(d, 0, 0); fine = f;
  }
  return { url: fine.toDataURL("image/jpeg", 0.85), pxm: scala, margine: B, stanze: m.stanze.map(([n, ...q]) => ({ n, q })), gradi: stile.foto ? stile.foto.gradi || 0 : 0, larg: m.larg, alt: m.alt };
};
