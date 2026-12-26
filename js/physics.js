// Straight-up rocket flight. SI units everywhere: kg, m, s, N, Pa.
// What is simpler than real life is listed in SIMPLER at the end of this file.
export const G0 = 9.80665;

export const EXHAUST = 2900; // exhaust speed in m/s, close to a kerosene engine
export const ENGINE = { thrust: 300e3, mass: 500, exhaust: EXHAUST };
export const TOP_ENGINE = { thrust: 100e3, mass: 200, exhaust: EXHAUST };
export const COLD_ENGINE = { thrust: 200e3, mass: 600, exhaust: 4300 }; // burns very cold liquid hydrogen, which leaves the engine faster
export const TANK = 0.1; // kg of empty tank for each kg of fuel
export const BODY = 1000; // nose, fins and computer
export const AREA = Math.PI * 1.2 ** 2; // body 2.4 m wide
export const DRAG = 0.3;
export const MAX_Q = 60e3; // this rocket breaks above this air push

// Metric Earth atmosphere model from NASA Glenn Research Center.
export function earthAir(h) {
	if (h > 120e3) { return 0; }
	let t, p;
	if (h < 11000) { t = 15.04 - 0.00649 * h; p = 101.29 * ((t + 273.1) / 288.08) ** 5.256; }
	else if (h < 25000) { t = -56.46; p = 22.65 * Math.exp(1.73 - 0.000157 * h); }
	else { t = -131.21 + 0.00299 * h; p = 2.488 * ((t + 273.1) / 216.6) ** -11.388; }
	return p / (0.2869 * (t + 273.1));
}

export const WORLDS = {
	earth: { name: "Earth", g: G0, radius: 6371e3, air: earthAir },
	noair: { name: "Earth, no air", g: G0, radius: 6371e3, air: () => 0 },
	moon: { name: "Moon", g: 1.62, radius: 1737.4e3, air: () => 0 },
	mars: { name: "Mars", g: 3.71, radius: 3389.5e3, air: h => (h > 120e3 ? 0 : 0.02 * Math.exp(-h / 11100)) },
};

const part = (engine, count, fuel, body = 0) => ({ thrust: engine.thrust * count, exhaust: engine.exhaust, fuel, empty: engine.mass * count + fuel * TANK + body, count });

// design: { engines, fuel, cargo, split }. Masses in tonnes. split is the fuel in the top part (0 = one part).
export function build({ engines, fuel, cargo, split = 0, cold = false }) {
	const parts = [ part(ENGINE, engines, (fuel - split) * 1000, split ? 0 : BODY) ];
	if (split) { parts.push(part(cold ? COLD_ENGINE : TOP_ENGINE, 1, split * 1000, BODY)); }
	return { parts, cargo: cargo * 1000 };
}

export const massOf = r => r.cargo + r.parts.reduce((s, p) => s + p.fuel + p.empty, 0);

// Tsiolkovsky's rocket equation, added up for all parts.
export function idealSpeed(rocket) {
	let above = massOf(rocket), total = 0;
	const steps = [];
	for (const p of rocket.parts) {
		const full = above, empty = above - p.fuel, dv = p.exhaust * Math.log(full / empty);
		steps.push({ full, empty, dv }); total += dv; above = empty - p.empty;
	}
	return { total, steps };
}

export class Flight {
	constructor(design, world = "earth", { maxQ = MAX_Q } = {}) {
		this.rocket = build(design); this.world = typeof world === "string" ? WORLDS[world] : world; this.maxQ = maxQ;
		this.t = 0; this.h = 0; this.v = 0; this.a = 0; this.stage = 0; this.throttle = 1;
		this.fuel = this.rocket.parts.map(p => p.fuel);
		this.lifted = null; this.topH = 0; this.topV = 0; this.topQ = 0; this.gravityLoss = 0; this.dragLoss = 0; this.gain = 0; this.fuelEndV = null; this.fell = false; this.end = null; this.wasted = 0;
		this.forces = this.look();
	}
	get part() { return this.rocket.parts[this.stage]; }
	get mass() { let m = this.rocket.cargo; for (let i = this.stage; i < this.fuel.length; i++) { m += this.fuel[i] + this.rocket.parts[i].empty; } return m; }
	get burning() { return this.fuel[this.stage] > 0; }
	get last() { return this.stage === this.fuel.length - 1; }
	gravity(h = this.h) { return this.world.g * (this.world.radius / (this.world.radius + h)) ** 2; }
	drag(h = this.h, v = this.v) { return -0.5 * this.world.air(h) * v * Math.abs(v) * DRAG * AREA; }
	look() {
		const m = this.mass;
		return { thrust: this.burning ? this.part.thrust * this.throttle : 0, weight: m * this.gravity(), drag: this.drag(), mass: m, q: 0.5 * this.world.air(this.h) * this.v ** 2 };
	}
	dropPart() {
		if (this.end || this.last) { return false; }
		this.wasted += this.fuel[this.stage]; this.stage++; this.forces = this.look(); return true;
	}
	// One small time step with the Runge-Kutta 4 method. The step is cut exactly where the fuel ends.
	step(dt) {
		if (this.end) { return; }
		const thrust = this.burning ? this.part.thrust * this.throttle : 0, flow = thrust / this.part.exhaust;
		if (flow) { dt = Math.min(dt, this.fuel[this.stage] / flow); }
		const m0 = this.mass, up = (s, h, v) => (thrust + this.drag(h, v)) / (m0 - flow * s) - this.gravity(h);
		const onPad = this.h <= 0 && thrust <= m0 * this.gravity(0);
		const before = { h: this.h, v: this.v };
		if (onPad) { this.v = 0; this.h = 0; this.a = 0; }
		else {
			const { h, v } = this, a1 = up(0, h, v), v2 = v + a1 * dt / 2, a2 = up(dt / 2, h + v * dt / 2, v2), v3 = v + a2 * dt / 2, a3 = up(dt / 2, h + v2 * dt / 2, v3), v4 = v + a3 * dt, a4 = up(dt, h + v3 * dt, v4);
			this.h = h + dt * (v + 2 * v2 + 2 * v3 + v4) / 6; this.v = v + dt * (a1 + 2 * a2 + 2 * a3 + a4) / 6; this.a = (this.v - v) / dt;
			if (this.lifted === null) { this.lifted = this.t; }
		}
		// Where the speed goes: gain from the engine, minus gravity, minus air. Counted until the last fuel is gone.
		if (!(this.last && !flow)) {
			const push = flow ? this.part.exhaust * Math.log(m0 / (m0 - flow * dt)) : 0;
			this.gain += push;
			this.gravityLoss += onPad ? push : dt * this.gravity((before.h + this.h) / 2);
			this.dragLoss -= dt * this.drag((before.h + this.h) / 2, (before.v + this.v) / 2) / (m0 - flow * dt / 2);
		}
		if (flow) {
			this.fuel[this.stage] -= flow * dt; if (this.fuel[this.stage] < 1e-6) { this.fuel[this.stage] = 0; }
			if (this.last && !this.burning) { this.fuelEndV = this.v; }
			if (this.v < -1) { this.fell = true; }
		}
		this.t += dt; this.forces = this.look();
		this.topH = Math.max(this.topH, this.h); this.topV = Math.max(this.topV, this.v); this.topQ = Math.max(this.topQ, this.forces.q);
		if (this.forces.q > this.maxQ) { this.end = "broke"; }
		else if (this.lifted === null && !this.burning && this.last) { this.end = "ground"; }
		else if (this.lifted !== null && this.h <= 0 && this.v < 0) { this.h = 0; this.end = "crash"; }
		else if (this.v < 0 && this.last && !this.burning) { this.end = "top"; }
		else if (this.last && !this.burning && this.h > 0.5 * this.world.radius && this.v ** 2 > 2 * this.gravity() * (this.world.radius + this.h)) { this.end = "far"; } // faster than escape speed
	}
}

// Fly without a player. plan: throttle(flight) gives 0.5 to 1; the empty part drops at once.
export function autoFly(design, world, { throttle = () => 1, dt = 0.05, ...opt } = {}) {
	const f = new Flight(design, world, opt);
	while (!f.end) { f.throttle = throttle(f); f.step(dt); if (!f.burning && !f.last) { f.dropPart(); } }
	return f;
}

export const SIMPLER = [
	"In levels 1 and 2 and in the free lab, the rocket flies only straight up. In level 3 it can turn, but only in one flat plane.",
	"In level 3 the rocket turns as you like. A real rocket must turn slowly in thick air, or it can break.",
	"The engine push and the exhaust speed stay the same at every height. In real life both grow a little as the air gets thin.",
	"The drag number (0.3) is fixed. In real life it rises near the speed of sound.",
	"The planet does not spin, and there is no wind. In real life, Earth's spin helps a launch to the east.",
	"Come home: the capsule flies in one flat plane, and its shape and shield are invented. The thin air above 80 km is a rough estimate.",
	"Moon landing: the ground is flat, and gravity is the same at every height in the last kilometer.",
	"Fly straight: the model rocket turns in one flat plane only, and the wind is always the same.",
	"Water rocket: it flies straight up, and the water leaves without friction. A real one flies lower.",
	"The rocket parts are invented for learning. They are not a real rocket.",
	"\"Fuel\" means fuel and oxygen together. Rockets carry both.",
];
