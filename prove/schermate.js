/* Il giro di tutte le schermate, usato dalla prova «inglese»: dopo ognuna cerca le parole italiane rimaste. */
module.exports = async p => {
  await p.evaluate(() => {
    // parole che nel dizionario compaiono solo dalla parte italiana
    const par = s => s.toLowerCase().match(/[a-zà-ú]{3,}/g) || [];
    const en = new Set(Object.values(DIZ_EN).flatMap(par)), it = new Set(Object.keys(DIZ_EN).flatMap(par).filter(w => !en.has(w)));
    window.italiane = t => [...new Set(par(t).filter(w => it.has(w)))];
    window.rimaste = () => {
      const o = new Set(), w = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      const vedi = t => { if (t && italiane(t).length) o.add(t.trim().replace(/\s+/g, " ").slice(0, 160)); };
      for (let n; (n = w.nextNode());) {
        const el = n.nodeType === 3 ? n.parentElement : n;
        if (el.closest("script, style, [data-originale]") || el.closest("label") && el.closest("label").querySelector("[data-originale]")) continue;
        if (n.nodeType === 3) vedi(n.data); else for (const a of ["placeholder", "aria-label", "title", "alt"]) vedi(n.getAttribute(a));
      }
      return [...o];
    };
  });
  const trovate = [];
  const vai = async (nome, f) => {
    await p.evaluate(f); await p.waitForTimeout(30);
    for (const t of await p.evaluate(() => rimaste())) if (!trovate.some(x => x.endsWith(": " + t))) trovate.push(`${nome}: ${t}`);
  };
  const conta = f => p.evaluate(f);
  await vai("impostazioni", `mostra("editor"); impostazioni()`);
  for (const f of ["circuiti()", "modificaCircuito(-1)", "modificaCircuito(0)", "cercaNelDisegno()", "sceltaAltro()", "legenda()", "CEI.scheda()", "primiPassi()", `document.querySelector("#e-menu").click()`,
    "sceltaFrutto(() => {}, () => {})", "sceltaFrutto(() => {}, () => {}, true)", "Mancanti.mostra()", "nomeStanza(App.st.locali[0], App.st.locali[0])", "Riconoscimento.niente()", "Riconoscimento.riepilogo(App.st.locali.map((r, i) => ({ nome: r.nome, letto: i > 0, due: i > 1 })))",
    `chiudiFoglio(); App.st._img = new Image(); menuPiantina()`, `chiudiFoglio(); scegliStrumento("stanza")`, `App.editor.impostaModoStanza("tocca")`, `delete App.st._img; App.editor.impostaModoStanza("rett"); scegliStrumento("sel"); menuPiantina()`, "preferenze()", "offriGuida()", "info()",
    `pannelloBox(App.st.scatole.find(b => b.tipo === "Q"))`, `pannelloBox(App.st.scatole.find(b => b.tipo === "SD"))`, "CEI.pannello(App.st.sanitari[0])",
    ...["PORTA", "PORTAF", "FINESTRA"].map(t => `Aperture.pannello(App.st.aperture.find(a => a.tipo === "${t}"))`), "Salvataggio.avviso('piena')", "Salvataggio.avviso('guasto')", "Salvataggio.avviso('altrove')", "Salvataggio.nascondi(); errore(new DOMException('', 'QuotaExceededError'))",
    `{ const st = App.st, u = st.punti.find(q => q.tipo === "PU"), a = st.aperture.find(a => a.id === "A1"), x = u.x, y = u.y; u.x = a.x + 7; u.y = a.y - a.l / 2 * S_PX - 8; const v = Norme.dalVivo(st).filter(v => /porta/.test(v.regola)); u.y = a.y; v.push(...Norme.dalVivo(st).filter(v => /porta/.test(v.regola))); if (v.length < 2) throw Error("avvisi delle porte"); u.x = x; u.y = y; Norme.apri(v[0]); document.querySelector("#foglio-corpo").insertAdjacentHTML("beforeend", v.map(z => "<p>" + z.regola + "</p><p>" + z.det + "</p><p>" + Aperture.consiglio({ ...st }, u) + "</p>").join("")); }`,
    `Norme.apri({ esito: "ATTENZIONE", regola: "Punto nel vuoto di una porta o finestra", ogg: "P-1", det: "" })`, `toast("Porta aggiunta · tocca un altro muro, oppure toccala per cambiarla")`, `toast("P-SO1 è dove si apre la finestra: lì non c'è muro")`, `toast("PU-SO1 è dietro la porta aperta: mettilo dalla parte della maniglia")`,
    "chiudiFoglio(); Wago.mostra()"]) await vai(f, f);
  for (const t of await conta(() => [...new Set(App.st.punti.map(x => x.tipo))])) await vai("punto " + t, `pannelloPunto(App.st.punti.find(x => x.tipo === "${t}"))`);
  for (const t of await conta(() => Object.keys(VARIANTI))) await vai("strumento " + t, `chiudiFoglio(); scegliStrumento("${t}")`);
  await vai("risultati", `scegliStrumento("sel")`);
  for (const k of await conta(() => schede().map(s => s[0]))) await vai("risultati " + k, `chiudiFoglio(); schedaAttiva = "${k}"; mostraRisultati()`);
  if (await conta(() => Paese.italia())) {
    for (let i = 0, n = await conta(() => Norme.tutte(App.ris.fogli).length); i < n; i++) await vai("verifica", `Norme.apri(Norme.tutte(App.ris.fogli)[${i}])`);
    await vai("prove", "Norme.guida()"); await vai("quadro", "chiudiFoglio(); apriQuadro()"); await vai("catalogo", "catalogoQuadro()");
    for (let i = 0, n = await conta(() => Quadro.q().comp.length); i < n; i++) await vai("componente", `modificaComponente(${i})`);
  }
  await vai("cantiere", "chiudiFoglio(); apriCantiere()");
  for (const k of ["mappa", "tubi", "cavi", "etichette", "collaudo"]) if (k !== "collaudo" || await conta(() => Paese.italia())) await vai("cantiere " + k, `schedaCantiere("${k}")`);
  for (const f of ["dettaglioTubo(Cantiere.dati().tubi[3].key)", "mostraEtichetta(Cantiere.dati().tubi[3])", "tubiDelPunto(App.st.punti[0].id)", "chiudiFoglio(); home()", "Archivio.tutti().then(l => menuProgetto(l[0]))",
    "benvenuto()", "Mem.set(CHIAVI.condizioni, ''); chiudiFoglio(); dopoHome([])", `chiudiFoglio(); document.querySelector("#b-nuovo").click()`]) await vai(f, f);
  return trovate;
};
