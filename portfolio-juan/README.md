# Portfolio · Juan Pablo Vismara

Sitio estático (HTML + CSS + JavaScript). No necesita servidor ni instalación.

## Subirlo a la web (gratis, 2 minutos)
- **Netlify Drop**: entrá a https://app.netlify.com/drop y arrastrá esta carpeta descomprimida.
- **GitHub Pages**: subí la carpeta a un repositorio → Settings → Pages → rama `main`, carpeta `/ (root)`.
- **Vercel / Cloudflare Pages**: importá el repositorio, sin comando de build, carpeta raíz.

## Personalizar
- Tus links de GitHub y LinkedIn: editá `LINKS` al inicio de `js/main.js` (los botones aparecen solos).
- Niveles de las skills: atributo `data-level` en `index.html` (ajustalos a tu nivel real).

## Proyectos
| Proyecto | Tecnología | Carpeta |
|---|---|---|
| Ritmos (secuenciador de batería) | JavaScript + Web Audio API | `projects/js-ritmos` |
| Turnos (planificador rotativo) | React 18 (ya compilado en `dist/`) | `projects/react-turnos` |
| SPC (control estadístico de procesos) | Python + Pyodide | `projects/python-spc` |

Tests: `cd projects/react-turnos && npm install && npm test` · `cd projects/python-spc && python -m unittest`
Recompilar React: `npm run build`. Tras editar `spc.py`: `python build.py`.
La demo de Python necesita internet (carga Pyodide desde un CDN).
