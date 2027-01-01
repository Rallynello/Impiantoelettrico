/* Aspetto dell'app: chiaro, scuro o come il telefono. Si carica nell'intestazione, prima della pagina, così all'apertura in
   scuro non c'è un lampo bianco. Le schermate usano le variabili di css/stile.css, i disegni su canvas i colori di Tema.d.
   Tavole, etichette, Excel e immagini da condividere restano sempre chiari: si stampano. */
const Tema = (() => {
  const CHIAVE = "ie-tema", sistema = matchMedia("(prefers-color-scheme: dark)"), fatte = new WeakMap();
  const DISEGNO = {
    chiaro: { foglio: "#fff", griglia: "#ECECE7", bordo: "#C8C8C2", muro: "#55555A", stanza: "rgba(242,165,22,.05)", scelta: "#2F6FED", sceltaF: "rgba(47,111,237,.10)",
      nome: "#5F5F64", sigla: "#3F3F44", alone: "rgba(255,255,255,.9)", tubo: "rgba(255,255,255,.9)", vetro: "#3C8DBC", bagno: "#E3F3F6", bagnoL: "#0FA3B1", comando: "#9B4DD6", dorsale: "#D93A3A", ombra: "rgba(0,0,0,.12)" },
    scuro: { foglio: "#1F2023", griglia: "#2D2E32", bordo: "#4A4B50", muro: "#A9AAB0", stanza: "rgba(242,165,22,.06)", scelta: "#7FAAFF", sceltaF: "rgba(127,170,255,.16)",
      nome: "#B9BAC0", sigla: "#DCDCE0", alone: "rgba(31,32,35,.9)", tubo: "rgba(225,226,230,.9)", vetro: "#6CB6DE", bagno: "#17363B", bagnoL: "#3CC3D0", comando: "#C58BF2", dorsale: "#FF7B75", ombra: "rgba(0,0,0,.5)" },
  };
  const leggi = () => { try { return localStorage.getItem(CHIAVE); } catch (e) { return null; } };
  const T = {
    scelto: ["chiaro", "scuro"].includes(leggi()) ? leggi() : "auto",
    scuro: false, d: DISEGNO.chiaro,
    imposta(t) { this.scelto = t; try { localStorage.setItem(CHIAVE, t); } catch (e) { /* modalità privata */ } this.applica(); },
    applica() {
      this.scuro = this.scelto === "scuro" || (this.scelto === "auto" && sistema.matches);
      this.d = DISEGNO[this.scuro ? "scuro" : "chiaro"];
      document.documentElement.dataset.tema = this.scuro ? "scuro" : "chiaro";
      const m = document.querySelector("meta[name=theme-color]"); if (m) m.content = this.scuro ? "#121214" : "#F7F7F5";
      dispatchEvent(new Event("tema"));
    },
    /* piantina caricata: in scuro il foglio diventa scuro e le linee chiare, ma i colori restano gli stessi (il rosso resta rosso) */
    immagine(img) {
      if (!this.scuro || !img.width || !img.height) return img;
      if (!fatte.has(img)) {
        const tela = () => { const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; return c; };
        const neg = tela(), c = tela(), n = neg.getContext("2d"), x = c.getContext("2d");
        n.fillStyle = "#fff"; n.fillRect(0, 0, c.width, c.height); n.drawImage(img, 0, 0);
        x.drawImage(neg, 0, 0);
        n.globalCompositeOperation = "difference"; n.fillRect(0, 0, c.width, c.height);
        x.globalCompositeOperation = "luminosity"; x.drawImage(neg, 0, 0);
        x.globalCompositeOperation = "lighten"; x.fillStyle = DISEGNO.scuro.foglio; x.fillRect(0, 0, c.width, c.height);
        neg.width = neg.height = 0;
        fatte.set(img, c);
      }
      return fatte.get(img);
    },
  };
  T.applica();
  sistema.addEventListener("change", () => T.applica());
  return T;
})();
