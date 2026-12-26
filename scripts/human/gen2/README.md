# New generation man (gen 2)

`shape2.py` (body, belly, head) -> `weights.py`, `bake.py` -> `cloth.py` -> `shoes.py` -> `export.py out/gen2.bin`; `bash all2.sh` runs them in order.
The data and the finished `gen2.bin` live in the project files under `bbh/human-character/gen2`; the scripts expect to run from a copy of that folder.
`viewer3d.html` switches on the new parts (soft skin, shoulder blades, firm wrists, calm elbows and knees, studio light) only for a character file that carries a soft-skin cage.
Checks: `pops.js` steps every exercise and lists sudden skin jumps and wrist bends, `v.sh` and `a.sh` make still pictures, `film.js` films.
Known open: frontsquat arms (from the Dec 23 grip pass), climber, burpee, vup, kbclean, kbsnatch, step-ups.
