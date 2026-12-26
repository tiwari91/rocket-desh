// Engine noise made in the browser. No sound files. No air means no sound.
let ctx, gain, low, on = true;
function start() {
	if (ctx) { ctx.resume(); return; }
	ctx = new AudioContext(); const n = ctx.sampleRate * 3, buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0); let last = 0;
	for (let i = 0; i < n; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
	const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true; low = ctx.createBiquadFilter(); low.type = "lowpass"; low.frequency.value = 400; gain = ctx.createGain(); gain.gain.value = 0;
	src.connect(low).connect(gain).connect(ctx.destination); src.start();
}
export const wake = () => { if (on) { start(); } };
export const setOn = v => { on = v; if (gain && !v) { gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05); } };
export function engine(power, air) { if (gain) { gain.gain.setTargetAtTime(on ? power * Math.min(1, 0.03 + air) * 0.55 : 0, ctx.currentTime, 0.08); low.frequency.setTargetAtTime(150 + 550 * power * Math.min(1, air), ctx.currentTime, 0.1); } }
export function beep(freq = 660, len = 0.12) { if (!on || !ctx) { return; } const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = freq; g.gain.setValueAtTime(0.12, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + len); o.connect(g).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + len); }
export function bang() { if (!on || !ctx) { return; } gain.gain.cancelScheduledValues(ctx.currentTime); gain.gain.setValueAtTime(0.9, ctx.currentTime); low.frequency.setValueAtTime(900, ctx.currentTime); gain.gain.setTargetAtTime(0, ctx.currentTime + 0.1, 0.4); }
