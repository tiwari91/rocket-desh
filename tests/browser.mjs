// One short headless Chrome on a free port, for tests and pictures. Chrome sometimes does not close: do not wait for it forever.
// Playwright is not part of the game. Give its place with PLAYWRIGHT_FROM, for example a project folder that has it.
import { createRequire } from "node:module";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { serve } from "../tools/serve.mjs";

function playwright() {
	const npx = `${homedir()}/.npm/_npx`, places = [ process.env.PLAYWRIGHT_FROM, import.meta.url, ...(existsSync(npx) ? readdirSync(npx).map(d => `${npx}/${d}/`) : []) ].filter(Boolean);
	for (const p of places) { try { return createRequire(p.startsWith("file:") || p.endsWith("/") ? p : p + "/")("playwright"); } catch { /* try the next place */ } }
	throw new Error("Playwright not found. Set PLAYWRIGHT_FROM to a folder that has node_modules/playwright.");
}
export async function withPage(fn, { path = "/", width = 1280, height = 720, limit = 60000, ready = "window.__rocket" } = {}) {
	const note = t => { if (errors.length < 12 && !errors.includes(t)) { errors.push(t); } };
	const { chromium } = playwright(), server = await serve(0), browser = await chromium.launch({ channel: "chrome", args: [ "--use-angle=metal", "--mute-audio", "--disable-features=BatterySaverModeAvailable" ] }), timer = setTimeout(() => browser.close(), limit), errors = [];
	try {
		const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(process.env.SCALE || 1) });
		page.on("console", m => { if (m.type() === "error" || m.type() === "warning") { note(m.text().slice(0, 1500)); } }); page.on("pageerror", e => note(String(e.stack || e)));
		page.on("request", r => { if (!r.url().startsWith("http://127.0.0.1") && !/^(data|blob):/.test(r.url())) { errors.push("outside request: " + r.url()); } });
		await page.goto(`http://127.0.0.1:${server.address().port}${path}`); await page.waitForFunction(ready, null, { timeout: 25000 }).catch(() => errors.push("The page did not start."));
		return await fn(page, errors);
	} finally { clearTimeout(timer); await Promise.race([ browser.close().catch(() => {}), new Promise(done => { setTimeout(done, 4000); }) ]); server.close(); server.closeAllConnections(); }
}
