# Proof: hot meteor entry streak direction (v9.16.3)

Eight-frame strips, Comet Current, 390x844 at DPR 2. The meteor travels the same world path in both strips.

- `before-comet-current-strip.png`: `main` at 533ef4d. Travel -15.2 deg, so the streak should trail at 164.8 deg. Drawn streak -89.1 deg (106.1 deg error). The streak points straight up.
- `after-comet-current-strip.png`: this branch. Drawn streak 164.4 deg (0.4 deg error). The streak trails behind the meteor along its world path.

The streak aims from the meteor's world motion between frames (not its on-screen motion and not the stored velocity).

Regenerate: `node tools/meteor-streak-direction.cjs 8765 --strip after.png` with a static server on port 8765.
