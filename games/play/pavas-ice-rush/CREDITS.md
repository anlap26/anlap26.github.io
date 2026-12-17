# Pava's Ice Rush — asset credits

The peahen is Pava, an original model of a real bird. Replace the two GLB files in this folder when the rig is updated; names stay `pava_rigged_lod0.meshopt.glb` and `pava_rigged_lod1.meshopt.glb`. v3 adds a baked normal map on both materials. The game keeps that map. PavaExtras is an alpha cutout (alphaTest 0.5) and double-sided.

## Environment (CC0)

- **Snowy Forest Path 01** 1K HDR, by Oliksiy Yakovlyev. Poly Haven, CC0. https://polyhaven.com/a/snowy_forest_path_01
  Used as the sky and image-based lighting. File: `assets/env/snowy_forest_path_01_1k.hdr`.
- **Pine Tree 01** twig colour and alpha, by Rob Tuytel and Rico Cilliers. Poly Haven, CC0. https://polyhaven.com/a/pine_tree_01
  Cropped to one sprig and frosted with snow. File: `assets/tex/pine-sprig.webp`.
  The full Pine Tree 01 and Fir Tree 01 scans are also CC0, but the 1K glTF for Fir Tree 01 is about 7 million triangles and a 478 MB buffer. That cannot run as an instanced forest in a browser, so the trees use these needle photos on crossed cards instead of the raw scan.
- Fallen logs use the same **Bark001** texture as the trunks. Rocks, reeds and snow banks use the ambientCG maps below. No extra downloads.

## Textures (CC0)

All from ambientCG (CC0), resized to WebP. The ice colour was brightened so the frozen river reads on a phone; the other maps are unmodified.

- **Ice003** colour, roughness, and OpenGL normal. https://ambientcg.com/view?id=Ice003
- **Snow001** colour, roughness, and OpenGL normal. https://ambientcg.com/view?id=Snow001
- **Rock035** colour, roughness, and OpenGL normal. https://ambientcg.com/view?id=Rock035
- **Bark001** colour, roughness, and OpenGL normal. https://ambientcg.com/view?id=Bark001

## Code and audio

- three.js r187, MIT License. https://github.com/mrdoob/three.js
- Meshopt decoder (bundled with three.js), MIT License. https://github.com/zeux/meshoptimizer
- Skate, jump, star, and crash sounds are synthesised in the browser. No sampled audio.
