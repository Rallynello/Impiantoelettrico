"""Da lanciare prima di ogni rilascio: python3 strumenti/versione.py
Controlla che i file elencati in sw.js esistano e aggiorna VERSIONE (impronta del contenuto): senza una versione nuova
i telefoni che hanno già l'app restano a quella vecchia. Con --controlla non scrive e segnala solo se è da aggiornare."""
import hashlib
import re
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent


def main():
    sw = RADICE / "sw.js"
    testo = sw.read_text(encoding="utf-8")
    elenco = re.search(r"const FILE = \[(.*?)\];", testo, re.S).group(1)
    impronta = hashlib.sha256(re.sub(r'const VERSIONE = "[^"]*"', "", testo).encode())
    for nome in re.findall(r'"([^"]+)"', elenco):
        impronta.update((RADICE / ("index.html" if nome == "./" else nome)).read_bytes())
    nuovo = re.sub(r'const VERSIONE = "[^"]*"', f'const VERSIONE = "{impronta.hexdigest()[:10]}"', testo)
    if nuovo == testo:
        print("Versione già aggiornata")
        return 0
    if "--controlla" in sys.argv:
        print("sw.js da aggiornare: lancia python3 strumenti/versione.py")
        return 1
    sw.write_text(nuovo, encoding="utf-8")
    print("Versione", impronta.hexdigest()[:10])
    return 0


if __name__ == "__main__":
    sys.exit(main())
