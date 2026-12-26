// A water rocket from a 2-litre bottle, straight up. SI units.
import { G0 } from "../physics.js";
export const BOTTLE = { volume: 2e-3, hole: Math.PI * 0.011 ** 2, empty: 0.15, area: Math.PI * 0.055 ** 2, drag: 0.45 };
const WATER = 1000, P0 = 101325, AIR = 1.2, GAMMA = 1.4, GAS = 287, T0 = 300;

export class WaterFlight {
	// design: water in litres, bar = pressure above the outside air
	constructor({ water, bar }, { drag = BOTTLE.drag, g = G0 } = {}) {
		this.dragNo = drag; this.g = g; this.water = water / 1000; this.air0 = BOTTLE.volume - this.water; this.p0 = P0 + bar * 1e5;
		this.airMass0 = this.airMass = this.p0 * this.air0 / (GAS * T0); this.t = this.h = this.v = this.a = this.topH = this.topV = 0; this.end = null; this.out = 0; this.phase = "water"; this.waterEnd = null; this.thrust = this.push().thrust; this.lifted = false;
	}
	get mass() { return BOTTLE.empty + this.water * WATER + this.airMass; }
	get pressure() { return this.phase === "water" ? this.p0 * (this.air0 / (BOTTLE.volume - this.water)) ** GAMMA : this.pDry * (this.airMass / this.airMass0) ** GAMMA; }
	push() {
		const A = BOTTLE.hole, p = this.phase === "done" ? P0 : this.pressure; if (p <= P0 * 1.0005) { return { thrust: 0, flow: 0 }; }
		if (this.phase === "water") { const u = Math.sqrt(2 * (p - P0) / WATER); return { thrust: WATER * A * u * u, flow: WATER * A * u, u }; }
		// Only air is left: it rushes out, at the speed of sound while the pressure is high.
		const T = p * BOTTLE.volume / (GAS * this.airMass), pe = Math.max(P0, p * 0.5283), Te = T * (pe / p) ** (1 - 1 / GAMMA), u = Math.sqrt(2 * GAMMA * GAS / (GAMMA - 1) * (T - Te)), flow = pe / (GAS * Te) * A * u; return { thrust: flow * u + (pe - P0) * A, flow, u };
	}
	step(dt) { while (dt > 1e-9 && !this.end) { const h = Math.min(dt, this.phase === "done" ? 0.005 : 0.0001); this.small(h); dt -= h; } }
	small(dt) {
		const { thrust, flow, u = 0 } = this.push(), m = this.mass, acc = v => (thrust - 0.5 * AIR * v * Math.abs(v) * this.dragNo * BOTTLE.area) / m - this.g; this.thrust = thrust; this.jet = u;
		if (this.phase === "water") { this.water -= flow * dt / WATER; if (this.water <= 1e-7) { this.water = 0; this.pDry = this.p0 * (this.air0 / BOTTLE.volume) ** GAMMA; this.airMass0 = this.airMass; this.phase = "air"; this.waterEnd = this.t; } else if (!flow) { this.phase = "done"; } } else if (this.phase === "air") { this.airMass -= flow * dt; if (!flow) { this.phase = "done"; } }
		if (this.lifted || acc(0) > 0) { this.lifted = true; const a = acc(this.v), b = acc(this.v + a * dt / 2); this.h += this.v * dt + b * dt * dt / 2; this.v += b * dt; this.a = b; }
		this.t += dt; this.topH = Math.max(this.topH, this.h); this.topV = Math.max(this.topV, this.v);
		if (this.lifted && this.h <= 0 && this.v < 0) { this.h = 0; this.end = "down"; } else if (!this.lifted && this.phase === "done") { this.end = "ground"; }
	}
}
export const flyWater = (d, o) => { const f = new WaterFlight(d, o); while (!f.end) { f.step(0.05); } return f; };
