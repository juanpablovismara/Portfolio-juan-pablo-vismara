"use strict";
const $ = s => document.querySelector(s);
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
const RULE_COLOR = "#ff6b6b";

/* ---------- Datos de ejemplo (PRNG con semilla para que sean reproducibles) ---------- */
function rng(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function gauss(r) { return Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r()); }
const SAMPLES = {
  stable: () => { const r = rng(7);  return Array.from({ length: 30 }, () => 10 + .12 * gauss(r)); },
  spike:  () => { const r = rng(11); const a = Array.from({ length: 30 }, () => 10 + .12 * gauss(r)); a[19] = 10.9; return a; },
  drift:  () => { const r = rng(3);  return Array.from({ length: 30 }, (_, i) => 10 + (i > 14 ? .22 : 0) + .1 * gauss(r)); }
};
function setSample(name) {
  $("#data").value = SAMPLES[name]().map(v => v.toFixed(3)).join("  ");
  if (name === "stable") { $("#lsl").value = "9.6"; $("#usl").value = "10.4"; }
  if (!$("#run").disabled) run();
}

/* ---------- Pyodide ---------- */
let analyze = null;
async function boot() {
  $("#codeview").textContent = $("#spc-src").textContent.trim();
  setSample("stable");
  try {
    await new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = PYODIDE + "pyodide.js"; s.onload = ok; s.onerror = fail;
      document.head.appendChild(s);
    });
    const py = await loadPyodide({ indexURL: PYODIDE });
    py.runPython($("#spc-src").textContent);
    analyze = py.globals.get("analyze_json");
    $("#status").textContent = "✓ Python listo · versión " + py.runPython("import sys; sys.version.split()[0]");
    $("#status").className = "status ok";
    $("#run").disabled = false;
    run();
  } catch (e) {
    $("#status").textContent = "No se pudo cargar Python (¿sin conexión?). Podés correr spc.py en tu computadora: python spc.py datos.txt";
    $("#status").className = "status err";
  }
}

/* ---------- Render ---------- */
function run() {
  if (!analyze) return;
  const res = JSON.parse(analyze($("#data").value, $("#lsl").value, $("#usl").value));
  const verdict = $("#verdict");
  verdict.classList.remove("hidden");
  if (res.error) {
    verdict.className = "verdict bad"; verdict.textContent = "⚠ " + res.error;
    return;
  }
  verdict.className = "verdict " + (res.in_control ? "good" : "bad");
  verdict.textContent = res.in_control
    ? "✓ Proceso en control estadístico"
    : `⚠ ${res.signals.length} señal${res.signals.length > 1 ? "es" : ""} de proceso fuera de control`;

  const f = (v, d = 3) => Number(v).toFixed(d);
  const kp = [["n", res.n], ["Media", f(res.center)], ["Sigma", f(res.sigma, 4)], ["LCL", f(res.lcl)], ["UCL", f(res.ucl)]];
  if (res.capability) {
    if (res.capability.cp !== undefined) kp.push(["Cp", f(res.capability.cp, 2)]);
    kp.push(["Cpk", f(res.capability.cpk, 2)]);
  }
  $("#kpis").innerHTML = kp.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("");
  $("#signals").innerHTML = res.signals.map(s =>
    `<li>Punto <b>#${s.index + 1}</b> · regla ${s.rule}: ${s.message}</li>`).join("");
  draw(res);
}

function draw(res) {
  const c = $("#chart"), ctx = c.getContext("2d");
  const dpr = devicePixelRatio || 1, W = 720, H = 340;
  c.width = W * dpr; c.height = H * dpr; c.style.width = "100%"; c.style.height = "auto";
  const pad = { l: 52, r: 16, t: 14, b: 26 };
  const vals = res.values, flagged = new Set(res.signals.map(s => s.index));
  const lo = Math.min(res.lcl, ...vals) - res.sigma * .5, hi = Math.max(res.ucl, ...vals) + res.sigma * .5;
  const X = i => pad.l + i * (W - pad.l - pad.r) / Math.max(vals.length - 1, 1);
  const Y = v => pad.t + (hi - v) * (H - pad.t - pad.b) / (hi - lo || 1);

  function render(upto) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.font = "11px ui-monospace,monospace";
    // zonas ±1σ / ±2σ
    [[2, "rgba(255,180,84,.05)"], [1, "rgba(77,225,193,.07)"]].forEach(([k, col]) => {
      ctx.fillStyle = col;
      ctx.fillRect(pad.l, Y(res.center + k * res.sigma), W - pad.l - pad.r, Y(res.center - k * res.sigma) - Y(res.center + k * res.sigma));
    });
    // líneas de control
    const line = (v, color, dash, label) => {
      ctx.strokeStyle = color; ctx.setLineDash(dash); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(pad.l, Y(v)); ctx.lineTo(W - pad.r, Y(v)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = color; ctx.textAlign = "right"; ctx.fillText(label, pad.l - 6, Y(v) + 4);
    };
    line(res.ucl, RULE_COLOR, [6, 4], "UCL");
    line(res.center, "#8b93a7", [], "μ");
    line(res.lcl, RULE_COLOR, [6, 4], "LCL");
    // serie hasta el punto 'upto'
    ctx.strokeStyle = "#4de1c1"; ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i <= upto; i++) i ? ctx.lineTo(X(i), Y(vals[i])) : ctx.moveTo(X(i), Y(vals[i]));
    ctx.stroke();
    for (let i = 0; i <= upto; i++) {
      ctx.beginPath(); ctx.arc(X(i), Y(vals[i]), flagged.has(i) ? 5 : 3, 0, 6.283);
      ctx.fillStyle = flagged.has(i) ? RULE_COLOR : "#4de1c1"; ctx.fill();
    }
    // numeración del eje X cada 5 puntos
    ctx.fillStyle = "#8b93a7"; ctx.textAlign = "center";
    for (let i = 0; i < vals.length; i += 5) ctx.fillText(i + 1, X(i), H - 8);
  }

  const t0 = performance.now(), last = vals.length - 1;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return render(last);
  (function anim(now) {
    const k = Math.min((now - t0) / 700, 1);
    render(Math.round(k * last));
    if (k < 1) requestAnimationFrame(anim);
  })(t0);
}

$("#run").addEventListener("click", run);
document.querySelectorAll("[data-sample]").forEach(b => b.addEventListener("click", () => setSample(b.dataset.sample)));
boot();
