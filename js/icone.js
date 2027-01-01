/* Icone della piantina (uguali nella barra degli strumenti, nella legenda e sulla mappa) e legenda delle sigle.
   Ogni icona assomiglia all'oggetto vero: lampadina, presa con i fori, interruttore a tasto, tapparella a stecche. */
const EMOJI_DESCR = [
  [/forno/i, "♨️"], [/lavastoviglie/i, "🍽️"], [/frigo|congelatore/i, "🧊"], [/lavatrice/i, "🧺"], [/asciugatrice/i, "💨"],
  [/boiler|scaldabagno/i, "🚿"], [/wallbox|ricarica/i, "🚗"], [/cancello|basculante/i, "🚧"], [/irrigaz/i, "💧"],
  [/pompa sommersa|pozzo|autoclave/i, "💦"], [/cappa/i, "🌫️"], [/scaldasalviette/i, "♨️"], [/VMC|ventil/i, "🌀"],
  [/termostato/i, "🌡️"], [/gas/i, "⚠️"], [/motore|compressore|tornio|saldatrice/i, "⚙️"],
];
const Icone = {
  emoji(tipo, descr) {
    if (["PD", "AUX", "FAN"].includes(tipo)) { descr = inItaliano(descr); const e = EMOJI_DESCR.find(([re]) => re.test(descr)); if (e) return e[1]; }
    return (TIPI[tipo] || [, "•"])[1];
  },
  tondo(cx, x, y, w, h, r) { cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, w, h, r); else cx.rect(x, y, w, h); },
  /* disegna centrata in (X, Y), dentro un raggio r. o: {parete, n, descr, scelto} */
  disegna(cx, tipo, X, Y, r, o = {}) {
    const N = "#1C1C1E", bordo = o.scelto ? "#2F6FED" : N, lw = Math.max(1, r * 0.13);
    cx.save();
    cx.lineWidth = o.scelto ? lw * 1.6 : lw; cx.strokeStyle = bordo; cx.lineJoin = "round"; cx.lineCap = "round";
    if (tipo === "L") {   // lampadina; a parete: con il muro di fianco
      if (o.parete) { cx.fillStyle = "#55555A"; cx.fillRect(X - r * 1.12, Y - r, r * 0.3, r * 2); }
      const x = X + (o.parete ? r * 0.16 : 0), R = r * 0.76, cy = Y - r * 0.26;
      cx.fillStyle = "#FFD60A";
      cx.beginPath(); cx.arc(x, cy, R, Math.PI * 0.75, Math.PI * 0.25); cx.lineTo(x + R * 0.45, Y + r * 0.55); cx.lineTo(x - R * 0.45, Y + r * 0.55); cx.closePath(); cx.fill(); cx.stroke();
      cx.fillStyle = "#8E8E93"; Icone.tondo(cx, x - R * 0.45, Y + r * 0.55, R * 0.9, r * 0.45, r * 0.12); cx.fill(); cx.stroke();
      cx.lineWidth = lw * 0.8; cx.beginPath(); cx.moveTo(x - R * 0.35, cy); cx.lineTo(x, cy + R * 0.35); cx.lineTo(x + R * 0.35, cy); cx.stroke();
    } else if (tipo === "P") {   // presa: placca con i fori
      cx.fillStyle = "#FFB347"; Icone.tondo(cx, X - r, Y - r, 2 * r, 2 * r, r * 0.35); cx.fill(); cx.stroke();
      cx.lineWidth = lw * 0.8; cx.fillStyle = "#fff"; cx.beginPath(); cx.arc(X, Y, r * 0.68, 0, 7); cx.fill(); cx.stroke();
      cx.fillStyle = N; for (const d of [-0.32, 0.32]) { cx.beginPath(); cx.arc(X + d * r, Y, r * 0.15, 0, 7); cx.fill(); }
    } else if (tipo === "PU") {   // interruttore: placca con il tasto basculante
      cx.fillStyle = "#fff"; Icone.tondo(cx, X - r, Y - r, 2 * r, 2 * r, r * 0.35); cx.fill(); cx.stroke();
      cx.lineWidth = lw * 0.8; cx.fillStyle = "#E3E3DD"; Icone.tondo(cx, X - r * 0.48, Y - r * 0.68, r * 0.96, r * 1.36, r * 0.15); cx.fill(); cx.stroke();
      cx.fillStyle = "#B9B9B2"; cx.fillRect(X - r * 0.44, Y, r * 0.88, r * 0.62);
      cx.fillStyle = "#2E9E57"; cx.beginPath(); cx.arc(X, Y - r * 0.36, r * 0.15, 0, 7); cx.fill();
    } else if (tipo === "T") {   // tapparella: cassonetto e stecche
      cx.fillStyle = "#CFE6FA"; cx.fillRect(X - r * 0.9, Y - r, r * 1.8, r * 2); cx.strokeRect(X - r * 0.9, Y - r, r * 1.8, r * 2);
      cx.fillStyle = "#8E8E93"; cx.fillRect(X - r * 0.9, Y - r, r * 1.8, r * 1.25);
      cx.lineWidth = lw * 0.7; cx.strokeStyle = "#fff"; cx.beginPath();
      for (const d of [-0.62, -0.28, 0.02]) { cx.moveTo(X - r * 0.8, Y + d * r); cx.lineTo(X + r * 0.8, Y + d * r); } cx.stroke();
      cx.strokeStyle = bordo; cx.lineWidth = lw; cx.strokeRect(X - r * 0.9, Y - r, r * 1.8, r * 2);
    } else if (tipo === "SD" || tipo === "SS" || tipo === "AZ" || tipo === "M") {   // scatola di derivazione: fili che si uniscono
      const c = (BOX[tipo] || ["", "#888"])[1];
      cx.strokeStyle = o.scelto ? "#2F6FED" : c; cx.fillStyle = "#fff"; cx.lineWidth = lw * 1.5;
      Icone.tondo(cx, X - r, Y - r, 2 * r, 2 * r, r * 0.2); cx.fill(); cx.stroke();
      cx.strokeStyle = c; cx.lineWidth = lw * 1.1; cx.beginPath();
      for (const [a, b] of [[-0.95, 0], [0.95, 0], [0, -0.95], [0, 0.95]]) { cx.moveTo(X, Y); cx.lineTo(X + a * r, Y + b * r); } cx.stroke();
      cx.fillStyle = c; cx.beginPath(); cx.arc(X, Y, r * 0.38, 0, 7); cx.fill();
    } else {
      const d = TIPI[tipo] || ["", "•", "#ccc"];
      cx.fillStyle = "#fff"; cx.strokeStyle = o.scelto ? "#2F6FED" : d[2]; cx.lineWidth = lw * 1.8;
      Icone.tondo(cx, X - r, Y - r, 2 * r, 2 * r, r * 0.45); cx.fill(); cx.stroke();
      cx.fillStyle = N; cx.textAlign = "center"; cx.textBaseline = "middle";
      cx.font = `${r * 1.25}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
      cx.fillText(Icone.emoji(tipo, o.descr), X, Y + r * 0.1);
    }
    if (o.n > 1) {   // quante prese / quanti comandi
      const R = Math.max(5.5, r * 0.55), x = X + r * 0.95, y = Y - r * 0.95;
      cx.fillStyle = "#2F6FED"; cx.strokeStyle = "#fff"; cx.lineWidth = 1.2; cx.beginPath(); cx.arc(x, y, R, 0, 7); cx.fill(); cx.stroke();
      cx.fillStyle = "#fff"; cx.font = `700 ${R * 1.45}px -apple-system, Segoe UI, sans-serif`; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText(String(o.n), x, y + 0.5);
    }
    cx.restore();
  },
  avviso(cx, X, Y, r) {   // «!» arancione: manca un collegamento
    const R = Math.max(5.5, r * 0.5), x = X - r * 0.95, y = Y - r * 0.95;
    cx.save(); cx.fillStyle = "#F2A516"; cx.strokeStyle = "#fff"; cx.lineWidth = 1.2; cx.beginPath(); cx.arc(x, y, R, 0, 7); cx.fill(); cx.stroke();
    cx.fillStyle = "#1C1C1E"; cx.font = `800 ${R * 1.5}px -apple-system, Segoe UI, sans-serif`; cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillText("!", x, y + 0.5);
    cx.restore();
  },
  _cache: {},
  html(tipo, o = {}, px = 26) {   // la stessa icona come immagine, per barre ed elenchi
    if (!TIPI[tipo] && !BOX[tipo]) return "";
    const k = JSON.stringify([tipo, o, px]);
    if (!Icone._cache[k]) {
      const c = document.createElement("canvas"); c.width = c.height = px * 3;
      const g = c.getContext("2d"); g.scale(3, 3);
      Icone.disegna(g, tipo, px / 2, px / 2 + (o.n > 1 ? 1 : 0), px * (o.n > 1 ? 0.34 : 0.4), o);
      Icone._cache[k] = `<img class="ico" src="${c.toDataURL()}" width="${px}" height="${px}" alt="">`;
    }
    return Icone._cache[k];
  },
};
const opzIcona = p => ({ parete: p.tipo === "L" && p.contenitore === "APPL", descr: p.descrizione || "",
  n: p.tipo === "P" ? (Array.isArray(p.extra) ? p.extra[0] : 1) : p.tipo === "PU" ? Logica.canali(p).length : 0 });

/* ===================== legenda ===================== */
const SIGLE = [
  ["Come si legge un codice", [
    ["L-SO1", "tipo (L = luce) + stanza (SO = Soggiorno) + numero"], ["PU-CU1 #2", "secondo tasto dell'interruttore PU-CU1"],
    ["C01", "circuito numero 1 (una linea con la sua protezione nel quadro)"], ["T001", "tubo corrugato numero 1"]]],
  ["Scatole e quadro", [
    ["QPT", "quadro elettrico"], ["CM", "centralino rete e TV"], ["SD", "scatola di derivazione energia (230 V)"], ["SS", "scatola di derivazione segnali (rete, TV, citofono)"],
    ["503 · 504 · 506", "scatola da incasso da 3, 4 o 6 moduli"]]],
  ["Fili", [
    ["F", "fase (marrone)"], ["L1 · L2 · L3", "le tre fasi di un impianto trifase (marrone, nero, grigio)"], ["N", "neutro (blu)"], ["PE", "terra (giallo-verde)"], ["RL", "ritorno lampada: dall'interruttore alla luce"],
    ["RD", "fili tra due deviatori"], ["RP", "ritorno dal pulsante al relè"], ["SU / GIU", "salita e discesa della tapparella"]]],
  ["Protezioni nel quadro", [
    ["RCBO", "magnetotermico-differenziale: protegge cavo e persone"], ["MT", "magnetotermico: protegge il cavo"], ["Δ 30 mA", "differenziale (salvavita)"],
    ["GEN", "interruttore generale"], ["SPD", "scaricatore di sovratensione"], ["In", "corrente della protezione"], ["Ib", "corrente assorbita dal carico"],
    ["Iz", "corrente che il cavo può portare"], ["A · F · B", "tipo del differenziale"]]],
];
function legenda() {
  const st = App.st, usati = new Set(st ? st.punti.map(p => p.tipo) : []), base = ["L", "P", "PU", "T"];
  const riga = (ico, nome, sigla) => `<div class="voce"><span class="et-icona">${ico}</span><div class="testo">${esc(nome)}</div>${sigla ? `<span class="codice">${esc(sigla)}</span>` : ""}</div>`;
  const tipi = Object.keys(TIPI).filter(t => t !== "L");
  const nel = tipi.filter(t => usati.has(t) || base.includes(t)), altri = tipi.filter(t => !nel.includes(t));
  foglio(`<h3>Legenda</h3>${campoCerca("Cerca una sigla o un'icona…")}
    <div class="riquadro"><h4>Icone sulla piantina</h4>
      ${riga(Icone.html("L"), "Luce a soffitto", "L")}${riga(Icone.html("L", { parete: true }), "Luce a parete (applique)", "L")}
      ${nel.map(t => riga(Icone.html(t), TIPI[t][0], t)).join("")}
      ${riga(Icone.html("SD"), "Scatola di derivazione energia", "SD")}${riga(Icone.html("SS"), "Scatola di derivazione segnali", "SS")}
      ${Piani.piu(st) ? riga(Piani.simbolo(), "Salita dei tubi tra i piani") : ""}
      ${riga(Icone.html("P", { n: 3 }), "Numero blu: quante prese o quanti tasti ci sono in quella scatola")}
      ${riga(`<span class="bollo-avviso">!</span>`, "Punto esclamativo: luce o comando ancora da collegare")}</div>
    ${SIGLE.map(([t, vv]) => `<div class="riquadro"><h4>${esc(t)}</h4>${vv.map(([s, d]) => `<div class="voce"><span class="codice">${esc(s)}</span><div class="testo">${esc(d)}</div></div>`).join("")}</div>`).join("")}
    <div class="riquadro"><h4>Altre icone disponibili</h4>${altri.map(t => riga(Icone.html(t), TIPI[t][0], t)).join("")}</div>
    <div class="azioni"><button class="bottone primario" onclick="chiudiFoglio()">Chiudi</button></div>`, { dopo: el => attivaCerca(el, ".riquadro .voce", ".riquadro") });
}
