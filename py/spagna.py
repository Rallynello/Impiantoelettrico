# -*- coding: utf-8 -*-
"""Regole della Spagna per il motore di calcolo: Reglamento electrotécnico para baja tensión (REBT, RD 842/2002), testo
pubblico del BOE. Le verifiche sul disegno e sul quadro sono in js/spagna.js; qui portate, tubi, circuiti e titoli."""

DV_MAX = 3.0        # % ITC-BT-25, apdo. 3: circuiti interni, alla corrente nominale dell'interruttore
DV_AUTO = 5.0       # % ITC-BT-52, apdo. 5: circuito per la ricarica dell'auto
# Cavi unipolari PVC in tubo nel muro (metodo B1), 40 °C: guida tecnica BT-19, tabella A
IZ0 = {"1,5": 15.0, "2,5": 21.0, "4": 27.0, "6": 36.0, "10": 50.0}
IZ3 = {"1,5": 13.5, "2,5": 18.5, "4": 24.0, "6": 32.0, "10": 44.0}
# Più circuiti nello stesso tubo: guida tecnica BT-19, tabella E
KGR = {1: 1.0, 2: 0.80, 3: 0.70, 4: 0.70, 6: 0.55, 9: 0.50, 12: 0.45, 16: 0.40, 20: 0.40}
# Ø esterno minimo dei tubi nel muro con 1-5 fili uguali: ITC-BT-21, tabella 5
TUBI = {"1,5": (12, 12, 16, 16, 20), "2,5": (12, 16, 20, 20, 20), "4": (12, 16, 20, 20, 25),
        "6": (12, 16, 25, 25, 25), "10": (16, 25, 25, 32, 32)}


def tubo_ok(cavi, diametri, d, di):
    """ITC-BT-21: fino a 5 fili uguali vale la tabella 5; oltre, o con sezioni diverse, l'area interna del tubo è almeno
    3 volte quella occupata dai fili. cavi: nomi; diametri: nome -> Ø esterno."""
    if len(cavi) <= 5 and len(set(cavi)) == 1 and cavi[0].startswith("FS17 "):
        return d >= TUBI[cavi[0][5:]][len(cavi) - 1]
    return di ** 2 >= 3 * sum(diametri[c] ** 2 for c in cavi)


# Circuiti della ITC-BT-25, tabella 1: descrizione, In, tipo RCD, dorsale, derivazione, carico previsto
CIRCUITI = [
    ("Luci (C1)", 10, "A", "1,5", "1,5", 4),
    ("Prese e frigorifero (C2)", 16, "A", "2,5", "2,5", 10),
    ("Cucina e forno (C3)", 25, "A", "6", "6", 24),
    ("Lavatrice (C4)", 16, "A", "2,5", "2,5", 10),
    ("Lavastoviglie (C4)", 16, "A", "2,5", "2,5", 10),
    ("Scaldabagno (C4)", 16, "A", "2,5", "2,5", 10),
    ("Prese bagno e piano cucina (C5)", 16, "A", "2,5", "2,5", 10),
    ("Climatizzazione (C9)", 25, "A", "6", "6", 20),
    ("Asciugatrice (C10)", 16, "A", "2,5", "2,5", 10),
    ("Ricarica auto (C13)", 32, "A", "6", "6", 32),
    ("Esterni, cancello e irrigazione", 16, "A", "2,5", "2,5", 10),
]
MASSIMI = {"Luci (C1)": 30, "Prese e frigorifero (C2)": 20, "Cucina e forno (C3)": 2, "Lavatrice (C4)": 1,
           "Lavastoviglie (C4)": 1, "Scaldabagno (C4)": 1, "Prese bagno e piano cucina (C5)": 6,
           "Asciugatrice (C10)": 1, "Ricarica auto (C13)": 1}
PAROLE = ((("ricarica", "wallbox", "colonnina"), "Ricarica auto (C13)"), (("boiler", "scaldabagno", "scaldacqua"), "Scaldabagno (C4)"),
          (("lavastoviglie",), "Lavastoviglie (C4)"), (("asciugatrice",), "Asciugatrice (C10)"), (("lavatrice",), "Lavatrice (C4)"),
          (("forno", "piano cottura"), "Cucina e forno (C3)"),
          (("cancello", "irrigaz", "pompa sommersa", "pozzo", "basculante"), "Esterni, cancello e irrigazione"))


def circuito(tipo, cat, z, ha_nome, ha_stanza):
    """Circuito della ITC-BT-25 per un punto. ha_nome / ha_stanza: funzioni (parole) -> vero se compaiono."""
    if tipo in ("PD", "AUX"):
        for parole, circ in PAROLE:
            if ha_nome(parole):
                return circ
    if tipo == "IND":
        return "Cucina e forno (C3)"
    if tipo == "AC":
        return "Climatizzazione (C9)"
    if cat == "E25" or tipo in ("P", "PD", "AUX", "PRJ", "CAL"):
        bagno, cucina = ha_stanza(("bagno", "wc")), ha_stanza(("cucina", "cottura"))
        return "Prese bagno e piano cucina (C5)" if tipo == "P" and (bagno or cucina and 0.85 <= z <= 1.2) else "Prese e frigorifero (C2)"
    return "Luci (C1)"


REGOLE = {
    "iz": "REBT ITC-BT-19 e 22 - Ib <= In <= Iz",
    "prese": "REBT ITC-BT-25 - prese 16 A protette da In <= 16 A",
    "rag": "REBT ITC-BT-19 - portata con raggruppamento a 40 °C",
    "dv": "REBT ITC-BT-25 - caduta di tensione <= 3%",
    "sez": "REBT ITC-BT-25 - sezione minima 1,5 mm² (prese 16 A: 2,5 mm²)",
    "n": "REBT ITC-BT-19 - neutro con la stessa sezione della fase",
    "pe": "REBT ITC-BT-19 - PE >= fase piu' grande nello stesso tubo",
    "tubo": "REBT ITC-BT-21 - tubo abbastanza grande per i cavi",
    "sep": "Buona tecnica - energia e segnali SELV in tubi separati",
    "col": "REBT ITC-BT-19 - blu solo neutro, giallo-verde solo PE",
}
COLORI = "Colori (REBT ITC-BT-19): BLU solo neutro, GIALLO-VERDE solo PE. Fasi marrone "
AVVERTENZE = [
    "PROGETTAZIONE PRELIMINARE - NON SOSTITUISCE IL PROGETTO DI UN TECNICO ABILITATO",
    "Calcoli e verifiche secondo il REBT (RD 842/2002) sono indicativi: portate a 40 °C, cavi PVC in tubo nel muro,",
    "fattori di raggruppamento, caduta di tensione con cos phi = 1, quote e percorsi stimati dalla piantina.",
    "Prima dell'esecuzione l'impianto va verificato da un'impresa installatrice abilitata, che rilascia il certificato di installazione (ITC-BT-04):",
    "potere di interruzione (Icc), coordinamento con la linea dal contatore, impianto di terra, locali speciali (bagni, esterni).",
]
