# v9.17.0 camera look-ahead

Dev sandbox (`?dev&debug`), Galaxy 1, Debris Reef, tier 2. Phone viewport 390×844 with touch. A joystick drag holds a straight line to the right, then turns upward. The pale line is a proof overlay at screen center. It is not drawn by the game.

With look-ahead on, a framed cruise sits about **12px ahead** of the hole (the hole is left of the line while moving right: screen x 183, center 195). Through the upward turn the hole eases downward.

With Reduce Motion on, the offset stays zero. The same cruise shows about **21px of follow lag** (the hole is on the other side of the line: screen x 217). The lead does not swing down through the turn.

| File | What it shows |
|---|---|
| `hole-crop-strip.png` | Eight frames cropped on the hole. Look-ahead on: left of the line, then easing down. |
| `reduced-motion-hole-crop-strip.png` | The same eight frames with Reduce Motion. The hole stays right of the line. |
| `straight-then-turn-strip.png` | The full phone view of that straight line, then the turn. |
| `reduced-motion-strip.png` | The full phone view of the same path with Reduce Motion. |
