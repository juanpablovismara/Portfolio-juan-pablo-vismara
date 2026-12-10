"""Genera index.html incrustando spc.py en la página de demo.

Hace falta porque los navegadores no dejan leer archivos locales con fetch()
al abrir index.html con doble clic. Ejecutar luego de editar spc.py:

    python build.py
"""
from pathlib import Path

here = Path(__file__).parent
template = (here / "index.template.html").read_text(encoding="utf-8")
# En un <script> el contenido es texto crudo: no se escapa, solo se evita cerrar la etiqueta.
source = (here / "spc.py").read_text(encoding="utf-8").replace("</script", "<\\/script")

start, end = "/*SPC_PY_START*/", "/*SPC_PY_END*/"
head, rest = template.split(start)
_, tail = rest.split(end)
(here / "index.html").write_text(head + source + tail, encoding="utf-8")
print("index.html generado.")
