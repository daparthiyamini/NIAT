# NIAT: walk the campus (landing page, v2)

A new landing page, separate from the first-person walk-through in the repo root. You open on a view of a low-poly NIAT campus, press **Start the campus walk**, and a student walks in through the main gate. From there you go wherever you like:

- **Tap the ground** to walk there. **Press and hold**, then drag, to steer. On a computer, WASD or the arrow keys work too.
- **Name tags** float over nearby buildings. Tap a tag, a building or its sign and the student walks there along the paths.
- When they arrive, the stop opens as a **full page** you scroll through, with the building showing in a window at the top.
- Every page ends with **Up next**, which walks you to the following place in the content doc's order, and a **campus map**. The map names every building, marks where you are and what's next, and shows which places you've visited. Tap any place and the camera glides from the map down to the student, who walks there.
- **The stop strip at the top** lists all 15 places. Tap one to walk straight there. Long walks become a run, and **Skip** jumps you there.
- A link to a stop (for example `index.html#projects`) walks you there right after Start.

The look is a campus at dusk: dark graphite ground with a survey grid, glass buildings with lit windows, light strips along the paths, floating glass signs, and a light trail that runs ahead of the student along the route to the chosen stop. The interface is dark glass in Geist, with NIAT crimson and a warm amber accent.

The tech layer works like a digital twin of the campus:

- Cyan blueprint outlines trace every building.
- The central lawn is a circuit board.
- Light packets run along the path edges like data on a bus.
- A radar ping sweeps out from the clock tower.
- A hologram beacon rises at the stop you're standing at.
- A radar minimap (bottom left) shows every stop and your position. Tap a dot to go there.
- HUD corner brackets frame the view, and mono readouts show the distance left on a walk, the stop number (`06/15`) and, on desktop, your coordinates.
- The intro headline decodes in once on load.

Phones come first: touch controls, full pages that scroll like any site, a scrollable stop strip, capped pixel ratio and shadow size, and characters built from simple shapes instead of heavy models. All the light glows share one draw call. A frame costs about 260–390 draw calls and 20k triangles.

## The stops (content doc order)

1. Main gate: headline and the three NIATian numbers
2. Crossroads: "What do you want to become?" Each goal walks you to its building.
3. Hall of Achievers: the six peak wins (year + outcome) and the GRIT Awards 2026
4. Internship Tower: 200+ paid internships, ₹2.92 Cr+
5. Startup Garage: 100+ startups
6. Project Lab: 2,080+ builds, with a rover and a robot arm working outside
7. Hackathon Arena: competitions, with a 24-hour clock running
8. Fest Ground: life as a NIATian, with a Dandiya circle
9. Hostels: campuses, hostels, safety, and "Ask a NIATian"
10. Studio Block: the four phases, the benefits, the certificate, and NIAT vs B.Tech only
11. Voices Theatre: student and parent clips (sample clips until the real videos exist)
12. University Map: 35+ partner universities with a state filter
13. Trust Hall: advisors, mentors, collaborations, Shark Tank India
14. NxtWave Pavilion: the 3,000+ companies figure, on its own island so it is never mixed up with NIATian numbers
15. Admissions: Apply for NAT 2027, talk to a NIATian, FAQ tabs

**Read it as a page instead** (on the intro) shows the same content as an ordinary scrolling page. It is also what loads when a device has no WebGL.

## Open it

Double-click `campus/index.html`. No server or build step needed. Served over http (for example `python3 -m http.server` in the repo root), the screen in the Voices Theatre plays a real clip. Opened as a file, the screen shows a photo instead, because browsers don't let 3D textures use local video files.

## Files

- `index.html`, `style.css`: intro, top bar, name tags, the full page with its campus map, plain-page view
- `content.js`: every stop's copy and facts (edit this to change the content)
- `world.js`: the campus layout, the buildings and the paths
- `person.js`: the student and everyone else on campus
- `app.js`: start, walking, routing, camera, name tags, the full page and its campus map
- `fonts.css`: Geist and Geist Mono (SIL Open Font License, `GEIST-LICENSE`), embedded
- Shared from the repo: `../vendor/three-bundle.js` (three.js), `../assets/photos.js`, `../assets/reels/`
