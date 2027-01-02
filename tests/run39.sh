#!/bin/bash
# P4 checks: four browsers at a time. OUT = folder with the unpacked stores, PAGE = the page under test, LOGS = where the results go. A job is part, part:-tag or part:from:to. Preparation: see the head of c39.js.
cd "$(dirname "$0")"; export OUT PAGE LOGS; mkdir -p "$LOGS"
one() { IFS=: read -r part a b <<< "$1"; n=$part${a:+-${a#-}}; t=${a:+-${a#-}}; s=$(date +%s); PART=$part FROM=$a TO=$b TAG=$t TAMP_DIST=$PAGE timeout 900 node c39.js > "$LOGS/$n.out" 2>&1; echo "exit $? $(( $(date +%s) - s ))s" >> "$LOGS/$n.out"; }; export -f one
printf '%s\n' ${@:-inv same pre up new skip1 skip2 skip3 cutall:1:28 cutall:29:56 cutall:57:84 cutall:85:112 cut1 cut2 gate1 gate2 gate3 gate4 gate5 gate6 gate7 gate8 gate9 gate10 gate11 gate12 repair refuse stale hist credit sheets ref:-1 ref:-2 rec74:-c31 rec74:-c32 rec74:-c33 rec74:-c34 rec74:-c35 rec74:-c36 rec74:-c37 rec74:-c38 rec74:-p4 page bk1:-bk31+bk31n bk2:-bk32+bk33 bk3:-bk34+bk39 bk4:-bk74c35+bk40 bk5:-bkw40+bk41 bk6:-bkw41+bk42 bk7:-bko42+bkback42 bk43:-a bk43:-b bad1 bad2 bad3 bad4 work show} | xargs -P4 -I{} bash -c 'one {}'
echo done > "$LOGS/DONE"
