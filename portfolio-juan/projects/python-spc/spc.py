"""SPC · Control Estadístico de Procesos (carta de individuos I-MR).

Módulo en Python puro, sin dependencias. Calcula los límites de control y
detecta señales de "proceso fuera de control" con las reglas de Western Electric.

Uso en terminal:
    python spc.py datos.txt
    python spc.py datos.txt --lsl 9.5 --usl 10.5
"""
import json
import re
import sys
from statistics import mean

D2 = 1.128  # constante para estimar sigma con rango móvil de 2 puntos

RULES = {
    1: "1 punto fuera de 3σ",
    2: "2 de 3 puntos consecutivos fuera de 2σ (mismo lado)",
    3: "4 de 5 puntos consecutivos fuera de 1σ (mismo lado)",
    4: "8 puntos consecutivos del mismo lado de la media",
}


def parse_numbers(text):
    """Convierte un texto en lista de floats. Separadores: espacio, salto de línea, ',' o ';'."""
    parts = [p for p in re.split(r"[\s,;]+", text.strip()) if p]
    try:
        return [float(p) for p in parts]
    except ValueError as err:
        raise ValueError(f"Valor no numérico: {err}") from None


def moving_ranges(xs):
    return [abs(b - a) for a, b in zip(xs, xs[1:])]


def control_limits(xs):
    """Devuelve (centro, sigma). Sigma se estima con el rango móvil promedio."""
    if len(xs) < 2:
        raise ValueError("Se necesitan al menos 2 datos.")
    center = mean(xs)
    sigma = mean(moving_ranges(xs)) / D2
    return center, sigma


def detect_signals(xs, center, sigma):
    """Aplica las 4 reglas de Western Electric. Devuelve lista de dicts ordenada por índice."""
    if sigma == 0:
        return []
    z = [(x - center) / sigma for x in xs]
    found = []

    for i, zi in enumerate(z):
        # Regla 1
        if abs(zi) > 3:
            found.append((i, 1))

        # Regla 2: 2 de 3 > 2σ del mismo lado (el punto actual debe participar)
        if i >= 2:
            w = z[i - 2 : i + 1]
            for side in (1, -1):
                if side * zi > 2 and sum(1 for v in w if side * v > 2) >= 2:
                    found.append((i, 2))

        # Regla 3: 4 de 5 > 1σ del mismo lado
        if i >= 4:
            w = z[i - 4 : i + 1]
            for side in (1, -1):
                if side * zi > 1 and sum(1 for v in w if side * v > 1) >= 4:
                    found.append((i, 3))

        # Regla 4: 8 seguidos del mismo lado
        if i >= 7:
            w = z[i - 7 : i + 1]
            if all(v > 0 for v in w) or all(v < 0 for v in w):
                found.append((i, 4))

    found.sort()
    return [{"index": i, "rule": r, "message": RULES[r]} for i, r in found]


def capability(center, sigma, lsl=None, usl=None):
    """Cp y Cpk (usando sigma 'within'). Devuelve None si faltan límites o sigma es 0."""
    if sigma == 0 or (lsl is None and usl is None):
        return None
    result = {}
    if lsl is not None and usl is not None:
        if lsl >= usl:
            raise ValueError("El límite inferior debe ser menor que el superior.")
        result["cp"] = (usl - lsl) / (6 * sigma)
    sides = []
    if usl is not None:
        sides.append((usl - center) / (3 * sigma))
    if lsl is not None:
        sides.append((center - lsl) / (3 * sigma))
    result["cpk"] = min(sides)
    return result


def analyze(xs, lsl=None, usl=None):
    center, sigma = control_limits(xs)
    signals = detect_signals(xs, center, sigma)
    return {
        "n": len(xs),
        "values": xs,
        "center": center,
        "sigma": sigma,
        "ucl": center + 3 * sigma,
        "lcl": center - 3 * sigma,
        "moving_ranges": moving_ranges(xs),
        "signals": signals,
        "in_control": not signals,
        "capability": capability(center, sigma, lsl, usl),
    }


def analyze_json(text, lsl="", usl=""):
    """Punto de entrada para el navegador (Pyodide): recibe strings, devuelve JSON."""
    try:
        lo = float(lsl) if str(lsl).strip() else None
        hi = float(usl) if str(usl).strip() else None
        return json.dumps(analyze(parse_numbers(text), lo, hi))
    except ValueError as err:
        return json.dumps({"error": str(err)})


def _main(argv):
    if len(argv) < 2:
        print(__doc__)
        return 1
    opts = {"--lsl": None, "--usl": None}
    for k in opts:
        if k in argv:
            opts[k] = float(argv[argv.index(k) + 1])
    with open(argv[1], encoding="utf-8") as fh:
        res = analyze(parse_numbers(fh.read()), opts["--lsl"], opts["--usl"])
    print(f"n={res['n']}  media={res['center']:.4f}  sigma={res['sigma']:.4f}")
    print(f"LCL={res['lcl']:.4f}  UCL={res['ucl']:.4f}")
    if res["capability"]:
        print("Capacidad:", {k: round(v, 3) for k, v in res["capability"].items()})
    if res["in_control"]:
        print("✓ Proceso en control estadístico.")
    else:
        print(f"⚠ {len(res['signals'])} señal(es):")
        for s in res["signals"]:
            print(f"  punto #{s['index'] + 1}: regla {s['rule']} – {s['message']}")
    return 0


if __name__ == "__main__":
    sys.exit(_main(sys.argv))
