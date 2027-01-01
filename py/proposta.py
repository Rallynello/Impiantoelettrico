# -*- coding: utf-8 -*-
"""«Completa automaticamente»: dai punti messi dall'utente propone ciò che manca per un impianto calcolabile.

- circuiti: assegna ai punti senza circuito quello tipico per tipo e zona (crea i circuiti tipici che servono);
- scatole: una scatola di derivazione per ogni stanza che non ne ha, collegata con dorsale alla più vicina;
- punti senza scatola: li collega alla scatola più vicina della stanza;
- comandi: le luci e le tapparelle senza comando vengono collegate a un interruttore della stanza (creato se manca).

Le funzioni lavorano sui dati in memoria di ProgettoDB (editor): l'editor le chiama dentro «modifica», quindi
tutto si annulla con Ctrl+Z (tranne i circuiti creati, che restano nell'elenco di ⚙ Standard)."""
import re

import lingua
import spagna
from modello import (CIRCUITI_SPECIALI, CIRCUITI_TIPICI, PIANI, S_PX, TIPI, bordo_poligono, categoria, centro_poligono, man,
                     nel_poligono, nome_piano, piano_di, tappe_salita)

LUCI = ("L", "LED", "FAN", "LC")
NOTTE = ("camera", "letto", "studio", "cameretta", "matrimoniale", "notte")
UMIDI = ("bagno", "wc", "lavanderia", "esterno", "balcone", "terrazzo", "giardino", "portico", "garage",
         "cantina", "box", "locale tecnico")
CUCINA = ("cucina", "cottura")


def _ha(loc, chiavi):
    n = lingua.in_italiano(loc).lower()
    return any(k in n for k in chiavi)


# utilizzatori riconosciuti dalla descrizione del punto (presa dedicata / alimentazione fissa) -> circuito
PAROLE_CIRCUITO = (
    (("ricarica", "wallbox", "colonnina"), "Ricarica auto (wallbox)"),
    (("boiler", "scaldabagno", "scaldacqua"), "Boiler / scaldabagno"),
    (("cancello", "irrigaz", "pompa sommersa", "pozzo", "basculante"), "Esterni, cancello e irrigazione"),
    (("forno", "lavastoviglie"), "Forno e lavastoviglie"),
    (("lavatrice", "asciugatrice"), "Lavatrice e asciugatrice"),
)


def circuito_tipico(tipo, locale, descrizione="", z=0.3):
    """Descrizione del circuito tipico (CIRCUITI_TIPICI) per un punto; None = nessun circuito (segnali)."""
    cat = categoria(tipo)
    if cat == "S":
        return None
    if lingua.PAESE == "ES":
        return spagna.circuito(tipo, cat, z or 0, lambda pp: _ha(descrizione, pp), lambda pp: _ha(locale, pp))
    if tipo in ("PD", "AUX"):
        for parole, circ in PAROLE_CIRCUITO:
            if _ha(descrizione, parole):
                return circ
    if tipo == "IND":
        return "Piano induzione"
    if tipo in ("AC", "CAL"):
        return "Climatizzazione / caldaia"
    # una presa dedicata senza utilizzatore dichiarato non viene indovinata dalla stanza: va sulle prese del locale
    if cat == "E25" or tipo in ("P", "PD", "AUX", "PRJ"):
        if _ha(locale, CUCINA):
            return "Prese cucina / piano lavoro"
        if _ha(locale, UMIDI):
            return "Bagni ed esterni"
        return "Prese zona notte" if _ha(locale, NOTTE) else "Prese zona giorno"
    return "Luci zona notte" if _ha(locale, NOTTE) else "Luci zona giorno"


PRESE_MAX = 12      # punti presa per circuito: lo stesso limite dell'avviso in js/norme.js
DA_SOLI = ("Piano induzione", "Ricarica auto (wallbox)", "Boiler / scaldabagno")      # un circuito per ogni apparecchio


def _pieno(db, cid, desc, tipo):
    dentro = [p["tipo"] for p in db.punti.values() if p["circuito"] == cid and p["tipo"] != "PU"]
    if lingua.PAESE == "ES":
        return len(dentro) >= spagna.MASSIMI.get(desc, 99)
    if desc in DA_SOLI:
        return bool(dentro)
    if desc == "Climatizzazione / caldaia":      # il clima non divide il circuito con la caldaia (CEI 64-8 tabella A, nota 8)
        return any(t != tipo for t in dentro)
    return tipo in ("P", "PD") and sum(t in ("P", "PD") for t in dentro) >= PRESE_MAX


def _altro_piano(db, cid, x):
    return any(p["circuito"] == cid and piano_di(p["x"]) != piano_di(x) for p in db.punti.values() if p["tipo"] != "PU")


def trova_o_crea_circuito(db, desc, report, tipo="", x=None):
    """Id del circuito con quella descrizione dove c'è ancora posto («Prese zona giorno», «Prese zona giorno 2»…); se manca
    lo crea (salvato subito nel progetto). Nelle case su più piani luci e prese di zona hanno un circuito per piano
    («Luci zona giorno · Primo piano»); x = posizione del punto."""
    nomi = {n.lower() for n in lingua.nomi(desc)}      # creato con l'app in una qualsiasi delle sue lingue
    piano = nome_piano(x) if x is not None and len(PIANI) > 1 and " zona " in desc else ""
    del_piano = {f"{n} · {piano.lower()}" for n in nomi} if piano else nomi
    simili = {}
    for cid, c in db.circuiti.items():
        d = (c["desc"] or "").strip().lower()
        m = next((m for m in (re.fullmatch(re.escape(n) + r"(?: (\d{1,2}))?", d) for n in del_piano) if m), None)
        if m:
            simili[cid] = int(m[1] or 1)
        elif piano and not _altro_piano(db, cid, x) and any(re.fullmatch(re.escape(n) + r"(?: \d{1,2})?", d) for n in nomi):
            simili[cid] = 1      # nato quando la casa aveva un piano solo, e tutto su questo
    libero = next((cid for cid in simili if not _pieno(db, cid, desc, tipo)), None)
    if libero:
        return libero
    num = (f" · {piano}" if piano else "") + (f" {max(simili.values()) + 1}" if simili else "")
    riga = next((lingua.t(c[0]) + num,) + tuple(c[1:]) for c in (spagna.CIRCUITI if lingua.PAESE == "ES" else CIRCUITI_TIPICI + CIRCUITI_SPECIALI) if c[0] == desc)
    k = 1
    while f"C{k:02d}" in db.circuiti:
        k += 1
    cid = f"C{k:02d}"
    with db.con as c:
        c.execute("INSERT OR REPLACE INTO circuiti VALUES (?,?,?,?,?,?,?)", (cid,) + tuple(riga))
    db.circuiti[cid] = dict(desc=riga[0], In=riga[1], sez=riga[3])
    report.append(f"Circuito {cid} «{desc}{num}» creato ({riga[1]} A, dorsale {riga[3]} mm²)")
    return cid


def _centro(db, loc):
    pt = getattr(db, "poligoni", {}).get(loc)
    if pt:
        return centro_poligono(pt)
    r = db.locali[loc]
    return (r[0] + r[2]) / 2, (r[1] + r[3]) / 2


def _bordo_stanza(db, loc, x, y, dentro):
    pt = getattr(db, "poligoni", {}).get(loc)
    return bordo_poligono(pt, x, y, dentro) if pt else _bordo(db.locali[loc], x, y, dentro)


def _bordo(r, x, y, dentro):
    """Punto sul perimetro del rettangolo r più vicino a (x, y), spostato di «dentro» px verso l'interno."""
    x0, y0, x1, y1 = r
    cx, cy = min(max(x, x0), x1), min(max(y, y0), y1)
    d = {"O": cx - x0, "E": x1 - cx, "N": cy - y0, "S": y1 - cy}
    lato = min(d, key=d.get)
    if lato == "O":
        return x0 + dentro, min(max(cy, y0 + dentro), y1 - dentro), lato
    if lato == "E":
        return x1 - dentro, min(max(cy, y0 + dentro), y1 - dentro), lato
    if lato == "N":
        return min(max(cx, x0 + dentro), x1 - dentro), y0 + dentro, lato
    return min(max(cx, x0 + dentro), x1 - dentro), y1 - dentro, lato


def _id_libero(db, base):
    k, n = base, 2
    while k in db.scatole or k in db.punti:
        k, n = f"{base}{n}", n + 1
    return k


def _cod(loc):
    return "".join(ch for ch in loc.title() if ch.isalnum())[:12] or "X"


def _mid(par, x, y):
    su = tappe_salita((par["x"], par["y"]), (x, y))
    return [list(q) for q in su] if su else [[par["x"], round(y)]]


def scatole_mancanti(db, report):
    """Una SD (energia) e, se servono, una SS (segnali) per stanza: dorsale dalla scatola più vicina."""
    for fam, t, cat_ok in ((("SD", "Q"), "SD", lambda c: c != "S"), (("SS", "CM"), "SS", lambda c: c == "S")):
        if not any(b["tipo"] in fam for b in db.scatole.values()):
            continue      # nessun quadro/centralino da cui partire
        stanze = [loc for loc in db.locali
                  if any(p["locale"] == loc and cat_ok(categoria(p["tipo"])) for p in db.punti.values())
                  and not any(b["tipo"] in fam and db.dentro(loc, b["x"], b["y"]) for b in db.scatole.values())]
        while stanze:      # prima le stanze più vicine a una scatola esistente: le dorsali si concatenano
            def dist(loc):
                c = _centro(db, loc)
                return min(man((b["x"], b["y"]), c) for b in db.scatole.values() if b["tipo"] in fam)
            loc = min(stanze, key=dist)
            stanze.remove(loc)
            c = _centro(db, loc)
            piano = piano_di(c[0])
            par = min((b for b in db.scatole.values() if b["tipo"] in fam), key=lambda b: man((b["x"], b["y"]), c))
            verso = PIANI[piano]["salita"] if piano_di(par["x"]) != piano and piano in PIANI else (par["x"], par["y"])
            x, y, _ = _bordo_stanza(db, loc, *verso, 0.25 * S_PX)
            su = PIANI[piano]["salita"] if piano in PIANI else None
            if su and max(abs(x - su[0]), abs(y - su[1])) < 0.45 * S_PX:      # non sopra al simbolo della salita: 60 cm verso il centro
                x, y = (su[0] + (0.6 if c[0] > su[0] else -0.6) * S_PX, y) if abs(c[0] - su[0]) > abs(c[1] - su[1]) else (x, su[1] + (0.6 if c[1] > su[1] else -0.6) * S_PX)
            k = _id_libero(db, f"{t}-{_cod(loc)}")
            db.scatole[k] = dict(id=k, x=round(x), y=round(y), tipo=t, modello="DER196" if t == "SD" else "DER150",
                                 descrizione=lingua.t(f"Scatola derivazione {'energia' if t == 'SD' else 'segnali'} {loc.lower()}"))
            db.dorsali.append(dict(da=par["id"], a=k, mid=_mid(par, x, y)))
            report.append(f"Scatola {k} in {loc}, dorsale da {par['id']}")
        for n, piano in PIANI.items():      # punti fuori dalle stanze su un piano senza scatole: una accanto alla salita
            if (any(piano_di(p["x"]) == n and cat_ok(categoria(p["tipo"])) for p in db.punti.values())
                    and not any(b["tipo"] in fam and piano_di(b["x"]) == n for b in db.scatole.values())):
                x, y = piano["salita"][0] + 0.5 * S_PX, piano["salita"][1]
                par = min((b for b in db.scatole.values() if b["tipo"] in fam), key=lambda b: man((b["x"], b["y"]), (x, y)))
                k = _id_libero(db, f"{t}-{_cod(piano['nome'])}")
                db.scatole[k] = dict(id=k, x=round(x), y=round(y), tipo=t, modello="DER196" if t == "SD" else "DER150",
                                     descrizione=lingua.t(f"Scatola derivazione {'energia' if t == 'SD' else 'segnali'} {piano['nome'].lower()}"))
                db.dorsali.append(dict(da=par["id"], a=k, mid=_mid(par, x, y)))
                report.append(f"Scatola {k} in {piano['nome']}, dorsale da {par['id']}")


def scatole_punti(db, report):
    n = 0
    for p in db.punti.values():
        if p["box"] in db.scatole:
            continue
        b = db.box_auto(p["tipo"], p["locale"], p["x"], p["y"])
        if b:
            p["box"] = b
            n += 1
    if n:
        report.append(f"{n} punti collegati alla scatola più vicina")


def circuiti_punti(db, report):
    n = 0
    for p in db.punti.values():
        if p["tipo"] == "PU" or p["circuito"] in db.circuiti or (p["circuito"] == "-" and categoria(p["tipo"]) == "S"):
            continue
        desc = circuito_tipico(p["tipo"], p["locale"], p.get("descrizione", ""), p.get("z"))
        if desc is None:
            p["circuito"] = "-"
            continue
        p["circuito"] = trova_o_crea_circuito(db, desc, report, p["tipo"], p["x"])
        n += 1
    for p in db.punti.values():   # comandi: circuito delle utenze che comandano (o delle luci della zona)
        if p["tipo"] != "PU" or p["circuito"] in db.circuiti:
            continue
        ut = [u for _, _, _, x in db.canali(p) for u in x if u in db.punti]
        cc = [db.punti[u]["circuito"] for u in ut if db.punti[u]["circuito"] in db.circuiti]
        p["circuito"] = max(cc, key=cc.count) if cc else trova_o_crea_circuito(db, circuito_tipico("L", p["locale"]), report, x=p["x"])
        n += 1
    if n:
        report.append(f"{n} punti senza circuito: assegnato quello tipico per tipo e stanza")


def comandi_mancanti(db, report):
    """Luci e tapparelle senza comando: interruttore della stanza (uno nuovo vicino all'ingresso se manca)."""
    comandate = {u for p in db.punti.values() if p["tipo"] == "PU" for _, _, _, x in db.canali(p) for u in x}
    per_stanza = {}
    for p in db.punti.values():
        if (p["tipo"] in LUCI or p["tipo"] == "T") and p["id"] not in comandate and p.get("extra") != "par":
            per_stanza.setdefault(p["locale"], []).append(p)
    for loc, utenze in per_stanza.items():
        pu = next((q for q in db.punti.values() if q["tipo"] == "PU" and q["locale"] == loc), None)
        if pu is None:
            r = db.locali.get(loc)
            sd = [b for b in db.scatole.values() if b["tipo"] in ("SD", "Q") and db.dentro(loc, b["x"], b["y"])]
            if r:
                rif = sd[0] if sd else utenze[0]
                x, y, lato = _bordo_stanza(db, loc, rif["x"], rif["y"], 0.1 * S_PX)
                dx, dy = (0, 0.6 * S_PX) if lato in ("O", "E") else (0.6 * S_PX, 0)
                x2, y2 = min(max(x + dx, r[0]), r[2]), min(max(y + dy, r[1]), r[3])
                pt = getattr(db, "poligoni", {}).get(loc)
                if not pt or nel_poligono(pt, x2, y2):
                    x, y = x2, y2
            else:
                x, y = utenze[0]["x"] + 0.5 * S_PX, utenze[0]["y"]
            k = _id_libero(db, f"PU-{_cod(loc)}")
            pu = dict(id=k, ord=len(db.punti), locale=loc, tipo="PU", x=round(x), y=round(y), z=TIPI["PU"][4],
                      box=db.box_auto("PU", loc, x, y), circuito=utenze[0]["circuito"], extra=None,
                      contenitore="503", frutti=[], descrizione=lingua.t(f"Interruttore {loc.lower()}"))
            db.punti[k] = pu
            report.append(f"Interruttore {k} creato in {loc} (spostalo vicino alla porta)")
        luci = [u["id"] for u in utenze if u["tipo"] in LUCI]
        if luci:
            libero = next((x for x in db.canali(pu) if x[2] == "L" and not x[3]), None)
            if libero:
                db.set_utenze(pu, libero[0], libero[1], luci)
            else:
                pu["frutti"].append({"c": "CMD_L", "f": "luce", "u": luci})
        for t in (u for u in utenze if u["tipo"] == "T"):
            libero = next((x for x in db.canali(pu) if x[2] == "T" and not x[3]), None)
            if libero:
                db.set_utenze(pu, libero[0], libero[1], [t["id"]])
            else:
                pu["frutti"].append({"c": "CMD_T", "f": "tapparella", "u": [t["id"]]})
        pu["extra"] = db.extra(pu)
        report.append(f"{loc}: {', '.join(u['id'] for u in utenze)} comandate da {pu['id']}")


def completa(db, comandi=True):
    """Applica tutte le proposte ai dati in memoria; ritorna l'elenco di cosa è stato fatto."""
    report = []
    scatole_mancanti(db, report)
    scatole_punti(db, report)
    if comandi:
        comandi_mancanti(db, report)
    circuiti_punti(db, report)
    scatole_punti(db, report)
    return report
