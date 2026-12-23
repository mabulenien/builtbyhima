# The human character

One closed body (MakeHuman base mesh, CC0) shaped to the approved BBH character, with real hands, muscle channels and its own small file (`BBH1`, read by `scripts/viewer3d.html`).

Order: `fit4.py`, `relax.py`, `bake.py`, `weights.py`, `cloth.py`, `export.py` (last two: `C=1 bash go.sh`). They read and write `out/`, kept with the base mesh in the project folder `bbh/human-character`. `rig` helpers come from `scripts/motion`.

Checks: `grid.js` (stills), `scan.js` (every exercise), `probe.js` (what touches the floor), `film.js` (old and new side by side).

## Hands
`handles.js` (props near each hand) -> `fitbar.py` (handle line and thickness) -> `handbake.py` (human grip, flat palms, hand seat; reads the files from before this step in /tmp/cur, a copy is in the project folder `bbh/human-character/hands`). `grip.py` holds the hand itself: finger lengths, joint centres and contact. Check with `bash hs.sh all .3 170` (close-ups of both hands in every exercise). Never run `handbake.py` on files that already have the grip.

After `cloth.py` run `shoes.py` (it replaces the shoes inside out/cloth.npz), then `export.py`.

## The woman
`woman/` is her own build on the same base mesh: `python3 fit1.py` once, then `bash all.sh` (body, cloth, hair, shoes, `out/woman.bin`). Her files get the floor fixes first (`scripts/motion/floor.py <in> <out> f/`), then `handbake.py` (reads the files from before both steps in /tmp/curf, a copy is in the project folder `bbh/human-character/woman/hands`). Never run either twice on the same files. `gapcheck.py` measures finger and thumb contact, `ponytest.js` the calm of the ponytail. The ponytail itself swings in `scripts/viewer3d.html` (`pony`).
