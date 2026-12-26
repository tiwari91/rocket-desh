# Rocket Desh

Build a rocket, guess, launch it, and see the physics. Seven levels: lift-off, two-part rockets, orbit, coming home, Moon landing, flying straight, and a water rocket. There is also a free lab (Earth, no air, Moon, Mars), a certificate, and a page with worksheets for teachers (`teacher.html`).

- Play online (desktop): https://tiwari91.github.io/rocket-desh/
- Page for teachers: https://tiwari91.github.io/rocket-desh/teacher.html
- Play on your computer: `npm start`, then open http://127.0.0.1:8930
- Physics checks against formulas: `npm test`
- Play test with real keys and pictures: `npm run look`
- `js/course.js` has the order of the levels. `js/play.js` runs the levels in `js/levels`. There, `sim-*.js` is the physics, and the other files are the words, sums and pictures.
- `js/orbit.js` has the flight around Earth. `js/physics.js` has the flight and the list of what is simpler than real life. `js/missions.js` has goals and explanations.

Air model: NASA Glenn Research Center, Earth Atmosphere Model (metric). Not made by ISRO or NASA.
