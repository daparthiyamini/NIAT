# NIAT: first-person walk-through (prototype)

You scroll through one day at NIAT as a visitor (the student in the blue hoodie), seen from over your shoulder. In every scene a NIATian walks up and introduces the place, and what you say shows in a maroon YOU bubble. Each 3D scene is followed by a full-screen info slide with the key facts from the content doc.

1. **Arrival**: you walk up to the building and in through the doors. Someone waves, and a host inside points you to Studio 3.
   *Slide: who you can become.*
2. **Classroom**: a mentor leans in to check one student's work, a group chats in the corner, hands go up with doubts, and a student walks up to solve on the screen. Then a crew at the build bench calls you over. **Your turn:** pick parts from the tray and drop them into the right bays to finish the rover (click or tap a part, then a bay; dragging works too).
   *Slide: how the program works (Decode, Develop, Architect, Launch) and the perks.*
3. **Offer Wall**: a NIATian walks you through it; each card steps out and glows as you look at it. Cards with photos of NIATians: paid internships plus GRIT Awards 2026 winners. A 2nd-year gets her offer, cheers, and pins her card on the wall.
   *Slide: achievements with photos, plus the numbers.*
4. **Hackathon**: five round tables of 4 to 5 builders each. One team demos to you, the 24-hour clock runs with your scroll, and the winners walk on stage under confetti.
   *Slide: competitions with event photos.*
5. **Life**: Dandiya night and a VR zone built by 2nd-years. A friend runs over ("Come on, join us!") and you dance in the ring. Then a 2nd-year invites you to the VR booth, you put on the headset, parachute into **Neon Drop** (an original arena shooter made for this page) and **play**: click or tap the drones to shoot them before the zone closes.
   *Slides: talk to a NIATian, partner universities, then apply.*

Scrolling back rewinds everything.

## Open it

Double-click `index.html` (Chrome, Edge or Safari). There is no server, no build step and no internet needed. The first load takes a few seconds while the people unpack (the page is about 23 MB).

## Files

- `index.html`, `styles.css`: page, info slides and layout (NIAT colours, Inter in place of Satoshi)
- `app.js`: the five 3D scenes, camera paths, scroll timing and the two hands-on games
- `js/people.js`: loads the characters and plays their animations
- `assets/avatars.js`, `assets/avatars-detail.js`, `assets/clips.js`: embedded characters, their skin and cloth detail maps, and motion
- `assets/photos.js`: student and event photos from niatindia.com
- `vendor/three-bundle.js`: three.js r170

## Credits

Characters and animations: [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox), MIT licence. Photos: niatindia.com. 3D engine: three.js, MIT licence (`vendor/three.LICENSE`).
