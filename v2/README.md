# NIAT homepage v2: “First year. First flight.”

A new, scroll-told version of the NIAT homepage. It follows the 11-section flow in the content doc. The old 3D walk-through in the folder above stays as it was.

Open `v2/index.html` in Chrome, Edge or Safari. No build step and no server are needed. The first load takes a few seconds while the 3D crew unpacks (a “pre-flight check”). If videos do not play from a double-clicked file, serve the repo folder instead: `python3 -m http.server`, then open `/v2/`.

## The story

1. **Launch (hero, pinned).** Five first-years stand on a campus rooftop at dusk around a drone they built. As you scroll, the props spin up, it lifts off, the crew cheers and follows it with their eyes, and the camera climbs with it over the city. Then the camera swings round and dives into the drone's lens. Scrolling back rewinds the flight. Live telemetry (altitude, rotor rpm, climb) runs in the corner.
2. **Proof bar.** It appears in the drone's camera feed (HUD): ₹2.92 Cr in stipends, 200+ paid interns, 100+ startups. Each number opens its tab in the Proof Wall.
3. and 4. **What do you want to become? and the Proof Wall.** Five goal chips work as tabs: internships, startups, contests, builds and jobs. Each tab has one lead story and its proof cards. Jobs are labelled as the NxtWave track record.
5. **Campus life.** A horizontal film strip (Build, Learn, Compete, Celebrate, Live). Move across a clip to scrub it, click to watch it full screen. It ends with “Ask a NIATian”.
6. **How it works.** A circuit trace draws as you scroll and lights up each year (Decode, Develop, Architect, Launch). It also has the perks, the Industry-Ready Certificate and a NIAT vs B.Tech-only switch.
7. **Hear it from them.** Six reels. Hover to play, click for full screen.
8. **Universities.** State filter and search across the 35 partner universities.
9. **Trust.** Advisors, mentors, collaborations and the Shark Tank India quote.
10. **NxtWave track record.** One labelled strip.
11. **Talk to a NIATian, FAQ, Apply.** A slot picker (not connected to a backend), FAQ tabs, then the final CTA as the drone comes in to land.

A flight-path rail on the right shows where you are on the page; click a waypoint to fly there.

## Hover and cursor

- Reticle cursor that grows over anything you can use and names the action (“Scrub”, “Watch”, “Look closer”).
- WebGL hover distortion on every photo and clip: a lens bulge under the pointer, an RGB split that follows how fast you move, scanlines, and a glitch band on fast moves (`js/fx.js`).
- Magnetic buttons, letter scramble on nav links, tilt-and-glow on perk cards.
- All of it is off on touch screens and with reduced motion.

## Files

- `index.html`: the page and all copy (from the content doc and niatindia.com)
- `css/site.css`: NIAT maroon and amber, dusk night and cream paper, Space Grotesk with JetBrains Mono for telemetry only
- `js/hero.js`: the rooftop scene, the drone and the flight path (three.js)
- `js/site.js`: Lenis smooth scroll, GSAP ScrollTrigger story, tabs, filters, videos
- `js/fx.js`: cursor and hover effects
- `js/boot.js`: pre-flight loader
- Shared with v1: `../vendor/three-bundle.js`, `../assets/*` (Rocketbox people and motion, photos, sample reels), `../js/people.js`

## Still placeholders

- Reels are sample clips recorded from the v1 3D scenes. Swap in real student and parent videos with the same file names.
- The students in the opening scene are 3D Rocketbox characters. AI-generated student mockups or a filmed drone launch could replace the 3D scene later; the scroll timing in `hero.js` would stay the same.
- Booking and Apply links are not connected.

## Credits

three.js (MIT), GSAP (free standard licence), Lenis (MIT), Space Grotesk and JetBrains Mono (OFL), Microsoft Rocketbox characters (MIT). Photos: niatindia.com.
