# NIAT v5: The flight (immersive drone version)

One persistent 3D world drives the top of the page. Scroll is story time (t 0 to 10):

1. **Lift-off (t 0–3).** Five first-years launch the drone they built on a rooftop pad.
2. **Over India (t 3–6).** A night map of India made of points; 26 partner-campus cities glow in as the drone flies north. Points part around the cursor. The camera drops onto Hyderabad.
3. **The climb (t 6–10).** The drone spirals up a circuit-traced tower; four rings light up (Years 1–4), stat cards stack up, and the sky turns to sunrise at the NIAT crest.

After the flight, each section has its own motion:

| Section | Motion |
|---|---|
| Proof | Marquee band; a mini-game where the drone drops real stipend tickets and a NIATian catches them (auto-pilot or cursor); draggable boarding-pass cards |
| Contests | A polaroid deck you deal by clicking; tilts with the pointer; copy scrambles in |
| Founders | Flight-log cards that rise in and count their numbers up; 3D tilt |
| Life | Pinned horizontal film strip; the drone's viewfinder flashes each shot as it passes; skews with scroll speed |
| People | Mentors in greyscale, colour plus WebGL distortion on hover; two counter-scrolling rows of placements and parents |
| Your flight | Pick a goal and type a name; the route animates and you can download a boarding pass PNG |
| Campuses | Search and state filter over 35 universities; rows fill maroon on hover |
| Launch | Press and hold to launch the drone, which then opens the NAT application |

Site-wide: reticle cursor with labels, rotor-wash sparks behind the cursor, the ring spins on fast scrolls and on zoom, magnetic buttons, headings lean with scroll speed, film grain, a chapter rail, and a skip button.

Photos and figures come from niatindia.com (`img/`). The 3D crew reuses `../assets` and `../js/people.js` from v1. No build step: serve the repo root and open `/v5/`.
