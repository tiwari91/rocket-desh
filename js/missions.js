// Goals, guesses and the plain words after a flight.
import { ENGINE, EXHAUST, MAX_Q, TOP_ENGINE, WORLDS, build, idealSpeed, massOf } from "./physics.js"; import { circleSpeed } from "./orbit.js";

export const km = h => { const k = h / 1000; return k >= 100 ? Math.round(k).toLocaleString("en-IN") : k >= 10 ? k.toFixed(0) : k.toFixed(1); };
export const kn = f => Math.round(f / 1000).toLocaleString("en-IN");
export const tn = m => (m / 1000).toFixed(1).replace(/\.0$/, "");

export const MISSIONS = {
	lift: {
		id: "lift", name: "1. Leave the ground", two: false, start: { engines: 1, fuel: 40, cargo: 2, split: 0 },
		goal: "Carry 2 tons up to 400 km. The International Space Station flies near this height.",
		stars: [ "Reach space (100 km)", "Reach 400 km", "Reach 400 km with 20 tons of fuel or less" ],
		pass: (f, d) => [ f.topH >= 100e3, f.topH >= 400e3, f.topH >= 400e3 && d.fuel <= 20 ],
		guesses: [ [ "Under 100 km", 0, 100e3 ], [ "100 to 400 km", 100e3, 400e3 ], [ "Over 400 km", 400e3, Infinity ] ],
	},
	stages: {
		id: "stages", name: "2. Drop the empty part", two: true, fuelFixed: true, start: { engines: 3, fuel: 60, cargo: 1, split: 0 },
		goal: "You have 60 tons of fuel, and no more. Carry 1 ton up to 2,000 km.",
		stars: [ "Reach 1,000 km", "Reach 2,000 km", "Reach 2,400 km" ],
		pass: f => [ f.topH >= 1000e3, f.topH >= 2000e3, f.topH >= 2400e3 ],
		guesses: [ [ "Under 1,000 km", 0, 1000e3 ], [ "1,000 to 2,000 km", 1000e3, 2000e3 ], [ "Over 2,000 km", 2000e3, Infinity ] ],
	},
	orbit: {
		id: "orbit", name: "3. Reach orbit", two: true, fuelFixed: true, orbit: true, start: { engines: 5, fuel: 100, cargo: 1, split: 16, cold: true },
		goal: "Put a 1-ton satellite in orbit. Going up is not enough. Tilt the rocket and go sideways very fast.",
		note: "The top part has a new engine (200 kN). It burns very cold hydrogen, which leaves the engine faster. It is called a cryogenic engine.",
		stars: [ "Reach space (100 km)", "Reach orbit: the lowest point is above 150 km", "Reach orbit with the highest point under 600 km" ],
		pass: f => [ f.topH >= 100e3, f.end === "orbit", f.end === "orbit" && f.highest <= 600e3 ],
		ask: "How fast must a satellite go sideways to stay in a low orbit?", answer: 1, guesses: [ [ "About 1 km each second" ], [ "About 8 km each second" ], [ "About 30 km each second" ] ],
	},
	lab: {
		id: "lab", name: "Free lab", two: true, worlds: true, start: { engines: 2, fuel: 30, cargo: 2, split: 0 },
		goal: "No goal here. Change one thing at a time. Try the same rocket on the Moon, on Mars, or with no air.",
		guesses: [ [ "Under 100 km", 0, 100e3 ], [ "100 to 1,000 km", 100e3, 1000e3 ], [ "Over 1,000 km", 1000e3, Infinity ] ],
	},
};

export function starsFor(m, f, d) { if (!m.stars || f.end === "broke" && !f.topH) { return 0; } let n = 0; for (const ok of m.pass(f, d)) { if (!ok) { break; } n++; } return n; }

// A rocket that escapes never stops, so only the highest guess is right.
export const guessRight = (g, f) => { const top = f.end === "far" ? Infinity : f.topH; return top >= g[1] && (top < g[2] || g[2] === Infinity); };

export function startForces(design, world) {
	const r = build(design), mass = massOf(r), push = r.parts[0].thrust, g = WORLDS[world].g, weight = mass * g;
	return { mass, push, g, weight, extra: push - weight, a: Math.max(0, (push - weight) / mass), lifts: push > weight, empty: mass - r.parts[0].fuel };
}

export function explain(f, d, world) {
	const s = startForces(d, world), top = d.split > 0, two = f.stage > 0, broke = f.end === "broke", up = f.topH;
	const topMass = top ? d.cargo * 1000 + build(d).parts[1].fuel + build(d).parts[1].empty : 0, topWeak = top && TOP_ENGINE.thrust < topMass * WORLDS[world].g;
	if (f.orbit && ![ "ground", "broke" ].includes(f.end)) { return explainOrbit(f); }
	if (f.end === "ground") { return { kind: "ground", title: "It never left the ground", why: `The weight was ${kn(s.weight)} kN. The engines push only ${kn(s.push)} kN. Even with empty tanks, the rocket was too heavy.`, hint: "Add an engine, or take less mass." }; }
	if (f.fell && topWeak) { return { kind: "weak-top", title: `The top part fell back from ${km(up)} km`, why: `The top part weighed ${kn(topMass * WORLDS[world].g)} kN when it started. Its small engine pushes only ${kn(TOP_ENGINE.thrust)} kN. So gravity won, and it slowed down and fell.`, hint: "Put less fuel in the top part. Try 4 to 8 tons." }; }
	if (broke) { return { kind: "broke", title: `The air broke it at ${km(f.h)} km`, why: `The rocket went ${Math.round(Math.abs(f.v) * 3.6).toLocaleString("en-IN")} km/h while the air was still thick. The air pushed with ${Math.round(f.forces.q / 1000)} kPa. This rocket can take ${MAX_Q / 1000} kPa.`, hint: `Hold the down arrow to use less engine power until the air gets thin. ${d.engines > 1 ? "Or use fewer engines, or more fuel." : "Or carry more fuel, so that it starts slower."}` }; }
	if (f.end === "crash") { return { kind: "crash", title: "It fell back to the ground", why: `It went up to ${km(up)} km, and then gravity pulled it down again.${top && !two ? " The top part never started." : ""}`, hint: top && !two ? "When the lower tank is empty, press Space at once to drop it." : "Keep the push bigger than the weight." }; }
	if (f.lifted > 1) { return { kind: "waited", title: `It waited ${Math.round(f.lifted)} seconds, then reached ${km(up)} km`, why: `At the start the weight (${kn(s.weight)} kN) was bigger than the push (${kn(s.push)} kN). The rocket burned ${tn(Math.min(f.lifted * s.push / EXHAUST, d.fuel * 1000))} tons of fuel on the ground before it was light enough to rise.`, hint: "Make the push bigger than the weight at the start: more engines, or less fuel." }; }
	if (f.end === "far") { return { kind: "far", title: "It escaped and did not come back", why: `Its top speed was ${(f.topV / 1000).toFixed(1)} km/s. Gravity gets weaker with height. Here it can slow the rocket, but it can never stop it.`, hint: "This is called escape speed. Try the same rocket on Earth." }; }
	if (f.wasted > 500) { return { kind: "wasted", title: `It reached ${km(up)} km`, why: `You dropped the lower part with ${tn(f.wasted)} tons of fuel still inside. That fuel did no work.`, hint: "Wait until the lower tank is empty, and then press Space." }; }
	if (two) { return { kind: "top", title: `It reached ${km(up)} km`, why: `After you dropped the empty part, the small engine had only ${tn(topMass)} tons to push. That is why two parts go higher with the same fuel.`, hint: d.split < 4 ? "Try a little more fuel in the top part." : d.split > 8 ? "The top part is heavy for its small engine. Try less fuel in it." : d.engines < 4 ? "Very good split. Now try one more engine below, because gravity takes speed every second." : "Very good split. Move the fuel by 1 ton and see if you can still beat it." }; }
	return { kind: "top", title: `It reached ${km(up)} km`, why: s.push / s.weight < 1.25 ? "The push was only a little bigger than the weight. The rocket rose slowly, and gravity took away speed every second." : `At the end the rocket still carried ${tn(s.empty)} tons of empty tank, engine and cargo. That empty mass limits the speed.`, hint: top ? "Drop the lower part when it is empty." : s.push / s.weight < 1.25 ? "Try one more engine, or less fuel, and compare." : "Change only one thing, fly again, and compare the lines in the graph." };
}

const kms = v => (v / 1000).toFixed(1);
function explainOrbit(f) {
	const need = circleSpeed(f, Math.max(f.topH, 150e3)), best = f.topSide || 0;
	if (f.end === "orbit") { const high = f.highest > 600e3; return { kind: "orbit", title: `Orbit! ${km(f.lowest)} km to ${km(f.highest)} km high`, why: `The satellite is still falling, but it goes sideways so fast (${kms(f.v)} km/s) that Earth curves away below it. So it falls around Earth and never lands. One round takes ${Math.round(f.orbit().period / 60)} minutes.`, hint: high ? "Your orbit is long, like an egg. For a rounder one, be near 200 km high and almost level before the last push, and stop the engine as soon as the path turns green." : "Almost a circle. Very good flying! Now try with 4 engines." }; }
	if (f.end === "short") { return { kind: "short", title: `Almost! The lowest point is ${km(f.lowest)} km`, why: "It goes around Earth, but at its lowest point it touches thin air. The air slows it a little each time, and it comes down after a short time.", hint: "Climb a little higher before you go fully sideways, so that no fuel is wasted at the end." }; }
	if (f.end === "far") { return { kind: "far", title: "Too fast! It left Earth", why: `At ${kms(f.v)} km/s it is faster than escape speed. Earth cannot pull it back.`, hint: "Stop the engine with Space as soon as the path turns green." }; }
	const slow = best < need * 0.6, title = `It came back down. Highest point ${km(f.topH)} km`;
	return { kind: "fell", title, why: `Its best sideways speed was ${kms(best)} km/s. At this height it needs about ${kms(need)} km/s. It was not fast enough sideways, so gravity pulled it back to the ground.`, hint: slow ? "Tilt earlier. Follow the yellow mark, and be almost sideways when the lower part drops." : "You were close! Use 5 engines and 14 to 24 tons in the top part, and stay near the yellow mark." };
}

// The speed sum for Class 11 and 12: rocket equation minus the losses.
export function speedSum(f, d) { return { ...idealSpeed(build(d)), gain: f.gain, gravity: f.gravityLoss, air: f.dragLoss, end: f.fuelEndV }; }
export { ENGINE };
