# NIAT: first-person walk-through (prototype)

> A newer landing page lives in [`campus/`](campus/README.md): a walkable campus where you pick a stop, walk there and read about it.

You scroll through one day at NIAT as a visitor (the student in the blue hoodie), seen from over your shoulder. Every scene is told as a conversation: NIATians talk to you and to each other in speech bubbles, and what you say shows in a maroon YOU bubble. Lines are short, and the fact behind each line (a number, a photo of a NIATian) shows in a card just above the speaker's bubble while it is said. Every fact comes from the content doc. Scenes are long, so each line stays up long enough to read. Each 3D scene is followed by a full-screen info slide with the key facts from the content doc.

1. **Arrival**: you walk up to the building and in through the doors. Someone waves, and a host inside points you to Studio 3.
   *Slide: who you can become.*
1b. **Hall of Achievers**: a NIATian welcomes you, then you walk an exhibition hall and stop at each poster in turn: ISRO BAH 2026 finalist, ₹1.2L OpenTelemetry stipend, ICPC Regionals, ₹50,000 Deccan AI stipend, Google Summer of Code, EditCo ₹30L+, ₹3.5L OpenAI Buildathon, IEEE Ignite, ITECHNO ’26 and Hacktoberfest. Each poster shows only a photo and the value; a one-line caption sits under it.
2. **Classroom**: a mentor leans in to check one student's work, a group chats in the corner, hands go up with doubts, and a student walks up to solve on the screen. Then a crew at the build bench calls you over. **Your turn (3 steps):** drag the six parts (battery, brain board, motor driver, sensor, two wheels) from the tray to their glowing spots; they snap in when close, and a wrong spot tells you where the part goes (tap a part, then a spot, works too). Then flip the power switch and click the laptop to upload the code. Scrolling stays locked until the rover runs (add `?nolock` to the URL to turn the lock off).
   *Slide: how the program works (Decode, Develop, Architect, Launch), the perks, the Industry-Ready Certificate, and NIAT vs B.Tech only.*
3. **Offer Wall**: a NIATian walks you through it; each card steps out and glows as you look at it. Cards with photos of NIATians: paid internships plus GRIT Awards 2026 winners. A NIATian gets her paid internship ("I got a paid internship!"), a friend walks over to congratulate her, and she pins her card on the wall.
   *Slide: achievements with photos, plus the numbers.*
4. **Hackathon**: five round tables of 4 to 5 builders each. One team tells you about the 2,080+ projects NIATians have shipped, the 24-hour clock runs with your scroll, and the winners walk on stage under confetti.
   *Slide: competitions with event photos.*
5. **Life**: Dandiya night and a VR zone built by 2nd-years. A friend runs over ("Come on, join us!") and you dance in the ring. Then a 2nd-year invites you to the VR booth, you put on the headset, parachute into **Neon Drop** (an original arena shooter made for this page) and **play**: click or tap the drones to shoot them before the zone closes.
   *Slides: talk to a NIATian, student and parent voices (placeholders until the videos exist), why families trust NIAT, partner universities, FAQ, then apply.*

Whoever talks to you turns to face you, you turn to face them, and the camera keeps both of you in the shot.

The universities section opens with a short chat ("So where can I study with NIAT?") and lists the partner universities from niatindia.com/collabs with a state filter. Two partner institutions whose official names contain a word this page avoids are left out of the list.

The "Hear it from them" section plays six short vertical clips, reel-style, muted and looping while on screen. They are sample clips recorded from this site's own 3D scenes (assets/reels), labelled "Sample clip · real video coming soon"; swap in the real student and parent videos with the same file names.

Scrolling back rewinds everything.

## Sound

Gentle sound effects only, no voices: a soft door whoosh, claps and applause built from individual hand claps with a little room echo, a soft chime when a fact card appears, soft tones for the rover build, a bell when the hackathon clock runs out, and quiet VR shots. They are all generated in the browser with Web Audio, so there are no audio files. Browsers allow sound only after a tap or key press, so the button at the bottom right says "Tap for sound" until then; it also turns sound off.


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
