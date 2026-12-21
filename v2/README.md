# NIAT homepage, version 2: the build lab

A scroll-driven story built from the "New Homepage Flow" in the content doc, using the real NIAT logo, photos and campus videos from niatindia.com. Version 1 (the first-person 3D walk-through) is still at the repository root and is unchanged.

## The look

A dark NIAT build lab: a maroon-black floor with a blueprint grid, brand maroon (#991B1B) and amber (#FFB218), terminal readouts for numbers, and circuit traces that light up as you scroll. The NIAT shield from the logo is the one recurring shape: it frames the hero video and every peak-win photo.

## The story, in scroll order

1. **Hero.** "In year two, NIATians became …" with the outcome typed in (ISRO finalists, interns on US stipends, founders with ₹30L+ revenue, SDE interns at Deccan AI). The campus video plays inside the NIAT shield, and the proof numbers (₹2.92 Cr+, 200+, 100+) sit at the fold with no count-up delay. Scrolling opens the shield until the fest video fills the screen: "Build all week. Fest on Friday."
2. **What do you want to become?** A command-line style picker. Each goal opens the matching Proof Wall tab; keys 1 to 5 work while it is on screen.
3. **Peak wins.** Six wins by 1st and 2nd-year NIATians, each led by the year. On wide screens the section pins and scrolls sideways, with a ruler that fills as you go; on phones it is a swipe row.
4. **Proof Wall.** Tabs for paid internships, startups, contests and builds, each with one hero story and cards (companies NIATians interned at, startup numbers, ICPC/IEEE/ITECHNO/Hacktoberfest photos, projects).
5. **Life.** On wide screens, scrolling scrubs through four real fest clips (main stage solo, garba night, navvari dance, ramp walk) with a scan-line cut between them. Tap the video to watch it with sound. Then five labelled pillars (Build, Learn, Compete, Celebrate, Live) and "Book a call" with a NIATian.
6. **How NIATians get there.** Decode, Develop, Architect and Launch on a circuit trace that powers each phase as you scroll, beside the four benefits. Then the Industry-Ready Certificate and the NIAT vs B.Tech-only table.
7. **Hear it from the people who hire them.** Four hiring partners from niatindia.com. Student and parent videos are marked as coming soon.
8. **Universities.** All 35 partner universities with a working state filter.
9. **Who guides NIATians.** Advisors, the Shark Tank India quote, OpenAI Academy and BASE44, and media headlines.
10. **NxtWave track record.** Shown once, on a different (light) surface, and labelled as covering all NxtWave programs, so it is never mixed up with NIATian numbers.
11. **FAQ and final call to action.** Working topic tabs, then "Apply for NAT 2027" and "Talk to a NIATian".

## Open it

The life section seeks through video while you scroll, which needs a server that supports range requests. From this folder, run:

```bash
npx http-server -p 8080
```

Then open http://localhost:8080. Opening `index.html` directly from disk shows the page, but video scrubbing may not work.

## Editing

- Edit `index.src.html`, then run `python3 tools/build.py`. It writes `index.html` with the universities list and state filter filled in from `tools/unis.json`.
- `styles.css` holds the design tokens at the top. `app.js` holds all motion and controls.
- The page reads fine without JavaScript, and with "reduce motion" switched on there is no boot screen, typing, pinning or scrubbing.

## Links used

Apply: apply.niatindia.com/login. Book a call with a NIATian: forms.niatindia.com/register/ama-session-registration. Talk to a counsellor: apply.niatindia.com/login. These are the same targets the live site uses, without its tracking parameters.

## Credits

Logo, photos and videos: niatindia.com. Scroll animation: GSAP and ScrollTrigger (GSAP standard licence) and Lenis (MIT). Fonts: Bricolage Grotesque and JetBrains Mono (SIL Open Font Licence), Inter (SIL Open Font Licence).
