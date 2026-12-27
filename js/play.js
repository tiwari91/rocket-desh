// Runs the levels in js/levels. Each level brings its own physics, words and picture; the steps are the same for all.
import { COURSE, finished, nextOf } from "./course.js"; import { fit, skyBox } from "./draw.js"; import * as sound from "./sound.js";
const $ = s => document.querySelector(s), panel = $("#panel"), BAD = [ "crash", "g", "burnt" ];
export function makePlay(S, { show, big, nav, keep, stars }) {
	const M = () => COURSE[S.mission], notes = () => S.notes.filter(n => n.m === S.mission);
	const slider = ([ id, label, min, max, step, unit ]) => `<div class="row"><label for="${id}">${label}</label><output for="${id}" id="${id}-o"></output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${S.design[id]}" data-unit="${unit}"></div>`;
	const book = () => { const l = notes().slice(-6).reverse(), t = M().table; return l.length ? `<div class="card"><h3>Your lab notebook</h3><table><thead><tr>${t.map(c => `<th>${c[0]}</th>`).join("")}</tr></thead><tbody>${l.map(n => `<tr>${t.map(c => `<td>${c[1](n)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>` : ""; };
	const live = () => { const m = M(); for (const [ id, , , , , unit ] of m.sliders) { const t = `${S.design[id]}${unit}`; $(`#${id}-o`).textContent = t; $(`#${id}`).setAttribute("aria-valuetext", t); } $("#live").innerHTML = m.live(S.design); };
	const tap = (t, on) => { const b = $("#tap"), h = t ? `${t}${on ? " <kbd>Space</kbd>" : ""}` : ""; if (b.innerHTML !== h) { b.innerHTML = h; } b.disabled = !on; b.hidden = !t; };
	function build() {
		const m = M(), done = S.stars[m.id] || 0; S.state = "build"; S.flight = null; S.boom = 0; S.log = []; big(""); $("#keys").hidden = true; $("#flybar").hidden = true; nav();
		show(`<h2>${m.name.replace(/^\d\. /, "")}</h2><p>${m.goal}</p><div class="goal"><ul>${m.stars.map((t, i) => `<li><span class="star">${i < done ? "★" : "☆"}</span> ${t}</li>`).join("")}</ul></div><div class="card">${m.sliders.map(slider).join("")}</div><p class="note">${m.note}</p><div class="card" id="live"></div><div class="actions"><button type="button" class="go" data-a="guess">Ready</button></div>${m.id === "water" ? `<canvas id="side" class="side" role="img" aria-label="Graph of your tests"></canvas>` : ""}${book()}${m.home ? `<div class="card safe">${m.home}</div>` : ""}`); live();
	}
	function guess() { const m = M(); if (S.stars[m.id] > 1) { S.g2 = m.answer; ready(); return; } S.state = "guess"; show(`<h2>Your guess</h2><p>${m.ask}</p><div class="picks">${m.guesses.map((g, i) => `<button type="button" data-h="${i}">${g}</button>`).join("")}</div><p class="note">There is no penalty for a wrong guess.</p><button type="button" data-a="back">Back to building</button>`); panel.querySelector("[data-h]").focus(); }
	function ready() {
		const m = M(); S.state = "ready"; S.flight = m.make({ ...S.design }); S.log = [ m.log(S.flight) ]; S.logAt = 0; S.boom = 0; S.keys = {};
		show(`<h2>Flight computer</h2><canvas id="side" class="side" role="img" aria-label="Live graph of the flight. The numbers are below."></canvas><div class="read" id="read"></div><p class="note">${m.note}</p>`);
		$("#keys").innerHTML = m.keys.map(([ k, t, main ]) => `<button type="button" data-k="${k}"${main ? " class=\"main\"" : ""}>${t}${main ? " <kbd>Space</kbd>" : ""}</button>`).join("") + "<button type=\"button\" id=\"tap\" class=\"main\"></button><button type=\"button\" data-a=\"restart\" title=\"Restart this flight\">Restart</button>"; for (const b of $("#keys").querySelectorAll(".main[data-k]")) { b.hidden = true; } $("#keys").hidden = false; tap(m.go, true); big(m.begin); document.activeElement?.blur(); read();
	}
	const read = () => { const el = $("#read"); if (el) { el.innerHTML = M().read(S.flight).map(([ t, v ]) => `<div>${t}<b>${v}</b></div>`).join(""); } };
	function begin() { S.state = "fly"; big(""); for (const b of $("#keys").querySelectorAll(".main[data-k]")) { b.hidden = false; } sound.beep(990, 0.3); }
	function space() {
		const m = M(); if (S.state === "ready") { sound.wake(); if (m.id === "home" || m.hold) { begin(); } else { S.state = "count"; S.count = 3; tap("Get ready", false); sound.beep(); } }
		else if (S.state === "fly" && m.press && m.space(S.flight)[1] && m.press(S.flight)) { sound.beep(S.flight.torn ? 160 : 520, 0.25); }
	}
	function fly(dt) {
		const m = M(), f = S.flight; m.control?.(f, S.keys); const phase = f.phase; let left = dt * m.pace(f) * (S.speed || 1);
		while (left > 1e-9 && !f.end) { const s = Math.min(left, 0.05); f.step(s); left -= s; if (f.phase !== phase) { break; } }
		if (f.t >= S.logAt || f.end) { S.log.push(m.log(f)); S.logAt = f.t + (S.log.length > 600 ? f.t / 200 : 0.03); }
		big(f.end ? "" : m.words(f)); tap(...m.space(f)); read(); if (f.end) { S.state = "ending"; S.wait = 0; S.keys = {}; if (BAD.includes(f.end)) { S.boom = 0.001; sound.bang(); } else if ([ "home", "landed" ].includes(f.end)) { [ 523, 659, 784 ].forEach((q, i) => setTimeout(() => sound.beep(q, 0.35), i * 160)); } }
	}
	function result(again) {
		const m = M(), f = S.flight, d = S.design, x = m.explain(f, d), got = m.pass(f, d).findIndex(ok => !ok), n = got < 0 ? 3 : got; S.state = "result"; $("#keys").hidden = true; big("");
		if (!again) { S.right2 = S.g2 === m.answer; if (n > (S.stars[m.id] || 0)) { S.stars[m.id] = n; } S.notes.push({ m: m.id, d: { ...d }, top: f.topH, end: f.end, x: m.extra?.(f, d) }); S.oldLog = S.log; keep(); nav(); }
		const next = n >= 1 ? nextOf(m.id) : null, end = n >= 1 && finished(S.stars);
		show(`<h2>${x.title}</h2><p class="star" style="font-size:26px" aria-label="${n} of 3 stars">${stars(n)}</p><div class="card"><h3>Why?</h3><p>${x.why}</p><h3>Try this</h3><p>${x.hint}</p></div><div class="card"><h3>Your guess</h3><p>${m.ask}</p><p>${S.right2 ? `✓ Right: ${m.guesses[m.answer]}.` : `✗ Not this time. You said: "${m.guesses[S.g2]}". The answer: "${m.guesses[m.answer]}".`}</p></div>
		<div class="actions"><button type="button" class="${next || end ? "" : "go"}" data-a="again">Try again</button>${next ? `<button type="button" class="go" data-m="${next}">Next: ${COURSE[next].name.replace(/^\d\. /, "")}</button>` : ""}${end ? "<button type=\"button\" class=\"go\" data-a=\"certificate\">See your certificate</button>" : ""}</div><canvas id="side" class="side" role="img" aria-label="Graph of the flight"></canvas><div class="card math">${m.math(f, d, S.depth)}</div>${book()}`); if (!again) { panel.focus(); }
	}
	function view(dt, time, still) {
		const m = M(), [ g, all, H ] = fit($("#sky")), [ W ] = skyBox(all, H), f = S.flight; if (S.boom) { S.boom += dt; } g.clearRect(0, 0, all, H); g.save(); g.beginPath(); g.rect(0, 0, W + 10, H); g.clip(); $("#big").className = "orbit"; m.draw(g, W, H, { f, d: S.design, dt, time, still, state: S.state, boomAt: S.boom }); g.restore();
		sound.engine(S.state === "fly" && f ? m.noise(f) : 0, m.id === "moon" ? 0.1 : 1); const c = $("#side"); if (c) { m.side(c, { f, d: S.design, log: S.log, old: S.state === "result" ? null : S.oldLog, notes: notes(), result: S.state === "result" }); }
	}
	function tick(dt) { if (S.state === "count") { const b = Math.ceil(S.count); S.count -= dt * 1.3; const a = Math.ceil(S.count); if (a !== b && a > 0) { sound.beep(); } big(a > 0 ? String(a) : ""); if (S.count <= 0) { begin(); } } else if (S.state === "fly") { fly(dt); } else if (S.state === "ending") { S.wait += dt; if (S.wait > 1.8) { result(); } } }
	return { build, guess, ready, live, space, result, view, tick };
}
