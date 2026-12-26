# v.sh out W H Z "DY" items.. ; CHAR default gen2
cd /home/user/gen2; o=$1; export W=$2 H=$3 Z=$4 DY=$5; shift 5; export CHAR=${CHAR:-/home/user/gen2/out/gen2.bin}; timeout 110 node grid.js $o "$@"
