// Which designs work? Used to choose fair goals.
import { autoFly } from "../js/physics.js";
const r = f => `${f.end} ${(f.topH / 1000).toFixed(0)}km q${(f.topQ / 1000).toFixed(0)} v${f.topV.toFixed(0)} lift@${f.lifted?.toFixed(0)} t${f.t.toFixed(0)}`;
console.log("mission 1, cargo 2"); for (const e of [ 1, 2, 3, 4, 5 ]) { for (const fuel of [ 5, 10, 15, 20, 30, 40, 60, 80, 100 ]) { console.log(e, fuel, r(autoFly({ engines: e, fuel, cargo: 2 }, "earth"))); } }
console.log("mission 2, fuel 60, cargo 1"); for (const e of [ 2, 3, 4, 5 ]) { for (const split of [ 0, 3, 6, 10, 15, 20, 30 ]) { const d = { engines: e, fuel: 60, cargo: 1, split }; console.log(e, split, r(autoFly(d, "earth")), "| careful", r(autoFly(d, "earth", { throttle: f => (f.forces.q > 45e3 ? 0.5 : 1) }))); } }
