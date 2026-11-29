# Screen-space trails: proof

Before = `main` (v9.16.2). After = this PR (v9.16.3). Same scenario, same frames, 390x844 at DPR 2, the real scene drawing (`bh.scene.draw`).
The overlays are on the proof only and are not in the game:
green arrow = which way the object moves ON SCREEN; magenta rings = its recent on-screen path; cyan line (comets) = star-to-comet line, which the ion tail must lie on.

| Object | Camera still | Camera moving (river) | Curved path | Orbit round the star |
|---|---|---|---|---|
| Meteor | `meteor-still` | `meteor-river` | `meteor-curve` | n/a |
| Comet (food) | `comet-still` | `comet-river` | `comet-curve` | `comet-orbit` |
| Golden Comet | n/a (sits still in the world) | `gold-river` | `gold-curve` (camera arcs) | n/a |

Each name has `.gif`, `.mp4` and `-strip.jpg` (5 frames, before on top, after below).

More strips (before on top, after below; annotated, with a label per row):

| Trail | Scenario | File |
|---|---|---|
| Particle streaks | the camera pans while a burst of sparks leaves the hole; green arrow = how the sparks move on screen | `particles-strip.jpg` |
| Wisp trail | the player stays put and the camera pans, so the wisp crosses the screen; magenta rings = the recorded trail | `wisp-strip.jpg` |
| Comet near vs far | two comets fly the same way at the same speed, one close to the hole, one far; cyan = hole-to-comet line | `nearfar-strip.jpg` |

**Clean clips (no arrows, rings or labels)** are in `clean/`: `meteor-still`, `meteor-river`, `meteor-curve` and `comet-orbit`, each as `-after` and `-before` (`.gif`, `.mp4`, `-strip.jpg`), plus `particles-strip.jpg`, `wisp-strip.jpg` and `nearfar-strip.jpg` without overlays. They show the trails exactly as the game draws them.

Regenerate: serve `main` and this branch on two ports, then
`node capture.cjs <port> <dir> <meteor|comet|gold> <still|river|curve|orbit>` for each side, and `python3 compose.py <capDir> <outDir>`.
`capture2.cjs <port> <dir> <particles|wisp|nearfar>` and `compose2.py <capDir> <outDir>` make the particle, wisp and near/far strips. All four scripts are proof tools, not part of the game or CI.

## Reference notes

What each trail is in real life, and the rule the game now follows.

**Meteor.** (Look: a bright white-yellow head over the rock, and a luminous train behind it, white-yellow at the core fading through orange to nothing. Both are painted images, `assets/comets/comet-meteor-train.png` and `comet-meteor-head.png`, drawn additively along the recorded path; their tuning is the `meteor` block in `assets/comets/index.json`.) A meteor leaves a train: glowing ionised and excited air along the exact flight path, brightest where the meteor just was and fading after it passes. "Most trains last only a few seconds" (AMS Fireball FAQ); the afterglow "lasts a few seconds" (Cordonnier 2024); the brief wake behind the head lasts 1-10 s (NASA Leonid MAC). In the game the train is laid along the recorded on-screen path, brightest and widest at the head, narrowing and fading with distance and age, gone in about 2 s, and its length follows speed (a path can only be as long as the distance flown in that time).
- https://www.amsmeteors.org/fireballs/faqf/ and https://www.amsmeteors.org/glossary/
- https://doi.org/10.1029/2024JA032643
- https://web.archive.org/web/20210318001330/http:/leonid.arc.nasa.gov/meteor.html

**Comet.** Two tails, "pointing in slightly different directions". The gas (ion) tail "follows the magnetic field lines, is quite narrow and straight" and points directly away from the Sun, whatever way the comet moves. The dust tail is broader, pale, and curves back along the comet's orbit. Tails grow as the comet nears the Sun. In the game the star is the black hole (the game's one light source). The ion tail is one straight blit of the existing blue plume, thin, from the head directly away from the hole. The dust tail is the existing plume art laid along the recorded on-screen path. Both lengthen nearer the hole (`CometTail.nearness`, 0.6x to 1.3x).
- https://en.wikipedia.org/wiki/Comet_tail

**Golden Comet (find).** Same physics as a comet (same `CometTail`). It sits still in the world, so its dust tail follows only the camera's motion on screen, and its ion tail points away from the hole.

**Particles (bursts, sparks).** Bright bits of debris thrown out; seen from a moving camera a bright moving point draws a streak of where it just was (motion blur), and a free body follows a constant-acceleration path. Each streak is rebuilt from screen velocity (world velocity minus the camera's step), bent by the pull toward the hole, drawn as one exact quadratic, and its length follows screen speed.
- https://en.wikipedia.org/wiki/Projectile_motion and https://en.wikipedia.org/wiki/Motion_blur

**Wisp.** A drifting light leaving a fading light trail. The trail is recorded in screen space, so it follows what the eye sees when the camera moves.
- https://en.wikipedia.org/wiki/Will-o%27-the-wisp

**Technique (all ribbons).** Record the head's position history with ages and draw a width/alpha-tapered ribbon along it, as engines do for trails: https://docs.unity3d.com/Manual/class-TrailRenderer.html

**Not changed, on purpose.** Inflow (`js/core/Inflow.js`) streaks are matter spiralling to the hole. Each streak stretches along the grain's own motion in a frame centred on the hole, and the camera follows the hole, so that is its on-screen path already; accretion flow is orbital about the hole (https://en.wikipedia.org/wiki/Accretion_disk). The radar breadcrumb is a map track, not a motion trail.
