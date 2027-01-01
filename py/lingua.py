# -*- coding: utf-8 -*-
"""Traduzione di Excel, tavole ed etichette. Il calcolo resta in italiano: qui si traduce solo quello che si stampa o si
condivide, con lo stesso dizionario dell'app (js/en.js) e le stesse regole di js/lingua.js («{}» = pezzo variabile).
All'estero i cavi italiani FS17 prendono il nome armonizzato e l'Excel perde i fogli con le verifiche CEI."""
import re

DIZ, PAESE, PRESA = {}, "IT", ""
NOMI, PAROLE = {}, []      # dizionario sempre disponibile (anche in italiano) e parole inglesi di stanze e apparecchi
_modelli, _memo = None, {}
VIRGOLA, CIRCUITI = False, {}      # decimali con la virgola; nomi dei circuiti tipici in tutte le lingue dell'app
FOGLI_ITALIA = ("Standard e verifiche", "Dotazioni CEI", "Quadro QPT", "Circuiti e cadute")
FOGLI_SPAGNA = ("Dotazioni CEI", "Quadro QPT")      # fuori dall'Excel spagnolo: il resto segue già il REBT


def imposta(diz=None, paese="IT", presa="", lingua="it", parole=None, circuiti=None):
    global DIZ, PAESE, PRESA, NOMI, PAROLE, _modelli, VIRGOLA, CIRCUITI
    VIRGOLA, CIRCUITI = lingua != "en", dict(circuiti or {})
    NOMI, PAROLE = dict(diz or {}), [(re.compile(rf"(?<![a-zà-ÿ])(?:{en})(?![a-zà-ÿ])", re.I), it) for en, it in parole or []]
    DIZ, PAESE, PRESA, _modelli = NOMI if lingua != "it" else {}, paese or "IT", presa or "", None
    _memo.clear()


def nomi(desc):
    """Come si può chiamare un circuito tipico: in italiano, nella lingua di adesso e nelle altre dell'app."""
    return [desc, NOMI.get(desc, desc)] + list(CIRCUITI.get(desc) or [])


def in_italiano(s):
    """Il nome con in coda le parole italiane corrispondenti: stanze e apparecchi si riconoscono da quelle."""
    s = str(s or "")
    return " ".join([s] + [it for rx, it in PAROLE if rx.search(s)])


def attiva():
    return bool(DIZ) or PAESE != "IT"


def _lista():
    global _modelli
    if _modelli is None:
        _modelli = []
        for k, v in DIZ.items():
            if "{}" in k:
                pezzi = k.split("{}")
                _modelli.append((sum(map(len, pezzi)), max(pezzi, key=len),
                                 re.compile("^" + r"([\s\S]*?)".join(map(re.escape, pezzi)) + "$"), v))
        _modelli.sort(key=lambda m: -m[0])
    return _modelli


def _modello(x, prof, corti):
    for lung, primo, rx, v in _lista():
        g = rx.match(x) if (lung < 9) == corti and primo in x else None
        if g:
            gg = [_t(s, prof + 1) for s in g.groups()]
            if re.search(r"\{\d\}", v):
                return re.sub(r"\{(\d)\}", lambda m: gg[int(m.group(1)) - 1], v)
            it = iter(gg)
            return re.sub(r"\{\}", lambda m: next(it), v)
    return None


def _cerca(x, prof):
    """Come _cerca in js/lingua.js: frase esatta, frasi lunghe con pezzi variabili, pezzi separati, modelli corti."""
    if x in DIZ:
        return DIZ[x]
    if prof < 5:
        r = _modello(x, prof, False)
        if r is not None:
            return r
        for rx in (r"^()([^A-Za-zÀ-ú0-9«\"'(]+)(.+)$", r"^(.*\S)( [A-Z]{1,4}-[A-Z]{2,3}\d+| [CTR]\d{1,3}| QPT| CM| S[DS]-\w+)()$",
                   r"^([^\d]*[^\s\d])( \d{1,2})()$"):
            m = re.match(rx, x)
            if m and (_t(m[1], prof + 1), _t(m[3], prof + 1)) != (m[1], m[3]):
                return _t(m[1], prof + 1) + m[2] + _t(m[3], prof + 1)
        for sep in (" · ", "; ", " → ", ": ", ", ", " (", " + ", " / "):
            if sep in x:
                pp = x.split(sep, 1 if sep == ": " else -1)
                tt = [_t(p[:-1], prof + 1) + ")" if sep == " (" and p.endswith(")") else _t(p, prof + 1) for p in pp]
                if tt != pp:
                    return sep.join(tt)
        r = _modello(x, prof, True)
        if r is not None:
            return r
    return x if VIRGOLA else re.sub(r"(\d),(\d{1,2})(?!\d)", r"\1.\2", x)


def _t(s, prof=0):
    if not DIZ or not re.search(r"[A-Za-zÀ-ú]|\d,\d", s):
        return s
    if s not in _memo:
        pre, x, post = re.match(r"^(\s*)([\s\S]*?)(\s*)$", s).groups()
        _memo[s] = pre + _cerca(re.sub(r"\s+", " ", x), prof) + post
    return _memo[s]


def t(s):
    if not isinstance(s, str) or not attiva():
        return s
    if PAESE != "IT":
        s = re.sub(r"\bFS17\b", "H07V-K", s)
        s = re.sub(r"Presa universale Schuko/bipasso 16A \(P40\)|Presa bipasso 10/16A \(P17/P11\)|Presa 2P\+T 1[06]A \(P1[17]\)",
                   f"Presa di corrente ({PRESA})", s)
    return _t(s)


def disegno(im):
    """ImageDraw che scrive già nella lingua scelta (le misure del testo comprese)."""
    from PIL import ImageDraw
    d = ImageDraw.Draw(im)
    if attiva():
        for nome, i in (("text", 1), ("textlength", 0), ("textbbox", 1)):
            def f(*a, _v=getattr(d, nome), _i=i, **k):
                a = list(a)
                if len(a) > _i:
                    a[_i] = t(a[_i])
                return _v(*a, **k)
            setattr(d, nome, f)
    return d


def excel(sorgente, uscita):
    """Copia dell'Excel nella lingua scelta; fuori dall'Italia senza i fogli delle verifiche CEI, con l'avviso in testa."""
    from openpyxl import load_workbook
    from openpyxl.styles import Font
    wb = load_workbook(sorgente)
    if PAESE == "ES":
        for n in FOGLI_SPAGNA:
            if n in wb.sheetnames:
                del wb[n]
    elif PAESE != "IT":
        for n in FOGLI_ITALIA + ("Avvertenze",):
            if n in wb.sheetnames:
                del wb[n]
        ws = wb.create_sheet("Avvertenze", 0)
        ws.append(["Le regole locali non sono controllate: falle verificare a un elettricista abilitato del posto."])
        ws.append(["Tubi, cavi e materiali sono calcolati dal disegno con i valori di partenza usati in Italia."])
        ws["A1"].font = Font(bold=True, color="C00000")
        ws.column_dimensions["A"].width = 110
    for ws in wb.worksheets:
        for riga in ws.iter_rows():
            for c in riga:
                if isinstance(c.value, str):
                    c.value = t(c.value)
                    c.data_type = "s"      # mai una formula, anche se il nome comincia con «=»
        ws.title = re.sub(r"[\\/*?:\[\]]", "-", t(ws.title))[:31]
    wb.save(uscita)
