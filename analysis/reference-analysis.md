# Reference analysis

Source: `reference/reference.mp4` (kept local, git-ignored, never bundled).

| Property | Value |
|---|---|
| Codec / size | H.264, 512 x 910, 30 fps, 451 frames, 15.03 s, 4.75 Mbit/s (+ AAC audio, unused) |
| Layout | art 0-546 px (60 %), caption + code 560-910 px (40 %) |
| Frames extracted | 120 at 8 fps (`analysis/frames8`), contact sheets in `analysis/sheets` |

Measured with `tools/measure_reference.py` (raw frames, NumPy FFT, colour masks). No OCR engine was
available, so the code was read by eye from enlarged frames.

## Visual technique
- A 3D point cloud, z-buffered into a **fixed screen-space bead grid**. FFT peaks: 2.49 px horizontally and
  4.26 px (2 rows of 2.13 px) vertically, i.e. about 205 columns x 256 rows. The bead size does not change when the camera zooms.
- Free dust is finer than a bead and is not snapped to the grid.
- Silhouettes are stair-stepped; a farther bead beside a nearer one is dark (reads as ambient occlusion / outline).
- Background is black. Light is soft from the upper left, highlights are scattered single bright beads.

## Timeline (measured)
| Time | Event | Butterfly position (px) |
|---|---|---|
| 0.0-0.7 | butterfly low at the left edge, sheds white dust, briefly leaves frame | (63,367) -> (0,330) |
| 1.0-1.6 | crosses the foot; pleated skirt and ribbon form | (130,418) -> (401,314) |
| 1.6-2.9 | wrap grows upward like a rising front while the butterfly spirals round it | (339,158) -> (153,99) |
| 2.9-3.3 | paper corners spike outward | (60,114) |
| 3.1-4.3 | flowers appear pale, rim first and crown last, then open and gain colour | (158,129) -> (260,56) |
| 4.3-6.3 | complete bouquet turning; butterfly in front of the crown, leaves top right | (324,38) -> (474,46) |
| 6.3-8.0 | push-in to one lily, about 2.4x | off screen |
| 8.0-11.3 | close-up, rotation much slower | off screen |
| 11.3-13.0 | pull-back | (34,92) |
| 13.0-15.0 | full view, butterfly settles upper left | (105,71) -> (208,105) |

Rotation: the bow faces the camera at about 3.4 s and again at 14.3 s: one turn in ~11 s, slowed in the close-up.

## Geometry
- Dome of roughly 1.8 units radius, wrap 460 px wide, neck 80 px, skirt 135 px, total height 510 px.
- Roses: 17 petals, golden-angle azimuth, inner petals upright and outer ones leaning about 65 degrees, tips rolled outward.
- Lilies: two whorls of three recurved petals, pale margins, dark spots, six stamens with rust anthers, one pistil.
- Wrap: several overlapping cones whose rim height follows a wedge function (the pointed corners), folds from summed sines.

## Visible code (method only)
`build_rose`, `flower_frame`, `sheet_normals`, `spread_order`, `smoothstep`, `GOLDEN * k + u * span`,
`points.add(pos, normals, colour, material, order)`. The listing is partial (missing helpers, non-contiguous line
numbers), so it only informed the approach. This project is a new GPU implementation.

## Deliberate differences
All flowers are red as briefed (the clip has pink and cream), the caption is not reproduced, the code panel shows this
project's own files, and each bead is a faceted drill rather than a flat square.
