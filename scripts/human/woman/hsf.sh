# bash hsf.sh first last T : her hands in exercises first..last of /tmp/h/fl.txt
export T=${3:-.3} S=170 ONLY=$(sed -n "$1,$2p" /tmp/h/fl.txt | paste -sd,)
for k in 0 1 2 3; do echo '{}'>/tmp/h/hs_$k.json; timeout 100 node hs.js $k 4 & done; wait; cd ../human; python3 handsheet.py 40
