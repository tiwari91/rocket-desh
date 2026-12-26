// All levels in the order of the course.
import { MISSIONS } from "./missions.js"; import { home } from "./levels/home.js"; import { moon } from "./levels/moon.js"; import { steady } from "./levels/steady.js"; import { water } from "./levels/water.js";
const { lift, stages, orbit, lab } = MISSIONS;
Object.assign(lift, { short: "1 Lift-off", learn: "Push, weight, and F = ma" }); Object.assign(stages, { short: "2 Stages", learn: "Why rockets drop empty parts" }); Object.assign(orbit, { short: "3 Orbit", learn: "Why satellites do not fall down" }); lab.short = "Free lab";
export const COURSE = { lift, stages, orbit, home, moon, steady, water, lab };
export const LEVELS = Object.values(COURSE).filter(m => m.stars), TOTAL = LEVELS.length * 3;
export const nextOf = id => { const i = LEVELS.findIndex(m => m.id === id); return i < 0 ? null : LEVELS[i + 1]?.id || null; };
export const finished = stars => LEVELS.every(m => stars[m.id] >= 1);
export const sum = stars => LEVELS.reduce((s, m) => s + (stars[m.id] || 0), 0);
