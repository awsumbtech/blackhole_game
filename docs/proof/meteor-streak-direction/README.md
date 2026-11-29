# Proof: hot meteor entry streak direction (v9.16.3)

Everything here is a proof overlay. The arrows, magenta trail dots and labels are drawn on the screenshots by `compose-clip.py` and never appear in the game. Same seed and same meteor on both sides; left is `main` at 533ef4d, right is this branch.

## 1. Camera held still (screen motion = world motion): the clear case
- `clip-camera-still.gif` (6 s, 10 fps, each frame is 10 game steps) and `clip-camera-still.mp4` (same, sharper).
- `trail-strip-camera-still.png`: six frames from the clip.
- The meteor drifts up and to the right (340 deg on screen). Its tail should trail down-left at about 160 deg.
- `main`: the streak points straight up (270 deg), about 110 deg off, for the whole clip.
- This branch: the streak trails behind the meteor at 156 to 162 deg, 0 to 2 deg off.

## 2. As in play, the river carries the player and camera: the honest case
- `clip-river-camera.gif` / `clip-river-camera.mp4` / `trail-strip-river-camera.png`.
- Here the player is carried along by the river faster than the meteor, so the meteor drifts across the screen in a different direction from its real path through the world. Yellow arrow = where it moves on screen (about 153 deg). Cyan arrow = where it moves in the world (about 57 deg).
- This branch aims the streak from **world motion**, exactly like `CometTail`. Here that is 237 deg, which is exactly behind the world path (57 + 180). On screen it is about 96 deg away from "behind the meteor".
- `main` (270 deg, straight up) is closer to the on-screen answer here, by coincidence. Neither is aimed from on-screen motion.
- **Open design question, not decided by this PR:** with a moving camera, a world-aimed streak can read as sideways or ahead on screen. If that looks wrong in real play, the streak should aim from motion relative to the camera instead. Brian should decide this. It would change `MeteorStreak.sample`, not the art.

## 3. First proof (static, camera still, 8 frames, 5 steps each, tiny movement)
`before-comet-current-strip.png` and `after-comet-current-strip.png`. Kept for the numbers (106.1 deg error before, 0.4 deg after); the clips above show the direction much more clearly.

## Regenerate
```
python3 -m http.server 8765 &     # in the repo root (and another server in a main checkout, e.g. port 8766)
node docs/proof/meteor-streak-direction/capture-clip.cjs 8765 out/afterA 600 10 1 -14   # camera still
node docs/proof/meteor-streak-direction/capture-clip.cjs 8765 out/afterB 600 10 0 12    # river camera
python3 docs/proof/meteor-streak-direction/compose-clip.py out A out/A                  # needs before*/after* dirs
```
