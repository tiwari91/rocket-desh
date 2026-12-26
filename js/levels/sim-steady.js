// A small model rocket that can turn over. Side view, SI units. Center of air push: Barrowman's method.
import { G0 } from "../physics.js";
const AIR = 1.2, RHO_CARD = 0.9;
export const MODEL = { length: 0.6, wide: 0.04, noseLen: 0.12, chord: 0.05, fins: 4, tube: 0.034, tip: 0.008, parachute: 0.012, motor: 0.013, fuel: 0.011, thrust: 5.6, burn: 1.8, rail: 1, drag: 0.55, chute: 0.16, tear: 22 };
const S = Math.PI * MODEL.wide ** 2 / 4;

// Distances are from the tip of the nose.
export function balance({ fin, nose }, fuel = MODEL.fuel) {
	const M = MODEL, span = fin / 100, fm = M.fins * span * M.chord * RHO_CARD, L = M.length, r = M.wide / 2;
	const bits = [ [ nose / 1000 + M.tip, 0.08, 0 ], [ M.parachute, 0.2, 0 ], [ M.tube, M.noseLen + (L - M.noseLen) / 2, (L - M.noseLen) ** 2 / 12 ], [ M.motor + fuel, L - 0.035, 0.07 ** 2 / 12 ], [ fm, L - M.chord / 2, M.chord ** 2 / 12 ] ];
	const mass = bits.reduce((s, b) => s + b[0], 0), cm = bits.reduce((s, b) => s + b[0] * b[1], 0) / mass, turn = bits.reduce((s, b) => s + b[0] * ((b[1] - cm) ** 2 + b[2]), 0);
	const cn = span ? (1 + r / (span + r)) * 4 * M.fins * (span / M.wide) ** 2 / (1 + Math.sqrt(1 + (span / M.chord) ** 2)) : 0, nx = 0.466 * M.noseLen, fx = L - M.chord * 0.75, cp = (2 * nx + cn * fx) / (2 + cn);
	return { mass, cm, turn, cn, nx, fx, cp, steady: (cp - cm) / M.wide, area: M.fins * span * M.chord };
}
export class SteadyFlight {
	constructor(design, { wind = 5, lean = 0 } = {}) { this.design = design; this.wind = wind; this.x = 0; this.h = 0; this.vx = 0; this.v = 0; this.tilt = lean; this.spin = 0; this.t = 0; this.a = 0; this.fuel = MODEL.fuel; this.end = null; this.topH = 0; this.topV = 0; this.off = 0; this.flipped = null; this.opened = null; this.torn = null; this.path = [ [ 0, 0 ] ]; this.b = balance(design); this.left = false; }
	get burning() { return this.fuel > 0; }
	get speed() { return Math.hypot(this.vx - this.wind, this.v); }
	open() { if (this.opened || this.torn || !this.left || this.end) { return false; } if (this.speed > MODEL.tear) { this.torn = { v: this.speed, h: this.h }; } else { this.opened = { v: this.speed, h: this.h, t: this.t }; } return true; }
	forces([ vx, vy, th, w ], b, thrust) {
		const M = MODEL, ax = Math.sin(th), ay = Math.cos(th); let fx = thrust * ax, fy = thrust * ay - b.mass * G0, tq = 0;
		if (this.opened) { const ux = vx - this.wind, s = Math.hypot(ux, vy), k = 0.5 * AIR * s * M.chute * Math.min(1, (this.t - this.opened.t) / 0.5); return [ (fx - k * ux) / b.mass, (fy - k * vy) / b.mass, -4 * th - 3 * w ]; }
		// Each part feels its own wind, because the rocket also turns.
		const at = (x, side, along = 0) => { const arm = b.cm - x, ux = vx - this.wind + w * arm * ay, uy = vy - w * arm * ax, s = Math.hypot(ux, uy), across = ux * ay - uy * ax, F = -0.5 * AIR * (s * across * side + across * Math.abs(across) * along); fx += F * ay; fy -= F * ax; tq += F * arm; };
		at(b.nx, S * 2); at(b.fx, S * b.cn); at(M.length / 2, 0, 1.1 * M.length * M.wide);
		const ux = vx - this.wind, s = Math.hypot(ux, vy), D = 0.5 * AIR * s * (M.drag * S + 0.02 * b.area); fx -= D * ux; fy -= D * vy; return [ fx / b.mass, fy / b.mass, tq / b.turn ];
	}
	step(dt) {
		while (dt > 1e-9 && !this.end) {
			let s = Math.min(dt, 0.002); dt -= s; const M = MODEL; if (this.burning) { s = Math.min(s, this.fuel / (M.fuel / M.burn)); } const thrust = this.burning ? M.thrust : 0, b = this.b = balance(this.design, this.fuel), rail = !this.left && Math.hypot(this.x, this.h) < M.rail;
			if (rail) { const a = Math.max(0, thrust / b.mass - G0 * Math.cos(this.tilt)); this.v += a * s * Math.cos(this.tilt); this.vx += a * s * Math.sin(this.tilt); this.h += this.v * s; this.x += this.vx * s; this.a = a; }
			else { this.left = true; const y = [ this.vx, this.v, this.tilt, this.spin ], f = q => { const [ p, r, e ] = this.forces(q, b, thrust); return [ p, r, q[3], e ]; }, k = f(y), z = f(y.map((n, i) => n + k[i] * s / 2)); this.x += this.vx * s + k[0] * s * s / 2; this.h += this.v * s + k[1] * s * s / 2; [ this.vx, this.v, this.tilt, this.spin ] = y.map((n, i) => n + z[i] * s); this.a = z[1]; }
			if (this.burning) { this.fuel = Math.max(0, this.fuel - M.fuel / M.burn * s); if (this.fuel < 1e-9) { this.fuel = 0; } }
			this.t += s; this.topH = Math.max(this.topH, this.h); this.topV = Math.max(this.topV, Math.hypot(this.vx, this.v)); if (this.t > this.path.length * 0.05) { this.path.push([ this.x, this.h ]); }
			if (this.left && !this.opened && this.speed > 12) { const way = Math.atan2(this.vx - this.wind, this.v), d = Math.abs(Math.atan2(Math.sin(this.tilt - way), Math.cos(this.tilt - way))); this.off = Math.max(this.off, d); if (d > 1.05 && !this.flipped) { this.flipped = { t: this.t, h: this.h }; } }
			if (this.left && this.h <= 0) { this.h = 0; this.end = this.opened && Math.abs(this.v) < 6 ? "home" : "crash"; }
		}
	}
}
export function flySteady(design, { open = f => f.v < 1 && f.t > 2, ...o } = {}) { const f = new SteadyFlight(design, o); while (!f.end && f.t < 200) { if (open(f)) { f.open(); } f.step(0.02); } return f; }
