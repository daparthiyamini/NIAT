# NIAT: walk-through story site (prototype)

You scroll through one day at NIAT as a student. Each section is its own 3D scene with real-looking people, and the scenes change behind full-screen title cards.

1. **Arrival**: you walk up to the NIAT building with a friend.
2. **Classroom, rebuilt**: students work in pods, hands go up with doubts, the mentor answers at the table, and one student walks up to solve the problem on the screen.
3. **Labs**: robotics benches (arm, rover, drone) and a VR studio where you put on a headset.
4. **Placements**: the Offer Wall of paid internships. A 2nd-year gets an offer, friends celebrate, and her card goes up on the wall.
5. **Hackathon**: a 24-hour countdown driven by your scroll, then the winners walk on stage under confetti.
6. **Life**: Dandiya night in the courtyard. A friend pulls you in to dance.

Scrolling back rewinds everything, including the walking.

## Open it

Double-click `index.html` (Chrome, Edge or Safari). There is no server, no build step and no internet needed. The first load takes a few seconds while the people unpack.

## Files

- `index.html`, `styles.css`: page, text and layout (NIAT colours, Inter in place of Satoshi)
- `app.js`: the six 3D scenes, cameras and scroll timing
- `js/people.js`: loads the characters and plays their animations
- `assets/avatars.js`, `assets/clips.js`: embedded characters and motion (about 14 MB)
- `vendor/three-bundle.js`: three.js r170

## Credits

Characters and animations: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT licence. 3D engine: three.js, MIT licence (`vendor/three.LICENSE`).
