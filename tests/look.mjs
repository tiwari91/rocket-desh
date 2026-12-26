// Plays with real keys and clicks, and takes pictures: node tests/look.mjs <folder>
import { mkdirSync } from "node:fs"; import { withPage } from "./browser.mjs";
const dir = process.argv[2] || "shots"; mkdirSync(dir, { recursive: true });
const run = async (page, errors, tag, set, { careful = false, snaps = {}, want, speed = 2, steer } = {}) => { await page.evaluate(v => { window.__rocket.speed = v; }, speed);
	const k = page.keyboard, shot = n => page.screenshot({ path: `${dir}/${tag}-${n}.jpg`, type: "jpeg", quality: 80 });
	for (const [ id, v ] of Object.entries(set)) { if (id === "world") { await page.selectOption("#world", v); } else { await page.locator(`#${id}`).fill(String(v)); } } await shot("a-build");
	await page.locator("[data-a=guess]").click(); await page.locator("[data-g='1']").click(); if (await page.locator("[data-h='1']").count()) { await page.locator("[data-h='1']").click(); } await shot("b-ready"); await k.press("Space"); const t0 = Date.now(), done = new Set(); let down = false; const held = {};
	while (Date.now() - t0 < 95000) { const s = await page.evaluate(() => { const r = window.__rocket, f = r.flight; return { st: r.state, h: f?.h, q: f?.forces.q, empty: f && !f.burning && !f.last, on: f?.on, low: f?.lowest, d: (r.mark ?? 0) - (f?.tilt ?? 0), stage: f?.stage, lifted: f?.lifted }; }); if (s.st === "result") { break; }
		for (const [ n, h ] of Object.entries(snaps)) { if (!done.has(n) && s.h > h) { done.add(n); await shot(n); } }
		if (careful && (s.q > 34000) !== down) { down = !down; await k[down ? "down" : "up"]("ArrowDown"); if (!down) { await k.down("ArrowUp"); await page.waitForTimeout(300); await k.up("ArrowUp"); } }
		if (steer) { for (const [ q, go ] of [ [ "ArrowRight", s.d > 0.05 ], [ "ArrowLeft", s.d < -0.05 ] ]) { if (go !== !!held[q]) { held[q] = go; await k[go ? "down" : "up"](q); } } if (s.st === "fly" && s.on && s.low > 165000) { await shot("green"); await k.press("Space"); await page.waitForTimeout(3500); await shot("round"); } }
		if (s.empty && !done.has("sep")) { await shot("sep"); await k.press("Space"); done.add("sep"); await page.waitForTimeout(500); await shot("sep2"); } await page.waitForTimeout(60); }
	for (const q of Object.keys(held)) { await k.up(q); } if (down) { await k.up("ArrowDown"); } await page.waitForTimeout(300); await shot("z-result"); const r = await page.evaluate(() => ({ state: window.__rocket.state, end: window.__rocket.flight.end, top: Math.round(window.__rocket.flight.topH / 1000), title: document.querySelector("#panel h2").textContent, stars: window.__rocket.stars })); console.log(tag, `${((Date.now() - t0) / 1000).toFixed(0)} s`, JSON.stringify(r)); const right = await page.evaluate(() => window.__rocket.right2); if (want === "far" && right) { errors.push(`${tag}: a wrong guess was marked right`); } if (r.end !== want) { errors.push(`${tag}: ended with ${r.end}, expected ${want}`); } await page.locator("[data-a=again]").click(); };
const pick = (page, m) => page.locator(`nav [data-m=${m}]`).click(), all = {
	A: async (page, errors) => {
		await page.locator("#help").click(); await page.screenshot({ path: `${dir}/0-help.jpg`, type: "jpeg", quality: 80 }); await page.keyboard.press("Escape");
		await run(page, errors, "1", {}, { want: "top" }); await run(page, errors, "2", { engines: 5, fuel: 20 }, { snaps: { mid: 800 }, want: "broke" }); await page.selectOption("#depth", "6"); await run(page, errors, "3", { engines: 1, fuel: 20 }, { snaps: { low: 60, mid: 5000, high: 60000, space: 350000 }, want: "top" });
		// Many presses of Space at the start must not drop the tank.
		await pick(page, "stages"); await page.locator("#split").fill("6"); await page.locator("[data-a=guess]").click(); await page.locator("[data-g='1']").click(); await page.locator("[data-h='1']").click(); for (let i = 0; i < 40; i++) { await page.keyboard.press("Space"); await page.waitForTimeout(100); } if (await page.evaluate(() => window.__rocket.flight.stage !== 0 || !(window.__rocket.flight.h > 0))) { errors.push("Space at the start dropped the tank"); }
	},
	B: async (page, errors) => { await pick(page, "stages"); await page.selectOption("#depth", "11"); await run(page, errors, "4", { engines: 5, split: 6 }, { careful: true, speed: 1, snaps: { q: 6000 }, want: "top" }); },
	C: async (page, errors) => { await pick(page, "lab"); await run(page, errors, "5", { world: "moon" }, { snaps: { low: 100 }, want: "far" }); await run(page, errors, "6", { world: "mars", split: 6 }, { snaps: { low: 200 }, want: "far" }); },
	D: async (page, errors) => { await pick(page, "orbit"); await page.selectOption("#depth", "11"); await run(page, errors, "7", { split: 20 }, { steer: true, speed: 1, snaps: { low: 3000, mid: 40000, high: 120000 }, want: "orbit" }); },
	E: async (page, errors) => { await pick(page, "orbit"); await run(page, errors, "8", {}, { snaps: { high: 100000 }, speed: 3, want: "fell" }); },
};
// Two browsers at most. Choose parts with the second word: node tests/look.mjs shots DE
const todo = [ ...(process.argv[3] || "DBACE") ], errs = [], work = async () => { while (todo.length) { const g = all[todo.shift()]; errs.push(...await withPage(async (page, errors) => { await g(page, errors); return errors; }, { width: 1440, height: 810, limit: 110000 })); } };
await Promise.all([ work(), work() ]); console.log(errs.length ? errs.join("\n") : "no errors"); process.exit(errs.length ? 1 : 0);
