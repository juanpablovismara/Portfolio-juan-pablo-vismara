// Lógica pura del planificador (sin React) para poder testearla.
export const DAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
export const SHIFTS = {
  M: { label: "Mañana", hours: "06–14", rank: 0 },
  T: { label: "Tarde", hours: "14–22", rank: 1 },
  N: { label: "Noche", hours: "22–06", rank: 2 },
  L: { label: "Libre", hours: "—", rank: null }
};
export const CYCLE = ["", "M", "T", "N", "L"];
export const SHIFT_HOURS = 8;
export const MAX_WORK_DAYS = 5;

export const emptyWeek = () => Array(7).fill("");

/** Pasa al siguiente turno del ciclo: vacío → M → T → N → L → vacío */
export function nextShift(current) {
  return CYCLE[(CYCLE.indexOf(current) + 1) % CYCLE.length];
}

const works = s => s === "M" || s === "T" || s === "N";

/**
 * Analiza la grilla.
 * @param {string[][]} grid  grid[persona][día] = "M"|"T"|"N"|"L"|""
 * @param {{M:number,T:number,N:number}} minCover mínimo de personas por turno
 */
export function analyze(grid, minCover) {
  const person = grid.map(() => ({ rest: [], overDays: false, workDays: 0, hours: 0 }));
  grid.forEach((week, p) => {
    week.forEach((s, d) => {
      if (works(s)) { person[p].workDays++; person[p].hours += SHIFT_HOURS; }
      const nxt = week[d + 1];
      // volver a un turno "anterior" al día siguiente deja menos de 11 h de descanso
      if (works(s) && works(nxt) && SHIFTS[nxt].rank < SHIFTS[s].rank) {
        person[p].rest.push({ day: d + 1, from: s, to: nxt });
      }
    });
    person[p].overDays = person[p].workDays > MAX_WORK_DAYS;
  });

  const coverage = [];
  for (let d = 0; d < 7; d++) {
    for (const sh of ["M", "T", "N"]) {
      const have = grid.filter(w => w[d] === sh).length;
      const need = minCover[sh] ?? 0;
      if (have < need) coverage.push({ day: d, shift: sh, have, need });
    }
  }
  const problems = coverage.length + person.reduce((a, x) => a + x.rest.length + (x.overDays ? 1 : 0), 0);
  return { person, coverage, problems };
}

/**
 * Genera una rotación base: cada persona tiene un turno fijo (M/T/N alternando
 * según su posición) y dos días libres escalonados.
 */
export function autoRotate(count, shiftOffset = 0) {
  const types = ["M", "T", "N"];
  return Array.from({ length: count }, (_, p) => {
    const type = types[(p + shiftOffset) % 3];
    const off1 = p % 7, off2 = (p + 1) % 7;
    return Array.from({ length: 7 }, (_, d) => (d === off1 || d === off2 ? "L" : type));
  });
}

export function toCSV(names, grid) {
  const rows = [["Persona", ...DAYS, "Horas"]];
  grid.forEach((w, p) => rows.push([names[p], ...w.map(s => s || "-"), w.filter(works).length * SHIFT_HOURS]));
  return rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
}
