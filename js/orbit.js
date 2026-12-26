// Flight around a round Earth, in a flat plane. SI units. The angle "tilt" is 0 straight up and 90 degrees sideways.
import { AREA, DRAG, Flight } from "./physics.js";
export const LOW = 150e3; // below this height the thin air brings a satellite down soon
const { hypot, sqrt, sin, cos, atan2, PI } = Math;

export class OrbitFlight extends Flight {
	constructor(design, world = "earth", opt) {
		super(design, world, opt); const R = this.world.radius; this.x = 0; this.y = R; this.vx = 0; this.vy = 0; this.tilt = 0; this.on = true; this.lowest = -R; this.highest = 0; this.path = [ [ 0, R ] ]; this.along = 0; this.pathAt = 0;
	}
	get mu() { return this.world.g * this.world.radius ** 2; }
	get angle() { return atan2(this.x, this.y); } // how far around Earth
	get rise() { const r = hypot(this.x, this.y); return (this.x * this.vx + this.y * this.vy) / r; }
	get side() { const r = hypot(this.x, this.y); return (this.y * this.vx - this.x * this.vy) / r; }
	get burningNow() { return this.on && this.burning; }
	look() { const f = super.look(); if (this.on === false) { f.thrust = 0; } f.drag = -Math.abs(f.drag); return f; }
	// The path without engine and without air is an ellipse. These are its numbers.
	orbit() {
		const r = hypot(this.x, this.y), mu = this.mu, v2 = this.vx ** 2 + this.vy ** 2, L = this.y * this.vx - this.x * this.vy, E = v2 / 2 - mu / r, k = (v2 - mu / r) / mu, q = (this.x * this.vx + this.y * this.vy) / mu, ex = k * this.x - q * this.vx, ey = k * this.y - q * this.vy, e = hypot(ex, ey), p = L * L / mu;
		return { e, p, E, turn: atan2(ex, ey), low: p / (1 + e) - this.world.radius, high: e < 1 ? p / (1 - e) - this.world.radius : Infinity, period: E < 0 ? 2 * PI * sqrt((-mu / (2 * E)) ** 3 / mu) : Infinity };
	}
	step(dt) {
		if (this.end) { return; }
		const thrust = this.burningNow ? this.part.thrust * this.throttle : 0, flow = thrust / this.part.exhaust, R = this.world.radius; if (flow) { dt = Math.min(dt, this.fuel[this.stage] / flow); }
		const m0 = this.mass, v0 = hypot(this.vx, this.vy), onPad = this.lifted === null && thrust <= m0 * this.world.g;
		if (!onPad) {
			if (this.lifted === null) { this.lifted = this.t; }
			const acc = (s, x, y, vx, vy) => { const r = hypot(x, y), v = hypot(vx, vy), m = m0 - flow * s, g = this.mu / r ** 3, d = 0.5 * this.world.air(r - R) * v * DRAG * AREA / m, ux = x / r, uy = y / r, a = thrust / m, c = cos(this.tilt), k = sin(this.tilt); return [ a * (ux * c + uy * k) - g * x - d * vx, a * (uy * c - ux * k) - g * y - d * vy ]; };
			const { x, y, vx, vy } = this, h = dt / 2, a = acc(0, x, y, vx, vy), b = acc(h, x + h * vx, y + h * vy, vx + h * a[0], vy + h * a[1]), c = acc(h, x + h * (vx + h * a[0]), y + h * (vy + h * a[1]), vx + h * b[0], vy + h * b[1]), d = acc(dt, x + dt * (vx + h * b[0]), y + dt * (vy + h * b[1]), vx + dt * c[0], vy + dt * c[1]);
			this.x = x + dt * vx + dt * dt * (a[0] + b[0] + c[0]) / 6; this.y = y + dt * vy + dt * dt * (a[1] + b[1] + c[1]) / 6; this.vx = vx + dt * (a[0] + 2 * b[0] + 2 * c[0] + d[0]) / 6; this.vy = vy + dt * (a[1] + 2 * b[1] + 2 * c[1] + d[1]) / 6;
			const turn = Math.abs(atan2(this.x * y - this.y * x, this.x * x + this.y * y)); this.along += turn;
		}
		if (flow) { this.gain += this.part.exhaust * Math.log(m0 / (m0 - flow * dt)); this.fuel[this.stage] -= flow * dt; if (this.fuel[this.stage] < 1e-6) { this.fuel[this.stage] = 0; } }
		this.t += dt; this.h = hypot(this.x, this.y) - R; this.v = hypot(this.vx, this.vy); this.a = (this.v - v0) / dt; this.forces = this.look();
		if (this.t >= this.pathAt) { this.path.push([ this.x, this.y ]); this.pathAt = this.t + 4; }
		this.topH = Math.max(this.topH, this.h); this.topV = Math.max(this.topV, this.v); this.topSide = Math.max(this.topSide || 0, this.side); this.topQ = Math.max(this.topQ, this.forces.q); const o = this.orbit(); this.lowest = o.low; this.highest = o.high;
		if (this.forces.q > this.maxQ) { this.end = "broke"; } else if (this.lifted === null && !this.burning && this.last) { this.end = "ground"; } else if (this.lifted !== null && this.h <= 0 && this.rise < 0) { this.end = "crash"; }
		else if (!this.burningNow && this.last && o.low >= LOW) { this.end = o.e < 1 ? "orbit" : "far"; } else if (!this.burning && this.last && o.low > 80e3) { this.end = "short"; } else if (!this.burning && this.last && this.rise < 0 && this.h < 90e3) { this.end = "fell"; }
	}
}

// The tilt that a good pilot would choose now, in radians. The game shows it as a small mark. target is the wished height.
export function guide(f, target = 200e3) {
	const deg = PI / 180; if (f.h < 800) { return 0; }
	if (f.stage === 0 && !f.last) { return Math.min(72, 72 * sqrt((f.h - 800) / 70e3)) * deg; }
	const a = f.part.thrust * f.throttle / f.mass, r = f.world.radius + f.h, left = Math.max(-1, Math.min(1, (target - f.h) / 90e3)), want = 420 * left, up = f.mu / r ** 2 - f.side ** 2 / r + (want - f.rise) / 25;
	return Math.acos(Math.max(-0.25, Math.min(0.8, up / a)));
}
export const circleSpeed = (f, h = f.h) => sqrt(f.mu / (f.world.radius + h));

// A computer pilot with the same controls as a player: it turns slowly toward the mark.
export function pilot(design, { dt = 0.1, off = 0, rate = 4, target = 200e3, dead = 0, careful = true } = {}) {
	const f = new OrbitFlight(design); while (!f.end && f.t < 9000) { const g = guide(f, target) + off, d = g - f.tilt; if (Math.abs(d) > dead) { f.tilt += Math.sign(d) * Math.min(Math.abs(d), rate * PI / 180 * dt); } f.throttle = careful && f.forces.q > 45e3 ? 0.5 : 1; f.step(dt); if (!f.burning && !f.last) { f.dropPart(); } if (f.last && f.on && f.lowest > target - 25e3) { f.on = false; } } return f;
}
