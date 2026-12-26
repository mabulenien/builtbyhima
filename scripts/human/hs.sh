# bash hs.sh names|all T size : hand close-ups, four at a time
export T=$2 S=$3; if [ "$1" != all ]; then export ONLY=$1; fi
for k in 0 1 2 3; do echo '{}' > /tmp/h/hs_$k.json; done; for k in 0 1 2 3; do node handscan.js $k 4 & done; wait; python3 handsheet.py
