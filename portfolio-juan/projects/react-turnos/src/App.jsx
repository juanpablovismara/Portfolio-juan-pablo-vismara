import { useEffect, useMemo, useState } from "react";
import { DAYS, SHIFTS, MAX_WORK_DAYS, analyze, autoRotate, emptyWeek, nextShift, toCSV } from "./logic.js";

const KEY = "turnos-v1";
const DEFAULT_NAMES = ["Ana", "Bruno", "Carla", "Diego", "Elena", "Fede"];

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.names) && Array.isArray(s.grid) && s.minCover) return s;
  } catch { /* sin datos guardados */ }
  return { names: DEFAULT_NAMES, grid: autoRotate(DEFAULT_NAMES.length), minCover: { M: 1, T: 1, N: 1 } };
}

function Cell({ value, bad, onClick }) {
  return (
    <button
      className={`cell s-${value || "none"} ${bad ? "bad" : ""}`}
      onClick={onClick}
      title={value ? `${SHIFTS[value].label} ${SHIFTS[value].hours}` : "Sin asignar"}
    >
      {value || "·"}
    </button>
  );
}

export default function App() {
  const [state, setState] = useState(load);
  const { names, grid, minCover } = state;
  const result = useMemo(() => analyze(grid, minCover), [grid, minCover]);

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* modo privado */ }
  }, [state]);

  const set = patch => setState(s => ({ ...s, ...patch }));

  const cycle = (p, d) =>
    set({ grid: grid.map((w, i) => (i === p ? w.map((s, j) => (j === d ? nextShift(s) : s)) : w)) });
  const rename = (p, v) => set({ names: names.map((n, i) => (i === p ? v : n)) });
  const addPerson = () => set({ names: [...names, `Persona ${names.length + 1}`], grid: [...grid, emptyWeek()] });
  const removePerson = p => set({ names: names.filter((_, i) => i !== p), grid: grid.filter((_, i) => i !== p) });
  const rotate = () => set({ grid: autoRotate(names.length, Math.floor(Math.random() * 3)) });
  const clear = () => set({ grid: names.map(emptyWeek) });
  const setCover = (sh, v) => set({ minCover: { ...minCover, [sh]: Math.max(0, Math.min(20, +v || 0)) } });

  const exportCSV = () => {
    const url = URL.createObjectURL(new Blob(["﻿" + toCSV(names, grid)], { type: "text/csv;charset=utf-8" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "turnos-semana.csv" });
    a.click();
    URL.revokeObjectURL(url);
  };

  const covBad = (d, sh) => result.coverage.find(c => c.day === d && c.shift === sh);
  const restBad = (p, d) => result.person[p].rest.some(r => r.day === d || r.day - 1 === d);

  return (
    <div className="wrap">
      <a className="back" href="../../index.html#proyectos">← Volver al portfolio</a>
      <h1>Turnos</h1>
      <p className="sub">
        Hacé clic en una celda para cambiar el turno (M → T → N → Libre). El planificador avisa si alguien tiene menos de
        11 h de descanso, trabaja más de {MAX_WORK_DAYS} días o falta cobertura.
      </p>

      <div className="toolbar">
        <button className="primary" onClick={rotate}>↻ Generar rotación</button>
        <button onClick={clear}>Limpiar</button>
        <button onClick={addPerson}>+ Persona</button>
        <button onClick={exportCSV}>⬇ Exportar CSV</button>
        <span className={`badge ${result.problems ? "warn" : "ok"}`}>
          {result.problems ? `⚠ ${result.problems} problema${result.problems > 1 ? "s" : ""}` : "✓ Sin problemas"}
        </span>
      </div>

      <div className="cover">
        <span>Mínimo por turno:</span>
        {["M", "T", "N"].map(sh => (
          <label key={sh}>
            {SHIFTS[sh].label}
            <input type="number" min="0" max="20" value={minCover[sh]} onChange={e => setCover(sh, e.target.value)} />
          </label>
        ))}
      </div>

      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Equipo</th>
              {DAYS.map(d => <th key={d}>{d}</th>)}
              <th>Horas</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {names.map((name, p) => (
              <tr key={p}>
                <td>
                  <input className="name" value={name} onChange={e => rename(p, e.target.value)} aria-label={`Nombre persona ${p + 1}`} />
                </td>
                {grid[p].map((s, d) => (
                  <td key={d}><Cell value={s} bad={restBad(p, d)} onClick={() => cycle(p, d)} /></td>
                ))}
                <td className={`hours ${result.person[p].overDays ? "over" : ""}`}>{result.person[p].hours} h</td>
                <td><button className="x" onClick={() => removePerson(p)} aria-label={`Quitar a ${name}`}>✕</button></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {["M", "T", "N"].map(sh => (
              <tr key={sh}>
                <th className="cov-label">{SHIFTS[sh].label} <small>{SHIFTS[sh].hours}</small></th>
                {DAYS.map((_, d) => {
                  const have = grid.filter(w => w[d] === sh).length;
                  const bad = covBad(d, sh);
                  return <td key={d} className={`cov ${bad ? "lack" : ""}`}>{have}/{minCover[sh]}</td>;
                })}
                <td colSpan="2" />
              </tr>
            ))}
          </tfoot>
        </table>
      </div>

      {result.problems > 0 && (
        <ul className="issues">
          {result.coverage.map((c, i) => (
            <li key={"c" + i}>Falta cobertura: <b>{DAYS[c.day]}</b> turno {SHIFTS[c.shift].label} ({c.have}/{c.need}).</li>
          ))}
          {result.person.flatMap((x, p) => [
            ...x.rest.map((r, i) => (
              <li key={`r${p}-${i}`}><b>{names[p]}</b>: pasa de {SHIFTS[r.from].label} a {SHIFTS[r.to].label} el {DAYS[r.day]} (descanso menor a 11 h).</li>
            )),
            ...(x.overDays ? [<li key={"o" + p}><b>{names[p]}</b> trabaja {x.workDays} días (máximo {MAX_WORK_DAYS}).</li>] : [])
          ])}
        </ul>
      )}

      <div className="legend">
        {["M", "T", "N", "L"].map(k => (
          <span key={k}><i className={`dot s-${k}`} /> {k} · {SHIFTS[k].label} {SHIFTS[k].hours}</span>
        ))}
      </div>
    </div>
  );
}
