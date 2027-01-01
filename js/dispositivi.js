/* Aspetto dei componenti del quadro: disegno frontale realistico (sempre disponibile, anche senza rete) e foto.
   Le foto sono dei produttori: non sono copiate nell'app, si caricano dal loro sito solo nella vista «Foto».
   Dove manca, si può mettere una foto propria, che resta sul telefono. */
const FOTO_BTICINO = "https://dar.bticino.it/asset/Pictures/lg/", FOTO_SHELLY = "https://www.shelly.com/cdn/shop/files/";
const FOTO_CODICE = { GA8813A10: "BTI_GA8813A10.jpg", GA8813A16: "BTI_GA8813A16.jpg", GC8813F16: "BTI_GC8813F16.jpg", F72N63: "BTI_F72N63.jpg", F10AP2: "BTI_F10AP2.jpg", F321N: "BTI_F321N.jpg" };
const FOTO_MODULO = { SH4PM: "Shelly-Pro-4PM-main-image.png?v=1749538954", SHDC: "Shelly-Pro-Dual-Cover-Shutter-main-image.png?v=1727260148" };
const CHIAVE_FOTO = "ie-foto";
const TINTE = { "": "#6B6B70", bticino: "#E2711D", abb: "#D81E2C", schneider: "#2E9E4F", gewiss: "#1F4E9E" };

const Dispositivi = {
  mie() { return Prezzi._leggi(CHIAVE_FOTO); },
  /* {url, simile, mia} oppure null */
  foto(x, q) {
    const mia = this.mie()[Quadro.chiave(x, q)];
    if (mia) return { url: mia, mia: true };
    if (FOTO_MODULO[x.c]) return { url: FOTO_SHELLY + FOTO_MODULO[x.c] };
    if (q.marca !== "bticino") return null;
    const cod = Quadro.codice(x, q);
    if (cod && FOTO_CODICE[cod[0]]) return { url: FOTO_BTICINO + FOTO_CODICE[cod[0]] };
    if (x.c === "RCBO") return { url: FOTO_BTICINO + FOTO_CODICE[x.tipo === "F" ? "GC8813F16" : "GA8813A16"], simile: true };
    return null;
  },
  imposta(k, url) {
    const m = this.mie(); if (url) m[k] = url; else delete m[k];
    try { localStorage.setItem(CHIAVE_FOTO, JSON.stringify(m)); return true; } catch (e) { toast("Memoria piena: non riesco a salvare la foto"); return false; }
  },
  scegli(k, dopo) {
    const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*";
    inp.onchange = async () => {
      const f = inp.files[0]; if (!f) return;
      try {
        const img = await caricaImmagine(f), s = Math.min(1, 320 / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(img.width * s)); c.height = Math.max(1, Math.round(img.height * s));
        const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(img.src);
        if (this.imposta(k, c.toDataURL("image/jpeg", 0.82))) dopo();
      } catch (e) { toast("Non riesco ad aprire questa foto"); }
    };
    inp.click();
  },
  /* disegno frontale: 36 unità per modulo DIN, alto 100 */
  svg(x, q) {
    const tipo = baseQ(x), d = CATQ[x.c] || { m: 1, n: x.c, g: "Servizi" }, W = d.m * 36, r = ruoloQ(x), shelly = /^SH/.test(x.c), out = [], marca = (MARCHE_Q[q.marca || ""] || {}).nome || "";
    const T = (X, Y, s, t, c = "#1F2328", b = 600) => out.push(`<text x="${X}" y="${Y}" font-size="${s}" font-weight="${b}" fill="${c}" text-anchor="middle">${esc(t)}</text>`);
    const R = (X, Y, w, h, c, o = "", rx = 2) => out.push(`<rect x="${X}" y="${Y}" width="${w}" height="${h}" rx="${rx}" fill="${c}" ${o ? `stroke="${o}"` : ""}/>`);
    const C = (X, Y, ra, c, o = "") => out.push(`<circle cx="${X}" cy="${Y}" r="${ra}" fill="${c}" ${o ? `stroke="${o}"` : ""}/>`);
    const viti = () => { for (let i = 0; i < d.m; i++) for (const Y of [7, 93]) { C(18 + i * 36, Y, 4, "#C9CCD0", "#80858C"); out.push(`<path d="M${15.5 + i * 36} ${Y}h5" stroke="#555" stroke-width="1.2"/>`); } };
    const leva = (X, w) => { R(X - w / 2, 36, w, 38, "#2B2E33", "", 3); R(X - w / 2 + 2, 38, w - 4, 18, "#50555E", "#15171A", 2); R(X - w / 2 + 4, 40, w - 8, 2, "#8A909A", "", 1); T(X, 34, 6, "I", "#2E7D32", 800); T(X, 81, 6, "O", "#B71C1C", 800); };
    const nome = c => T(W / 2, 87, d.m > 1 ? 6.5 : 5, marca === "Generica" ? "" : marca.replace(" Electric", ""), c || TINTE[q.marca || ""] || "#6B6B70", 800);
    R(0.7, 0.7, W - 1.4, 98.6, shelly ? "#1D1E21" : x.c === "MORS" ? "#DDE5F2" : "#F7F7F4", shelly ? "#000" : "#989DA3", 3);
    if (shelly) {
      T(W / 2, 14, d.m > 1 ? 10 : 8, "Shelly", "#fff", 700);
      if (d.m > 1) { R(W * 0.14, 21, W * 0.72, 24, "#0A1A2B", "#33475E", 3); T(W / 2, 36, d.m > 2 ? 9 : 7.5, SIGLA_Q[x.c] || "", "#5CC8FF", 700); } else T(W / 2, 36, 8, SIGLA_Q[x.c] || "", "#5CC8FF", 700);
      const n = { SH4PM: 4, SHDC: 2, SH2PM: 2, SHDIM: 2, SHI4: 4, SH3EM: 3 }[x.c] || 1;
      for (let i = 0; i < n; i++) C(W * (i + 0.5) / n, 58, 2.6, "#3FB950");
      R(W / 2 - 8, 70, 16, 10, "#0C0D0F", "#4A4E55", 1.5);
    } else if (r || isGenQ(x)) {
      viti();
      const diff = r === "rcbo" || r === "diff" || tipo === "GEN_DIFF", In = x.In ? (["DIFF", "DIFF_RIARMO", "SEZ"].includes(tipo) ? x.In + "A" : x.c === "SALVAM" ? inQ(x) + "A" : (x.c === "MT4D" ? "D" : "C") + x.In) : "";
      if (x.c === "FUS") { R(8, 24, 20, 50, "#E2E3E0", "#989DA3", 3); R(14, 34, 8, 24, "#7FA7D9", "#4A6A90"); T(18, 20, 6, "10×38"); nome(); }
      else {
        const lx = diff || d.m === 1 ? (d.m === 1 ? 18 : 18 * d.m / 2) : W / 2;
        T(lx, 25, d.m > 1 ? 11 : 10, In, "#1F2328", 800); leva(lx, diff || d.m === 1 ? 16 : 40);
        if (diff) {
          const dx = W - 18 * d.m / 2;
          T(dx, 24, 8, idnQ(x).replace(" ", ""), "#1F2328", 700); R(dx - 9, 29, 18, 11, "#fff", "#2B2E33", 1.5); T(dx, 37.5, 8.5, x.tipo || "A", "#1F2328", 800);
          C(dx, 54, 8, "#F2C230", "#8C6D0A"); T(dx, 57, 8, "T", "#1F2328", 800);
          if (x.c === "DIFF_RIARMO") { R(dx - 13, 67, 26, 9, "#0A1A2B", "", 2); T(dx, 74, 6.5, "AUTO", "#5CC8FF"); } else R(dx - 7, 68, 14, 6, "#3FB950", "#2B2E33", 1);
        }
        nome();
      }
    } else if (tipo === "SPD") {
      viti();
      for (let i = 0; i < d.m; i++) { const c = 18 + i * 36; R(c - 13, 16, 26, 60, "#fff", "#A9ADB2", 3); R(c - 8, 21, 16, 7, "#3FB950", "#2B2E33", 1); out.push(`<path d="M${c + 3} 34l-8 15h6l-4 14 10-18h-6z" fill="#F2C230" stroke="#8C6D0A" stroke-width=".8"/>`); T(c, 72, 6.5, "275V"); }
      nome();
    } else if (x.c === "MORS") {
      for (const [Y, c, t] of [[26, "#2B62C9", "N"], [66, "#3E9A35", "PE"]]) { R(4, Y - 13, W - 8, 32, c, "", 3); T(14, Y + 6, 10, t, "#fff", 800); for (let i = 0; i < 8; i++) C(32 + i * (W - 44) / 7, Y + 3, 5, "#E4C98A", "#7D6328"); }
    } else if (x.c === "RIPART") {
      for (const [i, c, t] of [[0, "#8B4513", "L1"], [1, "#1A1A1A", "L2"], [2, "#8C8C8C", "L3"], [3, "#2B62C9", "N"]]) { const Y = 5 + i * 23; R(4, Y, W - 8, 20, c, "", 3); T(16, Y + 14, 10, t, "#fff", 800); for (let k = 0; k < 7; k++) C(36 + k * (W - 48) / 6, Y + 10, 5, "#E4C98A", "#7D6328"); }
    } else if (x.c === "PRESA") { viti(); C(W / 2, 48, 27, "#fff", "#989DA3"); C(W / 2, 48, 21, "#E9E9E5", "#B0B3B8"); C(W / 2 - 9, 48, 3.4, "#222"); C(W / 2 + 9, 48, 3.4, "#222"); }
    else if (x.c === "SPIA") { viti(); C(18, 48, 9, "#E5483F", "#7E1E18"); C(15, 45, 2.5, "#FFC9C4"); nome(); }
    else {
      viti();
      const lcd = ["TIMER", "MISURA", "PROT_V", "DISTACCO"].includes(tipo);
      if (lcd) { R(5, 22, W - 10, 24, "#B9CBB0", "#5E6B57", 2); T(W / 2, 38, d.m > 1 ? 12 : 8, { TIMER: "07:30", MISURA: "kWh", PROT_V: is4Q(x) ? "400 V" : "230 V", DISTACCO: "2,8 kW" }[tipo], "#1E2A1A", 700); for (let i = 0; i < d.m * 2; i++) C(W * (i + 0.5) / (d.m * 2), 60, 4, "#3A3D43"); }
      else if (["SUON", "TRASF", "ALIM"].includes(x.c)) { for (let i = 0; i < 5; i++) R(W * 0.15, 18 + i * 5, W * 0.7, 2, "#B9BCC1", "", 1); T(W / 2, 60, 11, { SUON: "12 V", TRASF: "12-24 V~", ALIM: "24 V ⎓" }[x.c], "#1F2328", 700); C(W * 0.2, 74, 3, "#3FB950"); }
      else { R(9, 24, W - 18, 20, "#E3E5E8", "#989DA3", 2); T(W / 2, 38, 10, { RELE: "⎍", CONT: "25A", MINUT: "⏲", RELE_MONO: "KA", CREP: "☾" }[tipo] || SIGLA_Q[x.c] || "", "#1F2328", 700); C(W / 2, 60, 7, "#50555E", "#1F2328"); C(W / 2, 75, 2.6, "#3FB950"); }
      nome();
    }
    return `<svg viewBox="0 0 ${W} 100" preserveAspectRatio="none" font-family="-apple-system, Segoe UI, sans-serif" aria-hidden="true">${out.join("")}</svg>`;
  },
  /* disegno, con la foto sopra se c'è e se si carica */
  html(x, q, conFoto) {
    const f = conFoto && this.foto(x, q);
    return this.svg(x, q) + (f ? `<img src="${esc(f.url)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : "");
  },
};
