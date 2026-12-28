# One Good Turn

You drive the ice machine. It only turns left. Hold to turn, let go to run straight, and bank off the boards when you need to go right.

**Play:** https://nishivector.github.io/one-good-turn/ (tap, click or Space; M mutes)

Round 23 winner. Built with three.js and hand-written WebAudio, no assets. The design is in [BRIEF.md](BRIEF.md).

- `sim.js` is the whole game at a fixed 60 steps a second; `main.js`, `art.js` and `audio.js` show it.
- `node play.cjs phone` plays it from the title with a real key, using the driver in `bot.mjs`. `node mindless.mjs 20` tries never steering, always steering and steering to a beat.
