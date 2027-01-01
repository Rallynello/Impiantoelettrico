# -*- coding: utf-8 -*-
"""Stampe di cantiere: tavola di tracciamento in scala 1:20 per stanza, tiratura cavi per circuito, etichette."""
import glob
import os
import time
from collections import OrderedDict, defaultdict

from PIL import Image, ImageFont

import lingua

from modello import S_PX, categoria, fm   # senza interfaccia: funziona anche nell'app mobile

DPI = 150
A4 = (1240, 1754)
A3_L = (2480, 1754)
COL_CAVO = {"marrone": "#7B4A1E", "blu": "#1E6FD9", "giallo-verde": "#9ACD32", "nero": "#111111", "grigio": "#8C8C8C"}
COL_PUNTO = {"E15": "#F2C200", "E25": "#C0612B", "E6": "#8E3CC8", "S": "#1E6FD9"}


def font(sz, bold=False):
    cand = [os.path.join(r"C:\Windows\Fonts", n) for n in (("arialbd.ttf" if bold else "arial.ttf"),
                                                              "segoeuib.ttf" if bold else "segoeui.ttf")]
    cand.append(os.path.join(os.environ.get("IMPIANTO_FONT_DIR", ""),
                             "LiberationSans-Bold.ttf" if bold else "LiberationSans-Regular.ttf"))   # app mobile
    for f in cand:
        try:
            return ImageFont.truetype(f, sz)
        except OSError:
            continue
    return ImageFont.load_default()


def fit(txt, f, wmax):
    txt = lingua.t(" ".join(str(txt).split()))
    if f.getlength(txt) <= wmax:
        return txt
    while txt and f.getlength(txt + "…") > wmax:
        txt = txt[:-1]
    return txt + "…"


def a_capo(parole, f, wmax, sep=", "):
    """Righe che stanno in wmax unendo le parole con sep."""
    righe, cur = [], ""
    for w in parole:
        t = cur + sep + w if cur else w
        if f.getlength(t) <= wmax or not cur:
            cur = t
        else:
            righe.append(cur + sep.rstrip())
            cur = w
    if cur:
        righe.append(cur)
    return righe


def mm(v):
    return int(round(v / 25.4 * DPI))


def salva_pdf(pagine, path):
    pagine[0].save(path, "PDF", resolution=float(DPI), save_all=True, append_images=pagine[1:])


# ---------------------------------------------------------------------------------------------
# dati tiratura dal computo
def computo(folder):
    """Il Computo_*.xlsx piu' recente del progetto (None se manca)."""
    f = glob.glob(os.path.join(folder, "Computo_*.xlsx"))
    return max(f, key=os.path.getmtime) if f else None


def tiratura(folder):
    """Righe del foglio «Tiratura cavi» come dict."""
    from openpyxl import load_workbook
    f = computo(folder)
    if not f:
        return []
    wb = load_workbook(f, data_only=True, read_only=True)
    if "Tiratura cavi" not in wb.sheetnames:
        wb.close()
        return []
    rows = [list(r) for r in wb["Tiratura cavi"].iter_rows(values_only=True)]
    wb.close()
    out = []
    for r in rows[1:]:
        if not r or not r[0] or r[7] in (None, "") or not isinstance(r[7], (int, float)):
            continue
        out.append(dict(circ=str(r[0]), tratto=str(r[1]), cat=str(r[2]), tipo=str(r[3]), ruolo=str(r[4]),
                        col=str(r[5]), cavo=str(r[6]), n=int(r[7]), mc=float(r[8] or 0), mt=float(r[9] or 0),
                        punti=str(r[10] or "")))
    return out


def num_tubo(db):
    """(tratto, categoria) -> 'T012' (primo tubo)."""
    out = {}
    for t in db.tubi:
        out.setdefault((t["tratto"], t["cat"]), t.get("num", ""))
    return out


def circuiti_tubo(rows):
    """(tratto, categoria) -> circuiti (in ordine) che ci passano."""
    out = defaultdict(list)
    for r in rows:
        k = (r["tratto"], r["cat"])
        if r["circ"] not in out[k] and r["circ"] not in ("PE", "Altro", "Segnali"):
            out[k].append(r["circ"])
    return out


# ---------------------------------------------------------------------------------------------
# 1) tavola di tracciamento per stanza
def scala_stanza(r, area):
    """Scala piu' grande tra 1:20, 1:25, 1:50 con cui la stanza (+ margine) entra nell'area di stampa."""
    w, h = (r[2] - r[0]) / S_PX + 0.8, (r[3] - r[1]) / S_PX + 0.8
    for sc in (20, 25, 50):
        pxm = mm(1000 / sc)
        if w * pxm <= area[0] and h * pxm <= area[1]:
            return sc, pxm
    return 100, mm(10)


def tavole_tracciamento(db, base, stanze):
    pagine = []
    for st in stanze:
        r = db.locali.get(st)
        if r:
            pagine += _tavola(db, base, st, r)
    return pagine


def _quota(d, a, b, txt, f, col="#0B57D0"):
    """Linea di quota da a a b con frecce e testo al centro."""
    d.line((a, b), fill=col, width=2)
    vert = abs(a[0] - b[0]) < 1
    for p in (a, b):
        if vert:
            d.line((p[0] - 8, p[1], p[0] + 8, p[1]), fill=col, width=2)
        else:
            d.line((p[0], p[1] - 8, p[0], p[1] + 8), fill=col, width=2)
    cx, cy = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    bb = d.textbbox((cx, cy), txt, font=f, anchor="mm")
    d.rectangle((bb[0] - 3, bb[1] - 2, bb[2] + 3, bb[3] + 2), fill="white")
    d.text((cx, cy), txt, font=f, fill=col, anchor="mm")


def _tavola(db, base, st, r):
    from cantiere_giornata import punto_medio
    vert = (r[3] - r[1]) > (r[2] - r[0]) * 1.05
    PW, PH = (A3_L[1], A3_L[0]) if vert else A3_L
    M, HEAD, FOOT = mm(10), mm(16), mm(22)
    area = (PW - 2 * M, PH - 2 * M - HEAD - FOOT)
    sc, pxm = scala_stanza(r, area)
    k = pxm / S_PX
    rw, rh = (r[2] - r[0]) * k, (r[3] - r[1]) * k
    ox = M + (area[0] - rw) / 2 - r[0] * k
    oy = M + HEAD + (area[1] - rh) / 2 - r[1] * k
    tf = lambda x, y: (ox + x * k, oy + y * k)
    im = Image.new("RGB", (PW, PH), "white")
    # piantina di sfondo sbiadita
    wx0, wy0 = (M - ox) / k, (M + HEAD - oy) / k
    wx1, wy1 = (PW - M - ox) / k, (PH - M - FOOT - oy) / k
    W, H = base.size
    cx0, cy0, cx1, cy1 = max(0, int(wx0)), max(0, int(wy0)), min(W, int(wx1) + 1), min(H, int(wy1) + 1)
    if cx1 > cx0 and cy1 > cy0:
        cr = base.crop((cx0, cy0, cx1, cy1)).convert("L").resize(
            (max(1, int((cx1 - cx0) * k)), max(1, int((cy1 - cy0) * k))), Image.BILINEAR).convert("RGB")
        cr = Image.blend(Image.new("RGB", cr.size, "white"), cr, 0.28)
        im.paste(cr, (int(round(tf(cx0, cy0)[0])), int(round(tf(cx0, cy0)[1]))))
    d = lingua.disegno(im)
    F = dict(t=font(46, True), s=font(26), id=font(24, True), q=font(22, True), p=font(20), n=font(24, True))
    # stanza e fascia 10 cm
    X0, Y0 = tf(r[0], r[1])
    X1, Y1 = tf(r[2], r[3])
    d.rectangle((X0, Y0, X1, Y1), outline="black", width=5)
    b = 0.10 * pxm
    pav = getattr(db, "a_pavimento", False)
    for (xa, ya, xb, yb) in () if pav else ((X0 + b, Y0 + b, X1 - b, Y0 + b), (X1 - b, Y0 + b, X1 - b, Y1 - b),
                             (X1 - b, Y1 - b, X0 + b, Y1 - b), (X0 + b, Y1 - b, X0 + b, Y0 + b)):
        L = max(abs(xb - xa), abs(yb - ya))
        n = int(L // 24)
        for i in range(0, n, 2):
            f0, f1 = i / n, min(1, (i + 1) / n)
            d.line((xa + (xb - xa) * f0, ya + (yb - ya) * f0, xa + (xb - xa) * f1, ya + (yb - ya) * f1),
                   fill="#E07000", width=3)
    _quota(d, (X0, Y0 - 34), (X1, Y0 - 34), f"{(r[2] - r[0]) / S_PX * 100:.0f} cm", F["q"], "#333333")
    _quota(d, (X0 - 34, Y0), (X0 - 34, Y1), f"{(r[3] - r[1]) / S_PX * 100:.0f} cm", F["q"], "#333333")
    for txt, (x, y), an in (("N", ((X0 + X1) / 2, Y0 - 70), "mm"), ("S", ((X0 + X1) / 2, Y1 + 40), "mm"),
                            ("O", (X0 - 100, (Y0 + Y1) / 2 + 40), "mm"), ("E", (X1 + 60, (Y0 + Y1) / 2 + 40), "mm")):
        d.text((x, y), txt, font=F["n"], fill="#777777", anchor=an)
    # tubi della stanza
    tubi = [t for t in db.tubi if t.get("locale") == st]
    for t in tubi:
        p = db.path_tubo(t)
        if not p or len(p) < 2:
            continue
        sp = [tf(*q) for q in p]
        col = db.colori.get(t["col"], ["#888888"])[0]
        if ("pavimento" in str(t.get("posa", "")).lower()) if pav else t["fase"] == "A":
            d.line(sp, fill="#202020", width=13, joint="curve")
            d.line(sp, fill=col, width=9, joint="curve")
        else:
            col = "#%02X%02X%02X" % tuple(int(c + (255 - c) * 0.45) for c in Image.new("RGB", (1, 1), col).getpixel((0, 0)))
            for i in range(len(sp) - 1):
                (xa, ya), (xb, yb) = sp[i], sp[i + 1]
                L = max(1.0, ((xb - xa) ** 2 + (yb - ya) ** 2) ** .5)
                n = max(1, int(L // 18))
                for j in range(0, n, 2):
                    f0, f1 = j / n, min(1, (j + 1) / n)
                    d.line((xa + (xb - xa) * f0, ya + (yb - ya) * f0, xa + (xb - xa) * f1, ya + (yb - ya) * f1),
                           fill=col, width=3)
        X, Y = punto_medio(sp)
        lab = t.get("num", "")
        bb = d.textbbox((X, Y), lab, font=F["p"], anchor="mm")
        d.rectangle((bb[0] - 4, bb[1] - 2, bb[2] + 4, bb[3] + 2), fill="#FFFBCC", outline="black")
        d.text((X, Y), lab, font=F["p"], fill="black", anchor="mm")
    # scatole di derivazione nella stanza
    for kx, s in db.scatole.items():
        if r[0] - 5 <= s["x"] <= r[2] + 5 and r[1] - 5 <= s["y"] <= r[3] + 5:
            X, Y = tf(s["x"], s["y"])
            d.rectangle((X - 22, Y - 16, X + 22, Y + 16), fill="white", outline="#DC1E1E", width=4)
            d.text((X, Y + 22), kx, font=F["id"], fill="#B00000", anchor="mt")
    # punti con quote dai muri
    pts = [p for p in db.punti.values() if p["locale"] == st]
    sotto = {}
    for p in pts:
        X, Y = tf(p["x"], p["y"])
        q = db.quote(p)
        if not q:
            continue
        (mx, cx), (my, cy) = q
        if cx <= 20 and cy <= 20:
            sotto[p["id"]] = f"{cx} da {mx} · {cy} da {my}"
        elif cy <= 20:      # a muro N/S: quota lungo il muro scritta nell'etichetta
            sotto[p["id"]] = f"{cx} cm da {mx}" + (f" · {cy} da {my}" if cy > 2 else "")
        elif cx <= 20:      # a muro O/E
            sotto[p["id"]] = f"{cy} cm da {my}" + (f" · {cx} da {mx}" if cx > 2 else "")
        else:               # punto interno (soffitto/pavimento): linee di quota
            _quota(d, (X0 if mx == "O" else X1, Y), (X, Y), f"{cx}", F["q"])
            _quota(d, (X, Y0 if my == "N" else Y1), (X, Y), f"{cy}", F["q"])
    for p in pts:
        X, Y = tf(p["x"], p["y"])
        c = COL_PUNTO.get(categoria(p["tipo"]), "#999999")
        ok = p["id"] in db.misurati
        d.ellipse((X - 13, Y - 13, X + 13, Y + 13), fill=c, outline="#0A8A2A" if ok else "black", width=5 if ok else 3)
        txt = f"{p['id']}  h{(p['z'] or 0) * 100:.0f}"
        bb = d.textbbox((X + 18, Y - 22), txt, font=F["id"])
        q2 = sotto.get(p["id"])
        bb2 = d.textbbox((X + 18, Y + 4), q2, font=F["p"]) if q2 else bb
        d.rectangle((bb[0] - 3, bb[1] - 2, max(bb[2], bb2[2]) + 3, bb2[3] + 2), fill="white")
        d.text((X + 18, Y - 22), txt, font=F["id"], fill="black")
        if q2:
            d.text((X + 18, Y + 4), q2, font=F["p"], fill="#0B57D0")
    # testata e piede (copre quanto esce dall'area di disegno)
    for rr in ((0, 0, PW, M + HEAD - 1), (0, PH - M - FOOT + 1, PW, PH), (0, 0, M - 1, PH), (PW - M + 1, 0, PW, PH)):
        d.rectangle(rr, fill="white")
    d.rectangle((M, M + HEAD, PW - M, PH - M - FOOT), outline="#BBBBBB", width=1)
    d.text((M, M), f"Tracciamento – {st}", font=F["t"], fill="black")
    d.text((M + 620, M + 14), f"Scala 1:{sc} su A3  ·  quote in cm dal filo muro finito  ·  h = altezza asse scatola "
                              f"da pavimento finito  ·  stampato {time.strftime('%d/%m/%Y')}", font=F["s"], fill="#444444")
    yb = PH - M - FOOT + mm(4)
    bar = pxm
    d.rectangle((M, yb, M + bar, yb + 16), outline="black", width=2)
    d.rectangle((M, yb, M + bar / 2, yb + 16), fill="black")
    d.text((M, yb + 30), f"1 m  (deve misurare {1000 / sc / 10:.0f} cm: stampa al 100%, senza «adatta alla pagina»)",
           font=F["p"], fill="black")
    x = M + bar + 60
    leg = ((("tubo a pavimento sotto massetto (prima del massetto)", "#202020", 9),
            ("tubo a parete (tratteggio)", "#888888", 4)) if pav else
           (("tubo a pavimento (fascia 10 cm, prima del massetto)", "#202020", 9),
            ("tubo in controsoffitto/parete (tratteggio)", "#888888", 4)))
    for lab, col, w in leg:
        d.line((x, yb + 8, x + 60, yb + 8), fill=col, width=w)
        d.text((x + 70, yb - 4), lab, font=F["p"], fill="black")
        x += 90 + int(F["p"].getlength(lab))
    if not pav:
        d.line((x, yb + 8, x + 60, yb + 8), fill="#E07000", width=3)
        d.text((x + 70, yb - 4), "limite fascia 10 cm", font=F["p"], fill="black")
    d.text((M, yb + 60), "Cerchio bordo verde = posizione misurata in cantiere · blu = quote dal disegno "
                                    "(verificare)", font=F["p"], fill="#444444")
    return [im] + _tabella_punti(db, st, pts)


def _tabella_punti(db, st, pts):
    PW, PH = A4
    M = mm(12)
    F = dict(t=font(34, True), h=font(19, True), r=font(19), s=font(17))
    pagine = []
    cols = [("ID", 0), ("Tipo", 150), ("Descrizione", 230), ("Quote dai muri", 700), ("h cm", 1010), ("Mis.", 1075)]

    def nuova():
        im = Image.new("RGB", (PW, PH), "white")
        d = lingua.disegno(im)
        d.text((M, M), f"Punti – {st}", font=F["t"], fill="black")
        y = M + 60
        d.rectangle((M, y, PW - M, y + 30), fill="#E8EAED")
        for n, x in cols:
            d.text((M + 6 + x, y + 5), n, font=F["h"], fill="black")
        return im, d, y + 36

    im, d, y = nuova()
    for i, p in enumerate(sorted(pts, key=lambda p: (p["tipo"], p["id"]))):
        if y + 34 > PH - M:
            pagine.append(im)
            im, d, y = nuova()
        if i % 2:
            d.rectangle((M, y - 3, PW - M, y + 29), fill="#F6F7F9")
        q = db.quote(p)
        qt = f"{q[0][1]} da {q[0][0]} · {q[1][1]} da {q[1][0]}" if q else "-"
        vals = [p["id"], p["tipo"], fit(p["descrizione"], F["r"], 460), qt, f"{(p['z'] or 0) * 100:.0f}",
                "✔" if p["id"] in db.misurati else "☐"]
        for (n, x), v in zip(cols, vals):
            d.text((M + 6 + x, y), str(v), font=F["r"], fill="black")
        y += 32
    d.text((M, y + 14), "Quote in cm dal muro indicato (O/E/N/S), al centro della scatola. «Mis.» ✔ = misurata in cantiere.",
           font=F["s"], fill="#444444")
    pagine.append(im)
    return pagine


# ---------------------------------------------------------------------------------------------
# 2) tiratura cavi per circuito
def pagine_tiratura(db, rows, circuiti=None):
    PW, PH = A4
    M = mm(10)
    F = dict(t=font(32, True), c=font(26, True), s=font(17), h=font(16, True), r=font(17), b=font(17, True))
    nt = num_tubo(db)
    gr = OrderedDict()
    for r in rows:
        if circuiti and r["circ"] not in circuiti:
            continue
        gr.setdefault(r["circ"], []).append(r)
    if not gr:
        return []
    cols = [("", 0), ("Tubo", 38), ("Tratto", 112), ("Conduttore", 330), ("Colore", 640), ("Cavo", 790),
            ("N.", 900), ("m cad.", 945), ("m tot.", 1030)]
    pagine = []
    im = d = None
    y = 0

    def nuova():
        nonlocal im, d, y
        if im is not None:
            pagine.append(im)
        im = Image.new("RGB", (PW, PH), "white")
        d = lingua.disegno(im)
        d.text((M, M), "Tiratura cavi per circuito", font=F["t"], fill="black")
        d.text((M, M + 42), f"Lunghezze con +10 % e 0,5 m per i collegamenti · stampato {time.strftime('%d/%m/%Y')}"
                            " · ☐ = cavo tirato", font=F["s"], fill="#444444")
        y = M + 80

    def intest():
        nonlocal y
        d.rectangle((M, y, PW - M, y + 26), fill="#E8EAED")
        for n, x in cols:
            d.text((M + 4 + x, y + 4), n, font=F["h"], fill="black")
        y += 30

    nuova()
    for c, lst in gr.items():
        if y + 180 > PH - M:
            nuova()
        info = db.circuiti.get(c, {})
        tit = {"PE": "PE – conduttori di protezione comuni nelle dorsali",
               "Segnali": "Segnali SELV (dati, TV, allarme, bus)", "Altro": "Altri cavi (montante, clima)"}.get(
            c, f"{c} – {info.get('desc', '')}")
        d.rectangle((M, y, PW - M, y + 38), fill="#1F2937")
        d.text((M + 8, y + 5), fit(tit, F["c"], PW - 2 * M - 16), font=F["c"], fill="white")
        y += 44
        intest()
        tot = defaultdict(float)
        for r in lst:
            if y + 50 > PH - M:
                nuova()
                d.text((M, y), f"{c} (segue)", font=F["b"], fill="black")
                y += 28
                intest()
            d.rectangle((M + 6, y + 2, M + 26, y + 22), outline="black", width=2)
            d.text((M + 4 + 38, y), nt.get((r["tratto"], r["cat"]), ""), font=F["b"], fill="black")
            d.text((M + 4 + 112, y), fit(r["tratto"], F["r"], 210), font=F["r"], fill="black")
            d.text((M + 4 + 330, y), fit(r["ruolo"], F["r"], 300), font=F["r"], fill="black")
            hx = COL_CAVO.get(r["col"])
            if hx:
                if r["col"] == "giallo-verde":
                    d.rectangle((M + 644, y + 4, M + 674, y + 20), fill="#F2D500", outline="black")
                    d.rectangle((M + 656, y + 4, M + 662, y + 20), fill="#2E9B2E")
                else:
                    d.rectangle((M + 644, y + 4, M + 674, y + 20), fill=hx, outline="black")
            d.text((M + 4 + 676, y), r["col"] if hx else "", font=F["r"], fill="black")
            d.text((M + 4 + 790, y), fit(r["cavo"], F["r"], 105), font=F["r"], fill="black")
            d.text((M + 4 + 900, y), str(r["n"]), font=F["b"], fill="black")
            d.text((M + 4 + 945, y), fm(r["mc"], 1), font=F["r"], fill="black")
            d.text((M + 4 + 1030, y), fm(r["mt"], 1), font=F["r"], fill="black")
            y += 24
            if r["punti"]:
                d.text((M + 4 + 112, y - 2), fit("→ " + r["punti"], F["s"], PW - 2 * M - 120), font=F["s"],
                       fill="#555555")
                y += 22
            y += 4
            tot[(r["cavo"], r["col"])] += r["mt"]
        txt = "Totale: " + " · ".join(f"{k[0]} {k[1] if k[1] != '-' else ''} {fm(v, 0)} m".replace("  ", " ")
                                       for k, v in sorted(tot.items()))
        d.text((M + 4, y + 2), fit(txt, F["b"], PW - 2 * M), font=F["b"], fill="#0B57D0")
        y += 40
    if im is not None:
        pagine.append(im)
    return pagine


# ---------------------------------------------------------------------------------------------
# 3) etichette (A4, 3 x 8 da 70 x 37 mm, oppure fogli da ritagliare)
def _foglio(items, disegna, cols=3, rows=8):
    PW, PH = A4
    lw, lh = PW // cols, PH // rows
    oy = (PH - lh * rows) // 2
    pagine = []
    for i0 in range(0, len(items), cols * rows):
        im = Image.new("RGB", (PW, PH), "white")
        d = lingua.disegno(im)
        for j, it in enumerate(items[i0:i0 + cols * rows]):
            x, y = (j % cols) * lw, oy + (j // cols) * lh
            for a, b in (((x, y), (x + lw, y)), ((x, y), (x, y + lh))):
                L = max(abs(b[0] - a[0]), abs(b[1] - a[1]))
                for s in range(0, L, 16):
                    if b[0] != a[0]:
                        d.line((a[0] + s, a[1], min(b[0], a[0] + s + 7), a[1]), fill="#BBBBBB")
                    else:
                        d.line((a[0], a[1] + s, a[0], min(b[1], a[1] + s + 7)), fill="#BBBBBB")
            disegna(d, x, y, lw, lh, it)
        pagine.append(im)
    return pagine


def etichette_tubi(db, tubi, rows):
    ct = circuiti_tubo(rows)
    F = dict(n=font(64, True), r=font(24, True), s=font(21))
    items = []
    for t in sorted(tubi, key=lambda t: t.get("num", "")):
        cc = ct.get((t["tratto"], t["cat"]), [])
        for estremo in ("da", "a"):
            items.append((t, cc, estremo))

    def dis(d, x, y, w, h, it):
        t, cc, est = it
        col = db.colori.get(t["col"], ["#888888"])[0]
        d.rectangle((x + 14, y + 16, x + 44, y + h - 16), fill=col, outline="black", width=2)
        d.text((x + 58, y + 10), t.get("num", ""), font=F["n"], fill="black")
        d.text((x + w - 16, y + 22), t["diam"], font=F["r"], fill="black", anchor="ra")
        d.text((x + 58, y + 92), fit(f"{t['a']} → {t['b']}", F["r"], w - 74), font=F["r"], fill="black")
        rr = a_capo([t["col"] + " ·"] + (cc or [t["cat"]]), F["s"], w - 74, sep=" ")
        for i, riga in enumerate(rr[:2]):
            d.text((x + 58, y + 124 + 26 * i), riga.replace("· ", "· ", 1), font=F["s"], fill="#333333")
        d.text((x + w - 16, y + h - 34), "partenza" if est == "da" else "arrivo", font=F["s"], fill="#777777", anchor="ra")
    return _foglio(items, dis)


def etichette_scatole(db, rows, filtro=None):
    perbox = defaultdict(set)
    for r in rows:
        a, _, b = r["tratto"].partition("->")
        for k in (a.strip(), b.split(" (")[0].strip()):
            if k in db.scatole and r["circ"] not in ("PE", "Altro", "Segnali"):
                perbox[k].add(r["circ"])
            elif k in db.scatole and r["circ"] == "Segnali":
                perbox[k].add("SELV")
    F = dict(n=font(58, True), r=font(22, True), s=font(20))
    items = [k for k in db.scatole if (not filtro or k in filtro)]

    def dis(d, x, y, w, h, k):
        s = db.scatole[k]
        d.rectangle((x + 10, y + 10, x + w - 10, y + h - 10), outline="#DC1E1E", width=4)
        d.text((x + w / 2, y + 20), k, font=F["n"], fill="black", anchor="ma")
        d.text((x + w / 2, y + 96), fit(s["descrizione"] or s["tipo"], F["s"], w - 40), font=F["s"], fill="#333333",
               anchor="ma")
        cc = sorted(perbox.get(k, []))
        for i, riga in enumerate(a_capo(cc or ["-"], F["r"], w - 40)[:3]):
            d.text((x + w / 2, y + 128 + 26 * i), riga, font=F["r"], fill="#B00000", anchor="ma")
    return _foglio(items, dis)


def etichette_conduttori(db, rows):
    """Bandierine Cxx-F / Cxx-N (e Cxx-PE) per ogni estremo dei tratti del circuito: da ritagliare."""
    cnt = defaultdict(int)
    for r in rows:
        if r["circ"] in db.circuiti and r["ruolo"] in ("fase", "neutro", "fase circuito tapparelle", "fase L1", "fase L2", "fase L3"):
            cnt[(r["circ"], "N" if r["ruolo"] == "neutro" else r["ruolo"][5:] if r["ruolo"][5:6] == "L" else "F")] += 2 * r["n"]
    items = []
    for (c, ru), n in sorted(cnt.items()):
        items += [(c, ru)] * n
    F = font(40, True)

    def dis(d, x, y, w, h, it):
        c, ru = it
        bg = {"N": COL_CAVO["blu"], "L2": COL_CAVO["nero"], "L3": COL_CAVO["grigio"]}.get(ru, COL_CAVO["marrone"])
        d.rectangle((x + 6, y + 6, x + w - 6, y + h - 6), fill=bg)
        d.text((x + w / 2, y + h / 2), f"{c}-{ru}", font=F, fill="white", anchor="mm")
    return _foglio(items, dis, cols=6, rows=16)
