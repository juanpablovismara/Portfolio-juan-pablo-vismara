"use strict";
/* Ritmos · secuenciador de 16 pasos con Web Audio API (sin librerías) */

const STEPS = 16;
const TRACKS = [
  { id: "kick",  name: "Bombo",   color: "#ffb454" },
  { id: "snare", name: "Caja",    color: "#4de1c1" },
  { id: "hat",   name: "Hi-hat",  color: "#8ea0ff" },
  { id: "clap",  name: "Palmas",  color: "#ff8fb1" },
  { id: "tom",   name: "Tom",     color: "#c3f060" }
];

const PRESETS = {
  rock:   { kick: "1000001000100000", snare: "0000100000001000", hat: "1010101010101010", clap: "0000000000000000", tom: "0000000000000010" },
  house:  { kick: "1000100010001000", snare: "0000000000000000", hat: "0010001000100010", clap: "0000100000001000", tom: "0000000000000000" },
  hiphop: { kick: "1000000110100000", snare: "0000100000001000", hat: "1011101110111011", clap: "0000000000001000", tom: "0000000000000100" },
  cumbia: { kick: "1000100010001000", snare: "0010000100100001", hat: "1111111111111111", clap: "0000000000000000", tom: "0001000100010001" },
  clear:  { kick: "0".repeat(16), snare: "0".repeat(16), hat: "0".repeat(16), clap: "0".repeat(16), tom: "0".repeat(16) }
};

let pattern = {};
const $ = s => document.querySelector(s);
const grid = $("#grid");

/* ---------- UI ---------- */
function buildGrid() {
  grid.innerHTML = "";
  TRACKS.forEach(t => {
    const row = document.createElement("div");
    row.className = "row";
    row.innerHTML = `<span class="name">${t.name}</span>`;
    for (let i = 0; i < STEPS; i++) {
      const b = document.createElement("button");
      b.className = "step";
      b.style.setProperty("--c", t.color);
      b.dataset.track = t.id; b.dataset.i = i;
      b.setAttribute("aria-label", `${t.name} paso ${i + 1}`);
      b.addEventListener("click", () => toggle(t.id, i));
      row.appendChild(b);
    }
    grid.appendChild(row);
  });
  render();
}
function render() {
  document.querySelectorAll(".step").forEach(b => {
    b.classList.toggle("on", pattern[b.dataset.track][b.dataset.i] === "1");
  });
}
function toggle(track, i) {
  const s = pattern[track].split("");
  s[i] = s[i] === "1" ? "0" : "1";
  pattern[track] = s.join("");
  b(track, i).classList.toggle("on");
  if (ctx && s[i] === "1") voices[track](ctx.currentTime);  // preview al activar
}
const b = (t, i) => document.querySelector(`.step[data-track="${t}"][data-i="${i}"]`);
function setPattern(p) { pattern = JSON.parse(JSON.stringify(p)); render(); }

/* ---------- Audio ---------- */
let ctx, master, noiseBuf;
function initAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain();
  master.gain.value = $("#vol").value / 100;
  master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function osc(type, f0, f1, t, dur, gain) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + dur + .02);
}
function noise(t, dur, gain, filterType, freq) {
  const n = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  n.buffer = noiseBuf;
  f.type = filterType; f.frequency.value = freq;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  n.connect(f).connect(g).connect(master);
  n.start(t); n.stop(t + dur + .02);
}
const voices = {
  kick:  t => osc("sine", 150, 40, t, .35, 1),
  snare: t => { noise(t, .18, .7, "highpass", 1500); osc("triangle", 220, 120, t, .1, .5); },
  hat:   t => noise(t, .05, .35, "highpass", 7500),
  clap:  t => { [0, .012, .024].forEach(o => noise(t + o, .08, .45, "bandpass", 1800)); },
  tom:   t => osc("sine", 190, 90, t, .28, .8)
};

/* ---------- Scheduler (lookahead) ---------- */
let playing = false, step = 0, nextTime = 0, timer = null;
const queue = [];
function secPerStep() { return 60 / $("#bpm").value / 4; }
function schedule() {
  while (nextTime < ctx.currentTime + .12) {
    const swing = $("#swing").value / 100 * secPerStep() * .5;
    const t = nextTime + (step % 2 ? swing : 0);
    TRACKS.forEach(tr => { if (pattern[tr.id][step] === "1") voices[tr.id](t); });
    queue.push({ step, t });
    nextTime += secPerStep();
    step = (step + 1) % STEPS;
  }
}
let lastShown = -1;
function draw() {
  if (!playing) return;
  while (queue.length && queue[0].t <= ctx.currentTime) {
    const { step: s } = queue.shift();
    if (lastShown >= 0) document.querySelectorAll(`.step[data-i="${lastShown}"]`).forEach(e => e.classList.remove("now"));
    document.querySelectorAll(`.step[data-i="${s}"]`).forEach(e => e.classList.add("now"));
    lastShown = s;
  }
  requestAnimationFrame(draw);
}
function start() {
  initAudio();
  playing = true; step = 0; nextTime = ctx.currentTime + .05; queue.length = 0;
  timer = setInterval(schedule, 25);
  draw();
  $("#play").textContent = "■ Detener"; $("#play").classList.add("on");
}
function stop() {
  playing = false; clearInterval(timer);
  document.querySelectorAll(".now").forEach(e => e.classList.remove("now"));
  lastShown = -1;
  $("#play").textContent = "▶ Reproducir"; $("#play").classList.remove("on");
}

/* ---------- Eventos ---------- */
$("#play").addEventListener("click", () => playing ? stop() : start());
addEventListener("keydown", e => {
  if (e.code === "Space" && !/INPUT|BUTTON/.test(document.activeElement.tagName)) { e.preventDefault(); playing ? stop() : start(); }
});
$("#bpm").addEventListener("input", e => $("#bpmOut").textContent = e.target.value);
$("#swing").addEventListener("input", e => $("#swingOut").textContent = e.target.value + "%");
$("#vol").addEventListener("input", e => { if (master) master.gain.value = e.target.value / 100; });
document.querySelectorAll("[data-preset]").forEach(btn =>
  btn.addEventListener("click", () => setPattern(PRESETS[btn.dataset.preset])));
$("#random").addEventListener("click", () => {
  const p = {};
  const dens = { kick: .25, snare: .2, hat: .55, clap: .12, tom: .12 };
  TRACKS.forEach(t => p[t.id] = Array.from({ length: STEPS }, () => Math.random() < dens[t.id] ? "1" : "0").join(""));
  p.kick = "1" + p.kick.slice(1);
  setPattern(p);
});

/* Compartir patrón en la URL (#bpm.kick.snare.hat.clap.tom en hex) */
const toHex = s => parseInt(s, 2).toString(16).padStart(4, "0");
const fromHex = h => parseInt(h, 16).toString(2).padStart(16, "0");
$("#share").addEventListener("click", async () => {
  const h = [$("#bpm").value, ...TRACKS.map(t => toHex(pattern[t.id]))].join(".");
  const url = location.href.split("#")[0] + "#" + h;
  try { await navigator.clipboard.writeText(url); $("#share").textContent = "✅ ¡Link copiado!"; }
  catch { prompt("Copiá este link:", url); }
  setTimeout(() => $("#share").textContent = "🔗 Copiar link de mi patrón", 2000);
});
function loadFromHash() {
  const parts = location.hash.slice(1).split(".");
  if (parts.length !== TRACKS.length + 1 || !parts.slice(1).every(x => /^[0-9a-f]{4}$/i.test(x))) return false;
  const bpm = Math.min(200, Math.max(60, +parts[0] || 110));
  $("#bpm").value = bpm; $("#bpmOut").textContent = bpm;
  const p = {};
  TRACKS.forEach((t, i) => p[t.id] = fromHex(parts[i + 1]));
  setPattern(p);
  return true;
}

pattern = JSON.parse(JSON.stringify(PRESETS.hiphop));  // patrón inicial antes de dibujar la grilla
buildGrid();
loadFromHash();
