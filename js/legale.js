/* Condizioni d'uso, privacy e licenze. I testi stanno solo nelle pagine di legale/, che hanno anche un indirizzo pubblico:
   qui si leggono e si mostrano dentro l'app. Una pagina per lingua: legale/condizioni.html, condizioni-en.html, condizioni-es.html… */
const Legale = {
  VERSIONE: "2027-01-01",   // la data delle condizioni: cambiarla le fa riaccettare a tutti
  accettate() { return Mem.get(CHIAVI.condizioni) === this.VERSIONE; },
  accetta() { Mem.set(CHIAVI.condizioni, this.VERSIONE); },
  async apri(quale, indietro) {
    let main;
    const base = new URL("legale/", location.href).href;
    try {
      const r = await fetch(`${base}${quale}${Lingua.att === "it" ? "" : "-" + Lingua.att}.html`);
      if (!r.ok) throw new Error(r.status);
      main = new DOMParser().parseFromString(await r.text(), "text/html").querySelector("main");
    } catch (e) { return toast("Non riesco ad aprire la pagina: controlla la connessione"); }
    const h1 = main.querySelector("h1"), titolo = h1.textContent; h1.remove();
    foglio(`<h3 data-originale>${esc(titolo)}</h3><div class="legale" data-originale>${main.innerHTML}</div>
      <div class="azioni"><button class="bottone primario" id="lg-ok">${indietro ? "‹ Indietro" : "Chiudi"}</button></div>`, {
      chiusura: () => { if (!Mem.get(CHIAVI.avvertenze)) setTimeout(benvenuto, 60); },   // leggere non vale come accettare
      dopo: el => {
        $("#lg-ok").onclick = () => (indietro ? indietro() : chiudiFoglio());
        el.querySelectorAll(".legale a").forEach(a => {
          const dove = a.getAttribute("href"), qui = /^(condizioni|privacy|licenze)(-\w\w)?\.html$/.exec(dove);
          if (qui) { a.onclick = e => { e.preventDefault(); this.apri(qui[1], indietro); }; return; }
          a.href = new URL(dove, base).href; a.target = "_blank"; a.rel = "noopener";
        });
      } });
  },
  /* collegamenti «condizioni · privacy · licenze» da mettere in un pannello */
  legami(el, indietro) { el.querySelectorAll("[data-legale]").forEach(b => b.onclick = () => this.apri(b.dataset.legale, indietro)); },
  /* chi usava già l'app prima delle condizioni: un avviso nella pagina iniziale, che non blocca i progetti */
  avviso() {
    return this.accettate() ? "" : `<div class="avviso" id="av-legale"><b>📄 Condizioni d'uso e privacy aggiornate</b><br>
      I tuoi progetti restano su questo telefono. Leggi le <button class="link" data-legale="condizioni">condizioni d'uso</button> e la <button class="link" data-legale="privacy">privacy</button>.
      <div class="av-azioni"><button class="bottone primario piccolo" data-av="legale">Accetto le condizioni</button></div></div>`;
  },
};
