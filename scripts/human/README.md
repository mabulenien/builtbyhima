# The human character

One closed body (MakeHuman base mesh, CC0) shaped to the approved BBH character, with real hands, muscle channels and its own small file (`BBH1`, read by `scripts/viewer3d.html`).

Order: `fit4.py`, `relax.py`, `bake.py`, `weights.py`, `cloth.py`, `export.py` (last two: `C=1 bash go.sh`). They read and write `out/`, kept with the base mesh in the project folder `bbh/human-character`. `rig` helpers come from `scripts/motion`.

Checks: `grid.js` (stills), `scan.js` (every exercise), `probe.js` (what touches the floor), `film.js` (old and new side by side).
