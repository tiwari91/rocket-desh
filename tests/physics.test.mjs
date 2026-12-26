import assert from "node:assert/strict"; import test from "node:test";
import { AREA, DRAG, EXHAUST, Flight, G0, WORLDS, autoFly, build, earthAir, idealSpeed, massOf } from "../js/physics.js";
import { MISSIONS, explain, guessRight, starsFor } from "../js/missions.js";
const near = (a, b, part, what) => assert.ok(Math.abs(a - b) <= Math.abs(b) * part, `${what}: game ${a}, formula ${b}`);
const empty = { name: "empty space", g: 0, radius: 6371e3, air: () => 0 }, flat = { name: "flat", g: G0, radius: 1e15, air: () => 0 };
const d1 = { engines: 3, fuel: 40, cargo: 2 }, d2 = { engines: 4, fuel: 60, cargo: 1, split: 6 };

test("mass adds up by hand", () => { assert.equal(massOf(build(d1)), 2000 + 40000 + 4000 + 1500 + 1000); assert.equal(massOf(build(d2)), 1000 + 54000 + 5400 + 2000 + 6000 + 600 + 200 + 1000); });
test("first acceleration is (push - weight) / mass", () => { const f = new Flight(d1, "noair"), m = massOf(build(d1)); f.step(1e-4); near(f.a, (900e3 - m * G0) / m, 1e-3, "a"); });
test("no gravity, no air: speed is the rocket equation", () => { for (const d of [ d1, d2 ]) { const f = new Flight(d, empty); while (f.burning || !f.last) { f.step(0.05); if (!f.burning) { f.dropPart(); } } near(f.v, idealSpeed(build(d)).total, 1e-6, "speed"); } });
test("steady gravity, no air: speed is the rocket equation minus g x time", () => { const f = new Flight(d1, flat), burn = 40000 / (900e3 / EXHAUST); while (f.burning) { f.step(0.05); } near(f.t, burn, 1e-9, "burn time"); near(f.v, idealSpeed(build(d1)).total - G0 * burn, 1e-6, "speed"); });
test("top height after the engine stops follows energy, with gravity that gets weaker", () => { const f = new Flight(d1, "noair"); while (f.burning) { f.step(0.05); } const R = WORLDS.earth.radius, r = R + f.h, r2 = 1 / (1 / r - f.v ** 2 / (2 * G0 * R * R)); while (!f.end) { f.step(0.05); } near(f.topH, r2 - R, 1e-4, "top"); });
test("falling in steady air follows the exact formula v = vt x tanh(g t / vt)", () => { const f = new Flight(d1, { name: "steady air", g: G0, radius: 1e15, air: () => 1.2 }, { maxQ: Infinity }); f.fuel = [ 0 ]; f.h = 20000; f.lifted = 0; f.v = 0; const m = f.mass; for (let i = 0; i < 3000; i++) { f.end = null; f.step(0.02); } const vt = Math.sqrt(2 * m * G0 / (1.2 * DRAG * AREA)); near(-f.v, vt * Math.tanh(G0 * 60 / vt), 1e-4, "fall speed"); });
test("speed at the end of fuel = engine gain - gravity - air, for one and two parts", () => { for (const d of [ d1, d2, { engines: 1, fuel: 40, cargo: 2 } ]) { const f = autoFly(d, "earth"); near(f.fuelEndV, f.gain - f.gravityLoss - f.dragLoss, 2e-3, "sum"); near(f.gain, idealSpeed(build(d)).total, 1e-6, "gain"); } });
test("air model gives the known sea-level density and joins without big jumps", () => { near(earthAir(0), 1.225, 0.01, "density"); for (const h of [ 11000, 25000 ]) { near(earthAir(h + 0.1), earthAir(h - 0.1), 0.02, `join at ${h}`); } });
test("a smaller time step does not change the answer", () => { for (const d of [ d1, d2 ]) { near(autoFly(d, "earth", { dt: 0.1 }).topH, autoFly(d, "earth", { dt: 0.01 }).topH, 2e-3, "top"); } });
test("a heavy rocket waits, and leaves when weight falls to the push", () => { const d = { engines: 1, fuel: 40, cargo: 2 }, f = autoFly(d, "earth"); near(f.lifted, (massOf(build(d)) - 300e3 / G0) / (300e3 / EXHAUST), 0.01, "wait"); });
test("missions: the start design fails, three stars are possible, and mission 2 needs two parts", () => {
	for (const m of Object.values(MISSIONS).filter(x => x.stars)) {
		assert.ok(starsFor(m, autoFly(m.start, "earth"), m.start) < 2, `${m.id} is too easy`); let best = 0, one = 0;
		for (let e = 1; e <= 5; e++) { for (const fuel of m.fuelFixed ? [ m.start.fuel ] : [ 5, 10, 15, 20, 25, 30, 40, 60, 80, 100 ]) { for (const split of m.two ? [ 0, 2, 4, 6, 8, 12, 20, 30 ] : [ 0 ]) { const d = { ...m.start, engines: e, fuel, split }, s = starsFor(m, autoFly(d, "earth", { throttle: f => (f.forces.q > 45e3 ? 0.5 : 1) }), d); best = Math.max(best, s); if (!split) { one = Math.max(one, s); } } } }
		assert.equal(best, 3, m.id); if (m.two) { assert.ok(one < 2, "one part must not win"); }
	}
});
test("every kind of flight gets a reason and a hint", () => { const seen = new Set(); for (const world of Object.keys(WORLDS)) { for (const engines of [ 1, 3, 5 ]) { for (const fuel of [ 5, 40, 100 ]) { for (const split of [ 0, 4, 30 ]) { if (split >= fuel) { continue; } const d = { engines, fuel, cargo: 2, split }, x = explain(autoFly(d, world), d, world); assert.ok(x.title && x.why && x.hint && !/NaN|undefined|Infinity/.test(JSON.stringify(x)), JSON.stringify(x)); seen.add(x.kind); } } } } for (const k of [ "broke", "waited", "top" ]) { assert.ok(seen.has(k), k); } });
test("exactly one height guess is right for every flight, also when the rocket escapes", () => { for (const m of Object.values(MISSIONS)) { for (const f of [ { end: "far", topH: 869e3 }, { end: "top", topH: 0 }, { end: "top", topH: 400e3 }, { end: "top", topH: 5e6 } ]) { assert.equal(m.guesses.filter(g => guessRight(g, f)).length, 1); } assert.ok(guessRight(m.guesses[2], { end: "far", topH: 869e3 })); } });
