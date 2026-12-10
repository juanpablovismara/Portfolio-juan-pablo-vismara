/* ====== CONFIGURACIÓN: completá tus links y aparecen solos ====== */
const LINKS = {
  github: "",    // ej: "https://github.com/tu-usuario"
  linkedin: ""   // ej: "https://www.linkedin.com/in/tu-perfil"
};

/* ---------- Links opcionales ---------- */
for (const [id, url] of [["gh", LINKS.github], ["li", LINKS.linkedin]]) {
  const el = document.getElementById(id);
  if (url) { el.href = url; el.hidden = false; }
}
document.getElementById("year").textContent = new Date().getFullYear();

/* ---------- Texto que se escribe solo ---------- */
const phrases = [
  "Desarrollador Web Junior",
  "Frontend · React · JavaScript",
  "Python para automatizar y analizar",
  "Líder de equipos, ahora en tecnología"
];
const typed = document.getElementById("typed");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let p = 0, c = 0, del = false;
function type() {
  const word = phrases[p];
  typed.textContent = word.slice(0, c);
  if (!del && c === word.length) { del = true; return setTimeout(type, 1600); }
  if (del && c === 0) { del = false; p = (p + 1) % phrases.length; }
  c += del ? -1 : 1;
  setTimeout(type, del ? 28 : 65);
}
if (reduce) typed.textContent = phrases[0]; else type();

/* ---------- Reveal on scroll + barras + contadores ---------- */
const io = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target;
    el.classList.add("in");
    const bar = el.querySelector?.(".bar i");
    if (bar) bar.style.width = el.dataset.level + "%";
    el.querySelectorAll?.("[data-count]").forEach(countUp);
    io.unobserve(el);
  });
}, { threshold: .15 });
document.querySelectorAll(".reveal").forEach(el => io.observe(el));

function countUp(el) {
  const target = +el.dataset.count;
  const t0 = performance.now(), dur = 1400;
  (function step(t) {
    const k = Math.min((t - t0) / dur, 1);
    el.textContent = Math.round(target * (1 - Math.pow(1 - k, 3)));
    if (k < 1) requestAnimationFrame(step);
  })(t0);
}

/* ---------- Barra de progreso + nav ---------- */
const prog = document.getElementById("progress");
const nav = document.querySelector(".nav");
addEventListener("scroll", () => {
  const h = document.documentElement;
  prog.style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight) * 100) + "%";
  nav.classList.toggle("scrolled", h.scrollTop > 20);
}, { passive: true });

/* ---------- Tilt 3D en tarjetas de proyecto ---------- */
if (!reduce && matchMedia("(hover:hover)").matches) {
  document.querySelectorAll(".tilt").forEach(card => {
    card.addEventListener("mousemove", e => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5;
      const y = (e.clientY - r.top) / r.height - .5;
      card.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-4px)`;
    });
    card.addEventListener("mouseleave", () => { card.style.transform = ""; });
  });
}

/* ---------- Fondo: red de partículas ---------- */
const cv = document.getElementById("bg"), ctx = cv.getContext("2d");
let W, H, pts = [];
const mouse = { x: -999, y: -999 };
function resize() {
  W = cv.width = innerWidth; H = cv.height = innerHeight;
  const n = Math.min(90, Math.floor(W * H / 16000));
  pts = Array.from({ length: n }, () => ({
    x: Math.random() * W, y: Math.random() * H,
    vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35
  }));
}
addEventListener("resize", resize);
addEventListener("mousemove", e => { mouse.x = e.clientX; mouse.y = e.clientY; });
resize();
function frame() {
  ctx.clearRect(0, 0, W, H);
  for (const a of pts) {
    a.x += a.vx; a.y += a.vy;
    if (a.x < 0 || a.x > W) a.vx *= -1;
    if (a.y < 0 || a.y > H) a.vy *= -1;
    ctx.fillStyle = "rgba(255,180,84,.7)";
    ctx.beginPath(); ctx.arc(a.x, a.y, 1.6, 0, 6.283); ctx.fill();
    for (const b of pts) {
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < 130) {
        ctx.strokeStyle = `rgba(77,225,193,${(1 - d / 130) * .22})`;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y);
    if (dm < 160) {
      ctx.strokeStyle = `rgba(255,180,84,${(1 - dm / 160) * .5})`;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
    }
  }
  requestAnimationFrame(frame);
}
if (!reduce) frame();
