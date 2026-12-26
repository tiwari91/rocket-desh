// A crew capsule that comes home from orbit through the air, around a round Earth. SI units.
import { G0, earthAir } from "../physics.js";
const R = 6371e3, MU = G0 * R * R;
export const CAPSULE = { mass: 4500, area: Math.PI * 1.75 ** 2, drag: 1.3, lift: 0.3, nose: 3.5, perCm: 100, heatPerCm: 12e6, chute: 1100, maxG: 12, tear: 220 };

export class HomeFlight {
	// steep: degrees below level at 120 km. shield: thickness in cm.
	constructor({ steep, shield }, { v = 7800, air = earthAir, chuteOpen = false } = {}) {
		this.air = air; this.h = 120e3; this.v = v; this.down = steep * Math.PI / 180; this.along = 0; this.shield0 = shield; this.mass = CAPSULE.mass + shield * CAPSULE.perCm; this.lift = 0; this.t = 0; this.g = 0; this.maxG = 0; this.heat = 0; this.load = 0; this.maxHeat = 0; this.chute = chuteOpen ? 1 : 0; this.opened = null; this.torn = false; this.end = null; this.start = this.energy; this.low = this.h; this.chuteEnergy = null;
	}
	get energy() { return this.v ** 2 / 2 + G0 * R * this.h / (R + this.h); }
	get shield() { return Math.max(0, this.shield0 - this.load / CAPSULE.heatPerCm); }
	get q() { return 0.5 * this.air(this.h) * this.v ** 2; }
	open() { if (this.opened || this.torn || this.end) { return false; } if (this.v > CAPSULE.tear) { this.torn = { v: this.v, h: this.h }; } else { this.opened = { v: this.v, h: this.h, t: this.t }; this.chuteEnergy = this.energy; } return true; }
	step(dt) {
		while (dt > 1e-9 && !this.end) {
			const s = Math.min(dt, this.chute ? 0.02 : 0.1), m = this.mass; dt -= s; if (this.opened && this.chute < 1) { this.chute = Math.min(1, this.chute + s / 6); }
			const cd = CAPSULE.drag * CAPSULE.area + CAPSULE.chute * this.chute ** 2, cl = this.chute ? 0 : this.lift * CAPSULE.lift * CAPSULE.drag * CAPSULE.area;
			// Speed, angle below level, height. Runge-Kutta 4.
			const f = ([ h, v, d ]) => { const r = R + h, g = MU / r ** 2, q = 0.5 * this.air(Math.max(0, h)) * v * v; return [ -v * Math.sin(d), g * Math.sin(d) - q * cd / m, (g / v - v / r) * Math.cos(d) - q * cl / (m * v), v * Math.cos(d) / r ]; };
			const y = [ this.h, this.v, this.down, this.along ], add = (k, w) => y.map((n, i) => n + k[i] * w), a = f(y), b = f(add(a, s / 2)), c = f(add(b, s / 2)), e = f(add(c, s)); [ this.h, this.v, this.down, this.along ] = y.map((n, i) => n + s * (a[i] + 2 * b[i] + 2 * c[i] + e[i]) / 6);
			this.t += s; const q = this.q; this.g = Math.hypot(q * cd, q * cl) / m / G0; this.maxG = Math.max(this.maxG, this.g); this.heat = 1.7415e-4 * Math.sqrt(this.air(this.h) / CAPSULE.nose) * this.v ** 3; this.maxHeat = Math.max(this.maxHeat, this.heat); this.load += this.heat * s; this.low = Math.min(this.low, this.h);
			if (this.g > CAPSULE.maxG) { this.end = "g"; } else if (this.shield <= 0) { this.end = "burnt"; } else if (this.h <= 0) { this.h = 0; this.end = this.v < 12 ? "home" : "crash"; } else if (this.h > 121e3 && this.t > 20 || this.t > 2500) { this.end = "skip"; }
		}
	}
}
export function flyHome(design, { lift = () => 0, open = f => f.h < 6000 && f.v < 200, ...o } = {}) { const f = new HomeFlight(design, o); while (!f.end) { f.lift = lift(f); if (open(f)) { f.open(); } f.step(0.5); } return f; }
