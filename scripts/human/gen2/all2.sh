cd /home/user/gen2; set -e
[ -n "$S" ] || python3 shape2.py | tail -1
python3 weights.py | tail -1 & python3 bake.py | tail -1 & wait
python3 cloth.py | tail -1; python3 shoes.py | tail -1; python3 export.py out/gen2.bin 2>/dev/null | tail -1
