# -*- coding: utf-8 -*-
"""Modello dei dati di progetto (progetto.db) senza interfaccia grafica: costanti, tipi di punto e ProgettoDB.
Usato dall'editor per PC (editor_piantina.py), da «Completa automaticamente» (proposta.py) e dall'app mobile."""
import copy
import glob
import json
import math
import os
import re
import time
from collections import Counter, OrderedDict
import sqlite3


S_PX = 73.8  # px piantina per metro
Z_CS = 2.80
SEGNALI = ("CAMP", "MM", "CAM", "AP", "LAN", "VCI", "ALC", "PIR", "TAS", "SIR", "TZ", "SPK", "PRJ", "TVP1")
TIPI = {  # tipo: (descrizione, forma, colore, etichetta, quota di default)
    "P": ("Presa / gruppo prese", "circ", "#FFC878", "", 0.3),
    "PU": ("Comando / pulsantiera", "sq", "#FFFFFF", "", 1.1),
    "L": ("Punto luce", "x", "#FFE600", "", 2.7),
    "LED": ("Alimentatore strip LED", "rect", "#FFE600", "LED", 2.8),
    "LC": ("Presa comandata (lampada)", "circ", "#FFF096", "c", 0.6),
    "EM": ("Lampada di emergenza", "rect", "#00AA00", "E", 2.4),
    "FAN": ("Ventola / aspiratore", "circ", "#AADCFF", "V", 2.4),
    "T": ("Tapparella (motore)", "tri", "#787878", "T", 2.8),
    "PD": ("Presa dedicata (frigo, forno...)", "rect", "#FFA03C", "D", 0.3),
    "IND": ("Piano induzione", "rect", "#BE5ADC", "IND", 0.3),
    "AC": ("Clima", "rect", "#FFA03C", "AC", 2.4),
    "CAL": ("Caldaia / PdC", "rect", "#FFA03C", "CA", 1.5),
    "AUX": ("Alimentazione permanente", "rect", "#FFA03C", "A", 1.0),
    "PRS": ("Sensore presenza 230 V", "circ", "#E678E6", "PS", 2.7),
    "TIR": ("Tirante allarme bagno", "circ", "#FF5050", "!", 2.2),
    "MM": ("Multimedia (RJ45 / TV)", "rect", "#145ADC", "MM", 0.3),
    "LAN": ("Presa LAN", "circ", "#00A0DC", "L", 0.3),
    "CAM": ("Telecamera", "circ", "#00A0DC", "C", 2.6),
    "AP": ("Access point Wi-Fi", "circ", "#00A0DC", "AP", 2.6),
    "VCI": ("Monitor videocitofono", "circ", "#00A0DC", "VC", 1.5),
    "CAMP": ("Campanello / pulsantiera esterna", "circ", "#00A0DC", "CP", 1.4),
    "ALC": ("Contatto allarme", "circ", "#C8008C", "k", 2.2),
    "PIR": ("Sensore allarme PIR", "circ", "#C8008C", "R", 2.4),
    "TAS": ("Tastiera allarme", "circ", "#C8008C", "TS", 1.4),
    "SIR": ("Sirena", "circ", "#C8008C", "S", 2.6),
    "TZ": ("Termostato Airzone", "rect", "#00968C", "AZ", 1.5),
    "SPK": ("Cassa audio", "circ", "#5A5A5A", "♪", 2.7),
    "PRJ": ("Proiettore", "rect", "#145ADC", "PJ", 2.7),
    "TVP1": ("Predisposizione verso P1", "rect", "#646464", "", 2.8),
}
BOX_TIPI = {"SD": ("Derivazione energia", "#DC1E1E"), "SS": ("Derivazione segnali", "#145ADC"),
            "AZ": ("Centrale Airzone", "#00968C"), "Q": ("Quadro", "#F5A623"), "CM": ("Centralino multimediale", "#145ADC"),
            "M": ("Montante", "#000000")}
CARICHI_LUCE = ("L", "LED", "FAN", "LC")
TIPI_STANZA = [   # (voce menu, (fascia, prese, di cui piano lavoro, luci, tv)) come REQ_TIPI del generatore
    ("automatico (dal nome della stanza)", None),
    ("Soggiorno / camera / studio (12-20 m²)", ("12-20 m²", 8, 0, 3, 1)),
    ("Stanza piccola (8-12 m²)", ("8-12 m²", 5, 0, 2, 1)),
    ("Stanza grande (oltre 20 m²)", ("> 20 m²", 10, 0, 4, 1)),
    ("Cucina", ("cucina", 7, 3, 2, 1)),
    ("Bagno", ("bagno", 2, 0, 2, 0)),
    ("Corridoio / ingresso", ("corridoio <= 5 m", 1, 0, 1, 0)),
    ("Ripostiglio", ("ripostiglio", 0, 0, 1, 0)),
    ("Lavanderia / locale tecnico", ("lavanderia", 4, 0, 1, 0)),
    ("Balcone / esterno", ("balcone", 1, 0, 1, 0)),
    ("Escludi dalle verifiche (garage, cantina…)", ("-", 0, 0, 0, 0)),
]
COL_COMANDO = "#B04CE0"   # linee comando -> utenza sulla piantina
CAT_COL = {"E15": "#DC1E1E", "E25": "#F08C00", "E6": "#9600B4", "S": "#145ADC"}
# Colori dei corrugati: la CEI 64-8 non li impone (impone colori dei cavi e separazione energia/segnali);
# questa e' la consuetudine di cantiere adottata, modificabile nella scheda Cantiere.
TUBI_DEF = [("nero", "#1A1A1A", "Energia 230 V: luci, comandi, tapparelle, montante"),
            ("marrone", "#8B4513", "Prese e linee dedicate (4-6 mm², induzione, clima)"),
            ("verde", "#2E9E44", "LAN / dati (Cat6)"),
            ("blu", "#1E64DC", "TV / SAT (coassiale)"),
            ("bianco", "#F5F5F5", "Videocitofono / campanello"),
            ("viola", "#8E44AD", "Allarme"),
            ("grigio", "#8C8C8C", "Airzone, bus, audio/video, LED 24 V, riserva")]
TIPO_TUBO = {**{t: "nero" for t in ("L", "LED", "LC", "EM", "PU", "T", "PRS", "TIR", "FAN")},
             **{t: "marrone" for t in ("P", "PD", "IND", "AC", "CAL", "AUX")},
             **{t: "verde" for t in ("LAN", "AP", "CAM", "MM")}, "VCI": "bianco", "CAMP": "bianco",
             **{t: "viola" for t in ("ALC", "PIR", "TAS", "SIR")}}
STATO_COL = {"fatto": "#2EA043", "posato": "#F0A000", "dafare": "#DC1E1E", "nd": "#9AA3AE"}
STATO_TXT = {"fatto": "cavi tirati", "posato": "tubo posato", "dafare": "da fare", "nd": "senza dati"}
VISTE = ("Categoria", "Colori corrugati", "Avanzamento cantiere")
POSE = ("controsoffitto", "pavimento")
# fasi di posa dei tubi (A, B, C) e passi del cantiere guidato (A-D), secondo la posa scelta negli Standard
FASI_POSA = {
    "controsoffitto": (("A", "1 · Pavimento: fascia 10 cm lungo i muri (prima del massetto)"),
                       ("B", "2 · Controsoffitto: dorsali e montanti"),
                       ("C", "3 · Calate a parete e collegamenti ai punti")),
    "pavimento": (("A", "1 · Pavimento: dorsali quadro → scatole (prima del massetto)"),
                  ("B", "2 · Pavimento: scatole → punti, con risalita a parete"),
                  ("C", "3 · Tracce a parete: entra-esci tra i punti")),
}
PASSI_POSA = {
    "controsoffitto": (("A", ("1", "Pavimento", "corrugati pesanti nella fascia di 10 cm lungo i muri, prima del massetto")),
                       ("B", ("2", "Controsoffitto", "dorsali dal quadro alle scatole di derivazione, nel controsoffitto")),
                       ("C", ("3", "Calate", "calate a parete e collegamenti ai punti, prima dell'intonaco")),
                       ("D", ("4", "Cavi", "tiratura dei conduttori, circuito per circuito"))),
    "pavimento": (("A", ("1", "Dorsali", "corrugati pesanti a pavimento dal quadro alle scatole, prima del massetto")),
                  ("B", ("2", "Collegamenti", "a pavimento dalle scatole ai punti, con la risalita a parete")),
                  ("C", ("3", "Pareti", "tracce a parete tra i punti (entra-esci), prima dell'intonaco")),
                  ("D", ("4", "Cavi", "tiratura dei conduttori, circuito per circuito"))),
}
FASI = OrderedDict(FASI_POSA["controsoffitto"])
PASSI = OrderedDict(PASSI_POSA["controsoffitto"])


def imposta_posa(posa):
    """Aggiorna sul posto FASI e PASSI (importati anche da cantiere_guidato / cantiere_giornata)."""
    posa = posa if posa in POSE else "controsoffitto"
    FASI.clear()
    FASI.update(FASI_POSA[posa])
    PASSI.clear()
    PASSI.update(PASSI_POSA[posa])
    return posa


def fase_tubo(dorsale, posa_tubo, posa):
    """Fase di posa (A/B/C) di un corrugato del foglio Corrugati."""
    s = str(posa_tubo or "").lower()
    if posa == "pavimento":
        return "A" if dorsale else "B" if "pavimento" in s else "C"
    return "B" if dorsale else "A" if "pavimento" in s and "fascia" in s else "C"


def _pu(p, i):
    ex = p["extra"]
    return p["tipo"] == "PU" and isinstance(ex, list) and len(ex) > i and isinstance(ex[i], (int, float)) and ex[i] > 0


_SEG = ("Segnali SELV",)
GRUPPI = OrderedDict([
    ("Tutto l'impianto", (None, None)),
    ("Luci + pulsanti", (lambda p: p["tipo"] in ("L", "LED", "LC", "EM", "PRS") or _pu(p, 0), ("Luci/automazione",))),
    ("Tapparelle + pulsanti", (lambda p: p["tipo"] == "T" or _pu(p, 1), ("Luci/automazione",))),
    ("Prese", (lambda p: p["tipo"] == "P", ("Prese/dedicate",))),
    ("Linee dedicate", (lambda p: p["tipo"] in ("PD", "IND", "AC", "CAL", "AUX", "FAN", "TIR"),
                        ("Prese/dedicate", "Induzione"))),
    ("Dati / TV", (lambda p: p["tipo"] in ("MM", "LAN", "AP", "CAM"), _SEG)),
    ("Videocitofono", (lambda p: p["tipo"] in ("VCI", "CAMP"), _SEG)),
    ("Allarme", (lambda p: p["tipo"] in ("ALC", "PIR", "TAS", "SIR"), _SEG)),
    ("Airzone", (lambda p: p["tipo"] == "TZ", _SEG)),
    ("Audio / video", (lambda p: p["tipo"] in ("SPK", "PRJ", "TVP1"), _SEG)),
])


def tipo_cavo(desc):
    d = desc.lower()
    for keys, col in ((("utp", "cat6", "fibra", "rj45"), "verde"), (("coax", "sat"), "blu"),
                      (("videocitofono", "campanello"), "bianco"), (("allarme", "sirena"), "viola")):
        if any(k in d for k in keys):
            return col
    return "grigio"


def colore_tubo(cat, cavi):
    """(colore, misto) del corrugato in base a categoria e cavi del foglio Corrugati."""
    cat = cat or ""
    if not cavi:
        return "grigio", False
    if cat.startswith("Luci") or cat == "Montante":
        return "nero", False
    if cat.startswith("Prese") or cat == "Induzione":
        return "marrone", False
    w = Counter()
    for it in str(cavi).split(", "):
        m = re.match(r"(\d+)x (.*)", it.strip())
        if m:
            w[tipo_cavo(m.group(2))] += int(m.group(1))
    if not w:
        return "grigio", False
    return w.most_common(1)[0][0], len(w) > 1
LOC_COD = {"Cucina": "CU", "Soggiorno": "SO", "Camera 1": "C1", "Camera 2": "C2", "Bagno": "BA", "Disimpegno": "DI",
           "Ripostiglio": "RI", "Locale tecnico E": "LT", "Esterno N": "EXN", "Esterno O": "EXO", "Esterno E": "EXE",
           "Scala": "SC"}


def categoria(t):
    if t in SEGNALI:
        return "S"
    if t == "IND":
        return "E6"
    if t in ("P", "PD", "AC", "CAL"):
        return "E25"
    return "E15"


# ---- case su più piani: stesse regole di js/piani.js. I piani stanno uno accanto all'altro nelle stesse coordinate,
# ognuno spostato a destra di PASSO_PIANO; tra un piano e l'altro i tubi passano dalla «salita» e si conta il dislivello.
PASSO_PIANO = 140 * S_PX
PIANI = OrderedDict()      # n -> dict(nome, q = quota del pavimento in m, salita = (x, y)); vuoto = un piano solo


def imposta_piani(js):
    """js: testo JSON [{n, nome, h, salita: {x, y}}] dal piano più basso al più alto (meta «piani»)."""
    PIANI.clear()
    try:
        lista = json.loads(js or "[]")
    except ValueError:
        lista = []
    q = 0.0
    for p in lista:
        s = p.get("salita") or {"x": p["n"] * PASSO_PIANO + 40, "y": 40}
        PIANI[p["n"]] = dict(nome=p.get("nome") or "", q=q, salita=(s["x"], s["y"]))
        q += float(p.get("h") or 3)


def piano_di(x):
    return math.floor(x / PASSO_PIANO + 0.25) if PIANI else 0


def nome_piano(x):
    return (PIANI.get(piano_di(x)) or {}).get("nome", "")


def man(a, b):
    """Metri tra due punti: in orizzontale e verticale; su piani diversi passando dalla salita dei tubi."""
    if PIANI:
        pa, pb = PIANI.get(piano_di(a[0])), PIANI.get(piano_di(b[0]))
        if pa and pb and pa is not pb:
            sa, sb = pa["salita"], pb["salita"]
            return (abs(a[0] - sa[0]) + abs(a[1] - sa[1]) + abs(b[0] - sb[0]) + abs(b[1] - sb[1])) / S_PX + abs(pa["q"] - pb["q"])
    return (abs(a[0] - b[0]) + abs(a[1] - b[1])) / S_PX


def tappe_salita(a, b):
    """Punti intermedi tra a e b su piani diversi: la salita dei tubi di ognuno dei due ([] sullo stesso piano)."""
    na, nb = piano_di(a[0]), piano_di(b[0])
    if na == nb or na not in PIANI or nb not in PIANI:
        return []
    sa, sb = PIANI[na]["salita"], PIANI[nb]["salita"]
    return [(sa[0], a[1]), sa, sb, (sb[0], b[1])]


def sul_piano(path, n):
    """I pezzi del percorso che stanno sul piano n, nelle coordinate del suo foglio."""
    out, pezzo = [], []
    for x, y in path:
        if piano_di(x) == n:
            pezzo.append((x - n * PASSO_PIANO, y))
        elif pezzo:
            out.append(pezzo)
            pezzo = []
    return [p for p in out + [pezzo] if len(p) > 1]


def fm(v, d=2):
    return f"{v:.{d}f}".replace(".", ",")


def num_lim(s, default=4.0):
    """Limite di caduta dall'intestazione «<= 4%» del foglio Circuiti e cadute."""
    m = re.search(r"(\d+(?:[.,]\d+)?)", str(s or ""))
    return float(m.group(1).replace(",", ".")) if m else default


# ---------------------------------------------------------------------------
PERCORSI_TUBI = ("breve", "muri", "centro")   # standard «percorso_tubi»: come corrono i tubi scatola -> punto


def _pulisci(path):
    """Toglie i vertici doppi e quelli in mezzo a un tratto dritto."""
    out = []
    for q in path:
        q = (q[0], q[1])
        if out and abs(q[0] - out[-1][0]) + abs(q[1] - out[-1][1]) < 0.5:
            continue
        a, b = out[-2] if len(out) >= 2 else None, out[-1] if out else None
        if a and ((a[0] == b[0] == q[0] and (b[1] - a[1]) * (q[1] - b[1]) > 0)
                  or (a[1] == b[1] == q[1] and (b[0] - a[0]) * (q[0] - b[0]) > 0)):
            out[-1] = q
            continue
        out.append(q)
    return out if len(out) >= 2 else [(path[0][0], path[0][1]), (path[-1][0], path[-1][1])]


# ---- stanze non rettangolari: poligono di vertici [[x, y], ...] (px), salvato nella tabella locali_poligoni.
# La tabella locali tiene sempre il rettangolo che lo contiene: il poligono vale solo se combacia con quel rettangolo
# (se la stanza viene cambiata da un programma che non conosce i poligoni, si torna al rettangolo).
def bbox_poligono(pt):
    xs, ys = [q[0] for q in pt], [q[1] for q in pt]
    return min(xs), min(ys), max(xs), max(ys)


def poligono_valido(pt, bb, tol=1.5):
    if not pt or len(pt) < 3 or not bb:
        return False
    b = bbox_poligono(pt)
    return all(abs(u - v) <= tol for u, v in zip(b, (min(bb[0], bb[2]), min(bb[1], bb[3]), max(bb[0], bb[2]), max(bb[1], bb[3]))))


def _dist_segmento(q, a, b):
    """(distanza, punto più vicino, t) dal punto q al segmento a-b."""
    dx, dy = b[0] - a[0], b[1] - a[1]
    L2 = dx * dx + dy * dy
    t = 0.0 if L2 == 0 else max(0.0, min(1.0, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L2))
    c = (a[0] + t * dx, a[1] + t * dy)
    return math.hypot(q[0] - c[0], q[1] - c[1]), c, t


def dist_bordo_poligono(pt, x, y):
    return min(_dist_segmento((x, y), pt[i], pt[(i + 1) % len(pt)])[0] for i in range(len(pt)))


def nel_poligono(pt, x, y):
    """Dentro o sul bordo (i punti stanno spesso sul muro)."""
    if dist_bordo_poligono(pt, x, y) < 0.5:
        return True
    dentro = False
    for i in range(len(pt)):
        (xa, ya), (xb, yb) = pt[i], pt[(i + 1) % len(pt)]
        if (ya > y) != (yb > y) and x < xa + (y - ya) * (xb - xa) / (yb - ya):
            dentro = not dentro
    return dentro


def area_poligono(pt):
    return abs(sum(pt[i][0] * pt[(i + 1) % len(pt)][1] - pt[(i + 1) % len(pt)][0] * pt[i][1] for i in range(len(pt)))) / 2


def centro_poligono(pt):
    """Baricentro; se cade fuori (stanza a L, a U) il punto interno più vicino al baricentro tra i centri dei lati."""
    a = sum(pt[i][0] * pt[(i + 1) % len(pt)][1] - pt[(i + 1) % len(pt)][0] * pt[i][1] for i in range(len(pt))) / 2
    if abs(a) < 1e-9:
        b = bbox_poligono(pt)
        return (b[0] + b[2]) / 2, (b[1] + b[3]) / 2
    cx = sum((pt[i][0] + pt[(i + 1) % len(pt)][0]) * (pt[i][0] * pt[(i + 1) % len(pt)][1] - pt[(i + 1) % len(pt)][0] * pt[i][1])
             for i in range(len(pt))) / (6 * a)
    cy = sum((pt[i][1] + pt[(i + 1) % len(pt)][1]) * (pt[i][0] * pt[(i + 1) % len(pt)][1] - pt[(i + 1) % len(pt)][0] * pt[i][1])
             for i in range(len(pt))) / (6 * a)
    if nel_poligono(pt, cx, cy):
        return cx, cy
    q = _rientra(pt, 0.5 * math.sqrt(area_poligono(pt)) / 2)
    cand = [((q[i][0] + q[(i + 1) % len(q)][0]) / 2, (q[i][1] + q[(i + 1) % len(q)][1]) / 2) for i in range(len(q))]
    cand = [c for c in cand if nel_poligono(pt, *c)] or [tuple(pt[0])]
    return min(cand, key=lambda c: math.hypot(c[0] - cx, c[1] - cy))


def _rientra(pt, k):
    """Poligono spostato di k px verso l'interno (lati paralleli, angoli a spigolo)."""
    pt = [(float(q[0]), float(q[1])) for q in pt]
    n = len(pt)
    a = sum(pt[i][0] * pt[(i + 1) % n][1] - pt[(i + 1) % n][0] * pt[i][1] for i in range(n))
    if a < 0:
        pt = pt[::-1]
    lati = []
    for i in range(n):
        (xa, ya), (xb, yb) = pt[i], pt[(i + 1) % n]
        L = math.hypot(xb - xa, yb - ya) or 1.0
        dx, dy = (xb - xa) / L, (yb - ya) / L
        lati.append(((xa - dy * k, ya + dx * k), (dx, dy)))   # normale sinistra (-dy, dx) = verso l'interno
    out = []
    for j in range(n):
        (p1, d1), (p2, d2) = lati[j - 1], lati[j]
        cr = d1[0] * d2[1] - d1[1] * d2[0]
        if abs(cr) < 1e-9:
            out.append(p2)
        else:
            t = ((p2[0] - p1[0]) * d2[1] - (p2[1] - p1[1]) * d2[0]) / cr
            out.append((p1[0] + t * d1[0], p1[1] + t * d1[1]))
    return out


def bordo_poligono(pt, x, y, dentro):
    """Punto sul muro più vicino a (x, y), spostato di «dentro» px verso l'interno; lato N/S/E/O del muro."""
    q = _rientra(pt, dentro) if dentro else [tuple(v) for v in pt]
    best = min((_dist_segmento((x, y), q[i], q[(i + 1) % len(q)]) + (i,) for i in range(len(q))), key=lambda r: r[0])
    c, i = best[1], best[3]
    a, b = q[i], q[(i + 1) % len(q)]
    if abs(b[0] - a[0]) >= abs(b[1] - a[1]):
        lato = "N" if c[1] <= (bbox_poligono(pt)[1] + bbox_poligono(pt)[3]) / 2 else "S"
    else:
        lato = "O" if c[0] <= (bbox_poligono(pt)[0] + bbox_poligono(pt)[2]) / 2 else "E"
    return c[0], c[1], lato


def _muri_poligono(o, d, pt, rientro):
    n = len(pt)
    corto = min(math.hypot(pt[(i + 1) % n][0] - pt[i][0], pt[(i + 1) % n][1] - pt[i][1]) for i in range(n))
    q = _rientra(pt, max(0.0, min(rientro, corto / 4)))
    lun = [math.hypot(q[(i + 1) % n][0] - q[i][0], q[(i + 1) % n][1] - q[i][1]) for i in range(n)]
    cum = [sum(lun[:i]) for i in range(n)]
    per = sum(lun)

    def ang(a, b):
        return [a, (b[0], a[1]), b]
    if per <= 0:
        return ang(o, d) if abs(o[0] - d[0]) > 3 else [o, d]

    def proietta(p):
        best = min((_dist_segmento(p, q[i], q[(i + 1) % n]) + (i,) for i in range(n)), key=lambda r: r[0])
        _, c, t, i = best
        return (c[0], c[1]), cum[i] + t * lun[i]
    pa, sa = proietta(o)
    pb, sb = proietta(d)
    avanti = (sb - sa) % per
    angoli = list(zip(cum, q))
    if avanti <= per - avanti:
        giro = sorted(((s - sa) % per, v) for s, v in angoli if 0 < (s - sa) % per < avanti)
    else:
        giro = sorted(((sa - s) % per, v) for s, v in angoli if 0 < (sa - s) % per < per - avanti)
    return _pulisci(ang(o, pa) + [v for _, v in giro] + ang(pb, d))


def percorso_collegamento(o, d, bb=None, modo="breve", rientro=18, poli=None):
    """Vertici (px) del tubo dalla scatola o al punto d, sempre a tratti orizzontali e verticali.
    modo «breve»: la L più corta (prima in orizzontale); «muri»: gira lungo i muri della stanza del punto (bb =
    x0, y0, x1, y1), a «rientro» px dal muro (~25 cm); «centro»: passa dal centro della stanza.
    poli: vertici della stanza se non è rettangolare (muri e centro seguono la sua forma)."""
    o, d = (o[0], o[1]), (d[0], d[1])
    if modo not in ("muri", "centro") or not bb:
        return [o, (d[0], o[1]), d] if abs(o[0] - d[0]) > 3 else [o, d]
    if poli and len(poli) >= 3:
        if modo == "muri":
            return _muri_poligono(o, d, poli, rientro)
        c = centro_poligono(poli)
        return _pulisci([o, (c[0], o[1]), c, (d[0], c[1]), d])
    x0, x1 = sorted((bb[0], bb[2]))
    y0, y1 = sorted((bb[1], bb[3]))

    def ang(a, b):   # da a a b a L (prima in orizzontale)
        return [a, (b[0], a[1]), b]
    if modo == "centro":
        c = ((x0 + x1) / 2, (y0 + y1) / 2)
        return _pulisci(ang(o, c) + ang(c, d)[1:])
    r = max(0.0, min(rientro, (x1 - x0) / 4, (y1 - y0) / 4))
    X0, Y0, X1, Y1 = x0 + r, y0 + r, x1 - r, y1 - r
    w, h = X1 - X0, Y1 - Y0
    per = 2 * (w + h)
    if per <= 0:
        return [o, (d[0], o[1]), d] if abs(o[0] - d[0]) > 3 else [o, d]

    def proietta(q):
        cx, cy = min(max(q[0], X0), X1), min(max(q[1], Y0), Y1)
        if X0 < cx < X1 and Y0 < cy < Y1:   # dentro: al muro più vicino
            lato = min(((cy - Y0, 0), (X1 - cx, 1), (Y1 - cy, 2), (cx - X0, 3)))[1]
            cx, cy = ((cx, Y0), (X1, cy), (cx, Y1), (X0, cy))[lato]
        if cy == Y0:
            s = cx - X0
        elif cx == X1:
            s = w + (cy - Y0)
        elif cy == Y1:
            s = w + h + (X1 - cx)
        else:
            s = 2 * w + h + (Y1 - cy)
        return (cx, cy), s
    pa, sa = proietta(o)
    pb, sb = proietta(d)
    avanti = (sb - sa) % per
    angoli = ((0, (X0, Y0)), (w, (X1, Y0)), (w + h, (X1, Y1)), (2 * w + h, (X0, Y1)))
    if avanti <= per - avanti:
        giro = sorted(((s - sa) % per, q) for s, q in angoli if 0 < (s - sa) % per < avanti)
    else:
        giro = sorted(((sa - s) % per, q) for s, q in angoli if 0 < (sa - s) % per < per - avanti)
    return _pulisci(ang(o, pa) + [q for _, q in giro] + ang(pb, d))


class ProgettoDB:
    def __init__(self, folder):
        self.path = os.path.join(folder, "progetto.db")
        self.ok = os.path.exists(self.path)
        if self.ok:
            self.con = sqlite3.connect(self.path)
            self.carica()

    def carica(self):
        c = self.con
        with c:     # comandi generici (progetti creati prima che esistessero; il calcolo li aggiunge comunque)
            c.executemany("INSERT OR IGNORE INTO cat_frutti VALUES (?,?,?,?,?,?,?)", (
                ("CMD_L", "Comando luce (interruttore/deviatore/pulsante: lo sceglie il calcolo)", 1, "pulsante_luce",
                 1, 5.00, "serie civile (stima)"),
                ("CMD_T", "Comando tapparella su/giu'", 1, "pulsante_tapp", 1, 12.0, "serie civile (stima)")))
        self.punti = {}
        for r in c.execute("SELECT id, ord, locale, tipo, x, y, z, box, circuito, descrizione, extra, contenitore, frutti "
                           "FROM punti ORDER BY ord, rowid"):
            self.punti[r[0]] = dict(id=r[0], ord=r[1], locale=r[2], tipo=r[3], x=r[4], y=r[5], z=r[6], box=r[7],
                                    circuito=r[8], descrizione=r[9] or "", extra=json.loads(r[10]) if r[10] else None,
                                    contenitore=r[11] or "-", frutti=json.loads(r[12] or "[]"))
        self.scatole = {r[0]: dict(id=r[0], x=r[1], y=r[2], tipo=r[3], descrizione=r[4] or "", modello=r[5] or "")
                        for r in c.execute("SELECT id, x, y, tipo, descrizione, modello FROM scatole ORDER BY rowid")}
        self.dorsali = [dict(da=r[0], a=r[1], mid=[list(p) for p in json.loads(r[2] or "[]")])
                        for r in c.execute("SELECT da, a, mid FROM dorsali ORDER BY ord, rowid")]
        self.cat_f = {r[0]: dict(codice=r[0], nome=r[1], moduli=r[2] or 0, ruolo=r[3] or "", canali=r[4] or 0,
                                 prezzo=r[5] or 0, rif=r[6] or "")
                      for r in c.execute("SELECT codice, nome, moduli, ruolo, canali, prezzo, rif FROM cat_frutti")}
        self.cat_c = {r[0]: dict(codice=r[0], nome=r[1], moduli=r[2] or 0, prezzo=r[3] or 0, prezzo_placca=r[4] or 0,
                                 gruppo=r[5] or "")
                      for r in c.execute("SELECT codice, nome, moduli, prezzo, prezzo_placca, gruppo FROM cat_contenitori")}
        self.circuiti = {r[0]: dict(desc=r[1], In=r[2], sez=r[4]) for r in
                         c.execute("SELECT id, descrizione, In_A, tipo, sez_d FROM circuiti ORDER BY id")}
        self.locali = {r[0]: (r[1], r[2], r[3], r[4]) for r in c.execute("SELECT nome, x0, y0, x1, y1 FROM locali")}
        self.poligoni = {}
        try:
            for nome, js in c.execute("SELECT nome, punti FROM locali_poligoni"):
                pt = json.loads(js or "[]")
                if poligono_valido(pt, self.locali.get(nome)):
                    self.poligoni[nome] = pt
        except sqlite3.OperationalError:
            pass   # progetto senza stanze a poligono
        with c:
            c.execute("CREATE TABLE IF NOT EXISTS cantiere (chiave TEXT PRIMARY KEY, posato INTEGER, cavi INTEGER, "
                      "note TEXT, data TEXT)")
            c.execute("CREATE TABLE IF NOT EXISTS colori_tubi (nome TEXT PRIMARY KEY, hex TEXT, uso TEXT)")
            c.execute("CREATE TABLE IF NOT EXISTS tubi_num (key TEXT PRIMARY KEY, num INTEGER)")
            c.execute("CREATE TABLE IF NOT EXISTS percorsi (id TEXT PRIMARY KEY, mid TEXT)")
            c.execute("CREATE TABLE IF NOT EXISTS misurati (id TEXT PRIMARY KEY, data TEXT)")
            if not c.execute("SELECT COUNT(*) FROM colori_tubi").fetchone()[0]:
                c.executemany("INSERT INTO colori_tubi VALUES (?,?,?)", TUBI_DEF)
        self.colori = OrderedDict((r[0], [r[1], r[2]]) for r in
                                  c.execute("SELECT nome, hex, uso FROM colori_tubi ORDER BY rowid"))
        for n, h, u in TUBI_DEF:
            self.colori.setdefault(n, [h, u])
        self.cantiere = {r[0]: dict(posato=bool(r[1]), cavi=bool(r[2]), note=r[3] or "", data=r[4] or "")
                         for r in c.execute("SELECT chiave, posato, cavi, note, data FROM cantiere")}
        self.percorsi = {r[0]: [list(q) for q in json.loads(r[1] or "[]")]
                         for r in c.execute("SELECT id, mid FROM percorsi")}
        self.percorsi = {k: v for k, v in self.percorsi.items() if v and k in self.punti}
        self.misurati = dict(c.execute("SELECT id, data FROM misurati"))
        c.execute("CREATE TABLE IF NOT EXISTS meta(chiave TEXT PRIMARY KEY, valore TEXT)")
        self.meta = dict(c.execute("SELECT chiave, valore FROM meta"))
        imposta_piani(self.meta.get("piani"))
        c.execute("CREATE TABLE IF NOT EXISTS dotazioni(ord INTEGER, locale TEXT PRIMARY KEY, fascia TEXT, "
                  "prese INTEGER, prese_piano INTEGER, luci INTEGER, tv INTEGER)")
        self.leggi_posa()
        self.tubi, self.tubi_p, self.tubi_d, self.tubi_info = [], {}, {}, "nessun dato: premi «Ricalcola progetto»"

    @property
    def sistema(self):
        """«tradizionale» (comandi locali) o «stella» (comandi nel quadro); i progetti vecchi sono a stella."""
        s = self.meta.get("sistema")
        return s if s in ("tradizionale", "stella") else ("tradizionale" if self.meta.get("inizializzato") != "1"
                                                          else "stella")

    def set_meta(self, k, v):
        self.meta[k] = v
        with self.con as c:
            c.execute("INSERT OR REPLACE INTO meta VALUES (?,?)", (k, v))

    # ---- comandi (frutti «pulsante_luce» / «pulsante_tapp» con le utenze comandate nel campo "u") ----
    def canali(self, p):
        """[(i frutto, canale, tipo 'L'/'T', [utenze])] dei comandi di una pulsantiera."""
        out = []
        for i, f in enumerate(p.get("frutti") or []):
            c = self.cat_f.get(f["c"], {})
            if c.get("ruolo") not in ("pulsante_luce", "pulsante_tapp"):
                continue
            kind = "L" if c["ruolo"] == "pulsante_luce" else "T"
            nch = max(1, int(c.get("canali") or 1)) if kind == "L" else 1
            u = f.get("u") or []
            u = [u] if all(isinstance(x, str) for x in u) else [list(x) for x in u]
            u = (u + [[] for _ in range(nch)])[:nch]
            out += [(i, ch, kind, x) for ch, x in enumerate(u)]
        return out

    def set_utenze(self, p, i, ch, ut):
        f = p["frutti"][i]
        c = self.cat_f.get(f["c"], {})
        if c.get("ruolo") == "pulsante_tapp" or max(1, int(c.get("canali") or 1)) == 1:
            f["u"] = list(ut)
            return
        u = [list(x) for (ii, _, _, x) in self.canali(p) if ii == i]
        u[ch] = list(ut)
        f["u"] = u

    def comandi_di(self, uid):
        """Comandi che accendono l'utenza uid: [(pulsantiera, i frutto, canale)]."""
        return [(p["id"], i, ch) for p in self.punti.values() if p["tipo"] == "PU"
                for i, ch, _, ut in self.canali(p) if uid in ut]

    def sostituisci_utenza(self, vecchio, nuovo=None):
        """Dopo rinomina (nuovo) o eliminazione (None) di un punto: aggiorna i comandi che lo citano."""
        for p in self.punti.values():
            for f in p.get("frutti") or []:
                u = f.get("u")
                if not u:
                    continue
                if all(isinstance(x, str) for x in u):
                    f["u"] = [nuovo if x == vecchio else x for x in u if x != vecchio or nuovo]
                else:
                    f["u"] = [[nuovo if x == vecchio else x for x in grp if x != vecchio or nuovo] for grp in u]

    def leggi_posa(self):
        """Posa dei tubi scelta in ⚙ Standard (controsoffitto / pavimento) e quota scatole a pavimento."""
        std = {}
        if self.con.execute("SELECT name FROM sqlite_master WHERE type='table' AND name='standard'").fetchone():
            for k, v in self.con.execute("SELECT chiave, valore FROM standard WHERE chiave IN ('posa', 'z_der_pav', 'percorso_tubi', 'z_soffitto')"):
                try:
                    std[k] = json.loads(v)
                except (ValueError, TypeError):
                    pass
        self.posa = imposta_posa(std.get("posa", "controsoffitto"))
        if getattr(self, "tubi", None) and getattr(self, "posa_calc", None):
            imposta_posa(self.posa_calc)   # fasi e passi seguono i tubi dell'ultimo ricalcolo
        try:
            self.z_der_pav = float(std.get("z_der_pav", 0.3))
        except (ValueError, TypeError):
            self.z_der_pav = 0.3
        self.percorso_tubi = std.get("percorso_tubi") if std.get("percorso_tubi") in PERCORSI_TUBI else "breve"
        try:
            self.z_soffitto = min(6.0, max(2.2, float(std.get("z_soffitto", Z_CS))))
        except (ValueError, TypeError):
            self.z_soffitto = Z_CS

    @property
    def a_pavimento(self):
        return getattr(self, "posa", "controsoffitto") == "pavimento"

    # ---- cantiere ------------------------------------------------------------
    def carica_tubi(self, folder):
        """Corrugati calcolati dal generatore (foglio Corrugati del computo)."""
        from openpyxl import load_workbook
        self.tubi, self.tubi_p, self.tubi_d = [], {}, {}
        f = sorted(glob.glob(os.path.join(folder, "Computo_*.xlsx")), key=os.path.getmtime, reverse=True)
        if not f:
            self.tubi_info = "computo non trovato: premi «Ricalcola progetto»"
            return
        try:
            wb = load_workbook(f[0], data_only=True, read_only=True)
            rows = [list(r) for r in wb["Corrugati"].iter_rows(values_only=True)][1:]
            wb.close()
        except Exception as ex:  # noqa
            self.tubi_info = f"foglio Corrugati non leggibile ({ex})"
            return
        self.tubi_info = "dati dal ricalcolo del " + time.strftime("%d/%m/%Y %H:%M", time.localtime(os.path.getmtime(f[0])))
        seen = Counter()
        rows = [r for r in rows if r and r[0]]
        self.posa_calc = "pavimento" if any("sotto massetto" in str(r[3] or "") for r in rows) else "controsoffitto"
        imposta_posa(self.posa_calc)
        for r in rows:
            r = r + [None] * 10
            tratto, tipo, cat, posa, cavi, n, diam, _, L, Lt = r[:10]
            base = f"{tratto}|{cat}"
            seen[base] += 1
            key = base if seen[base] == 1 else f"{base}#{seen[base]}"
            a, _, b = str(tratto).partition("->")
            a, b = a.strip(), b.split(" (")[0].strip()
            if a in self.scatole:
                box = a
            elif a in self.punti:
                box = self.punti[a]["box"]
            elif b in self.punti:
                box = self.punti[b]["box"]
            else:
                box = "Altro"
            col, misto = colore_tubo(cat, cavi)
            t = dict(i=len(self.tubi), key=key, tratto=str(tratto), tipo=tipo or "", cat=cat or "", posa=posa or "",
                     cavi=cavi or "(vuoto, di riserva)", n=n or 0, diam=str(diam or ""), L=L or 0, Lt=Lt or L or 0,
                     a=a, b=b, box=box, col=col, misto=misto, dorsale=tipo == "Dorsale")
            t["fase"] = fase_tubo(t["dorsale"], t["posa"], self.posa_calc)
            t["pt"] = b if b in self.punti else a if a in self.punti else None
            self.tubi.append(t)
        self._indicizza_tubi()
        self._numera_tubi()

    def _indicizza_tubi(self):
        self.tubi_p, self.tubi_d = {}, {}
        for t in self.tubi:
            a, b = t["a"], t["b"]
            if t["dorsale"]:
                self.tubi_d.setdefault((a, b), []).append(t["i"])
            elif b in self.punti:
                self.tubi_p.setdefault(b, []).append(t["i"])
            elif a in self.punti:
                self.tubi_p.setdefault(a, []).append(t["i"])

    def _numera_tubi(self):
        """Numeri stabili T001... (salvati): i tubi nuovi prendono il numero successivo, in ordine quadro -> dorsali -> punti."""
        ordine = self.ordine_box()
        with self.con as c:
            num = dict(c.execute("SELECT key, num FROM tubi_num"))
            nxt = max(num.values(), default=0) + 1
            for t in sorted(self.tubi, key=lambda t: (not t["dorsale"], ordine.get(t["box"], 999), t["tratto"], t["key"])):
                if t["key"] not in num:
                    num[t["key"]] = nxt
                    c.execute("INSERT INTO tubi_num VALUES (?,?)", (t["key"], nxt))
                    nxt += 1
        for t in self.tubi:
            t["num"] = f"T{num[t['key']]:03d}"
            if t["pt"]:
                t["locale"] = self.punti[t["pt"]]["locale"]
            else:
                o = self.scatole.get(t["b"]) or self.scatole.get(t["a"])
                t["locale"] = self.locale_di(o["x"], o["y"]) if o else "-"

    def ordine_box(self):
        figli = {}
        for d in self.dorsali:
            figli.setdefault(d["da"], []).append(d["a"])
        radici = sorted((k for k in self.scatole if not any(d["a"] == k for d in self.dorsali)),
                        key=lambda k: (self.scatole[k]["tipo"] not in ("M", "Q"), k))
        out, coda = [], list(radici)
        while coda:
            k = coda.pop(0)
            if k in out:
                continue
            out.append(k)
            coda = figli.get(k, []) + coda
        out += [k for k in self.scatole if k not in out]
        return {k: i for i, k in enumerate(out)}

    def quote(self, p):
        """((muro O/E, cm), (muro N/S, cm)) dal muro più vicino del locale, o None."""
        r = self.locali.get(p["locale"])
        if not r:
            return None
        x0, y0, x1, y1 = r
        ow = ("O", p["x"] - x0) if p["x"] - x0 <= x1 - p["x"] else ("E", x1 - p["x"])
        on = ("N", p["y"] - y0) if p["y"] - y0 <= y1 - p["y"] else ("S", y1 - p["y"])
        return (ow[0], round(max(0, ow[1]) / S_PX * 100)), (on[0], round(max(0, on[1]) / S_PX * 100))

    def quota_punto(self, p):
        """Quote dal disegno (indicative) o confermate in cantiere (misurate): distanza dai muri e altezza."""
        h = f"h {(p['z'] or 0) * 100:.0f} cm"
        q = self.quote(p)
        tag = " (MISURATA)" if p["id"] in self.misurati else " (indicativa)"
        if not q:
            return h + tag
        return f"{q[0][1]} cm da muro {q[0][0]}, {q[1][1]} cm da muro {q[1][0]}, {h}{tag}"

    def posiziona(self, p, mx, cx, my, cy):
        """Posizione da misure in cm dal filo muro del locale (mx in O/E, my in N/S)."""
        x0, y0, x1, y1 = self.locali[p["locale"]]
        p["x"] = round(x0 + cx / 100 * S_PX if mx == "O" else x1 - cx / 100 * S_PX, 1)
        p["y"] = round(y0 + cy / 100 * S_PX if my == "N" else y1 - cy / 100 * S_PX, 1)

    def set_misurato(self, pid, on):
        with self.con as c:
            if on:
                self.misurati[pid] = time.strftime("%d/%m/%Y")
                c.execute("INSERT OR REPLACE INTO misurati VALUES (?,?)", (pid, self.misurati[pid]))
            else:
                self.misurati.pop(pid, None)
                c.execute("DELETE FROM misurati WHERE id=?", (pid,))

    def path_tubo(self, t):
        """Percorso (coordinate piantina) del corrugato, o None."""
        if t["dorsale"]:
            d = next((d for d in self.dorsali if (d["da"], d["a"]) == (t["a"], t["b"])), None)
            return self.path_dorsale(d) if d else None
        p = self.punti.get(t["pt"]) if t["pt"] else None
        if not p:
            return None
        path, _ = self.path_link(p)
        return path or None

    def stato(self, t):
        s = self.cantiere.get(t["key"])
        return "fatto" if s and s["cavi"] else "posato" if s and s["posato"] else "dafare"

    def set_cantiere(self, k, **kw):
        s = self.cantiere.setdefault(k, dict(posato=False, cavi=False, note="", data=""))
        s.update(kw)
        if kw.get("cavi"):
            s["posato"] = True
        if kw.get("posato") is False:
            s["cavi"] = False
        s["data"] = time.strftime("%d/%m/%Y %H:%M")
        with self.con as c:
            c.execute("INSERT OR REPLACE INTO cantiere VALUES (?,?,?,?,?)",
                      (k, int(s["posato"]), int(s["cavi"]), s["note"], s["data"]))

    def set_colore(self, nome, hexc):
        self.colori[nome][0] = hexc
        with self.con as c:
            c.execute("INSERT OR REPLACE INTO colori_tubi VALUES (?,?,?)", (nome, hexc, self.colori[nome][1]))

    def snapshot(self):
        return copy.deepcopy((self.punti, self.scatole, self.dorsali, self.percorsi, self.locali, self.misurati))

    def ripristina(self, snap):
        self.punti, self.scatole, self.dorsali, self.percorsi, self.locali, self.misurati = copy.deepcopy(snap)
        self.salva()
        with self.con as c:
            c.execute("DELETE FROM misurati")
            c.executemany("INSERT INTO misurati VALUES (?,?)", list(self.misurati.items()))

    def rinomina_chiavi(self, vecchio, nuovo):
        """Dopo aver rinominato un punto: sposta spunte di cantiere e numeri T00x sulle nuove chiavi dei tubi
        (la chiave è «tratto|categoria» e il tratto contiene gli id di scatole e punti)."""
        def sost(x):
            return nuovo if x == vecchio else x

        def nuovo_tratto(tratto):
            a, sep, b = tratto.partition("->")
            b0, sp, coda = b.partition(" (")
            return sost(a) + sep + sost(b0) + sp + coda

        def nuova(k):
            tratto, sep, resto = k.partition("|")
            return nuovo_tratto(tratto) + sep + resto
        with self.con as c:
            for tab, col in (("cantiere", "chiave"), ("tubi_num", "key")):
                for (k,) in c.execute(f"SELECT {col} FROM {tab}").fetchall():
                    n = nuova(k)
                    if n != k:
                        c.execute(f"DELETE FROM {tab} WHERE {col}=?", (n,))
                        c.execute(f"UPDATE {tab} SET {col}=? WHERE {col}=?", (n, k))
        self.cantiere = {nuova(k): v for k, v in self.cantiere.items()}
        for t in self.tubi:   # tubi in memoria fino al prossimo ricalcolo
            t["key"], t["tratto"] = nuova(t["key"]), nuovo_tratto(t["tratto"])
            t["a"], t["b"], t["box"] = sost(t["a"]), sost(t["b"]), sost(t["box"])
            t["pt"] = sost(t["pt"]) if t["pt"] else None
        self._indicizza_tubi()

    def salva(self):
        c = self.con
        with c:
            c.execute("DELETE FROM punti")
            c.executemany("INSERT INTO punti VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)", [
                (p["id"], i, p["locale"], p["tipo"], round(p["x"], 1), round(p["y"], 1), p["z"], p["box"], p["circuito"],
                 p["descrizione"], json.dumps(p["extra"]), p["contenitore"], json.dumps(p["frutti"]))
                for i, p in enumerate(self.punti.values())])
            c.execute("DELETE FROM scatole")
            c.executemany("INSERT INTO scatole VALUES (?,?,?,?,?,?)", [
                (b["id"], round(b["x"], 1), round(b["y"], 1), b["tipo"], b["descrizione"], b["modello"])
                for b in self.scatole.values()])
            c.execute("DELETE FROM dorsali")
            c.executemany("INSERT INTO dorsali VALUES (?,?,?,?)", [
                (i, d["da"], d["a"], json.dumps([[round(v, 1) for v in q] for q in d["mid"]]))
                for i, d in enumerate(self.dorsali)])
            c.execute("DELETE FROM percorsi")
            c.executemany("INSERT INTO percorsi VALUES (?,?)", [
                (k, json.dumps([[round(v, 1) for v in q] for q in mid]))
                for k, mid in self.percorsi.items() if mid and k in self.punti])
            c.execute("DELETE FROM locali")
            c.executemany("INSERT INTO locali VALUES (?,?,?,?,?)", [
                (n,) + tuple(round(v, 1) for v in r) for n, r in self.locali.items()])

    def salva_catalogo(self):
        with self.con as c:
            c.execute("DELETE FROM cat_frutti")
            c.executemany("INSERT INTO cat_frutti VALUES (?,?,?,?,?,?,?)", [
                (f["codice"], f["nome"], f["moduli"], f["ruolo"], f["canali"], f["prezzo"], f["rif"])
                for f in self.cat_f.values()])
            c.execute("DELETE FROM cat_contenitori")
            c.executemany("INSERT INTO cat_contenitori VALUES (?,?,?,?,?,?)", [
                (k["codice"], k["nome"], k["moduli"], k["prezzo"], k["prezzo_placca"], k["gruppo"])
                for k in self.cat_c.values()])

    # ---- logica ----------------------------------------------------------
    def locale_di(self, x, y):
        for n, (x0, y0, x1, y1) in self.locali.items():
            if x0 <= x <= x1 and y0 <= y <= y1 and (n not in getattr(self, "poligoni", {}) or nel_poligono(self.poligoni[n], x, y)):
                return n
        best = min((p for p in self.punti.values() if piano_di(p["x"]) == piano_di(x)), key=lambda p: (p["x"] - x) ** 2 + (p["y"] - y) ** 2, default=None)
        return best["locale"] if best else "Esterno"

    def dentro(self, loc, x, y):
        r = self.locali.get(loc)
        if not (bool(r) and r[0] - 20 <= x <= r[2] + 20 and r[1] - 20 <= y <= r[3] + 20):
            return False
        pt = getattr(self, "poligoni", {}).get(loc)
        return not pt or nel_poligono(pt, x, y) or dist_bordo_poligono(pt, x, y) <= 20

    def box_auto(self, tipo, locale, x, y):
        az = any(b["tipo"] == "AZ" for b in self.scatole.values())
        fam = ("AZ",) if tipo == "TZ" and az else ("SS", "CM") if categoria(tipo) == "S" else ("SD", "Q")
        cand = [b for b in self.scatole.values() if b["tipo"] in fam and piano_di(b["x"]) == piano_di(x)]
        if not cand:
            return ""
        same = [b for b in cand if self.dentro(locale, b["x"], b["y"])]
        return min(same or cand, key=lambda b: man((b["x"], b["y"]), (x, y)))["id"]

    def circuito_auto(self, tipo, locale):
        if categoria(tipo) == "S":
            return "-"
        from collections import Counter
        for filtro in (lambda p: p["locale"] == locale and p["tipo"] == tipo,
                       lambda p: p["locale"] == locale and categoria(p["tipo"]) == categoria(tipo),
                       lambda p: p["tipo"] == tipo,
                       lambda p: categoria(p["tipo"]) == categoria(tipo)):
            cc = Counter(p["circuito"] for p in self.punti.values() if filtro(p) and p["circuito"] not in ("-", ""))
            if cc:
                return cc.most_common(1)[0][0]
        return ""    # nessun circuito adatto: l'utente lo crea in ⚙ Standard e lo assegna (nessun default automatico)

    def nuovo_id(self, tipo, locale):
        cod = LOC_COD.get(locale, (locale[:2] or "X").upper())
        n = 1
        while f"{tipo}-{cod}{n}" in self.punti or f"{tipo}-{cod}{n}" in self.scatole:
            n += 1
        return f"{tipo}-{cod}{n}"

    def moduli(self, p):
        return sum(self.cat_f.get(f["c"], {}).get("moduli", 0) for f in p["frutti"])

    def deduci_tipo(self, p):
        ruoli = [self.cat_f.get(f["c"], {}).get("ruolo", "") for f in p["frutti"]]
        t = p["tipo"]
        if not ruoli:
            return t
        if "pulsante_luce" in ruoli or "pulsante_tapp" in ruoli:
            return "PU"
        if "presa" in ruoli:
            return t if t in ("PD", "LC") else "P"
        if "dati" in ruoli or "tv" in ruoli:
            return t if t == "LAN" and ruoli.count("dati") == 1 and "tv" not in ruoli else "MM"
        for r, tt in (("emergenza", "EM"), ("termostato", "TZ"), ("campanello", "CAMP")):
            if r in ruoli:
                return tt
        if "uscita" in ruoli and t not in ("IND", "AC", "CAL", "AUX", "PRJ", "PD"):
            return "AUX"
        return t

    def extra(self, p):
        """Extra coerente con tipo e frutti (stessa logica del generatore)."""
        t, ex, fr = p["tipo"], p["extra"], p["frutti"]
        ruoli = [(self.cat_f.get(f["c"], {}).get("ruolo", ""), self.cat_f.get(f["c"], {}).get("canali", 0)) for f in fr]
        if t == "PU":
            if fr:
                return [sum(c for r, c in ruoli if r == "pulsante_luce"), sum(1 for r, c in ruoli if r == "pulsante_tapp")]
            return ex if isinstance(ex, list) and len(ex) == 2 and isinstance(ex[0], int) else [1, 0]
        if t == "P":
            link = ex[1] if isinstance(ex, list) and len(ex) > 1 and isinstance(ex[1], list) else ["drop"]
            n = sum(1 for r, c in ruoli if r == "presa") if fr else (ex[0] if isinstance(ex, list) else 1)
            return [max(1, n), link]
        if t == "MM":
            if fr:
                return [sum(1 for r, c in ruoli if r == "dati"), sum(1 for r, c in ruoli if r == "tv")]
            return ex if isinstance(ex, list) else [1, 1]
        if t in ("L", "LC", "LED", "FAN"):
            return "par" if ex == "par" else None
        return None

    def descr_auto(self, p):
        f = [x.get("f") or self.cat_f.get(x["c"], {}).get("nome", x["c"]).split(" (")[0] for x in p["frutti"]]
        return ", ".join(f) if f else TIPI.get(p["tipo"], ("",))[0]

    def _path_auto(self, p):
        """Percorso automatico del collegamento punto -> scatola (stessa logica del generatore)."""
        ex = p["extra"]
        if p["tipo"] == "P" and isinstance(ex, list) and len(ex) > 1 and ex[1] and ex[1][0] in ("muro", "pav", "isola"):
            q = self.punti.get(ex[1][1])
            if q:
                if ex[1][0] == "pav":
                    c1, c2 = (p["x"], q["y"]), (q["x"], p["y"])
                    bb = self.locali.get(p["locale"])
                    if bb:
                        def bordo(c):
                            return min(abs(c[0] - bb[0]), abs(c[0] - bb[2])) + min(abs(c[1] - bb[1]), abs(c[1] - bb[3]))
                        c1 = min((c1, c2), key=bordo)
                    return [(q["x"], q["y"]), c1, (p["x"], p["y"])], ex[1][0]
                return [(q["x"], q["y"]), (p["x"], p["y"])], ex[1][0]
        b = self.scatole.get(p["box"])
        if not b:
            return [], "drop"
        return percorso_collegamento((b["x"], b["y"]), (p["x"], p["y"]), self.locali.get(p["locale"]),
                                     getattr(self, "percorso_tubi", "breve"),
                                     poli=getattr(self, "poligoni", {}).get(p["locale"])), "drop"

    def path_auto(self, p):
        path, kind = self._path_auto(p)
        out = path[:1]
        for q in path[1:]:
            if abs(q[0] - out[-1][0]) + abs(q[1] - out[-1][1]) > 0.5:
                out.append(q)
        if len(path) >= 2 and len(out) < 2:
            out.append(path[-1])
        return out, kind

    def path_link(self, p):
        """Percorso del collegamento: manuale (tabella percorsi) se presente, altrimenti automatico."""
        path, kind = self.path_auto(p)
        mid = self.percorsi.get(p["id"])
        if mid and len(path) >= 2:
            path = [path[0]] + [tuple(q) for q in mid] + [path[-1]]
        return path, kind

    def fuori_fascia(self, p, tol=12):
        """Per i tubi a pavimento: tratti che attraversano la stanza invece di stare nella fascia lungo i muri."""
        path, kind = self.path_link(p)
        r = self.locali.get(p["locale"])
        if kind != "pav" or not r or self.a_pavimento:
            return []
        x0, y0, x1, y1 = r

        def lungo_muro(a, b):
            return any(abs(a[i] - w) <= tol and abs(b[i] - w) <= tol for i, w in ((0, x0), (0, x1), (1, y0), (1, y1)))
        return [k for k in range(len(path) - 1) if man(path[k], path[k + 1]) > 0.15 and not lungo_muro(path[k], path[k + 1])]

    def lung_link(self, p):
        path, kind = self.path_link(p)
        if not path:
            return 0.0
        if p["tipo"] == "TVP1":   # come il generatore: tubo vuoto verso il piano superiore, +3 m di vano scala
            return man(path[0], path[-1]) + 3.0
        L = sum(man(path[i], path[i + 1]) for i in range(len(path) - 1))
        if kind == "drop":
            b = self.scatole.get(p["box"], {})
            if self.a_pavimento:   # scende dalla scatola al pavimento e risale a parete fino al punto
                zb = 1.0 if b.get("tipo") in ("Q", "CM") or p["box"] in ("QPT", "CM") else self.z_der_pav
                return L + zb + (p["z"] or 0)
            zb = 2.0 if b.get("tipo") in ("Q", "CM") or p["box"] in ("QPT", "CM") else getattr(self, "z_soffitto", Z_CS)
            return L + abs(zb - (p["z"] or 0))
        if kind == "isola":
            if p["id"] in self.percorsi:
                q = self.punti.get(p["extra"][1][1], {})
                return L + abs((p["z"] or 0) - (q.get("z") or 0)) + 1.0
            return 2.5
        q = self.punti.get(p["extra"][1][1], {})
        return L + abs((p["z"] or 0) - (q.get("z") or 0)) if kind == "muro" else L * 1.1 + (p["z"] or 0) + (q.get("z") or 0)

    def path_dorsale(self, d):
        a, b = self.scatole.get(d["da"]), self.scatole.get(d["a"])
        if not a or not b:
            return []
        return [(a["x"], a["y"])] + [tuple(q) for q in d["mid"]] + [(b["x"], b["y"])]


# ---------------------------------------------------------------------------


# circuiti tipici di un appartamento: (descrizione, In A, tipo RCD, sez. dorsale, sez. derivazioni, Ib A)
CIRCUITI_TIPICI = [
    ("Luci zona giorno", 10, "A", "1,5", "1,5", 4),
    ("Luci zona notte", 10, "A", "1,5", "1,5", 4),
    ("Prese zona giorno", 16, "A", "4", "2,5", 16),
    ("Prese zona notte", 16, "A", "4", "2,5", 16),
    ("Prese cucina / piano lavoro", 16, "A", "4", "2,5", 16),
    ("Forno e lavastoviglie", 16, "A", "4", "2,5", 16),
    ("Lavatrice e asciugatrice", 16, "A", "4", "2,5", 16),
    ("Piano induzione", 32, "F", "6", "6", 32),
    ("Bagni ed esterni", 16, "A", "2,5", "2,5", 10),
    ("Climatizzazione / caldaia", 16, "A", "2,5", "2,5", 10),
]
# circuiti dedicati creati solo se nel progetto c'è l'utilizzatore (riconosciuto dalla descrizione del punto)
CIRCUITI_SPECIALI = [
    ("Ricarica auto (wallbox)", 32, "B", "6", "6", 32),
    ("Boiler / scaldabagno", 16, "A", "2,5", "2,5", 10),
    ("Esterni, cancello e irrigazione", 16, "A", "2,5", "2,5", 10),
]
