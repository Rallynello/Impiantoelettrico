/* «Segnala un problema»: prepara un messaggio con quello che serve a capirlo. Non parte niente da solo: lo invia chi usa
   l'app, dopo averlo letto e, se vuole, cambiato. Il progetto, i nomi e la piantina non ci finiscono mai. */
const CONTATTO = {
  email: "",   // indirizzo pubblico: finché è vuoto il pulsante «Email» non compare
  segnalazioni: "https://github.com/Rallynello/Impiantoelettrico/issues/new",
};
const Segnala = {
  errori: [],   // gli ultimi errori di questa sessione
  annota(m) {
    // gli indirizzi dei file e i testi tra virgolette possono contenere nomi del progetto: via
    const t = String(m || "").replace(/(["'«“])[^"'»”\n]*(["'»”])/g, "$1…$2").trim();
    if (t && this.errori.at(-1) !== t) this.errori = [...this.errori, t].slice(-3);
  },
  async dati() {
    let v = "";
    try { v = ((await caches.keys()).find(k => /^impianto-[0-9a-f]+$/.test(k)) || "").replace("impianto-", ""); } catch (e) { /* senza cache */ }
    const casa = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
    return [`App: ${v || "?"} · ${Lingua.att} · ${Paese.predefinito()} · ${Modo.attuale()} · ${Tema.scuro ? "dark" : "light"}`,
      `Device: ${navigator.userAgent}`,
      `Screen: ${innerWidth}×${innerHeight} @${devicePixelRatio} · ${casa ? "home screen app" : "browser"} · ${navigator.onLine ? "online" : "offline"}`,
      ...this.errori.map(e => `Error: ${e.slice(-600)}`)].join("\n");
  },
  async apri() {
    const dati = await this.dati();
    foglio(`<h3>💬 Segnala un problema</h3>
      <p class="descr">Scrivi cosa stavi facendo e cosa è successo. Il messaggio parte solo quando lo invii tu.</p>
      <label class="titolo-sez" for="sg-testo">Cosa è successo</label>
      <textarea id="sg-testo" class="testo-lungo" rows="5" placeholder="Es. tocco Calcola e non succede niente"></textarea>
      <label class="titolo-sez" for="sg-dati">Dati tecnici allegati</label>
      <p class="descr">Servono a riprodurre il problema. Puoi cambiarli o cancellarli. Il tuo progetto non viene allegato.</p>
      <textarea id="sg-dati" class="testo-lungo tecnico" rows="5" data-originale autocapitalize="off" spellcheck="false">${esc(dati)}</textarea>
      <div class="lista compatta">
        ${CONTATTO.email ? `<button class="bottone primario" id="sg-mail">✉️ Scrivi un'email</button>` : ""}
        <button class="bottone ${CONTATTO.email ? "" : "primario"}" id="sg-git">Apri la segnalazione su GitHub</button>
        <button class="bottone" id="sg-copia">📋 Copia il messaggio</button>
        ${navigator.share ? `<button class="bottone" id="sg-condividi">⇪ Condividi il messaggio</button>` : ""}</div>
      <p class="descr" style="margin-top:12px">Su GitHub serve un account gratuito e la segnalazione è pubblica: non scrivere dati personali.</p>
      <div class="azioni"><button class="bottone" onclick="chiudiFoglio()">Chiudi</button></div>`, { dopo: el => {
      const testo = () => $("#sg-testo", el).value.trim(), tutto = () => [testo(), $("#sg-dati", el).value.trim()].filter(Boolean).join("\n\n---\n");
      const titolo = () => testo().split("\n")[0].slice(0, 80) || T("Problema nell'app");
      const pronto = () => { if (testo()) return true; toast("Scrivi prima cosa è successo"); $("#sg-testo", el).focus(); return false; };
      const vai = (base, campo) => {   // indirizzi troppo lunghi vengono rifiutati: si taglia la coda
        let t = tutto(); const u = () => `${base}${campo}=${encodeURIComponent(titolo())}&body=${encodeURIComponent(t)}`;
        while (u().length > 6000) t = [...t].slice(0, -200).join("");
        return u();
      };
      if ($("#sg-mail", el)) $("#sg-mail", el).onclick = () => { if (pronto()) location.href = vai(`mailto:${CONTATTO.email}?`, "subject"); };
      $("#sg-git", el).onclick = () => { if (pronto()) window.open(vai(CONTATTO.segnalazioni + "?", "title"), "_blank", "noopener"); };
      $("#sg-copia", el).onclick = async () => {
        if (!pronto()) return;
        try { await navigator.clipboard.writeText(tutto()); toast("Messaggio copiato"); } catch (e) { toast("Non riesco a copiare: tieni premuto sul testo e scegli Copia"); }
      };
      if ($("#sg-condividi", el)) $("#sg-condividi", el).onclick = async () => { if (pronto()) try { await navigator.share({ title: titolo(), text: tutto() }); } catch (e) { /* annullato */ } };
    } });
  },
};
addEventListener("error", e => Segnala.annota(e.message && `${e.message} (${String(e.filename || "").split("/").pop()}:${e.lineno})`));
addEventListener("unhandledrejection", e => Segnala.annota(e.reason && (e.reason.stack || e.reason.message || e.reason)));
$("#b-segnala").onclick = () => Segnala.apri();
