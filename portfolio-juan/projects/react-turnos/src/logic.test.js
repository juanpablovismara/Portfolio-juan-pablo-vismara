import test from "node:test";
import assert from "node:assert/strict";
import { analyze, autoRotate, nextShift, toCSV, emptyWeek } from "./logic.js";

const cover = { M: 1, T: 1, N: 1 };

test("nextShift recorre el ciclo completo", () => {
  assert.equal(nextShift(""), "M");
  assert.equal(nextShift("M"), "T");
  assert.equal(nextShift("T"), "N");
  assert.equal(nextShift("N"), "L");
  assert.equal(nextShift("L"), "");
});

test("detecta descanso insuficiente (Noche -> Mañana)", () => {
  const w = emptyWeek(); w[0] = "N"; w[1] = "M";
  const r = analyze([w], { M: 0, T: 0, N: 0 });
  assert.equal(r.person[0].rest.length, 1);
  assert.equal(r.person[0].rest[0].day, 1);
});

test("Mañana -> Tarde y Tarde -> Noche son válidos", () => {
  const w = ["M", "T", "N", "", "", "", ""];
  const r = analyze([w], { M: 0, T: 0, N: 0 });
  assert.equal(r.person[0].rest.length, 0);
});

test("marca más de 5 días trabajados", () => {
  const w = ["M", "M", "M", "M", "M", "M", "L"];
  const r = analyze([w], { M: 0, T: 0, N: 0 });
  assert.equal(r.person[0].overDays, true);
  assert.equal(r.person[0].hours, 48);
});

test("detecta falta de cobertura", () => {
  const r = analyze([emptyWeek()], { M: 1, T: 0, N: 0 });
  assert.equal(r.coverage.length, 7);
});

test("autoRotate con 6 personas cubre todos los turnos todos los días y no tiene conflictos", () => {
  const grid = autoRotate(6);
  const r = analyze(grid, cover);
  assert.equal(r.problems, 0);
});

test("toCSV escapa comillas y suma horas", () => {
  const csv = toCSV(['A "x"'], [["M", "M", "", "", "", "", ""]]);
  assert.match(csv, /"A ""x"""/);
  assert.match(csv, /"16"$/m);
});
