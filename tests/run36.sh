#!/bin/bash
# P1 checks: four browsers at a time. OUT = folder with the unpacked stores, PAGE = the C36 page, LOGS = where the results go. Prepare with PART=mk39, snap39 (C35 page) and mk (C36 page).
cd "$(dirname "$0")"; export OUT PAGE LOGS; mkdir -p "$LOGS"
one() { IFS=: read -r part from to <<< "$1"; n=$part${from:+-$from}; s=$(date +%s); PART=$part FROM=$from TO=$to TAG=${from:+-$from} TAMP_DIST=$PAGE timeout 900 node c36.js > "$LOGS/$n.out" 2>&1; echo "exit $? $(( $(date +%s) - s ))s" >> "$LOGS/$n.out"; }; export -f one
printf '%s\n' ${@:-inv same up new skip1 skip2 skip3 skip4 cut1:1:34 cut1:35:68 cut1:69:101 cut2:1:34 cut2:35:68 cut2:69:101 cut3 cut4 gate1 gate2 gate3 gate4 hist stale early bk1 bk2 bk3 bk4 bk40 bad1 bad2 bad3 ref show} | xargs -P4 -I{} bash -c 'one {}'
echo done > "$LOGS/DONE"
