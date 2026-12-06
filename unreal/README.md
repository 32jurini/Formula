# FORMULA in Unreal Engine

The first target is Albert Park Time Trial in a driver-eye cockpit. This folder contains the importable road blockout and its generator. The mesh follows the browser project's mapped Albert Park centerline and includes asphalt and two painted edge lines. Road width is estimated, the surface is flat, and there are no trackside assets in this blockout.

## Get a car driving on the road

1. Create a **Games → Vehicle** project in Unreal Engine 5. Use the default vehicle as a test car and keep its input and game mode.
2. In a duplicate of the template level, import [AlbertPark.glb](AlbertPark.glb) using **File → Import Into Level**. Import it as static meshes at the default scale. The source is in meters.
3. Open the imported asphalt mesh and set **Collision Complexity** to **Use Complex Collision As Simple** for the static road. Keep both painted edge meshes non-colliding. Remove or hide the old demo driving surface if it overlaps the imported track.
4. Move the template's Player Start or placed vehicle, whichever the level uses, just above the asphalt near the world origin. Point it along the start straight and press **Play**. Verify that the wheels stay on the road and the car can steer, brake, and reset.
5. Add a camera at eye height in the vehicle Blueprint. Use that driver view to set the scale of the halo, mirrors, steering wheel, and dashboard before starting the final cockpit art.

The track blockout has no elevation survey, lap gates, original car model, or Unreal lighting setup. Build those into the Unreal project after the template drive works. Keep the browser build available through GitHub Pages while testing the Unreal project locally.

Regenerate the mesh from repository root with `python3 unreal/build_track.py`. Circuit data by Tomislav Bacinger under the terms in [tracks/LICENSE.md](../tracks/LICENSE.md).

[Epic Vehicle template](https://dev.epicgames.com/documentation/unreal-engine/vehicle-template-in-unreal-engine) · [Epic Interchange import reference](https://dev.epicgames.com/documentation/unreal-engine/interchange-import-reference-in-unreal-engine)
