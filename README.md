# NIAT · "Walk In" (blockout prototype)

A scroll-driven 3D fly-through hero, built with low-poly blocks so the story and pacing can be agreed before real footage or art.
It follows the reel-time pattern from the reference brief: one value `T` (0–15.6 s) drives the camera, the world and every UI beat, so the whole thing plays backwards when you scroll up.

## Run
Open `index.html` in a browser. It needs no server or build step, and the fonts are embedded.

- **Scroll** to walk through. The **chapter rail** on the right jumps between scenes.
- **D** toggles the debug HUD and the rail.
- Hover a zone card to expand it. Hover an outcome card to lift it.

## Story beats (reel time)
| T (s) | Scene | UI beat |
|---|---|---|
| 0–1.2 | Entrance, glass doors slide open | Hero headline |
| 1.4–3.4 | Fly down the build floor under hanging signs | Proof bar (₹2.92 Cr · 200+ · 100+ · 2,080) |
| 3.4–5.9 | Turn left: robotics lab | Zone card + pin |
| 5.6–7.6 | Pan right: VR & XR studio | Zone card + pin |
| 7.4–10.3 | Studio pods → the Offer Wall (cards light up) | Fan of 3 outcome cards |
| 10–12 | Turn right: 24-hr hackathon arena | Zone card + live countdown |
| 11.8–13.4 | Through to the courtyard: Dandiya night | Zone card |
| 13.2–15.6 | Rise to the overhead cutaway | Two overview slides + arrows/dots |

## Files
- `index.html`: markup for the nav, beats and slides
- `styles.css`: NIAT palette and type, `--u` design unit (1440×900, 390×844 on small screens)
- `app.js`: blockout world, camera path (`PATH`), beat timings (`updateBeats`)
- `vendor/three.min.js`: three.js r158 (MIT)
- `fonts/fonts.css`: Inter and Instrument Serif as data URIs

Edit the camera in `PATH` and the timings in `updateBeats`; both use the same `T`.
