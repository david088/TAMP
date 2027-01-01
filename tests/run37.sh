#!/bin/bash
# P2 checks: four browsers at a time. OUT = folder with the unpacked stores, PAGE = the C37 page, LOGS = where the results go. Prepare with PART=mk40, snap40 (C36 page) and mk (C37 page).
cd "$(dirname "$0")"; export OUT PAGE LOGS; mkdir -p "$LOGS"
one() { IFS=: read -r part from to <<< "$1"; n=$part${from:+-$from}; s=$(date +%s); PART=$part FROM=$from TO=$to TAG=${from:+-$from} TAMP_DIST=$PAGE timeout 900 node c37.js > "$LOGS/$n.out" 2>&1; echo "exit $? $(( $(date +%s) - s ))s" >> "$LOGS/$n.out"; }; export -f one
printf '%s\n' ${@:-inv same up new skip1 skip2 skip3 cutall:1:28 cutall:29:56 cutall:57:84 cut1 cut2 cut3 cut4 cut5 cut6 gate1 gate2 gate3 gate4 dmg hist stale work bk1 bk2 bk3 bk4 bk5 bk41a bk41b bad1 bad2 bad3 bad4 ref show} | xargs -P4 -I{} bash -c 'one {}'
echo done > "$LOGS/DONE"
