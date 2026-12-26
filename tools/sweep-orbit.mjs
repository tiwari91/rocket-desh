import { pilot } from "../js/orbit.js";
const p = (d, o) => { const f = pilot({ fuel: 100, cargo: 1, cold: true, ...d }, o); return `${f.end} low ${(f.lowest / 1e3).toFixed(0)} high ${(f.highest / 1e3).toFixed(0)} left ${(f.fuel[1] / 1e3).toFixed(1)}t t${f.t.toFixed(0)} q${(f.topQ / 1e3).toFixed(0)} top${(f.topH / 1e3).toFixed(0)}`; };
for (const engines of [ 3, 4, 5 ]) { for (const split of [ 4, 8, 12, 16, 20, 25, 30 ]) { console.log(engines, split, p({ engines, split })); } }
for (const cargo of [ 2, 3, 4 ]) { console.log("cargo", cargo, p({ engines: 5, split: 16, cargo })); }
for (const off of [ -20, -10, -5, 5, 10, 20 ]) { console.log("always wrong by", off, p({ engines: 5, split: 16 }, { off: off * Math.PI / 180 })); }
