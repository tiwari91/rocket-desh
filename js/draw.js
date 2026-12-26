// Everything on the big picture: sky, ground, rocket, arrows, height ruler. Also the live graphs.
import { AREA } from "./physics.js"; import { km, kn } from "./missions.js";
const PX = 13, COL = { push: "#35d487", weight: "#ff6d6d", air: "#6fbaff" }, mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * Math.min(1, Math.max(0, t)))), rgb = c => `rgb(${c})`;
const rnd = i => { const x = Math.sin(i * 127.1) * 43758.5453; return x - Math.floor(x); };
const MARKS = [ [ 0, "Ground" ], [ 8849, "Mount Everest" ], [ 11000, "Passenger planes" ], [ 100e3, "Space starts" ], [ 400e3, "Space Station" ], [ 1000e3, "1,000 km" ], [ 2000e3, "2,000 km" ], [ 4000e3, "4,000 km" ] ];
export function fit(c) { const d = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } const g = c.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0); return [ g, w, h ]; }
const tankLen = fuel => fuel / 1000 / AREA * PX; // 1 ton of fuel fills about 1 cubic meter

function backdrop(g, W, H, s) {
	const k = s.h / 1000, w = s.world, moon = w === "moon", air = s.density;
	const day = w === "mars" ? [ [ 196, 142, 104 ], [ 232, 190, 150 ] ] : [ [ 62, 134, 205 ], [ 190, 222, 240 ] ], space = [ 5, 9, 20 ], up = moon || w === "noair" ? 1 : k / 45;
	const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, rgb(mix(day[0], space, up * 1.4))); f.addColorStop(1, rgb(mix(day[1], space, up))); g.fillStyle = f; g.fillRect(0, 0, W, H);
	const stars = Math.min(1, Math.max(0, (up - 0.4) * 2)); if (stars) { for (let i = 0; i < 170; i++) { g.globalAlpha = stars * (0.25 + 0.75 * rnd(i + 500)); g.fillStyle = "#fff"; g.fillRect(rnd(i + 31.7) * W, (rnd(i + 217.3) * H + k * 0.05) % H, rnd(i + 9) > 0.9 ? 2.2 : 1.2, rnd(i + 9) > 0.9 ? 2.2 : 1.2); } g.globalAlpha = 1; }
	const land = { mars: "#a4532f", moon: "#8b8d92" }[w];
	if (k > 12) { // the round planet
		const t = Math.min(1, (k - 12) / 60), R = W * (0.45 + 9 / (1 + k / 160)), y = H * (1.12 - 0.26 * t + 0.1 * Math.min(1, k / 3000)), cx = W * 0.5, g2 = g.createRadialGradient(cx, y + R, R * 0.97, cx, y + R, R * 1.02);
		if (w === "earth") { g2.addColorStop(0, "#1d5d9c"); g2.addColorStop(0.55, "#2f84c8"); g2.addColorStop(0.62, "#9fd6ff"); g2.addColorStop(1, "#9fd6ff00"); } else { const c = land || "#2b659c"; g2.addColorStop(0, c); g2.addColorStop(0.59, c); g2.addColorStop(0.6, c + "00"); }
		g.globalAlpha = t; g.fillStyle = g2; g.beginPath(); g.arc(cx, y + R, R * 1.02, 0, 7); g.fill();
		if (!land) { g.save(); g.beginPath(); g.arc(cx, y + R, R, 0, 7); g.clip(); g.fillStyle = "#5e8a4d"; g.globalAlpha = t * 0.75; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(cx + (rnd(i + 40) - 0.6) * R * 1.3, y + R * (0.09 + 0.12 * rnd(i + 60)), R * 0.16 * (0.4 + rnd(i)), R * 0.035 * (0.5 + rnd(i + 3)), 0.2, 0, 7); g.fill(); } g.fillStyle = "#fff"; g.globalAlpha = t * 0.5; for (let i = 0; i < 16; i++) { g.beginPath(); g.ellipse(cx + (rnd(i + 80) - 0.5) * R * 1.5, y + R * (0.05 + 0.2 * rnd(i + 90)), R * 0.11 * rnd(i + 7), R * 0.008, 0, 0, 7); g.fill(); } g.restore(); }
		g.globalAlpha = 1;
	}
	if (w === "earth" && k < 16) { // clouds slide past
		for (let i = 0; i < 26; i++) { const at = 900 + i * 520 + rnd(i) * 300, y = H * 0.5 + (s.h - at) * 0.9 * (0.6 + rnd(i + 5) * 0.8); if (y < -120 || y > H + 120) { continue; } const x = rnd(i + 11) * W, z = 34 + 50 * rnd(i + 21); g.fillStyle = "#ffffff"; g.globalAlpha = 0.5; for (let j = 0; j < 5; j++) { g.beginPath(); g.ellipse(x + (j - 2) * z * 0.75, y - (2 - Math.abs(j - 2)) * z * 0.16, z * 0.75, z * (0.26 + 0.1 * (2 - Math.abs(j - 2))), 0, 0, 7); g.fill(); } } g.globalAlpha = 1;
	}
	return { land, air };
}
function ground(g, W, y, H, s, land, x) {
	if (y > H + 260) { return; }
	const sea = !land;
	if (sea) { g.fillStyle = "#2c7fae"; g.fillRect(0, y - 34, W, 60); g.fillStyle = "#ffffff30"; for (let i = 0; i < 24; i++) { g.fillRect(rnd(i) * W, y - 30 + rnd(i + 4) * 22, 30 + 50 * rnd(i + 8), 1.5); } }
	g.fillStyle = land || "#cbb27e"; g.beginPath(); g.moveTo(0, y - (sea ? 2 : 14)); g.quadraticCurveTo(W * 0.3, y - (sea ? 14 : 34), W * 0.55, y); g.lineTo(W, y - (sea ? 4 : 24)); g.lineTo(W, H + 400); g.lineTo(0, H + 400); g.fill();
	if (sea) { g.fillStyle = "#5d8a45"; g.fillRect(0, y + 16, W, H + 400); for (let i = 0; i < 9; i++) { const px = W * (0.02 + 0.12 * i) + 30 * rnd(i), h = 60 + 45 * rnd(i + 2); if (Math.abs(px - x) < 130) { continue; } g.strokeStyle = "#6d5136"; g.lineWidth = 5; g.beginPath(); g.moveTo(px, y + 14); g.quadraticCurveTo(px + 6, y - h * 0.5, px + 14, y - h); g.stroke(); g.strokeStyle = "#2f6f3a"; g.lineWidth = 5; for (let j = 0; j < 7; j++) { const a = Math.PI + j * Math.PI / 6; g.beginPath(); g.moveTo(px + 14, y - h); g.quadraticCurveTo(px + 14 + Math.cos(a) * 22, y - h + Math.sin(a) * 26, px + 14 + Math.cos(a) * 40, y - h + Math.sin(a) * 14 + 14); g.stroke(); } } }
	else { g.fillStyle = "#0002"; for (let i = 0; i < 14; i++) { g.beginPath(); g.ellipse(rnd(i) * W, y + 24 + rnd(i + 3) * 160, 18 + 50 * rnd(i + 6), 6 + 10 * rnd(i + 6), 0, 0, 7); g.fill(); } }
	g.fillStyle = "#737d88"; g.fillRect(x - 95, y - 2, 190, 26); g.fillStyle = "#59626d"; g.fillRect(x - 95, y + 14, 190, 10);
	g.strokeStyle = "#b4442f"; g.lineWidth = 3; const th = s.len + 34, tx = x - 82; g.strokeRect(tx, y - th, 26, th); g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < th - 24; i += 26) { g.moveTo(tx, y - i); g.lineTo(tx + 26, y - i - 26); g.moveTo(tx + 26, y - i); g.lineTo(tx, y - i - 26); } g.stroke(); if (!s.flying) { g.fillStyle = "#b4442f"; g.fillRect(tx + 26, y - s.len * 0.72, 39, 5); }
}
function tube(g, x, top, w, h, c) { const f = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); f.addColorStop(0, c[1]); f.addColorStop(0.3, c[0]); f.addColorStop(0.55, c[0]); f.addColorStop(1, c[2]); g.fillStyle = f; g.fillRect(x - w / 2, top, w, h); }
const WHITE = [ "#ffffff", "#c5ced8", "#8e9bab" ], ORANGE = [ "#f58a3c", "#c9611c", "#8f3f0e" ], GREY = [ "#8a96a5", "#58636f", "#39424d" ], W1 = 2.4 * PX;
function flame(g, x, y, power, thin, n, time) { if (power <= 0) { return; } const L = (46 + 34 * power) * (1 + thin * 0.9) * (0.92 + 0.08 * Math.sin(time * 47)), w = (5 + n * 2) * (1 + thin * 1.6); const f = g.createLinearGradient(0, y, 0, y + L); f.addColorStop(0, "#fffbe0"); f.addColorStop(0.25, "#ffd257"); f.addColorStop(0.6, "#ff7a1ccc"); f.addColorStop(1, "#ff4a0000"); g.fillStyle = f; g.beginPath(); g.moveTo(x - w * 0.6, y); g.bezierCurveTo(x - w * 1.7, y + L * 0.35, x - w * 0.5, y + L * 0.8, x, y + L); g.bezierCurveTo(x + w * 0.5, y + L * 0.8, x + w * 1.7, y + L * 0.35, x + w * 0.6, y); g.fill(); }
export function rocketLen(d) { return tankLen((d.fuel - d.split) * 1000) + 20 + (d.split ? tankLen(d.split * 1000) + 22 : 0) + 16 + d.cargo * 5 + 34; }
// Draws from the bottom up. The dark band inside a tank shows the fuel that is left.
function rocket(g, x, base, d, s, only) {
	let y = base; const full = [ (d.fuel - d.split) * 1000, d.split * 1000 ], left = s.fuel || full, stage = s.stage || 0;
	const tank = (i, L, w) => { tube(g, x, y - L, w, L, WHITE); const p = full[i] ? left[i] / full[i] : 0; g.fillStyle = "#e8590c"; g.globalAlpha = 0.82; g.fillRect(x - w * 0.27, y - 3 - (L - 6) * p, w * 0.54, (L - 6) * p); g.globalAlpha = 1; g.strokeStyle = "#16263d88"; g.lineWidth = 1; g.strokeRect(x - w * 0.27, y - L + 3, w * 0.54, L - 6); y -= L; };
	if (stage === 0 || only === 0) {
		flame(g, x, y, only === 0 ? 0 : s.power, s.thin, d.engines, s.time);
		for (let i = 0; i < d.engines; i++) { const ex = x + (i - (d.engines - 1) / 2) * W1 / 5.4; g.fillStyle = "#39424d"; g.beginPath(); g.moveTo(ex - 3, y); g.lineTo(ex + 3, y); g.lineTo(ex + 1.6, y - 11); g.lineTo(ex - 1.6, y - 11); g.fill(); } y -= 10;
		g.fillStyle = "#c9611c"; for (const q of [ -1, 1 ]) { g.beginPath(); g.moveTo(x + q * W1 / 2, y - 32); g.lineTo(x + q * (W1 / 2 + 15), y + 6); g.lineTo(x + q * W1 / 2, y); g.fill(); }
		tube(g, x, y - 10, W1, 10, GREY); y -= 10; tank(0, tankLen(full[0]), W1); if (only === 0) { return; }
	}
	if (d.split) { flame(g, x, y - (stage ? 0 : 12), stage ? s.power : 0, s.thin, 1, s.time); g.fillStyle = "#39424d"; g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 7, y); g.lineTo(x + 3, y - 14); g.lineTo(x - 3, y - 14); g.fill(); if (!stage) { tube(g, x, y - 14, W1, 14, ORANGE); } y -= 14; tube(g, x, y - 8, W1, 8, GREY); y -= 8; tank(1, tankLen(full[1]), W1); }
	tube(g, x, y - 16, W1, 16, ORANGE); y -= 16; const c = d.cargo * 5; tube(g, x, y - c, W1, c, WHITE); y -= c;
	const f = g.createLinearGradient(x - W1 / 2, 0, x + W1 / 2, 0); f.addColorStop(0, WHITE[1]); f.addColorStop(0.35, WHITE[0]); f.addColorStop(1, WHITE[2]); g.fillStyle = f; g.beginPath(); g.moveTo(x - W1 / 2, y); g.quadraticCurveTo(x - W1 / 2, y - 22, x, y - 34); g.quadraticCurveTo(x + W1 / 2, y - 22, x + W1 / 2, y); g.fill();
}
function arrow(g, x, y, len, c, text, right) { if (Math.abs(len) < 4) { return; } const s = Math.sign(len); g.strokeStyle = g.fillStyle = c; g.lineWidth = 7; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + len - s * 10); g.stroke(); g.beginPath(); g.moveTo(x - 11, y + len - s * 13); g.lineTo(x + 11, y + len - s * 13); g.lineTo(x, y + len + s * 3); g.fill(); g.font = "700 15px 'Avenir Next', system-ui, sans-serif"; g.textAlign = right ? "left" : "right"; g.lineWidth = 4; g.strokeStyle = "#07101fcc"; const tx = x + (right ? 16 : -16), ty = y + len * 0.6 + 5; g.strokeText(text, tx, ty); g.fillText(text, tx, ty); }
const smoke = [];
export const clearSmoke = () => { smoke.length = 0; };
export function scene(c, s, still) {
	const [ g, all, H ] = fit(c), W = all - (all <= 1100 ? 360 : 420); g.clearRect(0, 0, all, H); const len = rocketLen(s.design); s.len = len; g.save(); g.beginPath(); g.rect(0, 0, W + 10, H); g.clip();
	const { land } = backdrop(g, W, H, s), padY = H - 120, midY = H * 0.5 + len * 0.42, base = padY + (Math.min(midY, padY) - padY) * Math.min(1, s.h / 700), x = W * 0.5, gy = base + s.h * PX * 0.55, shake = still || !s.power ? 0 : (0.5 + s.q / 14000) * s.power * (s.density > 0 ? 1 : 0.15), sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake;
	ground(g, W, gy, H, s, land, x);
	if (!still && s.dt && s.power > 0 && s.h < 25000 && s.density > 0.004) { for (let i = 0; i < 2; i++) { smoke.push({ x: x + (Math.random() - 0.5) * 22, h: s.h, off: 45 + Math.random() * 20, r: 9, a: 0.5, vx: (Math.random() - 0.5) * (s.h < 40 ? 260 : 40) }); } }
	for (let i = smoke.length - 1; i >= 0; i--) { const p = smoke[i]; p.a -= s.dt * 0.42; p.r += s.dt * 34; p.x += p.vx * s.dt; p.off += s.dt * 300 * Math.min(1, s.h / 300); if (p.a <= 0) { smoke.splice(i, 1); continue; } const y = Math.min(gy - 4, base + p.off + (s.h - p.h) * PX * 0.1); g.globalAlpha = p.a; g.fillStyle = "#eef2f5"; g.beginPath(); g.arc(p.x, y, p.r, 0, 7); g.fill(); } g.globalAlpha = 1;
	if (s.dropped) { const t = s.dropped; g.save(); g.translate(x - t * 26, base + t * t * 60 + t * 30); g.rotate(-t * 0.35); rocket(g, 0, 0, s.design, s, 0); g.restore(); }
	const upBase = s.stage ? base - (tankLen((s.design.fuel - s.design.split) * 1000) + 20) * Math.max(0, 1 - (s.dropped || 9) / 1.2) : base;
	if (s.boom) { const t = s.boom; for (let i = 0; i < 26; i++) { const a = rnd(i) * 7, v = 60 + 190 * rnd(i + 30); g.fillStyle = i % 3 ? "#dfe6ec" : "#f58a3c"; g.save(); g.translate(x + Math.cos(a) * v * t, upBase - len / 2 + Math.sin(a) * v * t + 70 * t * t); g.rotate(a + t * 5); g.fillRect(-6, -3, 8 + 12 * rnd(i + 2), 6); g.restore(); } g.globalAlpha = Math.max(0, 1 - t * 0.8); const f = g.createRadialGradient(x, upBase - len / 2, 0, x, upBase - len / 2, 60 + 130 * Math.min(1, t * 2)); f.addColorStop(0, "#fffbe0"); f.addColorStop(0.4, "#ffb13b"); f.addColorStop(1, "#ff4a0000"); g.fillStyle = f; g.beginPath(); g.arc(x, upBase - len / 2, 200, 0, 7); g.fill(); g.globalAlpha = 1; }
	else { rocket(g, x + sx, upBase + sy, s.design, s); }
	if (s.forces && !s.boom) { const k = 150 / Math.max(s.scale, 1), mid = upBase - (s.stage ? 50 : len * 0.45); arrow(g, x + 62, mid, -s.forces.thrust * k, COL.push, `Push ${kn(s.forces.thrust)} kN`, true); arrow(g, x + 62, mid + 10, s.forces.weight * k, COL.weight, `Weight ${kn(s.forces.weight)} kN`, true); if (Math.abs(s.forces.drag) > 500) { arrow(g, x - 60, mid - 60, -s.forces.drag * k * 2 * Math.sign(1), COL.air, `Air ${kn(Math.abs(s.forces.drag))} kN`, false); } }
	ruler(g, H, s); if (s.forces && s.flying && s.density > 0.0005) { airMeter(g, W, H, s); } g.restore();
}
function ruler(g, H, s) {
	const top = 128, bot = H - 90, max = Math.max(1000e3, (s.best || 0) * 1.1, s.h * 1.1), at = h => bot - (bot - top) * Math.log10(1 + h / 1500) / Math.log10(1 + max / 1500); g.fillStyle = "#07101f8c"; g.beginPath(); g.roundRect(12, top - 18, 158, bot - top + 36, 10); g.fill(); g.strokeStyle = "#fff9"; g.lineWidth = 2; g.beginPath(); g.moveTo(28, top); g.lineTo(28, bot); g.stroke(); g.textAlign = "left"; g.font = "600 12px 'Avenir Next', system-ui, sans-serif";
	for (const [ h, name ] of MARKS) { if (h > max || s.world !== "earth" && s.world !== "noair" && [ 8849, 11000, 100e3, 400e3 ].includes(h)) { continue; } const y = at(h) + (h === 11000 ? -6 : h === 8849 ? 7 : 0); g.fillStyle = "#fff"; g.fillRect(24, at(h) - 1, 9, 2); g.fillStyle = "#dbe7f3"; g.fillText(name, 40, y + 4); }
	if (s.ghost) { g.strokeStyle = "#ffcf5c"; g.setLineDash([ 4, 3 ]); g.beginPath(); g.moveTo(18, at(s.ghost)); g.lineTo(164, at(s.ghost)); g.stroke(); g.setLineDash([]); g.fillStyle = "#ffcf5c"; g.textAlign = "right"; g.fillText("last flight", 164, at(s.ghost) - 5); }
	const y = at(s.h); g.fillStyle = "#ff7a2f"; g.beginPath(); g.moveTo(28, y - 11); g.lineTo(36, y + 7); g.lineTo(20, y + 7); g.fill();
}
function airMeter(g, W, H, s) { const x = W - 46, top = H * 0.3, h = H * 0.36, p = Math.min(1, s.q / s.maxQ), hot = p > 0.7; g.fillStyle = "#07101fa6"; g.beginPath(); g.roundRect(x - 62, top - 44, 100, h + 74, 10); g.fill(); g.fillStyle = "#ffffff2b"; g.fillRect(x - 22, top, 20, h); g.fillStyle = hot ? "#ff5b4d" : p > 0.45 ? "#ffc247" : COL.air; g.fillRect(x - 22, top + h * (1 - p), 20, h * p); g.strokeStyle = "#ff5b4d"; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 28, top); g.lineTo(x + 4, top); g.stroke(); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "700 13px 'Avenir Next', system-ui, sans-serif"; g.fillText("Air push", x - 12, top - 26); g.font = "600 12px 'Avenir Next', system-ui, sans-serif"; g.fillText("red = breaks", x - 12, top - 10); g.fillText(`${Math.round(s.q / 1000)} kPa`, x - 12, top + h + 19); }

// Three graphs with the same time line. The dashed line is the flight before this one.
export function charts(c, log, old, design, fuel) {
	const [ g, W, H ] = fit(c); g.clearRect(0, 0, W, H); const defs = [ [ "h", "Height", "km", 1000, "#16263d" ], [ "v", "Speed", "m/s", 1, "#7a3fb0" ], [ "a", "Speed gained each second", "m/s²", 1, "#12804e" ] ], each = (H - 58) / 3, T = Math.max(30, log.at(-1)?.t || 0, old?.at(-1)?.t || 0), font = (w, z) => `${w} ${z}px 'Avenir Next', system-ui, sans-serif`;
	defs.forEach(([ key, name, unit, div, col ], i) => { const y0 = i * each + 24, h = each - 38, vals = [ ...log, ...(old || []) ].map(p => p[key] / div); let max = Math.max(key === "h" ? 1 : 10, ...vals), min = Math.min(0, ...vals); if (max === min) { max++; } const X = t => 4 + (W - 8) * t / T, Y = v => y0 + h - h * (v - min) / (max - min); g.fillStyle = "#fff"; g.strokeStyle = "#c3d3e0"; g.lineWidth = 1; g.beginPath(); g.roundRect(0.5, y0 - 4, W - 1, h + 8, 6); g.fill(); g.stroke(); g.strokeStyle = "#9fb3c6"; g.beginPath(); g.moveTo(4, Y(0)); g.lineTo(W - 4, Y(0)); g.stroke();
		const line = (l, dash, color) => { if (!l?.length) { return; } g.setLineDash(dash); g.strokeStyle = color; g.lineWidth = dash.length ? 1.6 : 2.6; g.beginPath(); l.forEach((p, j) => g[j ? "lineTo" : "moveTo"](X(p.t), Y(p[key] / div))); g.stroke(); g.setLineDash([]); }; line(old, [ 4, 4 ], "#9a6a00"); line(log, [], col);
		g.fillStyle = col; g.font = font(700, 14); g.textAlign = "left"; g.fillText(name, 2, y0 - 10); g.textAlign = "right"; const v = (log.at(-1)?.[key] || 0) / div; g.fillText(`${key === "a" ? v.toFixed(1) : Math.round(v).toLocaleString("en-IN")} ${unit}`, W - 2, y0 - 10); });
	g.fillStyle = "#52647c"; g.font = font(600, 12); g.textAlign = "left"; g.fillText("Time →", 2, H - 40); g.textAlign = "right"; if (old) { g.fillStyle = "#9a6a00"; g.fillText("- - last flight", W - 2, H - 40); }
	if (fuel) { const f0 = [ (design.fuel - design.split) * 1000, design.split * 1000 ].filter(Boolean), sum = f0.reduce((a, b) => a + b, 0); let x = 0; f0.forEach((v, i) => { const w = (W - 4 * (f0.length - 1)) * v / sum; g.fillStyle = "#dde7ef"; g.fillRect(x, H - 24, w, 18); g.fillStyle = "#e8590c"; g.fillRect(x, H - 24, w * fuel[i] / v, 18); x += w + 4; }); g.fillStyle = "#16263d"; g.textAlign = "left"; g.font = font(700, 12); g.fillText("Fuel", 6, H - 11); }
}
export { km };
