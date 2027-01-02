#!/bin/bash
# P3 checks: four browsers at a time. OUT = folder with the unpacked stores, PAGE = the C38 page, LOGS = where the results go. Prepare with PART=mk41, snap41 (C37 page) and mk (C38 page).
cd "$(dirname "$0")"; export OUT PAGE LOGS; mkdir -p "$LOGS"
one() { IFS=: read -r part from to <<< "$1"; n=$part${from:+-$from}; s=$(date +%s); PART=$part FROM=$from TO=$to TAG=${from:+-$from} TAMP_DIST=$PAGE timeout 900 node c38.js > "$LOGS/$n.out" 2>&1; echo "exit $? $(( $(date +%s) - s ))s" >> "$LOGS/$n.out"; }; export -f one
printf '%s\n' ${@:-inv same up new skip1 skip2 skip3 cutall:1:14 cutall:15:29 cutall:30:43 cut1 cut2 gate1 gate2 gate3 gate4 dmg hist stale work bk1 bk2 bk3 bk4 bk5 bk6 bk42a bk42b bad1 bad2 bad3 ref old sect walk show} | xargs -P4 -I{} bash -c 'one {}'
echo done > "$LOGS/DONE"
