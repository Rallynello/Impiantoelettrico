# -*- coding: utf-8 -*-
"""
Generatore del progetto di impianto elettrico (unico per tutti i progetti, incluso nell'app).

Legge <cartella progetto>/progetto.db e la piantina, calcola tubi, cavi, cadute di tensione e verifiche
e scrive tavole PNG e Computo Excel nella stessa cartella.
La cartella del progetto si indica con la variabile d'ambiente IMPIANTO_PROGETTO, oppure come primo
argomento, altrimenti si usa la cartella corrente:

    python generatore_impianto.py "C:\percorso\del\progetto"

I risultati sono una progettazione PRELIMINARE: dimensionamenti e verifiche vanno controllati e firmati
da un tecnico abilitato (DM 37/08, CEI 64-8).
"""
import math
import os
import sys
from collections import defaultdict, OrderedDict
from PIL import Image, ImageFont

import lingua
import spagna
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.utils import get_column_letter
from modello import (PERCORSI_TUBI, PIANI, PASSO_PIANO, area_poligono, imposta_piani, man, nome_piano, percorso_collegamento,
                     piano_di, poligono_valido, sul_piano, tappe_salita)

def _cartella_progetto():
    d = os.environ.get("IMPIANTO_PROGETTO")
    if not d and len(sys.argv) > 1 and os.path.isdir(sys.argv[1]):
        d = sys.argv[1]
    return os.path.abspath(d or os.getcwd())


os.chdir(_cartella_progetto())
PLAN = next((f for f in ("piantina.jpeg", "piantina.jpg", "piantina.png") if os.path.exists(f)), None)
VER = "v2"
S = 73.8            # px per metro sulla piantina
Z_CS = 2.80         # quota di posa nel plenum del controsoffitto / veletta
Z_QPT_TOP = 2.00    # bordo superiore quadro / centralino
Z_QPT_BOT = 1.00    # bordo inferiore quadro / centralino (uscita dei tubi verso il pavimento)
SLACK_TUBO = 1.10
SLACK_CAVO = 1.10
TERM = 0.5
PIANO_GARAGE_EXTRA = 3.0    # montante: attraversamento solaio (standard «mont_solaio»)
L_GARAGE_MONT = 5.0         # montante: quadro a monte -> scatola MONT (standard «mont_l_monte»)
RHO = 0.0225                # ohm*mm2/m rame a temperatura di esercizio (cautelativo)
DV_MAX = 4.0                # % CEI 64-8 art. 525
K_TUBO = 1.5                # CEI 64-8 37.2 (residenziale): Ø interno tubo >= 1,5 x Ø del cerchio circoscritto ai cavi
D_MAX = 40                  # Ø massimo di un singolo corrugato (oltre: tubi in parallelo)
D_MIN = 20                  # Ø minimo calate/collegamenti energia
D_MIN_DORS = 25             # Ø minimo dorsali e tubi segnali
SEZ_SCALA = ["1,5", "2,5", "4", "6", "10"]

# Standard impianto (tabella «standard» di progetto.db, modificabile dall'editor). I valori sono
# riportati entro i limiti di norma all'avvio (vedi leggi_standard).
STD_DEF = OrderedDict([
    ("dv_max", 4.0), ("rho", 0.0225), ("k_tubo", 1.5), ("d_max", 40), ("d_min", 20), ("d_min_dorsali", 25),
    ("sez_luci", "1,5"), ("sez_prese", "2,5"), ("sez_ind", "6"), ("sez_ritorni", "1,5"),
    ("auto_sez", True), ("sez_max", "10"), ("sez_max_der", "4"),
    # posa dei tubi: "controsoffitto" = dorsali in controsoffitto, a pavimento solo la fascia 10 cm lungo i muri;
    # "pavimento" = tutto a pavimento sotto il massetto (dorsali e collegamenti), risalite a parete ai punti
    ("posa", "controsoffitto"), ("z_der_pav", 0.3),
    # percorso dei tubi scatola -> punto: "breve" (L più corta), "muri" (lungo i muri della stanza), "centro" (dal
    # centro della stanza); quota dei tubi a soffitto / nel controsoffitto (m)
    ("percorso_tubi", "breve"), ("z_soffitto", 2.8),
    # neutro nelle scatole dei comandi: "auto" = solo dove serve (tradizionale: no; domotico: sì, come i progetti
    # fatti finora), "no" = solo fase e ritorni (es. pulsanti verso Shelly Pro nel quadro), "si" = sempre (scatole
    # pronte per comandi smart o modifiche future)
    ("neutro_comandi", "auto"),
    # montante / linea dal quadro a monte (contatore, garage): tratto prima della scatola MONT (o fino al quadro
    # se non c'è la scatola MONT), attraversamento solaio, sezione del cavo e potenza per la caduta di tensione
    ("mont_l_monte", 5.0), ("mont_solaio", 3.0), ("mont_sez", "10"), ("mont_kw", 6.0),
])
SEZ_MONT = ("6", "10", "16", "25", "35")
POSE = ("controsoffitto", "pavimento")
STD = dict(STD_DEF)
AVVISI_STD = []
SENZA_CIRC = []      # punti di energia esclusi dal calcolo: [(id, motivo)]

# ---------------------------------------------------------------------------
CAVI = {
    "FS17 1,5": 3.0, "FS17 2,5": 3.6, "FS17 4": 4.2, "FS17 6": 4.8, "FS17 10": 6.2,
    "FG16OR16 3G6": 15.0, "FG16OR16 3G10": 17.5, "FG16OR16 3G16": 20.0, "FG16OR16 5G6": 18.0, "FG16OR16 5G10": 21.0, "FG16OR16 5G16": 24.0, "FG16OR16 3G25": 24.5, "FG16OR16 3G35": 27.5, "FG16OR16 5G25": 29.5, "FG16OR16 5G35": 33.0, "FG16OR16 4G1,5 (interconn. clima)": 10.5, "Bus clima 2x0,75 sch.": 6.0,
    "UTP Cat6": 6.0, "Coax SAT": 6.8, "Allarme 2x0,22+2x0,75 sch.": 5.0,
    "Bus Airzone 2x0,22+2x0,5 sch.": 5.5, "Bus videocitofono 2x1,5 twist.": 7.0,
    "Cavo casse 2x1,5": 6.5, "HDMI (con connettore)": 8.0, "Cavo LED 24V 4x0,75 (+,-,dati,riserva)": 6.5,
}
CORR = OrderedDict([(20, 14.1), (25, 18.3), (32, 24.3), (40, 31.2), (50, 39.6), (63, 50.6)])

# Portata posa B1 (cavi unipolari in tubo), PVC, 2 conduttori caricati, 30 °C (CEI-UNEL 35024/1)
IZ0 = {"1,5": 17.5, "2,5": 24.0, "4": 32.0, "6": 41.0, "10": 57.0}
# Come sopra ma con 3 conduttori caricati: linee trifase
IZ3 = {"1,5": 15.5, "2,5": 21.0, "4": 28.0, "6": 36.0, "10": 50.0}
KGR = {1: 1.0, 2: 0.80, 3: 0.70, 4: 0.65, 5: 0.60, 6: 0.57, 7: 0.54, 8: 0.52, 9: 0.50, 12: 0.45, 16: 0.41, 20: 0.38}
K_T35 = 0.94   # fattore temperatura 35 °C per PVC (fascia a pavimento sopra il radiante)

def es():
    """Progetto in Spagna: valgono le regole del REBT (py/spagna.py)."""
    return META.get("paese") == "ES"

def k_temp(pavimento):
    """Fattore di temperatura; le portate spagnole sono già a 40 °C."""
    return K_T35 if pavimento and not es() else 1.0

def kgr(n):
    t = spagna.KGR if es() else KGR
    return next((t[k] for k in sorted(t) if n <= k), min(t.values()))

def sezf(s):
    return float(s.replace(",", "."))

# ---------------------------------------------------------------------------
# Circuiti: un RCBO 1P+N 30 mA ciascuno.  (descrizione, In, tipo RCD, sez. dorsale, sez. derivazione, Ib)
# I circuiti, le scatole, le dorsali, le stanze e i punti stanno TUTTI in progetto.db (nessun dato di progetto nel codice).
CIRCUITI = OrderedDict()
CIRCUITI_STD = OrderedDict()            # come impostati dall'utente, prima dell'aumento automatico
CIRCUITO_GENERICO = ("", 16, "A", "2,5", "2,5", 10)   # valori di riserva se un dato del DB non è leggibile
TRIFASE = False    # fornitura a 400 V (meta «trifase»); le linee monofase restano a 230 V, su una delle tre fasi
MOTORI = {}        # circuiti con un motore trifase: id -> {"kw", "inv"} (protezione con salvamotore)
CIRC_TRI = set()   # circuiti con linea trifase: L1, L2, L3, neutro e terra
BOX = OrderedDict()
DORSALI = []
LOCALI = {}
POLIGONI = {}     # nome stanza -> vertici [[x, y], ...] se la stanza non è rettangolare
W_M = 12   # W/m strip LED 24 V
VELETTE = []      # strip perimetrali (tabella led_strip senza metri): [(nome, locale)]
STRIP_FISSE = []  # strip a lunghezza nota (tabella led_strip con metri): [(nome, metri, iniezioni)]
RIBASSATI = []    # controsoffitti ribassati (tabella ribassati): [(nome, (x0, y0, x1, y1))]

# ---------------------------------------------------------------------------
# PUNTI (id, locale, tipo, x, y, z, box, circuito, descrizione, extra)
#  Energia: L luce, LED alimentatore strip, FAN estrattore, LC lampada comodino (presa comandata),
#           EM emergenza, T tapparella, PU pulsantiera/comandi extra=(n_luci, n_tapp), P presa extra=(frutti, collegamento),
#           PD dedicata, IND induzione, AC clima, CAL caldaia, AUX alim. permanente 1,5, PRS sensore presenza 230V,
#           TIR tirante
#  extra "par" su L/LC = in parallelo a un altro punto (stesso comando, nessun ritorno in piu')
#  Segnali: MM (n_cat6, n_coax), CAM, AP, LAN, VCI monitor videocitofono, ALC, PIR, TAS, SIR, TZ termostato,
#           SPK casse, PRJ proiettore, TVP1 predisposizione verso altro piano
PUNTI = []
SEGNALI = ("CAMP", "MM", "CAM", "AP", "LAN", "VCI", "ALC", "PIR", "TAS", "SIR", "TZ", "SPK", "PRJ", "TVP1")

# ---------------------------------------------------------------------------
# DATABASE DI PROGETTO (progetto.db): punti, scatole, dorsali e serie civile modificabili dall'app
# (scheda "Editor piantina"). Al primo avvio viene creato dalle tabelle qui sopra; poi e' il DB a comandare.
import json
import sqlite3
DB_PROG = "progetto.db"
META = {}   # tabella meta di progetto.db: nome, modello ("esempio", "vuoto", "progetto"), sistema, origine...
# contenitori: codice, nome, moduli, prezzo scatola, prezzo placca+supporto, gruppo
CAT_CONT = [
    ("503", "Scatola 503 (3 moduli)", 3, 0.57, 7.44, "parete"),
    ("504", "Scatola 504 (4 moduli)", 4, 2.75, 9.90, "parete"),
    ("506", "Scatola 506 (6 moduli)", 6, 7.95, 14.50, "parete"),
    ("507", "Scatola 507 (7 moduli)", 7, 3.20, 16.90, "parete"),
    ("503N", "Scatola 503 senza placca (termostato/monitor)", 0, 0.57, 0.0, "parete"),
    ("IP55", "Scatola stagna IP55 esterna (3 moduli)", 3, 9.50, 0.0, "parete"),
    ("CEE", "Presa industriale da parete (corpo compreso)", 3, 0.0, 0.0, "parete"),
    ("PAV", "Scatola da pavimento / torretta (3 moduli)", 3, 25.0, 0.0, "pavimento"),
    ("TONDA", "Scatola tonda Ø65 (uscita cavo / sensore)", 0, 0.60, 0.0, "parete"),
    ("APPL", "Punto luce a parete (scatola tonda Ø65)", 0, 0.60, 0.0, "parete"),
    ("SOFF", "Punto luce a soffitto/controsoffitto (morsetto)", 0, 0.0, 0.0, "soffitto"),
    ("CASS", "Scatola derivazione 100x100 (cassonetto/motore)", 0, 3.50, 0.0, "derivazione"),
    ("DER196", "Scatola derivazione 196x152 (energia)", 0, 6.96, 0.0, "derivazione"),
    ("DER150", "Scatola derivazione 150x110 (segnali)", 0, 8.90, 0.0, "derivazione"),
    ("-", "Nessuna scatola", 0, 0.0, 0.0, "altro"),
]
# frutti: codice, nome, moduli, ruolo, canali, prezzo, riferimento
CAT_FRUTTI = [
    ("SCHUKO", "Presa universale Schuko/bipasso 16A (P40)", 2, "presa", 1, 6.50, "Vimar Linea 30210"),
    ("SCHUKO_USB", "Presa universale 16A + USB-C", 2, "presa", 1, 24.0, "Vimar Linea 30210.USB"),
    ("BIPASSO", "Presa bipasso 10/16A (P17/P11)", 1, "presa", 1, 4.20, "Vimar Linea (stima)"),
    ("USB", "Caricatore USB A+C", 1, "presa", 0, 22.0, "Vimar Linea (stima)"),
    ("PLS_L", "Pulsante 1P NO 10A (luce, ingresso Shelly)", 1, "pulsante_luce", 1, 4.50, "Vimar Linea (stima)"),
    ("PLS_L2", "Due pulsanti indipendenti NO+NO (2 luci)", 1, "pulsante_luce", 2, 9.00, "Vimar Linea 30066"),
    ("PLS_T", "Due pulsanti NO+NO tapparella su/giu' (Shelly)", 1, "pulsante_tapp", 1, 9.00, "Vimar Linea 30066"),
    ("INT2P", "Interruttore bipolare 16A (sezionamento utenza)", 1, "comando", 0, 9.00, "Vimar Linea (stima)"),
    ("RJ45", "Presa RJ45 Cat6", 1, "dati", 1, 12.0, "Vimar Linea (stima)"),
    ("TV", "Presa TV-SAT", 1, "tv", 1, 8.00, "Vimar Linea (stima)"),
    ("USCITA", "Uscita cavo con fermacavo", 1, "uscita", 0, 3.00, "Vimar Linea (stima)"),
    ("CEE5_16", "Presa industriale 3P+N+T 16A 400V da parete, interbloccata", 3, "presa", 1, 28.50, "CEI EN 60309"),
    ("CEE5_32", "Presa industriale 3P+N+T 32A 400V da parete, interbloccata", 3, "presa", 1, 36.50, "CEI EN 60309"),
    ("CEE3_16", "Presa industriale 2P+T 16A 230V da parete, interbloccata", 3, "presa", 1, 25.90, "CEI EN 60309"),
    ("CEE3_32", "Presa industriale 2P+T 32A 230V da parete, interbloccata", 3, "presa", 1, 75.00, "CEI EN 60309"),
    ("EMERG", "Lampada di emergenza estraibile 3 moduli", 3, "emergenza", 0, 27.99, "Beghelli"),
    ("SUON", "Pulsante campanello", 1, "campanello", 0, 4.50, "Vimar Linea (stima)"),
    ("TERMOST", "Termostato Airzone (montaggio su 503)", 0, "termostato", 0, 0.0, "prezzo nel kit Airzone"),
    ("COPRI", "Copriforo", 1, "copriforo", 0, 0.80, "Vimar Linea (stima)"),
    # impianto tradizionale: il comando generico diventa interruttore, deviatore, invertitore o pulsante (con relè)
    ("CMD_L", "Comando luce (interruttore/deviatore/pulsante: lo sceglie il calcolo)", 1, "pulsante_luce", 1, 5.00,
     "serie civile (stima)"),
    ("CMD_T", "Comando tapparella su/giu'", 1, "pulsante_tapp", 1, 12.0, "serie civile (stima)"),
    ("INT1", "Interruttore 1P 16A", 1, "dispositivo", 0, 4.50, "serie civile (stima)"),
    ("DEV1", "Deviatore 1P 16A", 1, "dispositivo", 0, 5.50, "serie civile (stima)"),
    ("INV1", "Invertitore 16A", 1, "dispositivo", 0, 9.50, "serie civile (stima)"),
    ("PLS1", "Pulsante 1P NO 10A (comanda il relè passo-passo)", 1, "dispositivo", 0, 4.50, "serie civile (stima)"),
    ("PLS1T", "Doppio pulsante su/giu' (comanda la centralina tapparella)", 1, "dispositivo", 0, 9.00,
     "serie civile (stima)"),
    ("CMT1", "Commutatore tapparella interbloccato su/giu'", 1, "dispositivo", 0, 12.0, "serie civile (stima)"),
    ("RELE", "Relè passo-passo 230 V da scatola di derivazione", 0, "dispositivo", 0, 15.0, "(stima)"),
    ("CENT_T", "Centralina comando tapparella da scatola", 0, "dispositivo", 0, 35.0, "(stima)"),
    # altri frutti scelti dall'utente nell'app (prese, dati, protezioni locali, accessori)
    ("P10", "Presa 2P+T 10A (P11)", 1, "presa", 1, 3.80, "serie civile (stima)"),
    ("P16", "Presa 2P+T 16A (P17)", 1, "presa", 1, 4.20, "serie civile (stima)"),
    ("USB_C", "Caricatore USB-C Power Delivery", 1, "presa", 0, 32.0, "serie civile (stima)"),
    ("RJ11", "Presa telefonica RJ11", 1, "dati", 1, 7.00, "serie civile (stima)"),
    ("TV_SAT", "Presa TV + SAT", 1, "tv", 1, 12.0, "serie civile (stima)"),
    ("HDMI", "Presa HDMI", 1, "uscita", 0, 18.0, "serie civile (stima)"),
    ("INT_SPIA", "Interruttore bipolare 16A con spia (boiler, forno)", 1, "comando", 0, 12.0, "serie civile (stima)"),
    ("MT_FRUTTO", "Magnetotermico 1P+N da frutto (protezione locale)", 2, "comando", 0, 22.0, "serie civile (stima)"),
    ("TERMOST_G", "Termostato / cronotermostato ambiente", 3, "termostato", 0, 45.0, "serie civile (stima)"),
    ("RIVEL_GAS", "Rivelatore gas / CO 230 V da incasso", 3, "uscita", 0, 60.0, "serie civile (stima)"),
    ("RONZ", "Ronzatore / suoneria", 1, "campanello", 0, 9.00, "serie civile (stima)"),
    ("LUCE_NOTTE", "Lampada d'orientamento LED (luce notturna)", 1, "uscita", 0, 14.0, "serie civile (stima)"),
]
CONT_MOD = {c[0]: c[2] for c in CAT_CONT}


def _tup(v):
    return tuple(_tup(x) for x in v) if isinstance(v, list) else v


def _box_modulare(n):
    return "503" if n <= 3 else "504" if n <= 4 else "506" if n <= 6 else "507"


def contenuto_default(p):
    """Contenitore e frutti iniziali di un punto (usati solo alla creazione del DB)."""
    pid, loc, t, x, y, z, box, circ, desc, ex = p
    F = lambda c, f="": {"c": c, "f": f}
    if t == "P":
        fr = [F("SCHUKO")] + [F("BIPASSO")] * (ex[0] - 1)
        return _box_modulare(2 + ex[0] - 1), fr
    if t == "PU":
        fr = [F("PLS_L", "luce")] * ex[0] + [F("PLS_T", "tapparella")] * ex[1]
        return _box_modulare(len(fr)), fr
    if t in ("PD", "LC"):
        return "503", [F("SCHUKO")]
    if t in ("IND", "AC", "CAL", "AUX", "PRJ"):
        return "503", [F("USCITA")]
    if t == "EM":
        return "503", [F("EMERG")]
    if t == "MM":
        fr = [F("RJ45")] * ex[0] + [F("TV")] * ex[1]
        return _box_modulare(len(fr)), fr
    if t == "LAN":
        return "503", [F("RJ45")]
    if t == "TZ":
        return "503N", [F("TERMOST")]
    if t == "VCI":
        return "503N", []
    if t == "CAMP":
        return "IP55", [F("SUON")]
    if t == "T":
        return "CASS", []
    if t in ("L", "LED", "PRS"):
        return ("APPL" if z < 2.3 else "SOFF"), []
    if t == "TVP1":
        return "-", []
    return "TONDA", []


def extra_da_frutti(t, ex, frutti, cat):
    """Ricava 'extra' (n. luci/tapparelle, n. prese, cat6/coax) dai frutti inseriti nella scatola."""
    if not frutti:
        if t == "P" and not (isinstance(ex, tuple) and len(ex) > 1 and ex[1]):
            return (ex[0] if isinstance(ex, tuple) and ex and isinstance(ex[0], int) else 1, ("drop",))
        if t in ("PU", "MM") and not (isinstance(ex, tuple) and len(ex) == 2):
            return (1, 0) if t == "PU" else (1, 1)
        return ex
    ruoli = [(cat.get(f["c"]) or ("", "", 0, "", 0))[3:5] for f in frutti]
    if t == "PU":
        return (sum(c for r, c in ruoli if r == "pulsante_luce"), sum(1 for r, c in ruoli if r == "pulsante_tapp"))
    if t == "P":
        n = sum(1 for r, c in ruoli if r == "presa")
        link = ex[1] if isinstance(ex, tuple) and len(ex) > 1 else ("drop",)
        return (max(1, n), link)
    if t == "MM":
        return (sum(1 for r, c in ruoli if r == "dati"), sum(1 for r, c in ruoli if r == "tv"))
    return ex


def leggi_trifase():
    """Fornitura e linee trifase scelte nell'app."""
    global TRIFASE
    try:
        d = json.loads(META.get("trifase") or "{}")
    except ValueError:
        d = {}
    TRIFASE = d.get("fornitura") == "tri"
    CIRC_TRI.clear()
    MOTORI.clear()
    if TRIFASE:
        MOTORI.update({c: v for c, v in (d.get("motori") or {}).items() if c in CIRCUITI})
        CIRC_TRI.update(c for c in d.get("circuiti") or {} if c in CIRCUITI)


def portata(c, sez):
    """Portata del cavo (A) per quel circuito: con 3 conduttori caricati è più bassa."""
    dati = spagna if es() else sys.modules[__name__]
    return (dati.IZ3 if c in CIRC_TRI else dati.IZ0)[sez]


def caduta(I, LsuS, tri):
    """Caduta di tensione % con corrente I (A) e somma di lunghezza / sezione (m/mm²)."""
    return 100 * 3 ** 0.5 * RHO * I * LsuS / 400 if tri else 200 * RHO * I * LsuS / 230


PERCORSI = {}   # percorsi manuali dei tubi di collegamento: id punto -> vertici intermedi (px)


def _sez_ok(s, minima="1,5"):
    s = str(s).strip().replace(".", ",")
    s = s[:-2] if s.endswith(",0") else s
    if s not in SEZ_SCALA:
        return None
    return s if sezf(s) >= sezf(minima) else minima


def leggi_standard(raw):
    """Carica lo standard dal DB riportando entro i limiti di norma i valori non ammessi (AVVISI_STD)."""
    global DV_MAX, RHO, K_TUBO, D_MAX, D_MIN, D_MIN_DORS, L_GARAGE_MONT, PIANO_GARAGE_EXTRA, Z_CS
    AVVISI_STD.clear()
    STD.clear()
    STD.update(STD_DEF)

    def num(k, lo, hi, motivo):
        try:
            v = float(raw.get(k, STD_DEF[k]))
        except (TypeError, ValueError):
            v = STD_DEF[k]
        if v < lo or v > hi:
            w = min(hi, max(lo, v))
            AVVISI_STD.append(f"{k} = {v:g} non ammesso ({motivo}): uso {w:g}")
            v = w
        STD[k] = v

    if es():    # un progetto cominciato con le regole italiane scende al limite spagnolo
        raw = dict(raw, dv_max=min(float(raw.get("dv_max") or 4), spagna.DV_MAX))
    num("dv_max", 0.5, 4.0, "CEI 64-8 525: caduta di tensione massima 4%")
    num("rho", 0.0178, 0.03, "resistività del rame")
    num("k_tubo", 1.5, 2.0, "CEI 64-8 37.2: Ø tubo >= 1,5 x Ø fascio")
    for k, ammessi in (("d_max", (25, 32, 40, 50)), ("d_min", (20, 25, 32)), ("d_min_dorsali", (20, 25, 32))):
        try:
            v = int(raw.get(k, STD_DEF[k]))
        except (TypeError, ValueError):
            v = STD_DEF[k]
        if v not in ammessi:
            AVVISI_STD.append(f"{k} = Ø{v} non disponibile: uso Ø{STD_DEF[k]}")
            v = STD_DEF[k]
        STD[k] = v
    if STD["d_min"] > STD["d_max"]:
        STD["d_min"] = STD["d_max"]
    for k, minima, motivo in (("sez_luci", "1,5", "CEI 64-8 524.1: minimo 1,5 mm² per l'energia"),
                              ("sez_prese", "2,5", "prese 16 A: minimo 2,5 mm²"),
                              ("sez_ind", "4", "piano induzione 32 A"),
                              ("sez_ritorni", "1,5", "CEI 64-8 524.1: minimo 1,5 mm²"),
                              ("sez_max", "4", "limite dell'aumento automatico"),
                              ("sez_max_der", "2,5", "morsetti di prese e frutti")):
        v = raw.get(k, STD_DEF[k])
        s = _sez_ok(v, minima)
        if s is None or sezf(s) != sezf(str(v).replace(".", ",")):
            s = s or STD_DEF[k]
            AVVISI_STD.append(f"{k} = {v} mm² non ammesso ({motivo}): uso {s}")
        STD[k] = s
    STD["auto_sez"] = bool(raw.get("auto_sez", True))
    posa = str(raw.get("posa", STD_DEF["posa"])).strip().lower()
    if posa not in POSE:
        AVVISI_STD.append(f"posa = {posa} non riconosciuta: uso {STD_DEF['posa']}")
        posa = STD_DEF["posa"]
    STD["posa"] = posa
    num("z_der_pav", 0.15, 2.5, "quota delle scatole di derivazione con posa a pavimento")
    num("z_soffitto", 2.2, 6.0, "quota dei tubi a soffitto / nel controsoffitto")
    Z_CS = STD["z_soffitto"]
    for k, ammessi in (("percorso_tubi", PERCORSI_TUBI), ("neutro_comandi", ("auto", "si", "no"))):
        v = str(raw.get(k, STD_DEF[k])).strip().lower()
        if v not in ammessi:
            AVVISI_STD.append(f"{k} = {v} non riconosciuto: uso {STD_DEF[k]}")
            v = STD_DEF[k]
        STD[k] = v
    num("mont_l_monte", 0.0, 300.0, "lunghezza del montante a monte")
    num("mont_solaio", 0.0, 30.0, "attraversamento del solaio del montante")
    num("mont_kw", 1.0, 60.0, "potenza impegnata per la caduta del montante")
    ms = str(raw.get("mont_sez", STD_DEF["mont_sez"])).strip().replace(".", ",")
    if ms not in SEZ_MONT:
        AVVISI_STD.append(f"mont_sez = {ms} mm² non prevista: uso {STD_DEF['mont_sez']}")
        ms = STD_DEF["mont_sez"]
    STD["mont_sez"] = ms
    L_GARAGE_MONT, PIANO_GARAGE_EXTRA = STD["mont_l_monte"], STD["mont_solaio"]
    DV_MAX, RHO, K_TUBO = STD["dv_max"], STD["rho"], STD["k_tubo"]
    D_MAX, D_MIN, D_MIN_DORS = STD["d_max"], STD["d_min"], STD["d_min_dorsali"]


def leggi_circuito(cid, desc, In, tipo, sd, sr, Ib):
    d = CIRCUITO_GENERICO
    try:
        In = float(In)
        In = int(In) if In == int(In) else In
    except (TypeError, ValueError):
        AVVISI_STD.append(f"{cid}: In non valida, uso {d[1]} A")
        In = d[1]
    try:
        Ib = float(Ib)
        Ib = int(Ib) if Ib == int(Ib) else Ib
    except (TypeError, ValueError):
        AVVISI_STD.append(f"{cid}: Ib non valida, uso {d[5]} A")
        Ib = d[5]
    out = []
    for nome, v, dv in (("dorsale", sd, d[3]), ("derivazione", sr, d[4])):
        s = _sez_ok(v)
        if s is None or sezf(s) != sezf(str(v).replace(".", ",")):
            s = s or dv
            AVVISI_STD.append(f"{cid}: sezione {nome} {v} mm² non ammessa, uso {s}")
        out.append(s)
    return (desc or d[0], In, (tipo or "A").strip().upper(), out[0], out[1], Ib)

TABELLE_EXTRA = """
    CREATE TABLE IF NOT EXISTS tubi_extra(ord INTEGER, tratto TEXT, da TEXT, a TEXT, cat TEXT, cavi TEXT, path TEXT,
        L_extra REAL, L REAL, posa TEXT, forza INTEGER, richiede TEXT, disegno TEXT);
    CREATE TABLE IF NOT EXISTS led_strip(ord INTEGER, nome TEXT, locale TEXT, metri REAL, iniezioni INTEGER);
    CREATE TABLE IF NOT EXISTS ribassati(ord INTEGER, nome TEXT, x0 REAL, y0 REAL, x1 REAL, y1 REAL);
    CREATE TABLE IF NOT EXISTS dotazioni(ord INTEGER, locale TEXT PRIMARY KEY, fascia TEXT, prese INTEGER,
        prese_piano INTEGER, luci INTEGER, tv INTEGER);
    CREATE TABLE IF NOT EXISTS note(chiave TEXT, ord INTEGER, testo TEXT);
    CREATE TABLE IF NOT EXISTS maggiorazioni(id TEXT PRIMARY KEY, metri REAL, solo_posa TEXT);
"""
TUBI_EXTRA = []      # tubi aggiunti a mano (tabella tubi_extra): dict
DOTAZ = OrderedDict()   # locale -> (fascia, prese, di cui piano, luci, tv); fascia "-" = locale escluso
NOTE = {}            # chiave -> [testo]: testi delle tavole e del computo personalizzati nel progetto
MAGG = {}            # id punto -> (metri, solo_posa): tratto in piu' del collegamento non disegnato
SISTEMA = "stella"   # "stella" = comandi centralizzati nel quadro (domotica), "tradizionale" = comandi locali
SISTEMI = ("tradizionale", "stella")


def nota(chiave, default, **fmt):
    """Testi personalizzati del progetto (tabella note) oppure il testo di default; {campi} riempiti con fmt."""
    righe = NOTE.get(chiave)
    if righe is None:
        return default
    return [[c.format(**fmt) if isinstance(c, str) else c for c in r] if isinstance(r, list) else r.format(**fmt)
            for r in righe]


def utenze_frutto(fr, cat):
    """[(tipo 'L' luce / 'T' tapparella, [id utenze])] per ogni canale di un frutto di comando ([] se non lo e')."""
    r = cat.get(fr.get("c")) or ("", "", 0, "", 0)
    if r[3] not in ("pulsante_luce", "pulsante_tapp"):
        return []
    kind = "L" if r[3] == "pulsante_luce" else "T"
    nch = max(1, int(r[4] or 1)) if kind == "L" else 1
    u = fr.get("u") or []
    if all(isinstance(x, str) for x in u):
        u = [u]
    u = [list(x) if isinstance(x, (list, tuple)) else [] for x in u][:nch]
    return [(kind, x) for x in u + [[] for _ in range(nch - len(u))]]


def leggi_extra(con):
    """Elementi facoltativi del progetto: tubi aggiunti, strip LED, ribassati, dotazioni per stanza, note, maggiorazioni."""
    global VELETTE, STRIP_FISSE, RIBASSATI
    TUBI_EXTRA.clear()
    for (_, tratto, da, a, cat, cavi, path, lx, L, posa, forza, richiede, dis) in con.execute(
            "SELECT * FROM tubi_extra ORDER BY ord, rowid"):
        TUBI_EXTRA.append(dict(tratto=tratto, da=da, a=a, cat=cat or "S", cavi=json.loads(cavi or "[]"),
                               path=[tuple(q) for q in json.loads(path or "[]")], L_extra=lx or 0.0, L=L, posa=posa or "",
                               forza=forza, richiede=richiede, disegno=json.loads(dis) if dis else None))
    VELETTE, STRIP_FISSE = [], []
    for _, nome, loc, metri, inj in con.execute("SELECT * FROM led_strip ORDER BY ord, rowid"):
        if metri is None:
            VELETTE.append((nome or loc, loc))
        else:
            STRIP_FISSE.append((nome, metri, inj))
    RIBASSATI = [(r[1], tuple(r[2:6])) for r in con.execute("SELECT * FROM ribassati ORDER BY ord, rowid")]
    DOTAZ.clear()
    for _, loc, fascia, pr, pp, lu, tv in con.execute("SELECT * FROM dotazioni ORDER BY ord, rowid"):
        DOTAZ[loc] = (fascia, pr or 0, pp or 0, lu or 0, tv or 0)
    NOTE.clear()
    for k, _, t in con.execute("SELECT * FROM note ORDER BY chiave, ord, rowid"):
        NOTE.setdefault(k, []).append(json.loads(t))
    MAGG.clear()
    MAGG.update((r[0], (r[1] or 0.0, r[2] or "")) for r in con.execute("SELECT * FROM maggiorazioni"))


def db_progetto():
    global VELETTE, STRIP_FISSE, RIBASSATI, SISTEMA
    con = sqlite3.connect(DB_PROG)
    con.execute("CREATE TABLE IF NOT EXISTS meta(chiave TEXT PRIMARY KEY, valore TEXT)")
    META.update(con.execute("SELECT chiave, valore FROM meta"))
    imposta_piani(META.get("piani"))
    modello = META.setdefault("modello", "progetto")
    nuovo = META.get("inizializzato") != "1"
    # progetti creati prima della scelta del sistema: erano tutti a stella (comandi nel quadro)
    SISTEMA = META.get("sistema") if META.get("sistema") in SISTEMI else ("tradizionale" if nuovo else "stella")
    META["sistema"] = SISTEMA
    con.executescript(TABELLE_EXTRA)
    con.executescript("""
    CREATE TABLE IF NOT EXISTS scatole(id TEXT PRIMARY KEY, x REAL, y REAL, tipo TEXT, descrizione TEXT, modello TEXT);
    CREATE TABLE IF NOT EXISTS dorsali(ord INTEGER, da TEXT, a TEXT, mid TEXT);
    CREATE TABLE IF NOT EXISTS punti(id TEXT PRIMARY KEY, ord INTEGER, locale TEXT, tipo TEXT, x REAL, y REAL, z REAL,
        box TEXT, circuito TEXT, descrizione TEXT, extra TEXT, contenitore TEXT, frutti TEXT);
    CREATE TABLE IF NOT EXISTS cat_contenitori(codice TEXT PRIMARY KEY, nome TEXT, moduli INTEGER, prezzo REAL,
        prezzo_placca REAL, gruppo TEXT);
    CREATE TABLE IF NOT EXISTS cat_frutti(codice TEXT PRIMARY KEY, nome TEXT, moduli INTEGER, ruolo TEXT, canali INTEGER,
        prezzo REAL, rif TEXT);
    CREATE TABLE IF NOT EXISTS circuiti(id TEXT PRIMARY KEY, descrizione TEXT, In_A REAL, tipo TEXT, sez_d TEXT,
        sez_r TEXT, Ib REAL);
    CREATE TABLE IF NOT EXISTS locali(nome TEXT PRIMARY KEY, x0 REAL, y0 REAL, x1 REAL, y1 REAL);
    CREATE TABLE IF NOT EXISTS percorsi(id TEXT PRIMARY KEY, mid TEXT);
    """)
    con.executemany("INSERT OR IGNORE INTO cat_contenitori VALUES (?,?,?,?,?,?)", CAT_CONT)
    con.executemany("INSERT OR IGNORE INTO cat_frutti VALUES (?,?,?,?,?,?,?)", CAT_FRUTTI)
    con.execute("CREATE TABLE IF NOT EXISTS standard(chiave TEXT PRIMARY KEY, valore TEXT)")
    con.executemany("INSERT OR IGNORE INTO standard VALUES (?,?)", [(k, json.dumps(v)) for k, v in STD_DEF.items()])
    leggi_standard({k: json.loads(v) for k, v in con.execute("SELECT chiave, valore FROM standard")})
    CIRCUITI.clear()
    for cid, desc, In, tipo, sd, sr, Ib in con.execute("SELECT * FROM circuiti ORDER BY id"):
        CIRCUITI[cid] = leggi_circuito(cid, desc, In, tipo, sd, sr, Ib)
    CIRCUITI_STD.clear()
    CIRCUITI_STD.update(CIRCUITI)
    leggi_trifase()
    LOCALI.clear()
    LOCALI.update((r[0], tuple(r[1:])) for r in con.execute("SELECT * FROM locali ORDER BY rowid"))
    POLIGONI.clear()   # stanze non rettangolari (dall'app); valgono solo se combaciano col rettangolo della stanza
    if con.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='locali_poligoni'").fetchone():
        for nome, js in con.execute("SELECT nome, punti FROM locali_poligoni"):
            pt = json.loads(js or "[]")
            if poligono_valido(pt, LOCALI.get(nome)):
                POLIGONI[nome] = pt
    PERCORSI.clear()
    for pid, mid in con.execute("SELECT id, mid FROM percorsi"):
        v = [tuple(q) for q in json.loads(mid or "[]")]
        if v:
            PERCORSI[pid] = v
    if nuovo and not con.execute("SELECT COUNT(*) FROM scatole").fetchone()[0]:
        w, h = Image.open(PLAN).size if PLAN else (1200, 900)
        con.executemany("INSERT INTO scatole VALUES (?,?,?,?,?,?)", [
            ("QPT", round(w / 2), round(h / 2), "Q", "Quadro elettrico (trascinalo nella posizione reale)", ""),
            ("CM", round(w / 2) + 40, round(h / 2) + 40, "CM", "Centralino multimediale (trascinalo)", "")])
    con.execute("INSERT OR REPLACE INTO meta VALUES ('modello', ?)", (modello,))
    con.execute("INSERT OR REPLACE INTO meta VALUES ('inizializzato', '1')")
    con.execute("INSERT OR REPLACE INTO meta VALUES ('sistema', ?)", (SISTEMA,))
    META["inizializzato"] = "1"
    leggi_extra(con)
    con.commit()
    cat = {r[0]: r for r in con.execute("SELECT * FROM cat_frutti")}
    cont = {r[0]: r for r in con.execute("SELECT * FROM cat_contenitori")}
    box = OrderedDict((r[0], (r[1], r[2], r[3], r[4], r[5])) for r in con.execute("SELECT * FROM scatole ORDER BY rowid"))
    dors = [(a, b, [tuple(q) for q in json.loads(mid or "[]")]) for _, a, b, mid in
            con.execute("SELECT * FROM dorsali ORDER BY ord, rowid")]
    pts, info = [], {}
    for (pid, _, loc, t, x, y, z, bx, circ, desc, ex, cn, fr) in con.execute("SELECT * FROM punti ORDER BY ord, rowid"):
        fr = json.loads(fr or "[]")
        ex = extra_da_frutti(t, _tup(json.loads(ex) if ex else None), fr, cat)
        pts.append((pid, loc, t, x, y, z, bx, circ, desc, ex))
        info[pid] = (cn or "-", fr)
    # la pulsantiera senza circuito prende quello della prima utenza che comanda (stesso RCBO della luce)
    cdi = {p[0]: p[7] for p in pts}
    for i, p in enumerate(pts):
        if p[2] == "PU" and p[7] not in CIRCUITI:
            ut = [u for fr in info[p[0]][1] for _, us in utenze_frutto(fr, cat) for u in us]
            c = next((cdi[u] for u in ut if cdi.get(u) in CIRCUITI), None)
            if c:
                pts[i] = p[:7] + (c,) + p[8:]
    for p in pts:
        if p[2] in SEGNALI:
            continue
        if p[7] in ("-", "", None):
            SENZA_CIRC.append((p[0], "nessun circuito assegnato"))
            continue
        if p[7] not in CIRCUITI:
            # i circuiti li crea l'utente (⚙ Standard o proposta automatica): nessun default nascosto
            SENZA_CIRC.append((p[0], f"il circuito {p[7]} non esiste"))
    if SENZA_CIRC:
        fuori = {pid for pid, _ in SENZA_CIRC}
        pts = [p for p in pts if p[0] not in fuori]
    # scatole mancanti (eliminate nell'editor): dorsali e punti collegati non sono calcolabili
    for a, b, _ in list(dors):
        if a not in box or b not in box:
            AVVISI_STD.append(f"dorsale {a}->{b} ignorata: la scatola {a if a not in box else b} non esiste")
    dors = [d for d in dors if d[0] in box and d[1] in box]
    for p in pts:
        if p[6] not in box:
            SENZA_CIRC.append((p[0], f"la scatola {p[6] or '(nessuna)'} non esiste"))
    ids = {p[0] for p in pts if p[6] in box}
    out = []
    for p in pts:
        if p[6] not in box:
            continue
        ex = p[9]
        if p[2] == "P" and isinstance(ex, tuple) and len(ex) > 1 and isinstance(ex[1], tuple) \
                and ex[1][0] != "drop" and (len(ex[1]) < 2 or ex[1][1] not in ids):
            AVVISI_STD.append(f"{p[0]}: il punto di entra-esci {ex[1][1] if len(ex[1]) > 1 else '?'} non esiste, "
                              f"calcolato come calata dalla scatola {p[6]}")
            p = p[:9] + ((ex[0], ("drop",)),)
        out.append(p)
    # entra-esci ad anello (A da B e B da A): nessun punto avrebbe un'alimentazione, il primo diventa calata
    da = {p[0]: p[9][1][1] for p in out if p[2] == "P" and isinstance(p[9], tuple) and len(p[9]) > 1
          and isinstance(p[9][1], tuple) and p[9][1][0] != "drop" and len(p[9][1]) > 1}
    rotti = set()
    for pid in list(da):
        visti, c = [], pid
        while c in da and c not in visti:
            visti.append(c)
            c = da[c]
        if c in visti and not rotti.intersection(visti[visti.index(c):]):
            rotti.add(c)
            del da[c]
            AVVISI_STD.append(f"{c}: entra-esci ad anello ({' → '.join(visti[visti.index(c):] + [c])}), "
                              "calcolato come calata dalla scatola")
    pts = [p[:9] + ((p[9][0], ("drop",)),) if p[0] in rotti else p for p in out]
    con.commit()
    con.close()
    return box, dors, pts, info, cat, cont


BOX_DB, DORSALI, PUNTI, CONTENUTO, CAT_F, CAT_C = db_progetto()
BOX = OrderedDict((k, v[:4]) for k, v in BOX_DB.items())
TITOLO = META.get("nome") or "Progetto impianto elettrico"

# ---------------------------------------------------------------------------
def m(px):
    return px / S

def manhattan(a, b):
    return man(a, b)      # tra piani diversi: fino alla salita dei tubi, più il dislivello

def polyline_len(pts):
    return sum(manhattan(pts[i], pts[i + 1]) for i in range(len(pts) - 1))

def scegli_tubo(cavi, minimo=None, nmin=1):
    minimo = D_MIN if minimo is None else minimo
    sd2 = sum(CAVI[c] ** 2 for c in cavi)
    if sd2 == 0:
        return minimo, nmin, 0
    if len(cavi) == 1 and nmin == 1:      # un cavo solo non si divide su più tubi
        for d, di in CORR.items():
            if d >= minimo and di >= K_TUBO * CAVI[cavi[0]]:
                return d, 1, round(sd2 / (di ** 2) * 100)
    for n in range(nmin, 8):
        D = math.sqrt(sd2 / n / 0.75)
        for d, di in CORR.items():
            if d < minimo or d > D_MAX:
                continue
            if di >= K_TUBO * D and (not es() or (spagna.tubo_ok(cavi, CAVI, d, di) if n == 1 else n * di ** 2 >= 3 * sd2)):
                return d, n, round(sd2 / n / (di ** 2) * 100)
    return 50, 8, 100

P = {p[0]: p for p in PUNTI}
TAPP_LOC = defaultdict(lambda: defaultdict(int))
for _p in PUNTI:
    if _p[2] == "T":
        TAPP_LOC[_p[1]][_p[7]] += 1

def circ_tapp(loc, default=None):
    """Circuito dei motori tapparella della stanza: i pulsanti tapparella devono stare sullo stesso RCBO del Dual Cover."""
    c = TAPP_LOC.get(loc)
    if c:
        return max(c, key=c.get)
    return default
BOXP = {k: (v[0], v[1]) for k, v in BOX.items()}

def categoria(p):
    t = p[2]
    if t in SEGNALI:
        return "S"
    if t == "IND":
        return "E6"
    if t in ("P", "PD", "AC", "CAL"):
        return "E25"
    return "E15"

def sez_base(t):
    if t == "IND":
        return STD["sez_ind"]
    if t in ("P", "PD", "AC", "CAL"):
        return STD["sez_prese"]
    return STD["sez_luci"]

def sez_max(*s):
    return max(s, key=sezf)

def sez_der(circ, t):
    """Sezione della calata del punto: minimo per tipo di punto, alzata alla derivazione del circuito."""
    return sez_max(sez_base(t), CIRCUITI[circ][4]) if circ in CIRCUITI else sez_base(t)

def sez_dor(circ, t):
    """Sezione in dorsale di un conduttore attivo dedicato al punto (ritorno luce, salita/discesa)."""
    return sez_max(sez_der(circ, t), CIRCUITI[circ][3]) if circ in CIRCUITI else sez_base(t)

def cavi_punto(p):
    pid, loc, t, x, y, z, box, circ, desc, ex = p
    cd = cond_punto(p)
    if cd:
        return [f"FS17 {s}" for _, _, s in cd]
    if t == "MM":
        return ["UTP Cat6"] * ex[0] + ["Coax SAT"] * ex[1]
    if t in ("CAM", "AP", "LAN"):
        return ["UTP Cat6"]
    if t == "VCI":
        return ["Bus videocitofono 2x1,5 twist."]
    if t == "CAMP":
        return ["Allarme 2x0,22+2x0,75 sch."]
    if t in ("ALC", "PIR", "TAS", "SIR"):
        return ["Allarme 2x0,22+2x0,75 sch."]
    if t == "TZ":
        return ["Bus Airzone 2x0,22+2x0,5 sch."]
    if t == "SPK":
        return ["Cavo casse 2x1,5"]
    if t == "PRJ":
        return ["HDMI (con connettore)", "UTP Cat6"]
    return []

# Conduttori per la tiratura: (circuito, ruolo, sezione). Colori CEI-UNEL 00722: blu = solo neutro,
# giallo-verde = solo PE; fasi e ritorni marrone/nero/grigio (convenzione di progetto sotto).
COLORE_RUOLO = {"L1": "marrone", "L2": "nero", "L3": "grigio", "F": "marrone", "FT": "marrone", "N": "blu", "PE": "giallo-verde", "RL": "nero", "SU": "nero",
                "GIU": "grigio", "RP": "grigio", "RD": "grigio"}
RUOLO_TXT = {"L1": "fase L1", "L2": "fase L2", "L3": "fase L3", "F": "fase", "FT": "fase circuito tapparelle", "N": "neutro", "PE": "protezione PE",
             "RL": "ritorno luce/carico (uscita Shelly)", "SU": "salita motore", "GIU": "discesa motore",
             "RP": "ritorno pulsante/sensore (ingresso Shelly)", "RD": "commutazione deviatori/invertitori"}
RUOLO_TXT_TRAD = dict(RUOLO_TXT, RL="ritorno lampada (dal comando)", RP="ritorno pulsante (al relè/centralina)",
                      SU="salita motore (dal comando)", GIU="discesa motore (dal comando)")
if SISTEMA == "tradizionale":
    RUOLO_TXT = RUOLO_TXT_TRAD

def neutro_comandi():
    """True se nelle scatole dei comandi arriva anche il neutro (standard «neutro_comandi»)."""
    v = STD.get("neutro_comandi", "auto")
    return v == "si" or (v == "auto" and SISTEMA != "tradizionale")


PUNTI_TRI = ("PD", "AC", "IND", "CAL", "AUX")   # utenze che possono avere una linea trifase

def cond_punto(p):
    """Conduttori della calata del punto (solo energia); cavi_punto ne deriva i cavi FS17."""
    cd = cond_mono(p)
    if cd and p[7] in CIRC_TRI and p[2] in PUNTI_TRI:
        cd = [y for x in cd for y in ([(x[0], f, x[2]) for f in ("L1", "L2", "L3")] if x[1] == "F" else [x])]
    return cd


def cond_mono(p):
    pid, loc, t, x, y, z, box, circ, desc, ex = p
    s, r = sez_der(circ, t), STD["sez_ritorni"]
    if TRAD:
        if t == "PU":
            return cond_pulsantiera(pid)
        if t == "PRS":   # il sensore comanda direttamente la luce: fase, neutro, uscita verso la lampada
            return [(circ, "F", s), (circ, "N", s), (circ, "RL", s)]
        if t == "CAL":
            return [(circ, "F", s), (circ, "N", s), (circ, "PE", s)]
    if t in ("L", "LED", "FAN", "LC"):
        return [(circ, "RL", s), (circ, "N", s), (circ, "PE", s)]
    if t in ("EM", "AUX"):
        return [(circ, "F", s), (circ, "N", s), (circ, "PE", s)]
    if t == "PRS":
        return [(circ, "F", s), (circ, "N", s), (circ, "RP", r)]
    if t == "TIR":
        return [(circ, "F", s), (circ, "RP", r)]
    if t == "T":
        return [(circ, "SU", s), (circ, "GIU", s), (circ, "N", s), (circ, "PE", s)]
    if t == "PU":
        nl, nt = ex
        out = [(circ, "RP", r)] * (nl + 2 * nt) + [(circ, "F", s)] + ([(circ, "N", s)] if neutro_comandi() else [])
        if nt and circ != circ_tapp(loc, circ):
            out.append((circ_tapp(loc, circ), "FT", sez_der(circ_tapp(loc, circ), "T")))   # fase del circuito tapparelle
        return out
    if t in ("P", "PD", "AC", "IND"):
        return [(circ, "F", s), (circ, "N", s), (circ, "PE", s)]
    if t == "CAL":
        return [(circ, "F", s), (circ, "N", s), (circ, "PE", s), (circ, "RP", r), (circ, "RP", r)]
    return None

def circuiti_punto(p):
    t, circ, ex = p[2], p[7], p[9]
    if TRAD and t == "PU":
        return {c["circ"] for c in CANALI_PU.get(p[0], [])} or {circ}
    if circ == "-":
        return set()
    s = {circ}
    if t == "PU" and ex[1]:
        s.add(circ_tapp(p[1], circ))
    return s

PARENT, SEGPATH = {}, {}
for a, b, mid in DORSALI:
    SEGPATH[(a, b)] = [BOXP[a]] + mid + [BOXP[b]]
    if b not in ("QPT", "CM"):
        PARENT[b] = a

def catena(box):
    ch, visti = [], set()
    while box in PARENT and box not in visti:   # protezione da dorsali ad anello
        visti.add(box)
        ch.append((PARENT[box], box))
        box = PARENT[box]
    return list(reversed(ch))

def percorso_box(a, b):
    """Tratti di dorsale da attraversare per andare dalla scatola a alla scatola b (via l'antenato comune)."""
    ca, cb = catena(a), catena(b)
    i = 0
    while i < min(len(ca), len(cb)) and ca[i] == cb[i]:
        i += 1
    return ca[i:] + cb[i:]

# ---------------------------------------------------------------------------
# Impianto TRADIZIONALE. Ogni frutto di comando di una pulsantiera (ruolo pulsante_luce / pulsante_tapp) dice nel
# campo "u" quali punti comanda. Il dispositivo lo sceglie il calcolo da quanti punti comandano la stessa utenza:
# 1 interruttore, 2 deviatori, 3 o piu' pulsanti + relè passo-passo (o deviatori + invertitori, meta
# «comandi_multipli»). Tapparella: commutatore interbloccato; da piu' punti o piu' motori insieme: centralina.
TRAD = SISTEMA == "tradizionale"
CARICHI_LUCE = ("L", "LED", "FAN", "LC")
DISP = {  # dispositivo: (codice catalogo, conduttori dal comando alla scatola dell'utenza, prende la fase)
    "INT": ("INT1", ("RL",), True), "DEV_L": ("DEV1", ("RD", "RD"), True), "DEV_C": ("DEV1", ("RD", "RD", "RL"), False),
    "INV": ("INV1", ("RD",) * 4, False), "PLS": ("PLS1", ("RP",), True),
    "CMT": ("CMT1", ("SU", "GIU"), True), "PLS_T": ("PLS1T", ("RP", "RP"), True),
}
DISP_TXT = {"INT": "interruttore", "DEV_L": "deviatore (lato linea)", "DEV_C": "deviatore (lato lampada)",
            "INV": "invertitore", "PLS": "pulsante (relè passo-passo)", "CMT": "commutatore tapparella",
            "PLS_T": "pulsante su/giu' (centralina)"}


def comandi_tradizionali():
    """Canali di comando e gruppi di utenze comandate insieme. Ritorna (canali, gruppi, canali per pulsantiera)."""
    canali = []
    for p in PUNTI:
        if p[2] != "PU":
            continue
        for i, fr in enumerate(CONTENUTO.get(p[0], ("-", []))[1]):
            for ch, (kind, ut) in enumerate(utenze_frutto(fr, CAT_F)):
                ok = [u for u in dict.fromkeys(ut) if u in P and (P[u][2] in CARICHI_LUCE if kind == "L" else P[u][2] == "T")]
                canali.append(dict(pu=p[0], i=i, ch=ch, kind=kind, ut=ok, g=None, circ=p[7], conflitto=False))
    # utenze comandate insieme (anche attraverso canali diversi) = un gruppo
    padre = {}

    def radice(u):
        while padre.setdefault(u, u) != u:
            u = padre[u]
        return u
    for c in canali:
        for u in c["ut"][1:]:
            padre[radice(u)] = radice(c["ut"][0])
    ordine = {p[0]: i for i, p in enumerate(PUNTI)}
    gruppi = OrderedDict()
    for c in canali:
        if not c["ut"]:
            c["disp"] = "INT" if c["kind"] == "L" else "CMT"
            continue
        k = radice(c["ut"][0])
        g = gruppi.setdefault(k, dict(kind=c["kind"], ut=set(), canali=[], insiemi=set()))
        g["ut"].update(c["ut"])
        g["canali"].append(c)
        g["insiemi"].add(frozenset(c["ut"]))
        c["g"] = g
    multipli = META.get("comandi_multipli", "rele")
    for g in gruppi.values():
        g["ut"] = sorted(g["ut"], key=ordine.get)
        g["circ"], g["hub"] = P[g["ut"][0]][7], P[g["ut"][0]][6]
        g["conflitto"] = len(g["insiemi"]) > 1
        n = len(g["canali"])
        g["rele"] = g["centraline"] = 0
        if g["kind"] == "L":
            if n == 1:
                disp = ["INT"]
            elif n == 2:
                disp = ["DEV_L", "DEV_C"]
            elif multipli == "invertitori":
                disp = ["DEV_L"] + ["INV"] * (n - 2) + ["DEV_C"]
            else:
                disp, g["rele"] = ["PLS"] * n, 1
        elif n == 1 and len(g["ut"]) == 1:
            disp = ["CMT"]
        else:
            disp, g["centraline"] = ["PLS_T"] * n, len(g["ut"])
        for c, d in zip(g["canali"], disp):
            c["disp"], c["circ"] = d, g["circ"]
    per_pu = defaultdict(list)
    for c in canali:
        per_pu[c["pu"]].append(c)
    return canali, list(gruppi.values()), per_pu


def cond_pulsantiera(pid):
    """Conduttori della calata di una pulsantiera tradizionale: una fase per circuito + quelli di ogni dispositivo."""
    chs = CANALI_PU.get(pid, [])
    out = [(c, "F", sez_der(c, "L")) for c in dict.fromkeys(ch["circ"] for ch in chs if DISP[ch["disp"]][2])]
    if neutro_comandi():   # scatola pronta per comandi smart (es. Shelly dietro al frutto) o modifiche future
        out += [(c, "N", sez_der(c, "L")) for c in dict.fromkeys(ch["circ"] for ch in chs)]
    for ch in chs:
        for r in DISP[ch["disp"]][1]:
            out.append((ch["circ"], r, STD["sez_ritorni"] if r == "RP" else sez_der(ch["circ"], "T" if r in ("SU", "GIU") else "L")))
    return out


def tratti_comandi():
    """Conduttori che corrono in dorsale tra scatole diverse: dal comando alla scatola dell'utenza (hub) e
    dall'hub alle altre scatole delle utenze dello stesso gruppo. [(tratto dorsale, circuito, ruolo, sezione, punto)]"""
    out = []
    for g in GRUPPI:
        c0 = g["circ"]
        for ch in g["canali"]:
            pb = P[ch["pu"]][6]
            if pb == g["hub"]:
                continue
            for seg in percorso_box(pb, g["hub"]):
                for r in DISP[ch["disp"]][1]:
                    s = STD["sez_ritorni"] if r == "RP" else sez_dor(c0, "T" if r in ("SU", "GIU") else "L")
                    out.append((seg, c0, r, s, ch["pu"]))
        if g["kind"] == "L":
            altre = OrderedDict((P[u][6], u) for u in g["ut"] if P[u][6] != g["hub"])
            for bx, u in altre.items():
                for seg in percorso_box(g["hub"], bx):
                    out.append((seg, c0, "RL", sez_dor(c0, P[u][2]), u))
        else:
            for u in g["ut"]:
                if P[u][6] != g["hub"]:
                    for seg in percorso_box(g["hub"], P[u][6]):
                        out += [(seg, c0, r, sez_dor(c0, "T"), u) for r in ("SU", "GIU")]
    return out


CANALI, GRUPPI, CANALI_PU = comandi_tradizionali() if TRAD else ([], [], {})

# Impianto DOMOTICO: tutti i comandi sono pulsanti verso il quadro, quindi il frutto generico diventa un pulsante.
FRUTTO_STELLA = {"CMD_L": "PLS_L", "CMD_T": "PLS_T"}
if not TRAD:
    CONTENUTO = {k: (cn, [dict(f, c=FRUTTO_STELLA.get(f["c"], f["c"])) for f in frs]) for k, (cn, frs) in CONTENUTO.items()}


def comandi_stella():
    """Impianto domotico: uscita e ingresso dei moduli nel quadro per ogni luce, tapparella e pulsante.
    Un modulo comanda solo utenze del proprio circuito; le utenze dello stesso comando stanno, se possibile, sullo
    stesso modulo. Ritorna (uscite {punto: (sigla modulo, uscita)}, canali di comando con l'ingresso scelto)."""
    canali = []
    for p in PUNTI:
        if p[2] != "PU":
            continue
        for i, fr in enumerate(CONTENUTO.get(p[0], ("-", []))[1]):
            for kind, ut in utenze_frutto(fr, CAT_F):
                ok = [u for u in dict.fromkeys(ut) if u in P and P[u][9] != "par"
                      and (P[u][2] in CARICHI_LUCE if kind == "L" else P[u][2] == "T")]
                canali.append(dict(pu=p[0], i=i, kind=kind, ut=ok, circ=p[7], ingresso=None))
    uscite = {}
    for kind, posti, nome in (("L", 4, "Pro 4PM"), ("T", 2, "Dual Cover")):
        per_circ = defaultdict(list)
        for p in PUNTI:
            if (p[2] in CARICHI_LUCE if kind == "L" else p[2] == "T") and p[9] != "par" and p[7] in CIRCUITI:
                per_circ[p[7]].append(p[0])
        for c, ids in per_circ.items():
            gruppi, visti = [], set()
            for ch in canali:
                g = [u for u in ch["ut"] if u in ids and u not in visti] if ch["kind"] == kind else []
                if g:
                    gruppi.append(g)
                    visti.update(g)
            gruppi += [[u] for u in ids if u not in visti]
            gruppi.sort(key=len, reverse=True)
            n = 0
            while gruppi:
                liberi = posti - n % posti
                g = next((g for g in gruppi if len(g) <= liberi), gruppi[0])   # il gruppo più grande che sta nel modulo
                gruppi.remove(g)
                for u in g:
                    uscite[u] = (f"{nome} {c}-{n // posti + 1}", n % posti + 1)
                    n += 1
    # ingresso: quello di una delle utenze comandate, sul circuito che dà la fase al pulsante; stesso gruppo = in parallelo
    presi = {}
    for ch in canali:
        k = (ch["kind"], ch["circ"], frozenset(ch["ut"]))
        mie = [uscite[u] for u in ch["ut"] if u in uscite and P[u][7] == ch["circ"]]
        ch["ingresso"] = next((x for x in mie if presi.get(x) == k), None) or next((x for x in mie if x not in presi), None)
        if ch["ingresso"]:
            presi.setdefault(ch["ingresso"], k)
        ch["mie"] = mie
    return uscite, canali


def righe_comandi_stella():
    """Foglio «Comandi» dell'impianto domotico: una riga per utenza, dal motore o dalla lampada fino al pulsante."""
    uscite, canali = comandi_stella()
    solo = lambda ch: not any(o is not ch and set(o["ut"]) & set(ch["ut"]) and set(o["ut"]) != set(ch["ut"]) for o in canali)

    def strada(pid):
        b = P[pid][6]
        return " → ".join([pid] + [x[1] for x in reversed(catena(b))] + ["QPT"])

    def morsetti(x, kind):
        return f"S{x[1]}" if kind == "L" else f"S{2 * x[1] - 1} e S{2 * x[1]}"
    rows = []
    for p in PUNTI:
        t = p[2] == "T"
        if not (t or p[2] in CARICHI_LUCE) or p[9] == "par" or p[0] not in uscite:
            continue
        mod, u = uscite[p[0]]
        fili = (f"salita (nero) a O{u} ▲, discesa (grigio) a O{u} ▼, comune del motore (blu) al neutro di {p[7]}, terra al PE"
                if t else f"ritorno (nero) a O{u}, neutro (blu) al neutro di {p[7]}, terra al PE")
        com, note = [], []
        for ch in canali:
            if p[0] not in ch["ut"]:
                continue
            x, tasto = ch["ingresso"], f"{ch['pu']} tasto {ch['i'] + 1}"
            fase = f"comune del pulsante alla fase di {ch['circ']}"
            if not x:
                com.append(f"{tasto}: {fase}")
                note.append(f"{ch['pu']} è su {ch['circ']} ma comanda solo utenze di altri circuiti: spostalo su {p[7]}"
                            if not ch["mie"] else f"{tasto}: serve un ingresso in più (Shelly i4)")
                continue
            com.append(f"{tasto}: {'su e giù a ' if ch['kind'] == 'T' else 'filo a '}{morsetti(x, ch['kind'])} di {x[0]}, {fase}")
            if x != (mod, u):
                if x[0] == mod and t and solo(ch):
                    note.append(f"stesso pulsante per più motori: ponte S1-S3 e S2-S4 su {mod}, mai i motori in parallelo")
                else:
                    note.append(f"{tasto} arriva a {x[0]}: per comandare anche {p[0]} crea un'azione nell'app Shelly")
        rows.append([p[0], "tapparella" if t else "luce", p[7], strada(p[0]), "; ".join(com) or "solo app o scenari",
                     f"{mod}, uscita O{u}: {fili}", "; ".join(note)])
    return rows + [["(nessuna)", "luce" if ch["kind"] == "L" else "tapparella", ch["circ"], strada(ch["pu"]),
                    f"{ch['pu']} tasto {ch['i'] + 1}", "pulsante", "pulsante da collegare sul disegno"] for ch in canali if not ch["ut"]]

def a_pavimento():
    """True se tutti i tubi corrono a pavimento sotto il massetto (niente controsoffitto)."""
    return STD.get("posa") == "pavimento"

def z_box(box):
    """Quota (m) da cui i tubi escono dalla scatola / dal quadro."""
    quadro = box in ("QPT", "CM") or (BOX.get(box) or (0, 0, ""))[2] in ("Q", "CM")
    if a_pavimento():
        return Z_QPT_BOT if quadro else STD["z_der_pav"]
    return Z_QPT_TOP if quadro else Z_CS

def testo_salita(seg):
    """«, con salita da Piano terra a Primo piano» per le dorsali che cambiano piano."""
    a, b = BOXP[seg[0]][0], BOXP[seg[1]][0]
    return "" if piano_di(a) == piano_di(b) else f", con salita da {nome_piano(a)} a {nome_piano(b)}"

def seg_len(seg):
    L = polyline_len(SEGPATH[seg])
    if a_pavimento():
        # scende dalla scatola (o dal quadro) al pavimento, corre sotto il massetto, risale alla scatola successiva
        if seg[0] == "MONT":
            return L + PIANO_GARAGE_EXTRA + z_box(seg[1])
        return L + z_box(seg[0]) + z_box(seg[1])
    if seg[0] in ("QPT", "CM"):
        L += Z_CS - Z_QPT_TOP
    if seg[0] == "MONT":
        L += Z_CS - Z_QPT_TOP + PIANO_GARAGE_EXTRA
    return L

# ---------------------------------------------------------------------------
def maxc(iz, In, kt=1.0):
    n = 1
    for k in range(1, 21):
        if iz * kgr(k) * kt >= In:
            n = k
    return n

def link_tubo(p):
    """Tubo di collegamento del punto (calata dal box o entra-esci dal punto precedente)."""
    pid, loc, t, x, y, z, box, circ, desc, ex = p
    cat = categoria(p)
    cv = cavi_punto(p)
    link = ex[1] if t == "P" else ("drop",)
    if link[0] != "drop" and (len(link) < 2 or link[1] not in P):
        link = ("drop",)     # origine dell'entra-esci esclusa dal calcolo (senza circuito) o eliminata
    man = PERCORSI.get(pid)
    if link[0] == "drop":
        orig = BOXP[box]
        zb = z_box(box)
        pav = a_pavimento()
        if pav:
            vert = zb + z      # scende dalla scatola al pavimento e risale a parete fino al punto
            posa = "a pavimento sotto massetto (corrugato PESANTE) + risalita a parete"
        else:
            vert = abs(zb - z)
            posa = "a parete nel RIP" if box == "QPT" else ("controsoffitto/veletta + calata a parete")
        if man:
            path = [orig] + man + [(x, y)]
            L = polyline_len(path) + vert
            posa += " (percorso manuale)"
        else:
            modo = STD["percorso_tubi"]
            path = percorso_collegamento(orig, (x, y), LOCALI.get(loc), modo, poli=POLIGONI.get(loc))
            L = (manhattan(orig, (x, y)) if modo == "breve" else polyline_len(path)) + vert
            mg = MAGG.get(pid)
            if mg and mg[1] in ("", STD["posa"]):
                L += mg[0]   # deviazione non disegnata (tabella maggiorazioni), ignorata col percorso manuale
            if modo != "breve" and len(path) > 2:
                posa += " lungo i muri" if modo == "muri" else " passando dal centro stanza"
        return dict(tratto=f"{box}->{pid}", da=box, a=pid, cat=cat, cavi=cv, L=L, posa=posa, path=path, kind="drop",
                    pav=pav)
    kind, prev = link
    q = P[prev]
    posa_pav = ("a pavimento sotto massetto (corrugato PESANTE)" if a_pavimento() else
                "fascia 10 cm pavimento (corrugato PESANTE)")
    if man:
        path = [(q[3], q[4])] + man + [(x, y)]
        if kind == "pav":
            return dict(tratto=f"{prev}->{pid}", da=prev, a=pid, cat=cat, cavi=cv, kind="pav", path=path,
                        L=z + q[5] + polyline_len(path) * 1.1,
                        posa=posa_pav[:-1] + ", percorso manuale)")
        return dict(tratto=f"{prev}->{pid}", da=prev, a=pid, cat=cat, cavi=cv, kind="muro", path=path,
                    L=abs(z - q[5]) + polyline_len(path) + (1.0 if kind == "isola" else 0),
                    posa=("interno mobile isola" if kind == "isola" else "traccia a parete") + " (percorso manuale)")
    if kind == "pav":
        L = z + q[5] + manhattan((q[3], q[4]), (x, y)) * 1.1
        bb = LOCALI.get(loc)
        c1, c2 = (x, q[4]), (q[3], y)
        def dist_bordo(c):
            return min(abs(c[0] - bb[0]), abs(c[0] - bb[2])) + min(abs(c[1] - bb[1]), abs(c[1] - bb[3]))
        corner = min((c1, c2), key=dist_bordo) if bb else c1
        return dict(tratto=f"{prev}->{pid}", da=prev, a=pid, cat=cat, cavi=cv, L=L,
                    posa=posa_pav, kind="pav",
                    path=[(q[3], q[4]), corner, (x, y)])
    if kind == "isola":
        return dict(tratto=f"{prev}->{pid}", da=prev, a=pid, cat=cat, cavi=cv, L=2.5,
                    posa="interno mobile isola (guaina flessibile)", kind="muro", path=[(q[3], q[4]), (x, y)])
    L = abs(z - q[5]) + manhattan((q[3], q[4]), (x, y))
    return dict(tratto=f"{prev}->{pid}", da=prev, a=pid, cat=cat, cavi=cv, L=L, posa="traccia a parete",
                kind="muro", path=[(q[3], q[4]), (x, y)])

def calcola():
    tubi = []
    LINK = {}
    for p in PUNTI:
        pid, loc, t, x, y, z, box, circ, desc, ex = p
        if t == "TVP1":
            tubi.append(dict(tratto=f"{box}->{pid}", da=box, a=pid, cat="S", cavi=[], L=manhattan(BOXP[box], (x, y)) + 3.0,
                             posa=("pavimento" if a_pavimento() else "controsoffitto") + " + vano scala (tubo vuoto)", forza=32, path=[BOXP[box], (x, y)],
                             circs=set(), kind="drop"))
            continue
        tb = link_tubo(p)
        tb["circs"] = circuiti_punto(p)
        cd = cond_punto(p)
        if cd:
            assert len(cd) == len(tb["cavi"]), pid
            tb["cond"] = [c + (pid,) for c in cd]
        if t == "PRJ":
            tb["forza"] = 32
        LINK[pid] = tb
        tubi.append(tb)

    # tubi aggiunti a mano nel progetto (es. LED gradini, interconnessione clima): tabella tubi_extra
    for te in TUBI_EXTRA:
        if te["richiede"] and te["richiede"] not in P:
            continue
        L = te["L"] if te["L"] is not None else polyline_len(te["path"]) + te["L_extra"]
        tb = dict(tratto=te["tratto"], da=te["da"], a=te["a"], cat=te["cat"], cavi=list(te["cavi"]), L=L,
                  posa=te["posa"], path=te["path"], circs=set(), kind="drop")
        if te["forza"]:
            tb["forza"] = te["forza"]
        if te["disegno"]:
            tb["disegno"] = te["disegno"]
        tubi.append(tb)

    # dorsali
    seg_cavi = defaultdict(lambda: defaultdict(list))
    seg_circ = defaultdict(lambda: defaultdict(set))
    seg_cond = defaultdict(lambda: defaultdict(list))
    for p in PUNTI:
        pid, loc, t, x, y, z, box, circ, desc, ex = p
        if t == "P" and ex[1][0] != "drop":
            continue
        cat = categoria(p)
        rs = STD["sez_ritorni"]
        for seg in catena(box):
            sc = seg_circ[seg][cat]
            if cat == "E15" and TRAD:
                # comandi locali: in dorsale solo fase e neutro dei circuiti (i ritorni restano in scatola)
                if t == "PU":
                    for c in dict.fromkeys(ch["circ"] for ch in CANALI_PU.get(pid, []) if DISP[ch["disp"]][2]):
                        sc.add((c, "L"))
                elif t == "TIR":
                    sc.add((circ, "L"))
                else:
                    sc.add((circ, "L")); sc.add((circ, "N"))
            elif cat == "E15":
                cd = seg_cond[seg][cat]
                if t in ("L", "LED", "FAN", "LC"):
                    if ex != "par":
                        s = sez_dor(circ, t)
                        seg_cavi[seg][cat].append(f"FS17 {s}")
                        cd.append((circ, "RL", s, pid))
                    sc.add((circ, "N"))
                elif t == "T":
                    s = sez_dor(circ, t)
                    seg_cavi[seg][cat] += [f"FS17 {s}"] * 2
                    cd += [(circ, "SU", s, pid), (circ, "GIU", s, pid)]
                    sc.add((circ, "N"))
                elif t == "PU":
                    nl, nt = ex
                    seg_cavi[seg][cat] += [f"FS17 {rs}"] * (nl + 2 * nt)
                    cd += [(circ, "RP", rs, pid)] * (nl + 2 * nt)
                    sc.add((circ, "L")); sc.add((circ, "N"))
                    if nt and circ_tapp(loc, circ) != circ:
                        sc.add((circ_tapp(loc, circ), "L"))
                elif t in ("EM", "AUX"):
                    sc.add((circ, "L")); sc.add((circ, "N"))
                elif t == "PRS":
                    seg_cavi[seg][cat].append(f"FS17 {rs}")
                    cd.append((circ, "RP", rs, pid))
                    sc.add((circ, "L")); sc.add((circ, "N"))
                elif t == "TIR":
                    seg_cavi[seg][cat].append(f"FS17 {rs}")
                    cd.append((circ, "RP", rs, pid))
                    sc.add((circ, "L"))
            elif cat in ("E25", "E6"):
                if t == "CAL" and not TRAD:
                    seg_cavi[seg][cat] += [f"FS17 {rs}"] * 2
                    seg_cond[seg][cat] += [(circ, "RP", rs, pid)] * 2
                sc.add((circ, "L")); sc.add((circ, "N"))
            else:
                seg_cavi[seg][cat] += cavi_punto(p)
    seg_extra = defaultdict(lambda: defaultdict(set))   # circuiti con soli ritorni/commutazioni nel tratto
    for seg, c, r, sz, pid in (tratti_comandi() if TRAD else []):
        seg_cavi[seg]["E15"].append(f"FS17 {sz}")
        seg_cond[seg]["E15"].append((c, r, sz, pid))
        seg_extra[seg]["E15"].add(c)
    # tratti con soli fase/neutro (nessun cavo dedicato a un punto) compresi
    for seg in list(seg_cavi) + [sg for sg in seg_circ if sg not in seg_cavi]:
        for cat in ("E15", "E25", "E6", "S"):
            cv = list(seg_cavi[seg].get(cat, []))
            cond = list(seg_cond[seg].get(cat, []))
            roles = seg_circ[seg].get(cat, set())
            circs_fn = {c for c, r in roles}
            circs = circs_fn | seg_extra[seg].get(cat, set())
            sezmax = None
            for c, r in sorted(roles):
                # F e N in dorsale almeno come i conduttori attivi del circuito nel tubo (N = F, CEI 64-8 524.2)
                sez = sez_max(CIRCUITI[c][3], *[x[2] for x in cond if x[0] == c and x[1] != "RP"])
                for ruolo in (("L1", "L2", "L3") if c in CIRC_TRI else ("F",)) if r == "L" else ("N",):
                    cv.append(f"FS17 {sez}")
                    cond.append((c, ruolo, sez, ""))
                if sezmax is None or sezf(sez) > sezf(sezmax):
                    sezmax = sez
            for x in cond:
                if x[1] != "RP" and (sezmax is None or sezf(x[2]) > sezf(sezmax)):
                    sezmax = x[2]
            if circs_fn:
                # PE comune ai circuiti del tubo, sezione = fase piu' grande (CEI 64-8 543.1)
                cv.append(f"FS17 {sezmax}")
                cond.append(("PE", "PE", sezmax, ""))
            if not cv:
                continue
            nmin = 1
            if circs:
                # limite per circuito (sua sezione attiva e sua In), come nella verifica di portata piu' sotto
                kt = k_temp(a_pavimento())
                lim = {}
                for c in circs:
                    ss = [x[2] for x in cond if x[0] == c and x[1] not in ("RP", "PE")] or [CIRCUITI[c][3]]
                    lim[c] = maxc(portata(c, min(ss, key=sezf)), CIRCUITI[c][1], kt)
                # circuiti che non possono stare con nessun altro (es. 32 A su 6 mm² a 35 °C): tubo dedicato
                soli = {c for c in circs if lim[c] == 1} if len(circs) > 1 else set()
                resto = circs - soli
                nmin = len(soli) + (math.ceil(len(resto) / min(lim[c] for c in resto)) if resto else 0)
            tb = dict(tratto=f"{seg[0]}->{seg[1]}", da=seg[0], a=seg[1], cat=cat, cavi=cv, L=seg_len(seg),
                      posa=("dorsale a pavimento sotto massetto (corrugato PESANTE)" if a_pavimento()
                            else "dorsale in controsoffitto/veletta") + testo_salita(seg), path=SEGPATH[seg], dorsale=True, pav=a_pavimento(),
                      circs=circs, nmin=nmin, sez_pe=sezmax if circs_fn else None)
            if circs and soli:
                tb["soli"] = soli
                tb["posa"] += " - " + ", ".join(sorted(soli)) + " in tubo dedicato"
            if cat != "S":
                assert len(cond) == len(cv), seg
                tb["cond"] = cond
            tubi.append(tb)

    if ("MONT", "QPT") in SEGPATH:
        tubi.append(dict(tratto="MONT->QPT", da="MONT", a="QPT", cat="E", cavi=[cavo_montante()], L=seg_len(("MONT", "QPT")),
                         posa=META.get("posa_montante") or "montante energia dal quadro a monte", path=SEGPATH[("MONT", "QPT")], dorsale=True, forza=40,
                         circs=set()))
        tubi.append(dict(tratto="MONT->QPT (riserva)", da="MONT", a="QPT", cat="E", cavi=[], L=seg_len(("MONT", "QPT")),
                         posa="tubo vuoto di riserva (FV/accumulo, comunicazioni inverter)", path=SEGPATH[("MONT", "QPT")],
                         dorsale=True, forza=32, circs=set()))
    if ("MONT", "CM") in SEGPATH:
        tubi.append(dict(tratto="MONT->CM", da="MONT", a="CM", cat="S",
                         cavi=["UTP Cat6"] * 2 + ["Allarme 2x0,22+2x0,75 sch."] * 2 + ["Bus videocitofono 2x1,5 twist."],
                         L=seg_len(("MONT", "CM")), posa="montante segnali: fibra/router, NVR, allarme, videocitofono verso cancello",
                         path=SEGPATH[("MONT", "CM")], dorsale=True, forza=40, circs=set()))
    if "QPT" in BOXP and "CM" in BOXP and not TRAD:
        tubi.append(dict(tratto="QPT->CM", da="QPT", a="CM", cat="S", cavi=["UTP Cat6"] * 2,
                         L=max(1.2, manhattan(BOXP["QPT"], BOXP["CM"])),
                         posa="LAN Shelly Pro <-> switch (SELV, tubo separato)", path=[BOXP["QPT"], *tappe_salita(BOXP["QPT"], BOXP["CM"]), BOXP["CM"]], forza=25,
                         circs=set()))

    for tb in tubi:
        minimo = D_MIN_DORS if tb["cat"] == "S" or tb.get("dorsale") else D_MIN
        nmin = tb.get("nmin", 1)
        d, n, fill = scegli_tubo(tb["cavi"], minimo, nmin)
        pe_extra = 0
        while tb.get("sez_pe") and n - 1 > pe_extra:   # un PE per ogni tubo (se servono piu' tubi, ricontrolla)
            agg = n - 1 - pe_extra
            tb["cavi"] = tb["cavi"] + [f"FS17 {tb['sez_pe']}"] * agg
            if "cond" in tb:
                tb["cond"] = tb["cond"] + [("PE", "PE", tb["sez_pe"], "")] * agg
            pe_extra = n - 1
            d, n, fill = scegli_tubo(tb["cavi"], minimo, n)
        if tb.get("soli") and "cond" in tb and tb.get("sez_pe"):
            # tubi dedicati e tubi degli altri circuiti: ognuno col suo PE, il Ø deve bastare per il piu' pieno
            pe = f"FS17 {tb['sez_pe']}"
            for c in tb["soli"]:
                d = max(d, scegli_tubo([cv for cv, x in zip(tb["cavi"], tb["cond"]) if x[0] == c] + [pe], minimo, 1)[0])
            n_r = max(1, n - len(tb["soli"]))
            altri = [cv for cv, x in zip(tb["cavi"], tb["cond"]) if x[0] not in tb["soli"] and x[0] != "PE"]
            if altri:
                d = max(d, scegli_tubo(altri + [pe] * n_r, minimo, n_r)[0])
        if tb.get("forza"):
            d = max(d, tb["forza"])
        tb["d"], tb["n"], tb["fill"] = d, n, fill
        # verifica portata con raggruppamento: per ogni circuito il conduttore attivo piu' piccolo nel tubo
        circs = tb.get("circs") or set()
        if circs and tb["cat"] != "S":
            soli = tb.get("soli", set())
            per_altri = math.ceil(len(circs - soli) / max(1, tb["n"] - len(soli)))
            kt = k_temp(tb.get("kind") == "pav" or tb.get("pav"))
            worst = None
            for c in sorted(circs):
                per_tubo = 1 if c in soli else per_altri
                k = kgr(per_tubo) * kt
                ss = [x[2] for x in tb.get("cond", []) if x[0] == c and x[1] not in ("RP", "PE")]
                if not ss:
                    ss = [CIRCUITI[c][3] if tb.get("dorsale") else CIRCUITI[c][4]]
                sez = min(ss, key=sezf)
                In = CIRCUITI[c][1]
                marg = portata(c, sez) * k - In
                if worst is None or marg < worst[0]:
                    worst = (marg, sez, In, per_tubo, k, portata(c, sez))
            _, sez, In, per_tubo, k, iz = worst
            Iz = iz * k
            tb["verif"] = dict(nc=per_tubo, sez=sez, k=round(k, 2), Iz=round(Iz, 1), In=In, ok=Iz >= In)
    return tubi, LINK

# ---------------------------------------------------------------------------
def cavo_montante():
    return f"FG16OR16 {5 if TRIFASE else 3}G{STD['mont_sez']}"


def cadute(tubi, LINK):
    """Caduta di tensione massima per circuito (dal QPT) + montante."""
    seglen = {}
    for tb in tubi:
        if tb.get("dorsale") and tb["cat"] != "S":
            seglen[(tb["da"], tb["a"])] = tb["L"]
    def lungh_link(pid):
        tb = LINK[pid]
        L = tb["L"]
        p = P[pid]
        if p[2] == "P" and p[9][1][0] != "drop":
            return L + lungh_link(p[9][1][1])
        return L
    # senza scatola MONT il montante e' tutto «a monte»: mont_l_monte = lunghezza fino al quadro (0 = non calcolato)
    # impianto tradizionale: la corrente della luce passa anche dal comando (calata andata e ritorno) e dai tratti
    # tra la scatola del comando e quella della luce; si considera il comando piu' sfavorevole
    extra_cmd = {}
    for g in GRUPPI:
        lp = lambda a, b: sum(seglen.get(sg, seg_len(sg)) for sg in percorso_box(a, b))
        e = max(2 * LINK[ch["pu"]]["L"] + lp(P[ch["pu"]][6], g["hub"]) for ch in g["canali"])
        for u in g["ut"]:
            extra_cmd[u] = e + lp(g["hub"], P[u][6])
    Lm = L_GARAGE_MONT + (seg_len(("MONT", "QPT")) if ("MONT", "QPT") in SEGPATH else 0.0)
    dvm = caduta(corrente_montante(), Lm / sezf(STD["mont_sez"]), TRIFASE)
    res = []
    for c, (desc, In, tipo, sd, sc, Ib) in CIRCUITI.items():
        worst = None
        for p in PUNTI:
            if p[7] != c or p[2] in ("PU", "TIR", "PRS"):
                continue
            Ld = sum(seglen.get(s, seg_len(s)) for s in catena(p[6]))
            Lc = lungh_link(p[0]) + extra_cmd.get(p[0], 0.0)
            scp = sez_der(c, p[2])
            sdp = sez_dor(c, p[2]) if p[2] in ("L", "LED", "FAN", "LC", "T") else sd
            dv, dvIn = (caduta(I, Ld / sezf(sdp) + Lc / sezf(scp), c in CIRC_TRI) for I in (Ib, In))
            if worst is None or dv > worst[1]:
                worst = (p[0], dv, Ld, Lc, dvIn, sdp, scp)
        if worst and es():    # ITC-BT-25: alla corrente dell'interruttore, dal quadro in poi (la linea dal contatore ha il suo limite)
            dv = worst[4]
            res.append([c, desc, In, Ib, worst[5], worst[6], worst[0], round(worst[2], 1), round(worst[3], 1), round(dv, 2), round(dvm, 2),
                        round(dv, 2), "OK" if dv <= dv_max(c) else "NO", round(dv, 2)])
        elif worst:
            res.append([c, desc, In, Ib, worst[5], worst[6], worst[0], round(worst[2], 1), round(worst[3], 1),
                        round(worst[1], 2), round(dvm, 2), round(worst[1] + dvm, 2),
                        "OK" if worst[1] + dvm <= DV_MAX else "NO", round(worst[4] + dvm, 2)])
    return res, Lm, dvm

def dv_max(c):
    """Caduta massima (%) del circuito: in Spagna la ricarica dell'auto ha un limite tutto suo."""
    auto = es() and any(p[7] == c and any(k in lingua.in_italiano(p[8]).lower() for k in ("wallbox", "ricarica auto")) for p in PUNTI)
    return spagna.DV_AUTO if auto else DV_MAX


def corrente_montante():
    """Corrente (A) della linea dal contatore; trifase: carichi divisi in parti uguali sulle tre fasi."""
    return STD["mont_kw"] * 1000 / (400 * 3 ** 0.5 if TRIFASE else 230)


def rame_metri(tubi):
    return sum(tb["L"] * len(tb["cavi"]) for tb in tubi)

# ---------------------------------------------------------------------------
# Dimensionamento automatico e verifiche di norma
def sez_su(s):
    i = SEZ_SCALA.index(s)
    if i + 1 < len(SEZ_SCALA) and sezf(SEZ_SCALA[i + 1]) <= sezf(STD["sez_max"]):
        return SEZ_SCALA[i + 1]
    return None

def dimensiona():
    """calcola + cadute; se un circuito supera DV_MAX alza di un gradino la sezione (dorsale o derivazione,
    quella che pesa di piu' sulla caduta) e ricalcola tubi e portate. Ritorna anche i passaggi fatti."""
    passi = []
    for _ in range(60):
        tubi, LINK = calcola()
        dv, Lm, dvm = cadute(tubi, LINK)
        cambiati = False
        for r in (dv if STD["auto_sez"] else []):
            if r[12] != "NO":
                continue
            c = r[0]
            desc, In, tipo, sd, sr, Ib = CIRCUITI[c]
            sdp, scp, Ld, Lc = r[4], r[5], r[7], r[8]
            cap = sez_max(STD["sez_max_der"], *[sez_base(p[2]) for p in PUNTI if p[7] == c])
            su_r = sez_su(scp) if sez_su(scp) and sezf(sez_su(scp)) <= sezf(cap) else None
            nd, nr = sd, sr
            if Ld / sezf(sdp) >= Lc / sezf(scp) and sez_su(sdp):
                nd = sez_su(sdp)
            elif su_r:
                nr = su_r
                nd = sez_max(nd, nr)
            elif sez_su(sdp):
                nd = sez_su(sdp)
            if (nd, nr) == (sd, sr):
                continue
            CIRCUITI[c] = (desc, In, tipo, nd, nr, Ib)
            passi.append([c, f"{sd} / {sr}", f"{nd} / {nr}", r[6], r[11]])
            cambiati = True
        if not cambiati:
            return tubi, LINK, dv, Lm, dvm, passi
    return tubi, LINK, dv, Lm, dvm, passi

LUCI_T = ("L", "LED", "LC", "EM", "FAN", "PU", "PRS", "TIR", "T")
PRESE_T = ("P", "PD", "AC", "CAL", "IND")
CAVI_SELV = ("UTP", "Coax", "Allarme", "Bus Airzone", "Bus videocitofono", "Cavo casse", "HDMI", "Cavo LED")

def solo_uscita_cavo(pid):
    """Il punto ha solo un'uscita cavo: nessuna presa a spina da proteggere a 16 A."""
    frutti = CONTENUTO.get(pid, ("-", []))[1]
    return any(f["c"] == "USCITA" for f in frutti) and not any((CAT_F.get(f["c"]) or ("",) * 5)[3] == "presa" for f in frutti)


def prese_cee(pid):
    """Prese industriali del punto: [(trifase, corrente in A)]."""
    return [(f["c"][3] == "5", int(f["c"][5:])) for f in CONTENUTO.get(pid, ("-", []))[1] if f["c"].startswith("CEE")]


def verifiche_norme(tubi, dv):
    """Righe [esito, regola, oggetto, dettaglio]; esito NO / ATTENZIONE / OK."""
    R = OrderedDict([
        ("std", "Standard impianto (valori entro i limiti)"),
        ("circ", "Ogni punto di energia su un circuito esistente"),
        ("iz", "CEI 64-8 433.2 - Ib <= In <= Iz"),
        ("prese", "CEI 64-8 433 / CEI 23-50 - prese 16 A protette da In <= 16 A"),
        ("rag", "CEI 64-8 523 - portata con raggruppamento e temperatura"),
        ("dv", f"CEI 64-8 525 - caduta di tensione <= {DV_MAX:g}%"),
        ("sez", "CEI 64-8 524.1 - sezione minima 1,5 mm² (prese 16 A: 2,5 mm²)"),
        ("n", "CEI 64-8 524.2 - neutro con la stessa sezione della fase"),
        ("pe", "CEI 64-8 543.1 - PE >= fase piu' grande nello stesso tubo"),
        ("tubo", f"CEI 64-8 37.2 - Ø interno tubo >= {K_TUBO:g} x Ø fascio"),
        ("sep", "CEI 64-8 528.1 - energia e segnali SELV in tubi separati"),
        ("col", "CEI-UNEL 00722 / CEI 64-8 514.3 - blu solo neutro, giallo-verde solo PE"),
        ("org", "Buona tecnica (organizzazione circuiti)"),
        ("mors", "Buona tecnica (morsetti dei frutti)"),
    ])
    if es():
        R.update(spagna.REGOLE)
        R["dv"] = f"REBT ITC-BT-25 - caduta di tensione <= {DV_MAX:g}%"
    if CIRC_TRI:
        R["tri"] = "Linee trifase: solo apparecchi a 400 V"
    if TRAD:
        R["cmd"] = "Comandi luci e tapparelle (impianto tradizionale)"
    out = []

    def add(esito, k, ogg, txt):
        out.append([esito, R[k], ogg, txt])

    for a in AVVISI_STD:
        add("ATTENZIONE", "std", "-", a)
    for pid, motivo in SENZA_CIRC:
        add("NO", "circ", pid, f"{motivo}: il punto è ESCLUSO dal calcolo (tubi, cavi, cadute). "
                               "Apri il punto sul disegno, scegli scatola e circuito e rifai Calcola")
    usati = defaultdict(list)
    for p in PUNTI:
        usati[p[7]].append(p)
    for c in sorted(CIRC_TRI):
        mono = [p[0] for p in usati.get(c, []) if p[2] not in PUNTI_TRI or (p[2] == "PD" and not solo_uscita_cavo(p[0])
                                                  and not (prese_cee(p[0]) and all(t for t, _ in prese_cee(p[0]))))]
        if mono:
            add("NO", "tri", c, f"punti a 230 V su una linea a 400 V: {', '.join(mono)}. Spostali su un circuito monofase, "
                                "oppure rendi monofase la linea")
    for c, (desc, In, tipo, sd, sr, Ib) in CIRCUITI.items():
        if not usati.get(c):
            continue
        if Ib > In:
            add("NO", "iz", c, f"Ib {Ib} A > In {In} A: aumentare la protezione o dividere il circuito")
        if portata(c, sd) < In:
            add("NO", "iz", c, f"dorsale {sd} mm² (Iz {portata(c, sd):g} A) < In {In} A")
        if sezf(sd) < sezf(sr):
            add("ATTENZIONE", "org", c, f"dorsale {sd} mm² piu' piccola della derivazione {sr} mm²")
        nl = sum(1 for p in usati[c] if p[2] in LUCI_T)
        npr = sum(1 for p in usati[c] if p[2] in PRESE_T)
        for p in usati[c]:
            if p[2] in PRESE_T and nl > npr:
                add("ATTENZIONE", "org", p[0], f"presa/utenza su {c} ({desc[:40]}), circuito quasi solo luci: verificare")
    for p in PUNTI:
        pid, t, circ = p[0], p[2], p[7]
        cavo_fisso = t == "PD" and solo_uscita_cavo(pid)     # es. wallbox: collegata col suo cavo, senza presa
        cd = cond_punto(p)
        if not cd or circ not in CIRCUITI:
            continue
        if circ not in {x[0] for x in cd}:                   # comando di sole luci di altri circuiti (es. le scale da un altro piano)
            circ = cd[0][0]
        In = CIRCUITI[circ][1]
        att = [x[2] for x in cd if x[0] == circ and x[1] not in ("RP", "PE")]
        s = min(att, key=sezf)
        if portata(circ, s) < In:
            add("NO", "iz", pid, f"calata {s} mm² (Iz {portata(circ, s):g} A) su {circ} protetto a {In} A")
        cee = prese_cee(pid)                                 # le prese industriali hanno la loro corrente nominale
        base25 = es() and In <= 25 and t == "PD" and any(k in lingua.in_italiano(p[8]).lower() for k in ("forno", "piano cottura"))   # C3: base da 25 A
        if t in ("P", "PD") and not cavo_fisso and not base25 and In > (min(a for _, a in cee) if cee else 16) and not (cee and In <= 16):
            alt = [c for c, v in CIRCUITI.items() if v[1] == 16 and usati.get(c)]
            add("NO", "prese", pid, f"presa 16 A su {circ} da {In} A: la presa non e' protetta dal sovraccarico. "
                f"Spostarla su un circuito da 16 A" + (f" (es. {', '.join(alt[:3])})" if alt else ""))
        if sezf(s) < sezf("2,5" if t in ("P", "PD", "AC", "CAL") else "1,5"):
            add("NO", "sez", pid, f"calata {s} mm² sotto il minimo")
        if t in ("P", "PD", "AC", "CAL") and not cavo_fisso and not cee and not base25 and not (es() and t == "AC") and sezf(s) > sezf(STD["sez_max_der"]):
            add("ATTENZIONE", "mors", pid, f"calata {s} mm²: i morsetti del frutto accettano di solito al massimo "
                f"{STD['sez_max_der']} mm² (usare un morsetto di giunzione in scatola)")
    for tb in tubi:
        v, nome = tb.get("verif"), tb["tratto"]
        if v and not v["ok"]:
            add("NO", "rag", nome, f"{v['nc']} circuiti nel tubo, {v['sez']} mm² x k {v['k']} = Iz {v['Iz']} A < In {v['In']} A")
        if tb["n"] >= 8:
            add("NO", "tubo", nome, "i cavi non entrano nei corrugati disponibili: dividere il tratto")
        elif tb["n"] > 1 and not tb.get("dorsale"):
            add("ATTENZIONE", "tubo", nome, f"calata con {tb['n']} tubi Ø{tb['d']} in parallelo: valutare Ø maggiore o due calate")
        selv = [c for c in tb["cavi"] if c.startswith(CAVI_SELV)]
        if selv and len(selv) != len(tb["cavi"]):
            add("NO", "sep", nome, "cavi SELV e 230 V nello stesso tubo")
        cond = tb.get("cond") or []
        pe = [x[2] for x in cond if x[1] == "PE"]
        attivi = [x[2] for x in cond if x[1] not in ("PE", "RP")]
        if pe and attivi and sezf(min(pe, key=sezf)) < sezf(max(attivi, key=sezf)):
            add("NO", "pe", nome, f"PE {min(pe, key=sezf)} mm² < fase {max(attivi, key=sezf)} mm²")
        for c in {x[0] for x in cond}:
            nn = [x[2] for x in cond if x[0] == c and x[1] == "N"]
            ff = [x[2] for x in cond if x[0] == c and x[1] in ("F", "L1", "L2", "L3", "RL", "SU", "GIU")]
            if nn and ff and sezf(min(nn, key=sezf)) < sezf(max(ff, key=sezf)):
                add("NO", "n", nome, f"{c}: neutro {min(nn, key=sezf)} mm² < fase {max(ff, key=sezf)} mm²")
    if TRAD:
        comandate = {u for g in GRUPPI for u in g["ut"]}
        for p in PUNTI:
            if p[2] in CARICHI_LUCE + ("T",) and p[0] not in comandate and p[9] != "par":
                add("ATTENZIONE", "cmd", p[0], "nessun comando collegato: aprilo sul disegno e premi «Scegli "
                    "comando» (senza comando la calata resta, ma manca il ritorno dal comando)")
        for ch in CANALI:
            if ch["g"] is None:
                add("ATTENZIONE", "cmd", f"{ch['pu']} #{ch['i'] + 1}",
                    "comando non collegato a nessuna utenza: calcolato come " + DISP_TXT[ch["disp"]] + " nella sua scatola")
        for g in GRUPPI:
            if g["conflitto"]:
                add("ATTENZIONE", "cmd", ", ".join(g["ut"]),
                    "comandi diversi accendono gruppi di luci in parte uguali: con impianto tradizionale si comandano "
                    "sempre tutte insieme (per comandi indipendenti serve un impianto domotico)")
    for r in dv:
        if r[12] == "NO":
            add("NO", "dv", r[0], f"dV {r[11]}% al punto {r[6]} (limite {dv_max(r[0]):g}%)" +
                (" anche con la sezione massima ammessa" if STD["auto_sez"] else ": attivare l'aumento automatico"))
    if [k for k, v in COLORE_RUOLO.items() if v == "blu"] != ["N"] or \
            [k for k, v in COLORE_RUOLO.items() if v == "giallo-verde"] != ["PE"]:
        add("NO", "col", "-", "colori dei conduttori non conformi")
    con_problemi = {r[1] for r in out}
    ok = [["OK", v, "tutto l'impianto", "verificato"] for k, v in R.items() if v not in con_problemi]
    ordine = {"NO": 0, "ATTENZIONE": 1, "OK": 2}
    return sorted(out, key=lambda r: ordine[r[0]]) + ok

# ---------------------------------------------------------------------------
def _font(nome, size):
    """Arial (Windows); dove non c'è (app mobile) un font libero equivalente da IMPIANTO_FONT_DIR."""
    try:
        return ImageFont.truetype(nome, size)
    except OSError:
        alt = "LiberationSans-Bold.ttf" if "bd" in nome else "LiberationSans-Regular.ttf"
        return ImageFont.truetype(os.path.join(os.environ.get("IMPIANTO_FONT_DIR", ""), alt), size)


def fonts():
    return (_font("arial.ttf", 17), _font("arialbd.ttf", 19), _font("arialbd.ttf", 30), _font("arial.ttf", 14),
            _font("arial.ttf", 12))

SYM = {  # tipo -> (forma, colore, etichetta)
    "L": ("x", (255, 230, 0), ""), "LED": ("rect", (255, 230, 0), "LED"), "FAN": ("circ", (170, 220, 255), "V"),
    "LC": ("circ", (255, 240, 150), "c"), "EM": ("rect", (0, 170, 0), "E"), "T": ("tri", (120, 120, 120), "T"),
    "AUX": ("rect", (255, 160, 60), "A"), "PRS": ("circ", (230, 120, 230), "PS"), "TIR": ("circ", (255, 80, 80), "!"),
    "PD": ("rect", (255, 160, 60), "D"), "AC": ("rect", (255, 160, 60), "AC"), "CAL": ("rect", (255, 160, 60), "CA"),
    "IND": ("rect", (190, 90, 220), "IND"),
    "MM": ("rect", (20, 90, 220), "MM"), "CAM": ("circ", (0, 160, 220), "C"), "AP": ("circ", (0, 160, 220), "AP"),
    "LAN": ("circ", (0, 160, 220), "L"), "VCI": ("circ", (0, 160, 220), "VC"), "ALC": ("circ", (200, 0, 140), "k"),
    "PIR": ("circ", (200, 0, 140), "R"), "TAS": ("circ", (200, 0, 140), "TS"), "SIR": ("circ", (200, 0, 140), "S"),
    "TZ": ("rect", (0, 150, 140), "AZ"), "SPK": ("circ", (90, 90, 90), "♪"), "PRJ": ("rect", (20, 90, 220), "PJ"),
    "TVP1": ("rect", (100, 100, 100), ""), "CAMP": ("circ", (0, 160, 220), "CP"),
}

def _contatore(d, X, Y, n, fs):
    """Bollino con il numero (prese o comandi), solo se più di uno."""
    if n and n > 1:
        d.ellipse([X - 8, Y - 8, X + 8, Y + 8], fill=(47, 111, 237), outline="white")
        d.text((X - d.textlength(str(n), font=fs) / 2, Y - 8), str(n), fill="white", font=fs)


def simbolo(d, t, X, Y, fs, ex=None):
    if t == "PU":
        n = ex[0] + 2 * ex[1]
        d.rectangle([X - 11, Y - 11, X + 11, Y + 11], fill="white", outline=(60, 60, 64), width=2)
        d.rectangle([X - 6, Y - 8, X + 6, Y + 8], fill=(238, 238, 234), outline=(90, 90, 90), width=1)
        d.line([X - 6, Y, X + 6, Y], fill=(90, 90, 90), width=1)
        _contatore(d, X + 11, Y - 11, n, fs)
        return
    if t == "P":
        d.ellipse([X - 11, Y - 11, X + 11, Y + 11], fill=(255, 200, 120), outline="black", width=2)
        for dx in (-5, 5):
            d.ellipse([X + dx - 2, Y - 2, X + dx + 2, Y + 2], fill="black")
        _contatore(d, X + 11, Y - 11, ex[0] if ex else 1, fs)
        return
    forma, c, lab = SYM[t]
    if forma == "x":
        d.ellipse([X - 11, Y - 11, X + 11, Y + 11], fill=c, outline="black", width=2)
        d.line([X - 8, Y - 8, X + 8, Y + 8], fill="black", width=2)
        d.line([X - 8, Y + 8, X + 8, Y - 8], fill="black", width=2)
    elif forma == "rect":
        w = max(12, int(d.textlength(lab, font=fs) / 2) + 4)
        d.rectangle([X - w, Y - 10, X + w, Y + 10], fill=c, outline="black", width=2)
        d.text((X - w + 4, Y - 9), lab, fill="black" if sum(c) > 400 else "white", font=fs)
    elif forma == "circ":
        d.ellipse([X - 12, Y - 12, X + 12, Y + 12], fill=c, outline="black")
        d.text((X - d.textlength(lab, font=fs) / 2, Y - 9), lab, fill="black" if sum(c) > 450 else "white", font=fs)
    elif forma == "tri":
        d.polygon([(X - 12, Y - 9), (X + 12, Y - 9), (X, Y + 11)], fill=c, outline="black")
        d.text((X - 4, Y - 10), lab, fill="white", font=fs)

def file_piantina(n):
    """Piantina del piano n: piantina.* per il primo disegnato (0), piantina_1.*, piantina_2.* per gli altri."""
    return next((f for f in (f"piantina_{n}.jpeg", f"piantina_{n}.png") if os.path.exists(f)), None) if n else PLAN

def base_img(n=0):
    K = 2
    base = Image.open(file_piantina(n)).convert("RGB")
    W, H = base.size
    base = base.resize((W * K, H * K), Image.LANCZOS)
    base = Image.blend(base, Image.new("RGB", base.size, "white"), 0.35)
    img = Image.new("RGB", (W * K + 860, H * K), "white")
    img.paste(base, (0, 0))
    return img, lingua.disegno(img), K, W

def simbolo_salita(d, X, Y):
    """Dove i tubi passano al piano sopra o sotto: cerchio con doppia freccia."""
    d.ellipse([X - 15, Y - 15, X + 15, Y + 15], fill="white", outline=(28, 28, 30), width=3)
    d.line([X, Y - 7, X, Y + 7], fill=(28, 28, 30), width=3)
    for s in (-1, 1):
        d.polygon([(X - 6, Y + s * 4), (X + 6, Y + s * 4), (X, Y + s * 11)], fill=(28, 28, 30))

def linea(d, K, path, c, w, dash=None):
    pts = [(p[0] * K, p[1] * K) for p in path]
    for a, b in zip(pts[:-1], pts[1:]):
        if not dash:
            d.line([a, b], fill=c, width=w)
            continue
        L = math.hypot(b[0] - a[0], b[1] - a[1])
        if L == 0:
            continue
        k = 0
        while k * 2 * dash < L:
            s0, s1 = k * 2 * dash / L, min(1, (k * 2 * dash + dash) / L)
            d.line([(a[0] + (b[0] - a[0]) * s0, a[1] + (b[1] - a[1]) * s0),
                    (a[0] + (b[0] - a[0]) * s1, a[1] + (b[1] - a[1]) * s1)], fill=c, width=w)
            k += 1

def disegni_extra(d, K, tavola, piano=0):
    """Disegno dei tubi aggiunti con un tracciato evidenziato (es. strip LED dei gradini) sulla tavola E, S o V
    (velette). Ritorna le righe di legenda [(colore, spessore, tratteggio, testo)]."""
    leg = []
    for te in TUBI_EXTRA:
        ds = te.get("disegno") or {}
        tv = (ds.get("tavole") or {}).get(tavola)
        if tv is None or piano or (te["richiede"] and te["richiede"] not in P):
            continue
        c = tuple(ds.get("colore") or (255, 170, 0))
        linea(d, K, te["path"], c, tv.get("w", 5), dash=ds.get("tratteggio"))
        g = ds.get("gradini")
        if g:
            for i in range(g["n"]):
                yy = g["y0"] + i * g["dy"]
                d.line([(g["x0"] * K, yy * K), (g["x1"] * K, yy * K)], fill=c, width=tv.get("gradini_w", 2))
        if tv.get("legenda"):
            leg.append((c, tv.get("w", 5), ds.get("tratteggio"), tv["legenda"]))
    return leg

COL = {"E15": (220, 30, 30), "E25": (240, 140, 0), "E6": (150, 0, 180), "S": (20, 90, 220), "E": (0, 0, 0)}

def disegna(tubi, quali, nome, titolo, note, piano=0):
    img, d, K, W = base_img(piano)
    tubi = [dict(tb, path=q) for tb in tubi for q in sul_piano(tb["path"], piano)]
    if len(PIANI) > 1:
        titolo += " - " + PIANI[piano]["nome"].upper()
    f, fb, ft, fs, fxs = fonts()
    off = {"E15": -4, "E25": 0, "E6": 4, "S": 0, "E": 6}
    for tb in sorted(tubi, key=lambda t: 1 if t.get("dorsale") else 0):
        cat = tb["cat"]
        if cat not in quali:
            continue
        o = off.get(cat, 0) / K
        path = [(p[0] + o, p[1] + o) for p in tb["path"]]
        if tb.get("dorsale"):
            linea(d, K, path, COL[cat], 7)
        elif tb.get("kind") == "pav":
            linea(d, K, path, (0, 150, 60), 4, dash=9)
        elif tb.get("kind") == "muro":
            linea(d, K, path, COL[cat], 3, dash=4)
        else:
            linea(d, K, path, COL[cat], 2, dash=7)
    grp = defaultdict(list)
    for tb in tubi:
        if tb.get("dorsale") and tb["cat"] in quali:
            grp[tb["tratto"].replace(" (riserva)", "")].append(tb)
    for tr, lst in grp.items():
        path = lst[0]["path"]
        a, b = max(zip(path[:-1], path[1:]), key=lambda s: abs(s[0][0] - s[1][0]) + abs(s[0][1] - s[1][1]))
        mx, my = (a[0] + b[0]) / 2 * K, (a[1] + b[1]) / 2 * K
        txt = " + ".join(f"{t['n']}xØ{t['d']}" if t['n'] > 1 else f"Ø{t['d']}" for t in lst)
        tw = d.textlength(txt, font=fs)
        d.rectangle([mx - tw / 2 - 3, my - 9, mx + tw / 2 + 3, my + 9], fill=(255, 255, 210), outline=(80, 80, 80))
        d.text((mx - tw / 2, my - 8), txt, fill=(0, 0, 0), font=fs)
    energia = bool({"E15", "E25", "E6"} & set(quali))
    for k, (x, y, t, desc) in BOX.items():
        if t == "SD" and not energia:
            continue
        if t in ("SS", "CM", "AZ") and "S" not in quali or piano_di(x) != piano:
            continue
        X, Y = (x - piano * PASSO_PIANO) * K, y * K
        if t == "Q":
            d.rectangle([X - 40, Y - 14, X + 40, Y + 14], fill=(220, 30, 30), outline="black", width=2)
            d.text((X - 20, Y - 11), "QPT", fill="white", font=fb)
        elif t == "CM":
            d.rectangle([X - 14, Y - 34, X + 14, Y + 34], fill=(20, 90, 220), outline="black", width=2)
            d.text((X - 12, Y - 10), "CM", fill="white", font=fs)
        elif t == "M":
            d.ellipse([X - 16, Y - 16, X + 16, Y + 16], fill=(0, 0, 0))
            d.text((X - 9, Y - 10), "M", fill="white", font=fb)
        elif t == "AZ":
            d.rectangle([X - 30, Y - 12, X + 30, Y + 12], fill=(0, 150, 140), outline="black", width=2)
            d.text((X - 24, Y - 9), "AZ cen", fill="white", font=fs)
        else:
            c = (220, 30, 30) if t == "SD" else (20, 90, 220)
            d.rectangle([X - 12, Y - 12, X + 12, Y + 12], fill="white", outline=c, width=4)
            d.line([X - 12, Y - 12, X + 12, Y + 12], fill=c, width=2)
            d.text((X + 14, Y - 26), k, fill=c, font=fs)
    for p in PUNTI:
        pid, loc, t, x, y, z, box, circ, desc, ex = p
        if categoria(p) not in quali or piano_di(x) != piano:
            continue
        X, Y = (x - piano * PASSO_PIANO) * K, y * K
        simbolo(d, t, X, Y, fs, ex if t in ("P", "PU") else None)
        d.text((X + 12, Y + 6), pid, fill=(60, 60, 60), font=fxs)
    if len(PIANI) > 1:
        sx, sy = PIANI[piano]["salita"]
        simbolo_salita(d, (sx - piano * PASSO_PIANO) * K, sy * K)
    legende_extra = disegni_extra(d, K, "S" if quali == {"S"} else "E", piano)
    # legenda
    x0, y = W * K + 20, 20
    d.text((x0, y), titolo, fill="black", font=ft); y += 45
    d.text((x0, y), f"{TITOLO} - Proposta {VER} (preliminare)", fill="black", font=f); y += 35
    def leg_line(c, w, dash, txt):
        nonlocal y
        linea(d, 1, [(x0, y + 10), (x0 + 60, y + 10)], c, w, dash)
        d.text((x0 + 75, y), txt, fill="black", font=f); y += 30
    if energia:
        leg_line(COL["E15"], 7, None, "Dorsale luci/tapparelle/pulsanti (1,5 mm²)")
        leg_line(COL["E25"], 7, None, "Dorsale prese/dedicate 16 A (4 mm²)")
        leg_line(COL["E6"], 7, None, "Linea induzione (6 mm²)")
        leg_line((0, 0, 0), 7, None, f"Montante dal quadro a monte ({cavo_montante()})")
        leg_line(COL["E15"], 2, 7, "Calata luci/pulsanti (1,5 mm²)")
        leg_line(COL["E25"], 2, 7, "Calata prese (2,5 mm²)")
        leg_line(COL["E25"], 3, 4, "Collegamento a parete / interno isola")
        leg_line((0, 150, 60), 4, 9, "Pavimento sotto massetto (entra-esci 2,5 mm²)" if a_pavimento()
                 else "Fascia 10 cm a pavimento (entra-esci 2,5 mm²)")
        tipi = ["L", "LED", "LC", "FAN", "EM", "T", "PU", "P", "PD", "IND", "AUX", "PRS"]
        lab = {"L": "Punto luce", "LED": "Alimentatore 24V + controller strip", "LC": "Lampada comodino (presa comandata)",
               "FAN": "Ventola estrazione", "EM": "Lampada emergenza", "T": "Motore tapparella",
               "PU": "Pulsantiera (n pulsanti, con N per LED)", "P": "Gruppo prese (n frutti)",
               "PD": "Presa dedicata / AC clima / CA caldaia", "IND": "Induzione", "AUX": "Alimentazione ausiliari",
               "PRS": "Sensore presenza 230 V", "TIR": "Tirante doccia (OPZIONALE)"}
    else:
        leg_line(COL["S"], 7, None, "Dorsale segnali SELV (LAN/TV/allarme/citofono)")
        leg_line(COL["S"], 2, 7, "Calata segnali / bus Airzone (stella da AZ)")
        for c, w, dash, txt in legende_extra:
            leg_line(c, w, dash, txt)
        leg_line((0, 0, 0), 7, None, "Montante segnali dal piano/quadro a monte")
        tipi = ["MM", "CAM", "AP", "VCI", "CAMP", "ALC", "PIR", "TZ", "SPK", "PRJ"]
        lab = {"MM": "Presa multimediale LAN+TV", "CAM": "Telecamera PoE", "AP": "Access point / L = LAN",
               "VCI": "Monitor videocitofono", "CAMP": "Pulsante campanello porta", "ALC": "Contatto allarme (R riv., TS tast., S sirena)",
               "PIR": "Rivelatore allarme", "TZ": "Termostato Airzone (1,5 m)", "SPK": "Cassa a soffitto",
               "PRJ": "Proiettore (HDMI+LAN, Ø32)"}
    y += 10
    if len(PIANI) > 1:
        simbolo_salita(d, x0 + 30, y + 12)
        d.text((x0 + 70, y + 2), "Salita dei tubi tra i piani", fill="black", font=f); y += 34
    for t in tipi:
        simbolo(d, t, x0 + 30, y + 12, fs, (3, 0) if t == "PU" else ((2, None) if t == "P" else None))
        d.text((x0 + 70, y + 2), lab[t], fill="black", font=f); y += 34
    y += 10
    for t in note:
        d.text((x0, y), t, fill="black", font=f); y += 25
    img.save(nome)

def inset(r, px):
    return (r[0] + px, r[1] + px, r[2] - px, r[3] - px)

def velette_dati(con_fisse=False):
    """Strip perimetrali delle velette (lunghezza dal perimetro della stanza) e, con con_fisse, le strip a
    lunghezza nota: [(nome, metri, W, alimentatore W, iniezioni)]."""
    out = []
    for nome, loc in VELETTE:
        if loc not in LOCALI:
            continue
        r = inset(LOCALI[loc], 13)   # strip a ~18 cm dalla parete (bordo veletta)
        L = 2 * (m(r[2] - r[0]) + m(r[3] - r[1]))
        W = L * W_M
        out.append((nome, round(L, 1), round(W), int(math.ceil(W * 1.25 / 50.0) * 50), max(1, math.ceil(L / 5.0))))
    for nome, L, inj in (STRIP_FISSE if con_fisse else []):
        W = L * W_M
        out.append((nome, round(L, 1), round(W), int(math.ceil(W * 1.25 / 50.0) * 50), inj or max(1, math.ceil(L / 5.0))))
    return out

def disegna_velette(nome, piano=0):
    img, d, K, W = base_img(piano)
    qui = lambda *v: [(x - piano * PASSO_PIANO * (i % 2 == 0)) * K for i, x in enumerate(v)]      # x, y, x, y sul foglio
    f, fb, ft, fs, fxs = fonts()
    for nomer, r in RIBASSATI:
        if piano_di(r[0]) != piano:
            continue
        x1, y1, x2, y2 = qui(*r)
        for k in range(int(x1), int(x2), 18):
            d.line([(k, y1), (min(k + (y2 - y1), x2), min(y2, y1 + (x2 - k)))], fill=(170, 170, 210), width=1)
        d.rectangle([x1, y1, x2, y2], outline=(110, 110, 170), width=3)
        d.text((x1 + 6, y1 + 6), "ribassato " + nomer, fill=(60, 60, 140), font=fs)
    for _, loc in VELETTE:
        if loc not in LOCALI or piano_di(LOCALI[loc][0]) != piano:
            continue
        r = LOCALI[loc]
        a = qui(*r)
        b = qui(*inset(r, 26))
        d.rectangle(a, outline=(150, 150, 150), width=2)
        d.rectangle(b, outline=(150, 150, 150), width=2)
        s = qui(*inset(r, 13))
        d.rectangle(s, outline=(255, 170, 0), width=5)
    for p in PUNTI:
        if (p[2] in ("LED", "L", "LC") or p[0].startswith("SD")) and piano_di(p[3]) == piano:
            X, Y = qui(p[3], p[4])
            simbolo(d, p[2], X, Y, fs)
            d.text((X + 12, Y + 6), p[0], fill=(60, 60, 60), font=fxs)
    disegni_extra(d, K, "V", piano)
    x0, y = W * K + 20, 20
    d.text((x0, y), "TAVOLA 3 - VELETTE, RIBASSATI, LED" + (" - " + PIANI[piano]["nome"].upper() if len(PIANI) > 1 else ""), fill="black", font=ft); y += 45
    d.text((x0, y), f"{TITOLO} - Proposta {VER} (preliminare)", fill="black", font=f); y += 40
    d.rectangle([x0, y, x0 + 60, y + 20], outline=(150, 150, 150), width=2)
    d.text((x0 + 75, y), "Veletta perimetrale (larghezza ~35 cm)", fill="black", font=f); y += 30
    d.line([x0, y + 10, x0 + 60, y + 10], fill=(255, 170, 0), width=5)
    d.text((x0 + 75, y), "Strip LED indirizzabile 24 V verso l'alto", fill="black", font=f); y += 30
    d.rectangle([x0, y, x0 + 60, y + 20], outline=(110, 110, 170), width=3)
    d.text((x0 + 75, y), "Controsoffitto ribassato (passaggio dorsali)", fill="black", font=f); y += 40
    d.text((x0, y), "Locale       Strip m   Potenza W   Alim. W   Iniezioni", fill="black", font=fb); y += 28
    for loc, L, Wt, psu, inj in velette_dati():
        d.text((x0, y), f"{loc:<12} {L:>7}   {Wt:>9}   {psu:>7}   {inj:>5}", fill="black", font=f); y += 26
    y += 15
    for t in nota("tavola_led", [
        "Strip LED 24 V: alimentatore in veletta, ispezionabile,",
        "  vicino alla scatola SD.",
        "Iniezione di alimentazione ogni ~5 m (cavo 2x1,5 SELV",
        "  dentro la veletta, NON nei tubi a 230 V).",
        "LED in bagno/doccia: SELV IPX5+, alimentatore",
        "  fuori dalle zone 0-1-2 (REBT ITC-BT-27)." if es() else "  fuori dalle zone 0-1-2 (CEI 64-8/7-701).",
        "Velette e ribassati sono una PRIMA proposta di forma.",
    ]):
        d.text((x0, y), t, fill="black", font=f); y += 25
    img.save(nome)

# ---------------------------------------------------------------------------
# Dotazioni minime CEI 64-8 cap. 37 (tabella A): livello 1 = minimo obbligatorio, 2 = standard, 3 = domotico.
# (prese, di cui piano lavoro, luci, tv) per i livelli 1, 2, 3
try:
    LAVORO = (json.loads(META.get("cei_app") or "{}").get("cei") or {}).get("uso") == "lavoro"   # officina: niente dotazioni minime delle case
except ValueError:
    LAVORO = False
LIVELLO = min(3, max(1, int(META.get("livello_cei") or 1)))
CLASSI_PAROLE = [   # parole nel nome della stanza -> classe (l'ordine conta)
    ("cottura", ("angolo cottura",)), ("cucina", ("cucina", "cucinino")), ("lavanderia", ("lavanderia",)),
    ("wc", ("wc",)), ("bagno", ("bagno", "doccia")),
    ("corridoio", ("disimpegno", "corridoio", "ingresso", "atrio")),
    ("ripostiglio", ("ripostiglio", "cabina", "armadi", "dispensa")),
    ("tecnico", ("locale tecnico",)),
    ("box", ("garage", "box", "cantina", "soffitta")),
    ("esterno", ("esterno", "balcone", "terrazz", "giardino", "portico", "loggia")),
    ("camera", ("camera", "cameretta", "letto", "matrimoniale")),
    ("ordinaria", ("soggiorno", "salotto", "living", "studio", "sala", "pranzo", "taverna", "mansarda")),
]
REQ_FISSE = {
    "cottura": ((2, 1, 0, 0), (2, 1, 1, 0), (3, 2, 1, 0)),
    "cucina": ((5, 2, 1, 1), (6, 2, 2, 1), (7, 3, 2, 1)),
    "lavanderia": ((3, 0, 1, 0), (4, 0, 1, 0), (4, 0, 1, 0)),
    "tecnico": ((1, 0, 1, 0),) * 3, "wc": ((1, 0, 1, 0),) * 3, "bagno": ((2, 0, 2, 0),) * 3,
    "ripostiglio": ((0, 0, 1, 0),) * 3, "box": ((1, 0, 1, 0),) * 3, "esterno": ((1, 0, 1, 0),) * 3,
}
REQ_AREA = (   # stanze ordinarie: fino a m², etichetta, livelli 1-3
    (8, "sotto 8 m²", ((1, 0, 1, 0),) * 3),
    (12, "8-12 m²", ((4, 0, 1, 1), (5, 0, 2, 1), (5, 0, 2, 1))),
    (20, "12-20 m²", ((5, 0, 1, 1), (7, 0, 2, 1), (8, 0, 3, 1))),
    (1e9, "oltre 20 m²", ((6, 0, 2, 1), (8, 0, 3, 1), (10, 0, 4, 1))),
)
try:
    TIPI_STANZA_APP = json.loads(META.get("tipi_stanza") or "{}")   # nome stanza -> classe scelta nell'app
except ValueError:
    TIPI_STANZA_APP = {}


def area_locale(loc):
    if loc not in LOCALI:
        return None
    r = LOCALI[loc]
    return round(area_poligono(POLIGONI[loc]) / S ** 2 if loc in POLIGONI else abs(m(r[2] - r[0]) * m(r[3] - r[1])), 1)


def req_locale(loc):
    """(fascia, prese, di cui piano lavoro, luci, tv) della stanza; None = tipo non riconosciuto; fascia "-" = esclusa."""
    classe = TIPI_STANZA_APP.get(loc)
    if classe == "escludi":
        return ("-", 0, 0, 0, 0)
    if not classe:
        if loc in DOTAZ:
            return DOTAZ[loc]
        n = lingua.in_italiano(loc).lower()
        classe = next((c for c, parole in CLASSI_PAROLE if any(k in n for k in parole)), None)
    i = LIVELLO - 1
    lav = [p[1] for p in PUNTI if "lavatrice" in lingua.in_italiano(p[8]).lower()]
    if classe == "bagno" and lav and loc not in lav:
        return ("bagno", 1, 0, 2, 0)      # bagno senza attacco lavatrice: basta un punto presa (nota 11 della tabella A)
    if classe == "esterno" and (area_locale(loc) or 15) < 10:
        return ("esterno sotto 10 m²", 0, 0, 0, 0)      # la tabella A parte da 10 m²
    if classe in REQ_FISSE:
        return (classe,) + REQ_FISSE[classe][i]
    if classe == "corridoio":
        r = LOCALI.get(loc)
        lungo = bool(r) and max(abs(m(r[2] - r[0])), abs(m(r[3] - r[1]))) > 5
        return ("corridoio oltre 5 m", 2, 0, 2, 0) if lungo else ("corridoio fino a 5 m", 1, 0, 1, 0)
    if classe in ("camera", "ordinaria"):
        a = area_locale(loc)
        fascia, liv = next((f, v) for lim, f, v in REQ_AREA if (a if a is not None else 15) <= lim)
        pr, pp, lu, tv = liv[i]
        if classe == "camera" and pr > 1:
            pr -= 1       # camere da letto: è ammessa una presa in meno (nota 10)
        return (fascia, pr, pp, lu, tv)
    return None


def dotazioni():
    rows = []
    if LAVORO:
        return rows
    nomi = list(OrderedDict.fromkeys(list(DOTAZ) + list(LOCALI) + [p[1] for p in PUNTI]))
    for loc in nomi:
        req = req_locale(loc)
        if req and req[0] == "-":
            continue
        if not req:
            rows.append([loc, "", "tipo non riconosciuto dal nome", "-", "-", "-", "-", "VERIFICARE"])
            continue
        lab, rp, rpp, rl, rtv = req
        pts = [p for p in PUNTI if p[1] == loc]
        np_ = sum(1 for p in pts if p[2] == "P") + (sum(1 for p in pts if p[2] == "PD") if lab == "lavanderia" else 0)
        npp = sum(1 for p in pts if p[2] == "P" and (0.85 <= p[5] <= 1.2))
        nl = sum(1 for p in pts if p[2] in ("L", "LED", "LC") and p[9] != "par")
        ntv = sum(1 for p in pts if p[2] == "MM" and p[9][1] > 0)
        area = area_locale(loc)
        area = "" if area is None else area
        ok = np_ >= rp and npp >= rpp and nl >= rl and ntv >= rtv
        rows.append([loc, area, lab, f"{np_} / {rp}", f"{npp} / {rpp}" if rpp else "-", f"{nl} / {rl}",
                     f"{ntv} / {rtv}" if rtv else "-", "OK" if ok else "VERIFICARE"])
    return rows

def quadro():
    ch = defaultdict(int)
    for p in PUNTI:
        if p[2] in ("L", "LED", "FAN", "LC") and p[9] != "par":
            ch[p[7]] += 1
    n_t = sum(1 for p in PUNTI if p[2] == "T")
    t_circ = defaultdict(int)
    for p in PUNTI:
        if p[2] == "T":
            t_circ[p[7]] += 1
    rit = sum(p[9][0] + 2 * p[9][1] for p in PUNTI if p[2] == "PU") + sum(1 for p in PUNTI if p[2] in ("PRS", "TIR"))
    if TRAD:   # comandi locali: niente moduli domotici nel quadro, relè e centraline stanno nelle scatole
        ch, t_circ = {}, {}
        rit = sum(g["rele"] for g in GRUPPI)
    n_mono = len(CIRCUITI) - len(CIRC_TRI)
    righe = [[f"Sezionatore generale 4P {'63' if STD['mont_kw'] <= 30 else '80' if STD['mont_kw'] <= 40 else '100'} A (senza differenziale: ogni linea ha il suo RCBO)", 4, ""],
             ["SPD tipo 2 trifase 3P+N", 4, "controllare sulla scheda se serve una protezione a monte"],
             ["Ripartitore a 4 poli", 4, "divide le tre fasi e il neutro tra i circuiti"]] if TRIFASE else [
             ["Sezionatore generale 2P 63 A (senza differenziale: ogni linea ha il suo RCBO)", 2, ""],
             ["SPD tipo 2 autoprotetto BTicino F10AP2 ", 2, "nessuna protezione a monte necessaria"]]
    righe.append([f"RCBO 1P+N 30 mA ({n_mono} circuiti)", 2 * n_mono, "2 moduli cad. (esistono anche da 1 modulo)"])
    n_tri, n_inv = len(CIRC_TRI - set(MOTORI)), sum(1 for v in MOTORI.values() if v.get("inv"))
    if n_tri:
        righe.append([f"RCBO 4P 30 mA ({n_tri} linee trifase)", 4 * n_tri, "4 moduli cad."])
    if MOTORI:
        n_dif = n_inv + (1 if len(MOTORI) > n_inv else 0)
        righe.append([f"Differenziale 4P per i motori ({n_dif})", 4 * n_dif, "tipo B per ogni motore con inverter"])
        righe.append([f"Salvamotore ({len(MOTORI)} motori)", 3 * len(MOTORI), "da tarare sulla corrente di targa"])
    pro4 = 0
    for c in sorted(ch):
        n = math.ceil(ch[c] / 4)
        pro4 += n
        righe.append([f"Shelly Pro 4PM su {c} ({ch[c]} canali)", 3 * n, f"{n} pz - alimentati DAL PROPRIO circuito"])
    dual = 0
    for c in sorted(t_circ):
        n = math.ceil(t_circ[c] / 2)
        dual += n
        righe.append([f"Shelly Pro Dual Cover PM su {c} ({t_circ[c]} tapparelle)", 3 * n,
                      f"{n} pz - pulsanti tapparella sullo stesso circuito"])
    righe.append(["Morsettiere N separate per circuito + PE", 4, ""] if TRAD else
                 ["Alimentatore 12/24 V DIN + morsettiere N separate per circuito + PE", 6, ""])
    tot = sum(r[1] for r in righe)
    righe.append(["TOTALE moduli", tot, ""])
    serve = max(tot * 1.3, tot + 2)      # stessa regola della schermata Quadro dell'app (CEI 64-8 37.4.1)
    taglia = next((t for t in (12, 18, 24, 36, 54, 72) if t >= serve), None)
    righe.append(["Con riserva 30% (minimo CEI 64-8 37.4.1)", math.ceil(serve),
                  f"-> quadro da incasso da {taglia} moduli" if taglia else "-> oltre 72 moduli: valutare un armadio o due quadri"])
    ingressi = pro4 * 4 + dual * 4
    return righe, rit, ingressi, ch, n_t

# ---------------------------------------------------------------------------
def excel(tubi, dv, Lm, dvm, std_info=None):
    wb = Workbook()
    hdr = Font(bold=True, color="FFFFFF")
    fill = PatternFill("solid", fgColor="305496")
    red = PatternFill("solid", fgColor="F8CBAD")

    def sheet(ws, header, rows, widths=None):
        ws.append(header)
        for c in ws[1]:
            c.font, c.fill = hdr, fill
            c.alignment = Alignment(wrap_text=True, vertical="center")
        for r in rows:
            ws.append(r)
        for i, w in enumerate(widths or [], 1):
            ws.column_dimensions[get_column_letter(i)].width = w
        ws.freeze_panes = "A2"

    ws = wb.active
    ws.title = "Riepilogo"
    agg = defaultdict(float)
    for tb in tubi:
        tipo = "PESANTE (pavimento)" if "pavimento" in tb["posa"] else "leggero (parete/controsoffitto)"
        uso = "Segnali" if tb["cat"] == "S" else "Energia"
        agg[(uso, tipo, tb["d"])] += tb["L"] * tb["n"] * SLACK_TUBO
    rows = [[k[0], k[1], f"Ø{k[2]}", round(v, 1), int(math.ceil(v / 25.0))] for k, v in sorted(agg.items())]
    rows.append(["TOTALE", "", "", round(sum(agg.values()), 1), ""])
    sheet(ws, ["Uso", "Tipo corrugato", "Diametro", "Metri (+10%)", "Rotoli da 25 m"], rows, [12, 34, 10, 14, 18])
    cav = defaultdict(float)
    for tb in tubi:
        for c in tb["cavi"]:
            cav[c] += tb["L"] * SLACK_CAVO + TERM
    ws.append([])
    ws.append(["CAVI", "Tipo", "", "Metri (+10% + term.)", "Matasse 100 m"])
    for c in ws[ws.max_row]:
        c.font = Font(bold=True)
    for k, v in sorted(cav.items()):
        ws.append(["", k, "", round(v), int(math.ceil(v / 100))])
    ws.append(["", "FS17: marrone/nero/grigio fasi e ritorni, BLU solo neutro, GIALLO-VERDE solo PE. Neutri numerati per circuito."])
    ws.append([])
    for r in nota("computo_riepilogo", [], mont_l_monte=L_GARAGE_MONT, mont_solaio=PIANO_GARAGE_EXTRA):
        ws.append(r if isinstance(r, list) else [r])
    ws.append([])
    ws.append(["SCATOLE", "Tipo", "", "Quantita'"])
    for c in ws[ws.max_row]:
        c.font = Font(bold=True)
    sc = defaultdict(int)
    for p in PUNTI:
        cn = CONTENUTO.get(p[0], ("-", []))[0]
        if cn in CAT_C and cn not in ("-", "SOFF"):
            sc[CAT_C[cn][1]] += 1
    for k, v in BOX_DB.items():
        if v[4] in CAT_C:
            sc[CAT_C[v[4]][1]] += 1
    for k, v in sc.items():
        ws.append(["", k, "", v])

    ws2 = wb.create_sheet("Corrugati")
    rows = []
    for tb in sorted(tubi, key=lambda t: (not t.get("dorsale", False), t["tratto"])):
        cnt = defaultdict(int)
        for c in tb["cavi"]:
            cnt[c] += 1
        v = tb.get("verif")
        rows.append([tb["tratto"], "Dorsale" if tb.get("dorsale") else "Calata/collegamento",
                     {"E15": "Luci/automazione", "E25": "Prese/dedicate", "E6": "Induzione", "S": "Segnali SELV", "E": "Montante"}[tb["cat"]],
                     tb["posa"], ", ".join(f"{n}x {k}" for k, n in cnt.items()), len(tb["cavi"]),
                     f"{tb['n']} x Ø{tb['d']}" if tb["n"] > 1 else f"Ø{tb['d']}", tb["fill"], round(tb["L"], 2),
                     round(tb["L"] * tb["n"] * SLACK_TUBO, 2),
                     v["nc"] if v else "", v["sez"] if v else "", v["k"] if v else "", v["Iz"] if v else "",
                     v["In"] if v else "", ("OK" if v["ok"] else "NO") if v else ""])
    sheet(ws2, ["Tratto", "Tipo", "Categoria", "Posa", "Cavi", "N. cavi", "Corrugato", "Riemp. %", "L (m)", "Tubo +10% (m)",
                "Circuiti per tubo", "Sez. mm²", "k raggr.(xk temp)", "Iz (A)", "In (A)", "Iz>=In"],
          rows, [22, 16, 15, 36, 50, 7, 11, 8, 8, 10, 9, 8, 10, 8, 7, 7])
    for r in ws2.iter_rows(min_row=2):
        if r[15].value == "NO":
            for c in r:
                c.fill = red

    wsT = wb.create_sheet("Tiratura cavi")
    CAT_N = {"E15": "Luci/automazione", "E25": "Prese/dedicate", "E6": "Induzione", "S": "Segnali SELV", "E": "Montante"}
    gr = OrderedDict()
    for tb in tubi:
        Lc = tb["L"] * SLACK_CAVO + TERM
        cond = tb.get("cond") or [(("Segnali" if tb["cat"] == "S" else "Altro"), c, None, "") for c in tb["cavi"]]
        for circ, ruolo, sez, dest in cond:
            if sez:
                k = (circ, tb["tratto"], CAT_N[tb["cat"]], bool(tb.get("dorsale")), RUOLO_TXT[ruolo],
                     COLORE_RUOLO[ruolo], f"FS17 {sez}")
            else:
                k = (circ, tb["tratto"], CAT_N[tb["cat"]], bool(tb.get("dorsale")), ruolo, "-", ruolo)
            g = gr.setdefault(k, [0, Lc, []])
            g[0] += 1
            if dest and dest not in g[2]:
                g[2].append(dest)
    ordc = {c: i for i, c in enumerate(list(CIRCUITI) + ["PE", "Altro", "Segnali"])}
    rows = []
    for k, (n, Lc, dests) in sorted(gr.items(), key=lambda kv: (ordc.get(kv[0][0], 99), not kv[0][3], kv[0][1], kv[0][4])):
        circ, tratto, cat, dors, ruolo, col, cavo = k
        rows.append([circ, tratto, cat, "Dorsale" if dors else "Calata/collegamento", ruolo, col, cavo, n,
                     round(Lc, 1), round(Lc * n, 1), ", ".join(dests)])
    sheet(wsT, ["Circuito", "Tratto", "Categoria", "Tipo", "Conduttore", "Colore", "Cavo", "N.", "m cad. (+10% +0,5)",
                "m totali", "Per i punti"], rows, [9, 22, 16, 18, 34, 13, 26, 5, 10, 10, 40])
    wsT.append([])
    wsT.append([(spagna.COLORI if es() else "Colori (CEI-UNEL 00722 / CEI 64-8 514.3): BLU solo neutro, GIALLO-VERDE solo PE. Fasi marrone ") +
                "(linee trifase: L1 marrone, L2 nero, L3 grigio); "
                "ritorni luce e salita motore nero; discesa motore e ritorni pulsanti grigio (convenzione di progetto)."])
    wsT.append(["Identificare in scatola fase e neutro di ogni circuito (etichette Cxx-F / Cxx-N): "
                "un neutro scambiato tra RCBO fa scattare il differenziale."])
    wsC = wb.create_sheet("Cavi per colore")
    pc = defaultdict(float)
    for r in rows:
        if r[6].startswith("FS17"):
            pc[(r[6], r[5])] += r[9]
    sheet(wsC, ["Cavo", "Colore", "Metri (+10% + term.)", "Matasse 100 m"],
          [[k[0], k[1], round(v), int(math.ceil(v / 100))] for k, v in
           sorted(pc.items(), key=lambda kv: (sezf(kv[0][0][5:]), kv[0][1]))], [14, 14, 18, 14])

    ws3 = wb.create_sheet("Punti")
    try:
        ox, oy = (float(v) for v in META.get("origine", "0,0").split(","))
    except ValueError:
        ox, oy = 0, 0
    orig = META.get("origine_nome")
    rows = []
    for p in PUNTI:
        pid, loc, t, x, y, z, box, circ, desc, ex = p
        rows.append([pid, loc, t, desc, circ, z, box, round(m(x - piano_di(x) * PASSO_PIANO - ox), 2), round(m(y - oy), 2), ", ".join(cavi_punto(p)),
                     f"luci={ex[0]} tapp={ex[1]}" if t == "PU" else "parallelo" if ex == "par" else "",
                     CONTENUTO.get(pid, ("-", []))[0],
                     ", ".join(f["c"] + (f" ({f['f']})" if f.get("f") else "") for f in CONTENUTO.get(pid, ("-", []))[1])] + ([nome_piano(x)] if len(PIANI) > 1 else []))
    sheet(ws3, ["ID", "Locale", "Tipo", "Descrizione", "Circuito", "Quota (m)", "Scatola", f"X (m da {orig})" if orig else "X (m dal bordo sinistro della piantina)",
                "Y (m)" if orig else "Y (m dal bordo superiore)",
                "Cavi calata", "Extra", "Contenitore", "Frutti"] + (["Piano"] if len(PIANI) > 1 else []), rows,
          [10, 16, 6, 55, 9, 9, 10, 12, 8, 50, 14, 10, 50] + ([16] if len(PIANI) > 1 else []))

    # serie civile: frutti, copriforo e placche dai contenitori
    fr_n, pl_n, copri = defaultdict(int), defaultdict(int), 0
    disp_frutto = defaultdict(list)   # tradizionale: (pulsantiera, frutto) -> dispositivi scelti dal calcolo
    for ch in CANALI:
        disp_frutto[(ch["pu"], ch["i"])].append(DISP[ch["disp"]][0])
    for g in GRUPPI:
        fr_n["RELE"] += g["rele"]
        fr_n["CENT_T"] += g["centraline"]
    for pid, (cn, frs) in CONTENUTO.items():
        for i, f in enumerate(frs):
            for c in disp_frutto.get((pid, i)) or [f["c"]]:
                fr_n[c] += 1
        c = CAT_C.get(cn)
        if c and c[2] and c[4]:
            pl_n[cn] += 1
            copri += max(0, c[2] - sum((CAT_F.get(f["c"]) or (0, 0, 0))[2] for f in frs))
    if copri:
        fr_n["COPRI"] += copri
    wsS = wb.create_sheet("Serie civile")
    rows = []
    for k, n in sorted(fr_n.items()):
        if not n:
            continue
        f = CAT_F.get(k) or (k, k, 0, "", 0, 0.0, "")
        rows.append(["Frutto", k, f[1], f[6], n, f[5], round(n * (f[5] or 0), 2)])
    for k, n in sorted(pl_n.items()):
        c = CAT_C[k]
        rows.append(["Placca + supporto", k, f"Placca e supporto {c[2]} moduli", "", n, c[4], round(n * c[4], 2)])
    sheet(wsS, ["Gruppo", "Codice", "Descrizione", "Riferimento", "Quantita'", "Prezzo unit. (EUR)", "Totale (EUR)"],
          rows, [18, 12, 50, 24, 10, 14, 12])
    wsS.append([])
    wsS.append(["Catalogo modificabile nell'app (Editor piantina > Catalogo). Copriforo calcolati sui moduli liberi."])

    if TRAD:
        wsK = wb.create_sheet("Comandi")
        rows = []
        for g in GRUPPI:
            rows.append([", ".join(g["ut"]), "luce" if g["kind"] == "L" else "tapparella", g["circ"], g["hub"],
                         ", ".join(f"{ch['pu']} #{ch['i'] + 1}" for ch in g["canali"]),
                         ", ".join(DISP_TXT[ch["disp"]] for ch in g["canali"]),
                         (f"relè passo-passo in {g['hub']}" if g["rele"] else
                          f"{g['centraline']} centralina/e in {g['hub']}" if g["centraline"] else "") +
                         (" - ATTENZIONE: gruppi di luci in parte uguali" if g["conflitto"] else "")])
        for ch in CANALI:
            if ch["g"] is None:
                rows.append(["(nessuna)", "luce" if ch["kind"] == "L" else "tapparella", ch["circ"], P[ch["pu"]][6],
                             f"{ch['pu']} #{ch['i'] + 1}", DISP_TXT[ch["disp"]], "comando da collegare sul disegno"])
        sheet(wsK, ["Utenze comandate", "Tipo", "Circuito", "Scatola di collegamento", "Comandi (pulsantiera #frutto)",
                    "Dispositivi", "Note"], rows, [28, 11, 9, 14, 34, 50, 40])
        wsK.append([])
        wsK.append(["1 punto di comando: interruttore. 2 punti: deviatori. 3 o piu': pulsanti + relè passo-passo "
                    "(o deviatori + invertitori). I collegamenti si fanno nella scatola di collegamento."])
    else:
        rows = righe_comandi_stella()
        if rows:
            wsK = wb.create_sheet("Comandi")
            sheet(wsK, ["Utenza", "Tipo", "Circuito", "Percorso fino al quadro", "Pulsante e ingresso", "Uscita del modulo e fili",
                        "Note"], rows, [12, 11, 9, 44, 60, 70, 60])
            wsK.append([])
            wsK.append(["Ogni modulo prende fase e neutro dal circuito che comanda. Dual Cover: S1-S2 comandano l'uscita 1, S3-S4 "
                        "l'uscita 2. Verso di salita e discesa da controllare alla prova."])

    ws4 = wb.create_sheet("Circuiti e cadute")
    sheet(ws4, ["Circuito", "Descrizione", "RCBO In (A)", "Ib (A)", "Sez. dorsale", "Sez. derivazione", "Punto piu' lontano",
                "L dorsale (m)", "L deriv. (m)", "dV linea %", "dV montante %", "dV totale %", f"<= {DV_MAX:g}%", "dV con I=In %"],
          dv, [8, 55, 9, 7, 9, 10, 12, 10, 10, 9, 10, 10, 7, 10])
    ws4.append([])
    ws4.append(["Montante %s, L = %.1f m (tratto a monte incluso), Ib = %.0f A (%g kW): dV = %.2f %%"
                % (cavo_montante(), Lm, corrente_montante(), STD["mont_kw"], dvm)])
    ws4.append(["rho = %.4f ohm mm²/m, cos phi = 1. Ib prese = In (cautelativo)." % RHO])

    wsV = wb.create_sheet("Standard e verifiche")
    passi, verif = std_info or ([], [])
    sheet(wsV, ["Esito", "Regola", "Oggetto", "Dettaglio"], verif, [12, 58, 22, 90])
    col_es = {"NO": red, "ATTENZIONE": PatternFill("solid", fgColor="FFE699"), "OK": PatternFill("solid", fgColor="C6EFCE")}
    for r in wsV.iter_rows(min_row=2):
        if r[0].value in col_es:
            r[0].fill = col_es[r[0].value]
    wsV.append([])
    wsV.append(["CIRCUITI", "Descrizione", "Standard (dors. / deriv.)", "Usato nel calcolo", "In (A)", "Ib (A)", "dV %"])
    for c in wsV[wsV.max_row]:
        c.font = Font(bold=True)
    dvc = {r[0]: r[11] for r in dv}
    for c, v in CIRCUITI.items():
        s0 = CIRCUITI_STD.get(c, v)
        wsV.append([c, v[0], f"{s0[3]} / {s0[4]}", f"{v[3]} / {v[4]}" + ("  (AUMENTATA)" if s0[3:5] != v[3:5] else ""),
                    v[1], v[5], dvc.get(c, "")])
    if passi:
        wsV.append([])
        wsV.append(["AUMENTI AUTOMATICI", "Da (dors. / deriv.)", "A", "Punto piu' lontano", "dV prima %"])
        for c in wsV[wsV.max_row]:
            c.font = Font(bold=True)
        for p in passi:
            wsV.append(p)
    wsV.append([])
    wsV.append(["STANDARD", "Valore"])
    for c in wsV[wsV.max_row]:
        c.font = Font(bold=True)
    for k, v in STD.items():
        wsV.append([k, str(v)])

    ws4b = wb.create_sheet("Quadro QPT")
    rows = []
    for c, (desc, In, tipo, sd, sc_, Ib) in CIRCUITI.items():
        rows.append([c, desc, f"Salvamotore per {MOTORI[c].get('kw'):g} kW sotto differenziale 4P tipo {tipo}" if c in MOTORI else f"RCBO {'4P' if c in CIRC_TRI else '1P+N'} C{In} 30 mA tipo {tipo}", "10 kA (verificare Icc)" if c in CIRC_TRI else "6 kA (verificare Icc)", f"{sd} / {sc_} mm²"])
    sheet(ws4b, ["Circuito", "Descrizione", "Protezione", "Potere di interruzione", "Sezione dorsale / derivazione"],
          rows, [8, 60, 30, 20, 26])
    righe, rit, ingressi, ch, n_t = quadro()
    ws4b.append([])
    ws4b.append(["Componente", "Moduli DIN", "Note"])
    for c in ws4b[ws4b.max_row]:
        c.font = Font(bold=True)
    for r in righe:
        ws4b.append(r)
    ws4b.append([])
    for t in nota("quadro", ([
        f"Ritorni pulsanti/sensori: {rit} - ingressi dei moduli domotici disponibili: {ingressi}. I pulsanti con la STESSA funzione da piu' punti si mettono in parallelo sullo stesso ingresso.",
        "Ogni modulo domotico va alimentato dal circuito che comanda: fase dei pulsanti dallo STESSO RCBO.",
    ] if SISTEMA == "stella" else [
        f"Comandi locali: {rit} relè passo-passo in scatola di derivazione (luci comandate da 3 o piu' punti).",
        "Fase di interruttori, deviatori e pulsanti dallo stesso RCBO della luce comandata.",
    ]) + [
        "Neutri: barre/morsetti separati per ogni RCBO. Un neutro scambiato fa scattare il differenziale.",
        "A monte (quadro del contatore): magnetotermico per il montante, senza differenziale o con differenziale selettivo tipo S.",
    ], rit=rit, ingressi=ingressi):
        ws4b.append([t])

    ws5 = wb.create_sheet("Dotazioni CEI")
    sheet(ws5, ["Locale", "Area (m²)", "Fascia CEI 64-8 cap. 37", "Punti presa (prog./min)", "di cui piano lavoro",
                "Punti luce", "Punti TV", "Esito"], dotazioni(), [18, 10, 26, 18, 16, 12, 10, 12])
    ws5.append([])
    for t in nota("dotazioni", [
            "Un punto presa = una scatola (anche con piu' frutti). Le prese dedicate (frigo, forno, lavastoviglie) non contano come prese di cucina.",
            f"Livello scelto: {LIVELLO} (1 = minimo obbligatorio, 2 = standard, 3 = domotico). Circuiti previsti: {len(CIRCUITI)}.",
            "Il livello 3 chiede anche almeno 4 funzioni domotiche integrate (es. luci, tapparelle, termoregolazione, antintrusione).",
            "Quadro più grande del 30% rispetto ai moduli installati (minimo 2 liberi). Tubo dedicato >= Ø20 per l'induzione. Postazione TV con 6 prese (soggiorno).",
            "Il tipo di ogni stanza si imposta toccando la stanza nell'app; altrimenti si ricava dal nome."],
            n_circuiti=len(CIRCUITI)):
        ws5.append([t])

    ws6 = wb.create_sheet("LED velette")
    sheet(ws6, ["Locale", "Strip (m)", f"Potenza {W_M} W/m (W)", "Alimentatore 24 V consigliato (W)", "Iniezioni alimentazione"],
          [list(r) for r in velette_dati(con_fisse=True)], [26, 10, 18, 30, 20])
    ws6.append([])
    for t in nota("led", [f"Strip LED 24 V da {W_M} W/m: alimentatore con il 25% di margine, iniezione ogni ~5 m."]):
        ws6.append([t])
    wsA = wb.create_sheet("Avvertenze")
    for t in spagna.AVVERTENZE + AVVERTENZE[-1:] if es() else AVVERTENZE:
        wsA.append([t])
    wsA.column_dimensions["A"].width = 140
    wsA["A1"].font = Font(bold=True, color="C00000", size=13)
    for ws in wb.worksheets:      # l'Excel non ha formule: un nome che comincia con «=» resta il testo scritto da chi usa l'app
        for riga in ws.iter_rows():
            for c in riga:
                if c.data_type == "f":
                    c.data_type, c.quotePrefix = "s", True
    wb.save(f"Computo_Impianto_PT_{VER}.xlsx")

AVVERTENZE = [
    "PROGETTAZIONE PRELIMINARE - NON SOSTITUISCE IL PROGETTO DI UN TECNICO ABILITATO",
    "Calcoli, dimensionamenti e verifiche CEI 64-8 di questo programma sono indicativi (portate CEI-UNEL 35024/1 posa B1,",
    "fattori di raggruppamento, caduta di tensione con cos phi = 1, quote e percorsi stimati dalla piantina).",
    "Prima dell'esecuzione l'impianto va verificato e dichiarato da un'impresa/tecnico abilitato (DM 37/08):",
    "potere di interruzione (Icc), coordinamento con il quadro a monte, impianto di terra, locali speciali (bagni, esterni).",
    "Prezzi e fornitori sono stime da aggiornare: controllali nel listino dell'app.",
]

# ---------------------------------------------------------------------------
if __name__ == "__main__":
    tubi, LINK, dv, Lm, dvm, passi = dimensiona()
    verif = verifiche_norme(tubi, dv)
    riga_posa = ("- Tutto a pavimento sotto massetto, risalite a parete." if a_pavimento()
                 else "- Pavimento: solo fascia 10 cm, corrugato PESANTE.")
    note_e = nota("tavola_energia", [
        "Criteri:",
        "- 1 RCBO per circuito: neutri separati per circuito.",
        "- Dorsali prese/dedicate fino alla scatola SD del locale,",
        "  derivazioni ai punti con i morsetti in SD.",
        "- Troppi circuiti in un tubo: tubi in parallelo (vedi Excel).",
    ] + ([
        "- Comandi locali: interruttori, deviatori e relè in scatola;",
        "  in dorsale solo fase e neutro dei circuiti.",
    ] if SISTEMA == "tradizionale" else [
        "- Comandi centralizzati nel quadro: ogni luce ha il suo",
        "  ritorno fino al quadro, i pulsanti un ingresso.",
    ]) + [
        riga_posa,
        "- Di tubo >= 1,5 x diametro del fascio.",
        "Posizioni INDICATIVE: adattare all'arredo.",
    ], riga_posa=riga_posa)
    note_s = nota("tavola_segnali", [
        "Criteri:",
        "- Segnali SELV sempre in tubi separati dall'energia.",
        "- Termostati e sensori a stella dalla loro centrale",
        "  (in alternativa bus in entra-esci: meno tubi).",
    ])
    for n in PIANI or [0]:      # una serie di tavole per piano: «…_v2.png» per il piano 0, «…_v2_P1.png» per gli altri
        coda = f"{VER}_P{n}" if n else VER
        disegna(tubi, {"E15", "E25", "E6", "E"}, f"Tavola_1_Energia_{coda}.png", "TAVOLA 1 - ENERGIA", note_e, n)
        disegna(tubi, {"S"}, f"Tavola_2_Segnali_{coda}.png", "TAVOLA 2 - SEGNALI / SELV", note_s, n)
        disegna_velette(f"Tavola_3_Velette_LED_{coda}.png", n)
    excel(tubi, dv, Lm, dvm, (passi, verif))
    for p in passi:
        print("Sezione aumentata:", p)
    for r in verif:
        if r[0] != "OK":
            print(r[0], "|", r[1], "|", r[2], "|", r[3])
    tot = defaultdict(float)
    for tb in tubi:
        tot[("S" if tb["cat"] == "S" else "E", "pav" if "pavimento" in tb["posa"] else "alto", tb["d"])] += tb["L"] * tb["n"] * SLACK_TUBO
    for k, v in sorted(tot.items()):
        print(k, round(v, 1))
    print("Verifiche portata NO:", [tb["tratto"] for tb in tubi if tb.get("verif") and not tb["verif"]["ok"]])
    for tb in tubi:
        if tb.get("dorsale") and tb.get("verif"):
            print(tb["tratto"], tb["cat"], tb["n"], "x", tb["d"], tb["verif"])
    for r in dv:
        print(r[0], r[6], r[9], r[11], r[12])
    for r in dotazioni():
        print(r)
    q = quadro()
    print("Quadro moduli:", q[0][-2:], "ritorni", q[1], "ingressi", q[2])
