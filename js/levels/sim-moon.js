// The last kilometre of a Moon landing, side view. SI units. No air, so only gravity and the engine act.
export const LANDER = { empty: 600, thrust: 4000, exhaust: 2900, g: 1.62, tilt: 0.35, turn: 1.2, soft: 3, side: 2, circle: 25 };

export class MoonFlight {
	constructor({ fuel }, { h = 1000, v = -20, side = 16, x = -560 } = {}) { this.h = h; this.v = v; this.x = x; this.side = side; this.fuel = this.fuel0 = fuel; this.t = 0; this.a = 0; this.tilt = 0; this.want = 0; this.on = false; this.end = null; this.used = 0; this.hit = null; this.fast = Math.abs(v); this.emptyAt = null; }
	get mass() { return LANDER.empty + this.fuel; }
	get thrust() { return this.on && this.fuel > 0 ? LANDER.thrust : 0; }
	// Height needed to stop with full engine, from v² = 2 a d.
	get stop() { return this.v < 0 ? this.v ** 2 / (2 * (LANDER.thrust / this.mass - LANDER.g)) : 0; }
	step(dt) {
		while (dt > 1e-9 && !this.end) {
			let s = Math.min(dt, 0.02); dt -= s; const d = this.want - this.tilt; this.tilt += Math.sign(d) * Math.min(Math.abs(d), LANDER.turn * s);
			const flow = this.thrust / LANDER.exhaust; if (flow) { s = Math.min(s, this.fuel / flow); } const m = this.mass - flow * s / 2, ax = this.thrust / m * Math.sin(this.tilt), ay = this.thrust / m * Math.cos(this.tilt) - LANDER.g;
			this.x += this.side * s + ax * s * s / 2; this.h += this.v * s + ay * s * s / 2; this.side += ax * s; this.v += ay * s; this.a = ay; this.fuel = Math.max(0, this.fuel - flow * s); this.t += s; this.fast = Math.max(this.fast, -this.v); if (this.fuel < 1e-6) { this.fuel = 0; this.emptyAt ??= this.h; }
			if (this.h <= 0) { this.h = 0; this.hit = { v: -this.v, side: Math.abs(this.side), x: this.x }; this.end = this.hit.v <= LANDER.soft && this.hit.side <= LANDER.side ? "landed" : "crash"; } else if (this.h > 4000 || Math.abs(this.x) > 5000) { this.end = "away"; }
		}
	}
}
// A computer pilot that uses only the player's keys: engine on or off, and lean left or right.
export function moonKeys(f, late = 1.25) {
	const wish = Math.max(-18, Math.min(18, -f.x / Math.max(5, f.h / 16))), d = wish - f.side, sink = f.h > 90 ? null : 1.2 + f.h / 13;
	const lean = Math.abs(d) < 0.6 || f.h < 4 ? 0 : Math.sign(d), brake = sink === null ? f.stop * late > f.h - 50 || Math.abs(d) > 3 && f.v < -5 : -f.v > sink || Math.abs(d) > 1 && f.v < -0.5; return { on: brake, lean };
}
export function flyMoon(design, late) { const f = new MoonFlight(design); while (!f.end && f.t < 400) { const k = moonKeys(f, late); f.on = k.on; f.want = k.lean * LANDER.tilt; f.step(0.1); } return f; }
