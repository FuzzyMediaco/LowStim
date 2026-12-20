# The other side of a drawing

LowStim 0.5.0 turns the ink on a quiet sheet of paper into a small, turnable object. The design goal is a tablet that can work in a room without internet access. The person drawing supplies the shape and intent. A local model can propose parts and relationships. The app builds, simulates and remembers the result on the device.

## Try a creation

1. Draw a rocket with a lopsided nose, a window and three fins. Pause. Tap for a hop or hold on the body for a launch. If the drawing gets a different behavior, open **… → Change this scene** and ask it to launch.
2. Use **… → Turn in 3D**, then drag horizontally halfway across the paper to turn it around. On a keyboard use **[** and **]** for 45° steps and **Home** to face forward. Shift-drag works with a mouse. Try sliding two fingertips together. One-finger turning is the verified option on the Android test build.
3. Choose **Draw on a surface**. Add a small hatch on the back and pause. Use **Front view** and save in the upper right. Reopen it from **Saved** and turn it around. Use **Edit original ink** on drawn subjects to trace a replacement line in the front plane. Undo if a neighboring stroke was picked.
4. Type “a walking turtle with a tiny village and a windmill on its back” on fresh paper. Change it with “give it wings.” In **Saved**, open the other creation’s **… → Add to this scene**. This copies the subject with its attached parts and marks. The original rocket stays in the library.
5. Open **… → Open playable examples** for a paper switch, a garden under a hinged roof, a loop walker, or a drawn harbor. In a scene with a steerable actor, choose **Draw a current** and begin a path near it. Drag to override the current. The arrow can lead it across the page.

Keep the canvas free of suggestions. Keep speech opt-in, local and correctable. The stimulation level applies to the next creation and defaults to Medium. Low keeps a movable object still. Reduced motion suppresses continuous part loops. Sound also requires explicit intent. These are product choices. No health benefit or age-specific suitability has been evaluated.

## What runs on the tablet

| Boundary | Responsibility |
| --- | --- |
| Ink and language | The shared slate collects strokes or editable language. The sketch worker groups paths, proposes arrows, labels and contours, and consults the quantized sketch network. The second pass compares transformed views on uncertain ink. The interpreter can keep geometry without a label. Printed, separated letters work better than cursive. |
| Planning | The deterministic planner resolves the subject, seed, drawing, explicit edit and mechanic. Existing catalog and style data remain useful here. For compound prompts, the optional local Qwen model receives a small vocabulary and up to twelve existing part names. An English Whisper transcript enters the same path as typing. |
| Model contract | In src/engine/workshop.ts the constrained response contains one to four steps. Each has a form, placement, trigger and action. The engine owns identifiers, transforms and resources. It checks fields again in readTools and rejects out-of-vocabulary values. A failed inference leaves the built-in planner available. No generated script, URL or shader runs. |
| Assembly | Named sockets attach parts to a body, mirror a pair, spread parts around a crown or attach the next tool to the preceding piece. Drawn loops supply individual foot positions. Explicit counts and relevant ink take precedence. Rules can connect one object to another. The engine resolves them in deterministic order. |
| Geometry | src/engine/solids.ts builds triangulated plates, swept rods, rings and curved bodies from sections. Radius and center can vary down the length of a sketch. Unfamiliar shapes can remain wire or relief. Self-intersections and holes are difficult. A single view cannot recover hidden details reliably. |
| Rendering | src/engine/paper3d.ts projects vertices orthographically to a 320 × 192 five-tone CPU pixel buffer. Depth and part identity drive occlusion, picking and inverse projection of new ink. Marks live in the part's local space, including on a flexible swimming body. Meshes and buffers are reused. The engine composites over a 2D backdrop. It does not require WebGL or a neural image generator. |
| Play | src/engine/simulation.ts runs fixed 60 Hz steps. src/engine/behavior.ts evaluates part triggers and eases poses. A drive reads the prior tick's outputs, preventing recursive behavior execution. src/engine/trails.ts follows nearby curves and tests the drawn shore so a concave inlet stays navigable. Play physics is planar. The view turns bodies in place. Overhead navigation, platforms and the unfinished ink puzzle keep a fixed reference plane. |
| Saving | src/engine/edits.ts remaps copied IDs and internal references, dropping account data, unrelated goals and surroundings. The shared schema validates the final recipe before storage and again on the Worker. Explicit sync can include drawn contours and surface marks. Drafts, recordings and raw recognition inputs stay local. Saved scenes restore initial rules and geometry, including the chosen angle. Mid-flight position and exact input history are transient. |

For example, the local model can request these two operations on an unfamiliar subject.

~~~json
[
  {"form":"gear","place":"front","when":"tap","do":"spin"},
  {"form":"sprout","place":"hub","when":"drive","do":"grow"}
]
~~~

The builder picks stable IDs, mounts the sprout on the gear and makes the gear drive growth. Changing the subject can reuse this behavior. New experiences are constrained by the known operations, available geometry and recognition quality. There is no guarantee of uniqueness. The [evaluation](../../offline/evaluation/spatial/README.md) includes real model outputs and the parts it missed.

## Data and operating limits

Version 4 requires engine 4.0 and space. Version 3 continues to require engine 3.0 with no space. Versions 1 and 2 keep their legacy replay path. Edits that change versions use a new project identity. Portable files retain the version 1 envelope. Keep an export before moving between release channels. Older applications cannot interpret v4.

The shared validator allows at most 24 nodes, 24 links, five stages and ten contour paths with 192 total points per node. It enforces a serialized scene length of 28,000 JavaScript string units. The new space permits 48 ordered parts up to four levels deep, 48 rules, 24 marks with 320 total 3D samples and four currents with 48 samples each. The runtime enumerates 34 part forms, 10 triggers and 11 actions. The deployment retains the existing optional D1 revision store, local IndexedDB, and historical format readers.

The CPU approach met the hosted browser frame budget and allows depth lookup without GPU readback. A matched WebGL2 comparison on an ordinary tablet, stylus latency, full process memory, device heat and battery measurements remain open. Measure the same scenes before adding a GPU path. Browser automation cannot establish touch-to-display latency on hardware.

See [shared systems](studio.md), [release procedure](../release.md) and [evaluation evidence](../../offline/evaluation/spatial/README.md).
