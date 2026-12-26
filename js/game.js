import { EXHAUST, Flight, SIMPLER, WORLDS } from "./physics.js"; import { MISSIONS, explain, guessRight, km, kn, speedSum, starsFor, startForces, tn } from "./missions.js"; import * as draw from "./draw.js"; import * as sound from "./sound.js";
const $ = s => document.querySelector(s), panel = $("#panel"), KEY = "rocket-desh-1", still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
const S = { state: "build", mission: "lift", depth: saved.depth || "9", stars: saved.stars || {}, notes: saved.notes || [], design: null, world: "earth", flight: null, log: [], old: null, oldTop: 0, keys: {}, power: 1 };
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ depth: S.depth, stars: S.stars, notes: S.notes.slice(-30) })); } catch { /* private window: play without saving */ } };
const M = () => MISSIONS[S.mission], n0 = v => Math.round(v).toLocaleString("en-IN"), stars = n => "★".repeat(n) + "☆".repeat(3 - n);

function nav() { $("#missions").innerHTML = Object.values(MISSIONS).map(m => `<button type="button" data-m="${m.id}" aria-current="${m.id === S.mission}">${m.name}${m.stars && S.stars[m.id] ? ` <span aria-label="${S.stars[m.id]} stars">${"★".repeat(S.stars[m.id])}</span>` : ""}</button>`).join(""); }
function show(html) { panel.innerHTML = html; panel.scrollTop = 0; }
const big = t => { if ($("#big").textContent !== t) { $("#big").textContent = t; } };
function open(id) { S.mission = id; S.design = { ...M().start }; S.world = "earth"; S.old = null; S.oldTop = 0; build(); }

const slider = (id, label, min, max, step, unit) => `<div class="row"><label for="${id}">${label}</label><output for="${id}" id="${id}-o"></output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${S.design[id]}" data-unit="${unit}"></div>`;
function build() {
	S.state = "build"; S.flight = null; S.boom = S.dropped = 0; draw.clearSmoke(); big(""); $("#flybar").hidden = true; nav(); const m = M(), done = S.stars[m.id] || 0;
	show(`<h2>${m.name.replace(/^\d\. /, "")}</h2><p>${m.goal}</p>${m.stars ? `<div class="goal"><ul>${m.stars.map((t, i) => `<li><span class="star">${i < done ? "★" : "☆"}</span> ${t}</li>`).join("")}</ul></div>` : ""}
	<div class="card">${slider("engines", "Engines (300 kN each)", 1, 5, 1, "")}${m.fuelFixed ? "" : slider("fuel", "Fuel", 5, 100, 5, " tons")}${m.two ? slider("split", "Fuel in a second, top part", 0, 30, 1, " tons") : ""}${m.worlds ? `${slider("cargo", "Cargo", 1, 10, 1, " tons")}<div class="row"><label for="world">Where?</label><select id="world">${Object.entries(WORLDS).map(([ k, w ]) => `<option value="${k}"${k === S.world ? " selected" : ""}>${w.name}</option>`).join("")}</select></div>` : ""}</div>
	<div class="card" id="live"></div><div class="actions"><button type="button" class="go" data-a="guess">Ready. Make a guess</button></div>${notebook()}`); live();
}
function live() {
	const d = S.design; if (d.split >= d.fuel) { d.split = d.fuel - 1; const el = $("#split"); if (el) { el.value = d.split; } }
	for (const el of panel.querySelectorAll("input[type=range]")) { const v = d[el.id], t = el.id === "split" && !v ? "one part only" : v + el.dataset.unit; $(`#${el.id}-o`).textContent = t; el.setAttribute("aria-valuetext", t); }
	const f = startForces(d, S.world), top = Math.max(f.push, f.weight); $("#live").innerHTML = `<h3>At the start</h3><div class="bar push"><b>Push</b><i style="width:${100 * f.push / top}%"></i><span>${kn(f.push)} kN</span></div><div class="bar weight"><b>Weight</b><i style="width:${100 * f.weight / top}%"></i><span>${kn(f.weight)} kN</span></div><p class="note">Total mass ${tn(f.mass)} tons. 1 kN is about the weight of 100 kg on Earth.</p>`;
}
function notebook() { const l = S.notes.filter(n => n.m === S.mission).slice(-5).reverse(); return l.length ? `<div class="card"><h3>Your lab notebook</h3><table><thead><tr><th>Engines</th><th>Fuel</th><th>Top part</th>${S.mission === "lab" ? "<th>Where</th>" : ""}<th>Height</th></tr></thead><tbody>${l.map(n => `<tr><td>${n.d.engines}</td><td>${n.d.fuel} t</td><td>${n.d.split ? `${n.d.split} t` : "none"}</td>${S.mission === "lab" ? `<td>${WORLDS[n.w].name}</td>` : ""}<td>${n.end === "far" ? "escaped" : `${n.end === "broke" ? "broke, " : ""}${km(n.top)} km`}</td></tr>`).join("")}</tbody></table></div>` : ""; }
function guess1() { S.state = "guess"; show(`<h2>Your guess</h2><p>Look at the push and the weight. You start the engine. What happens first?</p><div class="picks"><button type="button" data-g="1">It rises at once</button><button type="button" data-g="0">It stays on the ground for some time</button></div><div class="card" id="live"></div><button type="button" data-a="back">Back to building</button>`); live(); panel.querySelector("[data-g]").focus(); }
function guess2() { show(`<h2>And how high will it go?</h2><p>There is no penalty for a wrong guess. A surprise is how you learn.</p><div class="picks">${M().guesses.map((g, i) => `<button type="button" data-h="${i}">${g[0]}</button>`).join("")}</div>`); panel.querySelector("[data-h]").focus(); }
function ready() {
	S.state = "ready"; S.flight = new Flight(S.design, S.world); S.log = [ { t: 0, h: 0, v: 0, a: 0 } ]; S.power = 1; S.wait = 0; S.slow = 0; S.boom = S.dropped = 0; S.scale = Math.max(S.flight.part.thrust, S.flight.forces.weight); S.logAt = 0;
	show(`<h2>Flight computer</h2><canvas id="charts" role="img" aria-label="Live graphs of height, speed and acceleration"></canvas><p id="sum" class="card math"></p>`); $("#flybar").hidden = false; button("Start the engine", true); big("Press Space to start the engine"); document.activeElement?.blur(); sum();
}
function button(t, on) { const b = $("#space"), h = `${t}${on ? " <kbd>Space</kbd>" : ""}`; if (b.innerHTML !== h) { b.innerHTML = h; } b.disabled = !on; }
// Not in the first 10 km, so that a second press of Space cannot spoil the start.
const canDrop = f => !f.last && f.lifted !== null && (!f.burning || f.h > 10e3);
function space() {
	if (S.state === "ready") { sound.wake(); S.state = "count"; S.count = 3; button("Get ready", false); sound.beep(); }
	else if (S.state === "fly" && !S.flight.last && canDrop(S.flight)) { if (S.flight.dropPart()) { S.dropped = 0.001; S.slow = 1.6; S.scale = Math.max(S.flight.part.thrust, S.flight.forces.weight); sound.beep(300, 0.2); } }
}
function sum() { const f = S.flight, q = f.forces, net = q.thrust - q.weight + q.drag, el = $("#sum"); if (!el) { return; } el.innerHTML = f.lifted === null ? `<b>Weight is ${q.weight > (q.thrust || f.part.thrust) ? "bigger" : "smaller"} than the push.</b>` : `Push − weight ${q.drag <= 0 ? "−" : "+"} air = <b>${kn(net)} kN</b><br>${kn(net)} kN ÷ ${tn(q.mass)} tons = <b>${(net / q.mass).toFixed(1)} m/s²</b>`; }
// How many seconds of flight pass in one real second.
function pace(f) { if (f.lifted === null) { return S.wait < 2.5 ? 1 : 25; } if (f.burning && f.forces.q > 0.55 * f.maxQ) { return 1.6; } if (S.slow > 0) { return 1.5; } if (!f.burning && !f.last) { return S.wait2 < 4 ? 2 : 12; } if (!f.burning) { return Math.max(35, f.t / 5); } return Math.min(f.h > 60e3 ? 16 : 10, 1 + (f.t - f.lifted) * 0.3); }
function fly(dt) {
	const f = S.flight; if (S.keys.ArrowDown) { S.power = Math.max(0.5, S.power - dt * 1.4); } if (S.keys.ArrowUp) { S.power = Math.min(1, S.power + dt * 1.4); } f.throttle = S.power; S.slow = Math.max(0, S.slow - dt); S.wait += dt; S.wait2 = !f.burning && !f.last ? (S.wait2 || 0) + dt : 0;
	let left = dt * pace(f) * (S.speed || 1); while (left > 1e-6 && !f.end) { const before = f.burning, h = Math.min(0.05, left); f.step(h); left -= h; if (before && !f.burning) { break; } }
	if (f.t >= S.logAt || f.end) { S.log.push({ t: f.t, h: f.h, v: f.v, a: f.a }); S.logAt = f.t + Math.max(0.4, f.t / 160); }
	const can = canDrop(f); button(can ? "Drop the lower part" : f.burning ? `Engine power ${Math.round(S.power * 100)}%` : "Flying up without engine", can);
	big(f.end ? "" : f.lifted === null ? "Too heavy. Burning fuel, still on the ground..." : f.fell && f.v < 0 ? "Falling! The push is too small" : f.burning && f.forces.q > 0.55 * f.maxQ ? "Air push is high! Hold ↓ for less power" : !f.burning && !f.last ? "Tank empty. Drop it! Press Space" : S.slow > 0 && f.stage ? "Lighter now!" : !f.burning ? "Engine off. Gravity slows it down" : "");
	sum(); if (f.end) { S.state = "ending"; S.wait = 0; if (f.end === "broke" || f.end === "crash") { S.boom = 0.001; sound.bang(); } }
}
const bar = (cls, name, v, max, t) => `<div class="bar ${cls}"><b>${name}</b><i style="width:${Math.max(0, 100 * v / max)}%"></i><span>${t}</span></div>`;
function math(f, d) {
	const s = startForces(d, S.world), top = Math.max(s.push, s.weight);
	if (S.depth === "6") { return `<h3>Push against weight</h3>${bar("push", "Push", s.push, top, `${kn(s.push)} kN`)}${bar("weight", "Weight", s.weight, top, `${kn(s.weight)} kN`)}<p>${s.lifts ? "Push was bigger, so the rocket rose at once." : "Weight was bigger, so the rocket stayed down until it burned some fuel."}</p><p>As fuel burns, the rocket gets lighter. The same push then gives more speed each second.</p>`; }
	if (S.depth === "9") { return `<h3>F = ma with your numbers</h3><p>Weight = m × g = ${n0(s.mass)} × ${s.g.toFixed(2)} = ${kn(s.weight)} kN</p><p>Push = ${d.engines} × 300 = ${kn(s.push)} kN</p><p>Force left = ${kn(s.push)} − ${kn(s.weight)} = ${kn(s.extra)} kN</p><p class="ans">${s.lifts ? `a = F ÷ m = ${n0(s.extra)} ÷ ${n0(s.mass)} = ${s.a.toFixed(1)} m/s²` : "The force left is below zero, so it cannot rise yet."}</p><p>When fuel ends in ${d.split ? "the lower part" : "the tank"}, the mass is only ${tn(s.empty)} tons, so the same push gives much more acceleration.</p>`; }
	const x = speedSum(f, d); return `<h3>Rocket equation: Δv = u × ln(full ÷ empty)</h3>${x.steps.map((p, i) => `<p>${x.steps.length > 1 ? `Part ${i + 1}: ` : ""}${n0(EXHAUST)} × ln(${tn(p.full)} ÷ ${tn(p.empty)}) = ${n0(p.dv)} m/s</p>`).join("")}<p>${x.steps.length > 1 ? `Together: ${n0(x.total)} m/s. ` : ""}Exhaust speed u = ${n0(EXHAUST)} m/s.</p>${x.end === null ? "<p>This flight ended before all the fuel was used, so there is no full speed sum.</p>" : `<h3>Where did the speed go?</h3>${bar("push", "Engine", x.gain, x.gain, `${n0(x.gain)} m/s`)}${bar("weight", "Gravity", x.gravity, x.gain, `−${n0(x.gravity)}`)}${bar("air", "Air", x.air, x.gain, `−${n0(x.air)}`)}<p class="ans">Speed when the fuel ended = ${n0(x.end)} m/s</p>${x.total - x.gain > 1 ? `<p>${n0(x.total - x.gain)} m/s was lost because you dropped unused fuel.</p>` : ""}`}`;
}
function result(again) {
	const f = S.flight, d = S.design, m = M(), x = explain(f, d, S.world), got = starsFor(m, f, d); S.state = "result"; $("#flybar").hidden = true; big("");
	if (!again) { S.right1 = S.g1 === startForces(d, S.world).lifts; S.right2 = guessRight(m.guesses[S.g2], f); S.better = m.stars && got > (S.stars[m.id] || 0); if (S.better) { S.stars[m.id] = got; } S.prev = S.oldTop; S.notes.push({ m: m.id, d: { ...d }, w: S.world, top: f.topH, end: f.end }); S.old = S.log; S.oldTop = f.topH; keep(); nav(); }
	const next = m.id === "lift" && got >= 2 ? "stages" : m.id === "stages" && got >= 2 ? "lab" : null;
	show(`<h2>${x.title}</h2>${m.stars ? `<p class="star" style="font-size:26px" aria-label="${got} of 3 stars">${stars(got)}</p>` : ""}<div class="card"><h3>Why?</h3><p>${x.why}</p><h3>Try this</h3><p>${x.hint}</p></div>
	<div class="card"><h3>Your guesses</h3><p>${S.right1 ? "✓ Right" : "✗ Not this time"}: it ${startForces(d, S.world).lifts ? "rose at once" : "did not rise at once"}.</p><p>${S.right2 ? "✓ Right" : "✗ Not this time"}: you said "${m.guesses[S.g2][0]}". It ${f.end === "far" ? "never stopped" : `reached ${km(f.topH)} km`}.</p>${S.prev ? `<p>Your flight before this one: ${km(S.prev)} km.</p>` : ""}</div>
	<div class="actions"><button type="button" class="${next ? "" : "go"}" data-a="again">Change the rocket</button>${next ? `<button type="button" class="go" data-m="${next}">Next: ${MISSIONS[next].name.replace(/^\d\. /, "")}</button>` : ""}</div><div class="card math">${math(f, d)}</div>${notebook()}`); if (!again) { panel.focus(); }
}
function view(dt, time) {
	const f = S.flight, world = WORLDS[S.world], d = S.design, on = f && f.burning && (S.state === "fly"), air = world.air(f?.h || 0);
	if (S.dropped) { S.dropped += dt; } if (S.boom) { S.boom += dt; } const at = S.old && f && S.state !== "result" ? S.old.findLast(p => p.t <= f.t)?.h : null;
	const s = { design: d, world: S.world, h: f?.h || 0, density: air, q: f?.forces.q || 0, maxQ: f?.maxQ || 1, fuel: f?.fuel, stage: f?.stage || 0, power: on ? S.power : 0, thin: 1 - Math.min(1, air), forces: S.state === "result" ? null : f ? f.forces : null, scale: S.scale || 1, dropped: S.dropped && S.dropped < 4 ? S.dropped : 0, boom: S.boom, flying: S.state === "fly" || S.state === "ending" || S.state === "result" && f.lifted !== null, dt, time, ghost: at, best: Math.max(S.oldTop, f?.topH || 0) };
	draw.scene($("#sky"), s, still); sound.engine(s.power * (f?.stage ? 0.5 : 1), air); const c = $("#charts"); if (c && f) { draw.charts(c, S.log, S.old, d, f.fuel); }
}
let last = 0; function frame(now) {
	const dt = Math.min(0.05, (now - last) / 1000 || 0); last = now;
	if (S.state === "count") { const b = Math.ceil(S.count); S.count -= dt * 1.3; const a = Math.ceil(S.count); if (a !== b && a > 0) { sound.beep(); } big(a > 0 ? String(a) : ""); if (S.count <= 0) { S.state = "fly"; sound.beep(990, 0.3); } }
	else if (S.state === "fly") { fly(dt); } else if (S.state === "ending") { S.wait += dt; if (S.wait > (S.boom ? 2 : 0.9)) { result(); } }
	view(dt, now / 1000); requestAnimationFrame(frame);
}
panel.addEventListener("input", e => { if (e.target.type === "range") { S.design[e.target.id] = Number(e.target.value); } else if (e.target.id === "world") { S.world = e.target.value; } live(); });
document.addEventListener("click", e => { const b = e.target.closest("button"); if (!b) { return; } const { a, g, h, m } = b.dataset; if (m) { open(m); } else if (a === "guess") { guess1(); } else if (a === "back" || a === "again") { build(); } else if (g) { S.g1 = g === "1"; guess2(); } else if (h) { S.g2 = Number(h); ready(); } });
$("#space").addEventListener("click", e => { if (e.detail) { space(); } });
for (const [ id, k ] of [ [ "#less", "ArrowDown" ], [ "#more", "ArrowUp" ] ]) { $(id).addEventListener("pointerdown", () => { S.keys[k] = true; }); for (const t of [ "pointerup", "pointerleave", "pointercancel" ]) { $(id).addEventListener(t, () => { S.keys[k] = false; }); } }
addEventListener("keydown", e => { if (![ "ready", "count", "fly", "ending" ].includes(S.state) || $("#about").open || e.target.matches("select")) { return; } if ([ " ", "ArrowUp", "ArrowDown" ].includes(e.key)) { e.preventDefault(); if (e.key === " ") { if (!e.repeat) { space(); } } else { S.keys[e.key] = true; } } });
addEventListener("keyup", e => { S.keys[e.key] = false; if (e.key === " " && [ "ready", "count", "fly", "ending" ].includes(S.state) && !$("#about").open) { e.preventDefault(); } }); addEventListener("blur", () => { S.keys = {}; });
$("#depth").value = S.depth; $("#depth").addEventListener("change", e => { S.depth = e.target.value; keep(); if (S.state === "result") { result(true); } e.target.blur(); });
$("#sound").addEventListener("click", e => { const on = e.currentTarget.getAttribute("aria-pressed") !== "true"; e.currentTarget.setAttribute("aria-pressed", on); e.currentTarget.textContent = on ? "Sound on" : "Sound off"; sound.setOn(on); if (on) { sound.wake(); } });
$("#simpler").innerHTML = SIMPLER.map(t => `<li>${t}</li>`).join(""); $("#help").addEventListener("click", () => $("#about").showModal());
open("lift"); requestAnimationFrame(frame); window.__rocket = S;
