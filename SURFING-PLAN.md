# Surf the islands

## First ride

Select **Surf** on the map or a company island. Spawn in clear water with the board aimed into a channel and the next island visible. Press W to paddle into a swell, lean with A or D, then coast while the wave carries the board. The rider bends their knees on the wave face and points their shoulders into a turn. A curved wake shows how much speed the turn carried. At the next island, slow down beside a buoy and choose **Visit island** to open its existing company card. Escape pauses and offers Resume or Return to map.

## Controls and tricks

| Input | On water | In the air |
| --- | --- | --- |
| W | Paddle and build entry speed | Keep current heading |
| A / D | Lean left or right, hold to carve a tighter arc | Rotate left or right |
| Space | Crouch while held, release at the lip to launch | Hold again for a board grab, release before landing |

W, A and D alone should be enough for a satisfying crossing. Carry speed across a wave face and reverse direction for a cutback. A well-timed pop and half-turn earn an aerial 180. A full rotation needs a larger crest. A stable landing banks the trick. A missed landing creates a short splash and restarts the rider in nearby clear water. Show trick feedback beside the rider and fade it after the landing. Keep the horizon level.

## Build order

1. **One crossing.** Add an opt-in mode in the existing Three.js scene. Reuse island coordinates and coastlines. Build the board and articulated rider from simple meshes. Prototype acceleration, drag, carve radius, a damped chase camera and safe spawn recovery. Test a complete crossing with keyboard alone, including docking, reopening a company and returning to the previous map camera.
2. **One rideable swell.** The current ocean is a flat plane with animated shading. Add a small moving wave surface around the rider. Sample a shared wave function for both visible geometry and the board's height and tilt. Give the crest a readable foam line. Playtest early, on-time and late releases at different frame rates.
3. **Stunts and a short course.** Add the cutback, aerial spin and grab. Score rotation and grabs only after landing. Put three optional buoys along a clear channel so visitors can learn a carve, a jump and a landing in order. Leave open-water free riding available from the first launch.
4. **Reach and polish.** Add touch steering and a hold/release trick button, a reduced-motion chase camera, pause on focus loss and a lower-cost spray effect. Test narrow screens, shoreline approaches, repeated entry/exit and frame times on the laptop.

The first playable milestone is one island-to-island ride with a visible swell, one clean cutback and a working arrival buoy. Tune that ride before expanding the stunt list.
