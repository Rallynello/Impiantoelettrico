# -*- coding: utf-8 -*-
"""Ponte tra l'app mobile (JavaScript) e il motore di calcolo Python (stesso del programma per PC), eseguito nel
browser con Pyodide. Il progetto viaggia come JSON con le stesse tabelle di progetto.db, quindi i progetti si
scambiano con il programma per PC (export/import di progetto.db o dello .zip)."""
import contextlib
import io
import json
import math
import os
import re
import runpy
import shutil
import sqlite3
import zipfile
import zlib

S_PX = 73.8
BASE = "/progetti"
GENERATORE = "/app/generatore_impianto.py"
USCITE = ("Computo_Impianto_PT_v2.xlsx",)      # più le tavole: Tavola_*.png, una serie per piano


def _uscite(folder):
    return [f for f in USCITE if os.path.exists(os.path.join(folder, f))] + \
        sorted(f for f in os.listdir(folder) if f.startswith("Tavola_") and f.endswith(".png"))


# impostazioni dell'app che il motore legge dalla tabella «standard» (stessi nomi del programma per PC)
STD_APP = ("posa", "percorso_tubi", "z_soffitto", "neutro_comandi", "sez_luci", "sez_prese", "sez_ritorni",
           "d_min", "d_min_dorsali", "dv_max")
STD_MONT = ("mont_l_monte", "mont_sez", "mont_kw")   # linea dal contatore, solo se inserita nell'app
FOGLI = ("Riepilogo", "Comandi", "Circuiti e cadute", "Standard e verifiche", "Serie civile", "Cavi per colore",
         "Corrugati", "Quadro QPT", "Dotazioni CEI", "Avvertenze")


def imposta_lingua(dati):
    """Lingua, dizionario e Paese scelti nell'app (perMotore() in js/lingua.js)."""
    import lingua
    d = json.loads(dati or "{}")
    lingua.imposta(d.get("diz"), d.get("paese"), d.get("presa"), d.get("lingua") or "it", d.get("parole"), d.get("circuiti"))


def _tradotto(folder):
    """Copia dell'Excel nella lingua e per il Paese scelti; l'originale italiano resta: lo legge il cantiere."""
    import lingua
    xl = os.path.join(folder, USCITE[0])
    if not lingua.attiva():
        return xl
    os.makedirs(os.path.join(folder, "tradotto"), exist_ok=True)
    out = os.path.join(folder, "tradotto", USCITE[0])
    lingua.excel(xl, out)
    return out


def _dati(x):
    """Bytes da bytes o da un percorso di file (l'app passa i file binari tramite il filesystem di Pyodide)."""
    if not x:
        return None
    if isinstance(x, str):
        with open(x, "rb") as fh:
            return fh.read()
    return bytes(x)


def _piantine(x):
    """{piano: bytes} dall'immagine del solo piano 0 oppure dal testo JSON {"0": percorso, "1": percorso…}."""
    if isinstance(x, str) and x.startswith("{"):
        return {int(n): _dati(p) for n, p in json.loads(x).items() if p}
    return {0: _dati(x)} if x else {}


def cartella(pid):
    return os.path.join(BASE, "".join(c for c in str(pid) if c.isalnum() or c in "-_") or "p")


def _genera(folder):
    """Esegue il generatore sul progetto; ritorna (ok, log)."""
    buf = io.StringIO()
    os.environ["IMPIANTO_PROGETTO"] = folder
    cwd = os.getcwd()
    ok = True
    try:
        with contextlib.redirect_stdout(buf), contextlib.redirect_stderr(buf):
            runpy.run_path(GENERATORE, run_name="__main__")
    except SystemExit as e:
        ok = not e.code
    except Exception:   # noqa: BLE001  (il log va mostrato all'utente)
        import traceback
        buf.write(traceback.format_exc())
        ok = False
    finally:
        os.chdir(cwd)
    return ok, buf.getvalue()


def _aperture(d, aperture):
    """Porte e finestre sui muri: stesso disegno di Aperture.disegna in js/aperture.js."""
    for a in aperture:
        if a.get("tipo") not in ("PORTA", "PORTAF", "FINESTRA"):
            continue
        g, m = math.radians(a["rot"]), a["l"] * S_PX / 2
        c, s = math.cos(g), math.sin(g)

        def q(u, v, _a=a, _c=c, _s=s):
            return _a["x"] + u * _c - v * _s, _a["y"] + u * _s + v * _c
        d.polygon([q(-m, -4), q(m, -4), q(m, 4), q(-m, 4)], fill="white")
        for x in (-m, m):
            d.line([q(x, -5), q(x, 5)], fill=(70, 70, 70), width=2)
        if a["tipo"] != "PORTA":
            for v in (-4, 0, 4):
                d.line([q(-m, v), q(m, v)], fill=(60, 141, 188), width=2)
        lato = -1 if a.get("lato") == -1 else 1
        ante = [(-1 if a.get("cer") == -1 else 1, 2 * m)] if a["tipo"] == "PORTA" else [(-1, m), (1, m)] if a["tipo"] == "PORTAF" else []
        for k, lung in ante:
            d.line([q(k * m, 0), q(k * m, lato * lung)], fill=(70, 70, 70), width=2)
            arco = [i / 16 * math.pi / 2 for i in range(17)]
            d.line([q(k * m - k * lung * math.sin(t), lato * lung * math.cos(t)) for t in arco], fill=(150, 150, 150), width=1)


def piantina_bianca(larg_m, alt_m, locali=(), aperture=()):
    """Foglio con griglia da 1 m (come il programma per PC) e, se ci sono, i muri e i nomi delle stanze."""
    from PIL import Image, ImageDraw, ImageFont
    w, h = round(larg_m * S_PX) + 80, round(alt_m * S_PX) + 80
    im = Image.new("RGB", (w, h), "white")
    d = ImageDraw.Draw(im)
    for i in range(int(larg_m) + 1):
        x = 40 + i * S_PX
        d.line([(x, 40), (x, h - 40)], fill=(225, 225, 225))
    for j in range(int(alt_m) + 1):
        y = 40 + j * S_PX
        d.line([(40, y), (w - 40, y)], fill=(225, 225, 225))
    d.rectangle([40, 40, w - 40, h - 40], outline=(150, 150, 150), width=2)
    try:
        fnt = ImageFont.truetype(os.path.join(os.environ.get("IMPIANTO_FONT_DIR", ""), "LiberationSans-Regular.ttf"), 22)
    except OSError:
        fnt = ImageFont.load_default()
    for r in locali:
        if r.get("pt") and len(r["pt"]) >= 3:
            d.line([tuple(q) for q in r["pt"]] + [tuple(r["pt"][0])], fill=(70, 70, 70), width=5, joint="curve")
        else:
            d.rectangle([r["x0"], r["y0"], r["x1"], r["y1"]], outline=(70, 70, 70), width=5)
    _aperture(d, aperture)
    for r in locali:
        x, y = (min(r["pt"], key=lambda q: (q[1], q[0])) if r.get("pt") else (r["x0"], r["y0"]))
        d.text((x + 12, y + 10), r["nome"], fill=(120, 120, 120), font=fnt)
    return im


def _righe(st):
    pts = [(p["id"], i, p.get("locale", ""), p["tipo"], p["x"], p["y"], p.get("z", 0), p.get("box", ""),
            p.get("circuito", ""), p.get("descrizione", ""), json.dumps(p.get("extra")), p.get("contenitore") or "-",
            json.dumps(p.get("frutti") or [])) for i, p in enumerate(st.get("punti", []))]
    box = [(b["id"], b["x"], b["y"], b["tipo"], b.get("descrizione", ""), b.get("modello", ""))
           for b in st.get("scatole", [])]
    dor = [(i, d["da"], d["a"], json.dumps(d.get("mid") or [])) for i, d in enumerate(st.get("dorsali", []))]
    loc = [(r["nome"], r["x0"], r["y0"], r["x1"], r["y1"]) for r in st.get("locali", [])]
    cir = [(c["id"], c["descrizione"], c["In_A"], c.get("tipo", "A"), c.get("sez_d", "2,5"), c.get("sez_r", "2,5"),
            c.get("Ib", c["In_A"])) for c in st.get("circuiti", [])]
    return pts, box, dor, loc, cir


RE_PIANTINA = r"piantina(?:_(\d+))?\.(?:jpeg|jpg|png)"


def _sul_foglio(st, n):
    """Stanze e aperture del piano n, nelle coordinate del suo foglio."""
    from modello import PASSO_PIANO, imposta_piani, piano_di
    imposta_piani(json.dumps(st.get("piani") or []))
    dx = n * PASSO_PIANO
    loc = [dict(r, x0=r["x0"] - dx, x1=r["x1"] - dx, **(dict(pt=[[x - dx, y] for x, y in r["pt"]]) if r.get("pt") else {}))
           for r in st.get("locali", []) if piano_di(r["x0"]) == n]
    return loc, [dict(a, x=a["x"] - dx) for a in st.get("aperture") or [] if piano_di(a["x"]) == n]


def scrivi(st_json, piantina=None):
    """Scrive il progetto (JSON) in progetto.db; crea il progetto al primo uso. piantina: bytes JPEG/PNG o None."""
    st = json.loads(st_json)
    folder = cartella(st["id"])
    os.makedirs(folder, exist_ok=True)
    db = os.path.join(folder, "progetto.db")
    for f in os.listdir(folder):
        if re.fullmatch(RE_PIANTINA, f):
            os.remove(os.path.join(folder, f))
    piantine = _piantine(piantina)
    for p in st.get("piani") or [dict(n=0)]:
        n, nome = p["n"], f"piantina_{p['n']}" if p["n"] else "piantina"
        if piantine.get(n):
            with open(os.path.join(folder, nome + ".jpeg"), "wb") as fh:
                fh.write(piantine[n])
        else:
            m = p if n else st      # le misure del piano 0 sono quelle del progetto
            piantina_bianca(m.get("larg") or 10, m.get("alt") or 8, *_sul_foglio(st, n)).save(os.path.join(folder, nome + ".png"))
    if not os.path.exists(db):
        con = sqlite3.connect(db)
        with con:
            con.execute("CREATE TABLE IF NOT EXISTS meta(chiave TEXT PRIMARY KEY, valore TEXT)")
            con.executemany("INSERT OR REPLACE INTO meta VALUES (?,?)",
                            [("nome", st.get("nome", "Progetto")), ("modello", "vuoto"),
                             ("sistema", st.get("sistema", "tradizionale"))])
        con.close()
        ok, log = _genera(folder)      # crea tabelle, cataloghi e standard
        if not ok:
            raise RuntimeError(log[-1500:])
    pts, box, dor, loc, cir = _righe(st)
    con = sqlite3.connect(db)
    with con:
        for t in ("punti", "scatole", "dorsali", "locali", "circuiti"):
            con.execute(f"DELETE FROM {t}")
        con.executemany("INSERT INTO punti VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)", pts)
        con.executemany("INSERT INTO scatole VALUES (?,?,?,?,?,?)", box)
        con.executemany("INSERT INTO dorsali VALUES (?,?,?,?)", dor)
        con.executemany("INSERT INTO locali VALUES (?,?,?,?,?)", loc)
        con.execute("CREATE TABLE IF NOT EXISTS locali_poligoni(nome TEXT PRIMARY KEY, punti TEXT)")
        con.execute("DELETE FROM locali_poligoni")
        con.executemany("INSERT INTO locali_poligoni VALUES (?,?)",
                        [(r["nome"], json.dumps(r["pt"])) for r in st.get("locali", []) if r.get("pt") and len(r["pt"]) >= 3])
        con.executemany("INSERT INTO circuiti VALUES (?,?,?,?,?,?,?)", cir)
        meta = {"nome": st.get("nome", "Progetto"), "sistema": st.get("sistema", "tradizionale"),
                "comandi_multipli": st.get("comandi_multipli", "rele")}
        meta["paese"] = st.get("paese") or "IT"
        meta["piani"] = json.dumps(st.get("piani") or [])
        meta["livello_cei"] = str(st.get("livello_cei") or 1)
        meta["cei_app"] = json.dumps(dict(cei=st.get("cei") or {}, sanitari=st.get("sanitari") or [],
                                          aperture=st.get("aperture") or [],
                                          mont={k: st[k] for k in STD_MONT if st.get(k)}))
        meta["tipi_stanza"] = json.dumps({r["nome"]: r["classe"] for r in st.get("locali", []) if r.get("classe")})
        meta["trifase"] = json.dumps(dict(fornitura=st.get("fornitura") or "mono",
                                          circuiti={c["id"]: c.get("mono") for c in st.get("circuiti", []) if c.get("tri")},
                                          motori={c["id"]: c["mot"] for c in st.get("circuiti", []) if c.get("tri") and c.get("mot")}))
        if st.get("quadro"):
            meta["quadro_app"] = json.dumps(st["quadro"])
        con.executemany("INSERT OR REPLACE INTO meta VALUES (?,?)", list(meta.items()))
        con.executemany("INSERT OR REPLACE INTO standard VALUES (?, ?)",
                        [("k_tubo", "1.5")] +      # i progetti vecchi avevano 1,3: la CEI 64-8 37.2 chiede 1,5
                        [("mont_kw", "6")] +
                        [(k, json.dumps(st[k])) for k in STD_APP + STD_MONT if st.get(k) not in (None, "")])
    con.close()
    return folder


def leggi(folder):
    """progetto.db -> JSON del progetto (per l'app)."""
    con = sqlite3.connect(os.path.join(folder, "progetto.db"))
    try:
        meta = dict(con.execute("SELECT chiave, valore FROM meta"))
        std = dict(con.execute("SELECT chiave, valore FROM standard"))
        st = dict(nome=meta.get("nome", "Progetto"), sistema=meta.get("sistema") or "tradizionale",
                  comandi_multipli=meta.get("comandi_multipli", "rele"),
                  posa=json.loads(std.get("posa", '"controsoffitto"')))
        for k in STD_APP[1:]:
            if k in std:
                try:
                    st[k] = json.loads(std[k])
                except ValueError:
                    pass
        if meta.get("cei_app"):
            extra = json.loads(meta["cei_app"])
            st.update(extra.get("mont") or {})
            for k in ("cei", "sanitari", "aperture"):
                if extra.get(k):
                    st[k] = extra[k]
        if json.loads(meta.get("piani") or "[]"):
            st["piani"] = json.loads(meta["piani"])
        if meta.get("quadro_app"):
            st["quadro"] = json.loads(meta["quadro_app"])
        st["punti"] = [dict(id=r[0], locale=r[2], tipo=r[3], x=r[4], y=r[5], z=r[6], box=r[7] or "",
                            circuito=r[8] or "", descrizione=r[9] or "",
                            extra=json.loads(r[10]) if r[10] else None, contenitore=r[11] or "-",
                            frutti=json.loads(r[12] or "[]"))
                       for r in con.execute("SELECT * FROM punti ORDER BY ord, rowid")]
        st["scatole"] = [dict(id=r[0], x=r[1], y=r[2], tipo=r[3], descrizione=r[4] or "", modello=r[5] or "")
                         for r in con.execute("SELECT * FROM scatole ORDER BY rowid")]
        st["dorsali"] = [dict(da=r[0], a=r[1], mid=json.loads(r[2] or "[]"))
                         for r in con.execute("SELECT da, a, mid FROM dorsali ORDER BY ord, rowid")]
        st["locali"] = [dict(nome=r[0], x0=r[1], y0=r[2], x1=r[3], y1=r[4])
                        for r in con.execute("SELECT * FROM locali ORDER BY rowid")]
        classi = json.loads(meta.get("tipi_stanza") or "{}")
        for r in st["locali"]:
            if classi.get(r["nome"]):
                r["classe"] = classi[r["nome"]]
        if meta.get("paese"):
            st["paese"] = meta["paese"]
        st["livello_cei"] = int(meta.get("livello_cei") or 1)
        if con.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='locali_poligoni'").fetchone():
            from modello import poligono_valido
            poli = {n: json.loads(js or "[]") for n, js in con.execute("SELECT nome, punti FROM locali_poligoni")}
            for r in st["locali"]:
                pt = poli.get(r["nome"])
                if poligono_valido(pt, (r["x0"], r["y0"], r["x1"], r["y1"])):
                    r["pt"] = pt
        st["circuiti"] = [dict(id=r[0], descrizione=r[1], In_A=r[2], tipo=r[3], sez_d=r[4], sez_r=r[5], Ib=r[6])
                          for r in con.execute("SELECT * FROM circuiti ORDER BY id")]
        tri = json.loads(meta.get("trifase") or "{}")
        if tri.get("fornitura") == "tri":
            st["fornitura"] = "tri"
        for c in st["circuiti"]:
            if c["id"] in (tri.get("circuiti") or {}):
                c["tri"] = True
                if tri["circuiti"][c["id"]]:
                    c["mono"] = tri["circuiti"][c["id"]]
                if (tri.get("motori") or {}).get(c["id"]):
                    c["mot"] = tri["motori"][c["id"]]
    finally:
        con.close()
    return json.dumps(st)


def completa(st_json, piantina=None):
    """«Completa automaticamente» (proposta.py) sul progetto; ritorna JSON {stato, report}."""
    import proposta
    from modello import ProgettoDB
    folder = scrivi(st_json, piantina)
    db = ProgettoDB(folder)
    rep = proposta.completa(db)
    db.salva()
    db.con.close()
    return json.dumps(dict(stato=json.loads(leggi(folder)), report=rep))


def _valore(v):
    if isinstance(v, float):
        return round(v, 2)
    return v if v is None or isinstance(v, (int, str)) else str(v)


def calcola(st_json, piantina=None):
    """Calcolo completo. Ritorna JSON {ok, log, file: [percorsi], fogli: {nome: righe}}."""
    folder = scrivi(st_json, piantina)
    for f in _uscite(folder):
        os.remove(os.path.join(folder, f))
    ok, log = _genera(folder)
    fogli = {}
    xl = os.path.join(folder, USCITE[0])
    if ok and os.path.exists(xl):
        from openpyxl import load_workbook
        wb = load_workbook(xl, read_only=True, data_only=True)
        for n in FOGLI:
            if n in wb.sheetnames:
                rows = []
                for r in wb[n].iter_rows(values_only=True):
                    r = [_valore(c) for c in r]
                    while r and r[-1] is None:
                        r.pop()
                    rows.append(r)
                while rows and not rows[-1]:
                    rows.pop()
                fogli[n] = rows[:400]
        wb.close()
    cant = None
    if ok and os.path.exists(xl):
        try:
            cant = dati_cantiere(folder, json.loads(st_json).get("tubi_num") or {})
        except Exception:   # noqa: BLE001  (il cantiere è un di più: il calcolo resta valido)
            import traceback
            log += "\n[cantiere] " + traceback.format_exc()
    file = [os.path.join(folder, f) for f in _uscite(folder)]
    if ok and os.path.exists(xl):
        file[0] = _tradotto(folder)
    return json.dumps(dict(ok=ok and os.path.exists(xl), log=log[-4000:], cartella=folder,
                           file=file,
                           fogli=fogli, cantiere=cant))


# ------------------------------------------------------------------------------------------------
# cantiere: corrugati numerati (T001…), cavi dentro ogni tubo, percorsi da disegnare, etichette da stampare
def _db_cantiere(folder, tubi_num):
    from modello import ProgettoDB
    db = ProgettoDB(folder)
    if tubi_num:      # numeri dei tubi già dati sul telefono: restano gli stessi anche dopo un nuovo calcolo
        with db.con as c:
            c.executemany("INSERT OR IGNORE INTO tubi_num VALUES (?,?)", [(k, int(v)) for k, v in tubi_num.items()])
    db.carica_tubi(folder)
    return db


def dati_cantiere(folder, tubi_num=None):
    import modello
    import stampe_cantiere as SC
    db = _db_cantiere(folder, tubi_num)
    rows = SC.tiratura(folder)
    per_tubo = {}
    for r in rows:
        per_tubo.setdefault((r["tratto"], r["cat"]), []).append(r)
    tubi = []
    for t in db.tubi:
        path = db.path_tubo(t)
        cont = [dict(circ=r["circ"], ruolo=r["ruolo"], col=r["col"], cavo=r["cavo"], n=r["n"], punti=r["punti"])
                for r in per_tubo.get((t["tratto"], t["cat"]), [])]
        tubi.append(dict(key=t["key"], num=t["num"], tratto=t["tratto"], a=t["a"], b=t["b"], tipo=t["tipo"],
                         cat=t["cat"], posa=t["posa"], diam=t["diam"], L=round(float(t["L"] or 0), 2),
                         Lt=round(float(t["Lt"] or 0), 2), col=t["col"], misto=bool(t["misto"]), fase=t["fase"],
                         locale=t.get("locale", ""), dorsale=t["dorsale"], pt=t["pt"], cavi=t["cavi"],
                         path=[[round(x, 1), round(y, 1)] for x, y in path] if path else None, contenuto=cont))
    circ = {}
    for r in rows:
        c = circ.setdefault(r["circ"], {})
        k = (r["ruolo"], r["col"], r["cavo"])
        v = c.setdefault(k, dict(ruolo=r["ruolo"], col=r["col"], cavo=r["cavo"], metri=0.0, pezzi=0))
        v["metri"] += r["mt"]
        v["pezzi"] += r["n"]
    num = dict(db.con.execute("SELECT key, num FROM tubi_num"))
    db.con.close()
    return dict(tubi=tubi, fasi=list(modello.FASI.items()), colori={k: v[0] for k, v in db.colori.items()},
                usi={k: v[1] for k, v in db.colori.items()},
                circuiti={k: [dict(v, metri=round(v["metri"], 1)) for v in c.values()] for k, c in circ.items()},
                tubi_num=num)


def etichette(st_json, tipo, chiavi_json="[]", piantina=None):
    """PDF A4 da stampare: «tubi» (2 per tubo: partenza e arrivo), «scatole», «conduttori» (bandierine F/N per
    circuito) o «tiratura» (cavi da tirare per circuito). chiavi: tubi o scatole da stampare ([] = tutti)."""
    import stampe_cantiere as SC
    st = json.loads(st_json)
    folder = scrivi(st_json, piantina)
    if not os.path.exists(os.path.join(folder, USCITE[0])):
        ok, log = _genera(folder)
        if not ok:
            raise RuntimeError(log[-1500:])
    db = _db_cantiere(folder, st.get("tubi_num") or {})
    rows = SC.tiratura(folder)
    chiavi = set(json.loads(chiavi_json or "[]"))
    if tipo == "tubi":
        pagine = SC.etichette_tubi(db, [t for t in db.tubi if not chiavi or t["key"] in chiavi], rows)
    elif tipo == "scatole":
        pagine = SC.etichette_scatole(db, rows, chiavi or None)
    elif tipo == "conduttori":
        pagine = SC.etichette_conduttori(db, rows)
    else:
        pagine = SC.pagine_tiratura(db, rows)
    db.con.close()
    if not pagine:
        raise ValueError("niente da stampare")
    out = os.path.join(folder, f"Etichette_{tipo}.pdf")
    SC.salva_pdf(pagine, out)
    return out


def esporta_zip(st_json, piantina=None):
    """Zip del progetto, apribile dal programma per PC (⇩ Importa). Ritorna il percorso."""
    folder = scrivi(st_json, piantina)
    out = folder + ".zip"
    nome = "".join(c for c in json.loads(st_json).get("nome", "Progetto") if c.isalnum() or c in " -_").strip() or "Progetto"
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for f in sorted(os.listdir(folder)):
            p = os.path.join(folder, f)
            if os.path.isfile(p):
                z.write(p, f"{nome}/{f}")
    return out


NON_PROGETTO = "Questo file non è un progetto di Impianto elettrico. Scegli lo .zip creato con «Esporta per PC» o un progetto.db."


def _progetto_valido(db):
    """Vero se il file è un database con le tabelle di un progetto (un file vuoto per SQLite è un database valido)."""
    try:
        con = sqlite3.connect(db)
        try:
            tab = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        finally:
            con.close()
    except sqlite3.DatabaseError:
        return False
    return {"meta", "punti", "scatole", "locali"} <= tab


def importa(dati, pid):
    """Apre uno .zip esportato dal programma per PC (o un progetto.db). Ritorna JSON {stato, piantine: {piano: percorso}}."""
    folder = cartella(pid)
    shutil.rmtree(folder, ignore_errors=True)
    os.makedirs(folder)
    dati = _dati(dati) or b""
    db = os.path.join(folder, "progetto.db")
    if dati[:2] == b"PK":
        try:
            with zipfile.ZipFile(io.BytesIO(dati)) as z:
                for n in z.namelist():
                    base = os.path.basename(n)
                    if base == "progetto.db" or re.fullmatch(RE_PIANTINA, base):
                        with open(os.path.join(folder, base), "wb") as fh:
                            fh.write(z.read(n))
        except (zipfile.BadZipFile, zlib.error, EOFError):
            raise ValueError("Il file .zip è rovinato o incompleto: prova a esportarlo di nuovo.") from None
    else:
        with open(db, "wb") as fh:
            fh.write(dati)
    if not os.path.exists(db) or not _progetto_valido(db):
        raise ValueError(NON_PROGETTO)
    _genera(folder)       # aggiorna lo schema se il progetto è di una versione precedente
    st = json.loads(leggi(folder))
    from PIL import Image
    img = {}
    fogli = {p["n"]: p for p in st.get("piani") or []}
    for f in sorted(os.listdir(folder)):
        g = re.fullmatch(RE_PIANTINA, f)
        n = int(g[1] or 0) if g else 0
        if not g or n and n not in fogli:
            continue
        with Image.open(os.path.join(folder, f)) as im:
            m = fogli[n] if n else st
            m["larg"], m["alt"] = round((im.width - 80) / S_PX, 2), round((im.height - 80) / S_PX, 2)
            img[n] = f"{folder}_piantina_{n}.jpg"
            im.convert("RGB").save(img[n], "JPEG", quality=85)
    return json.dumps(dict(stato=st, piantine=img))
