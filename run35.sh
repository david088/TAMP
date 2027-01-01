#!/bin/bash
# usage: FX=<stores> A=<C34-R3 page> B=<candidate page> LOGS=<dir> [OWNER=<own backup>] ./run35.sh ["content fresh s1 s2 s3 r1 r2 r3 pages"]. Runs both builds, at most four browsers at once, then compares every result.
cd "$(dirname "$0")"; export FX=${FX:?} A=${A:?} B=${B:?} LOGS=${LOGS:?} OWNER; G=${1:-"content fresh s1 s2 s3 r1 r2 r3 pages"}
one() { case $2 in s1) a="stores:f29 h27 u30 u31";; s2) a="stores:u32 u33 w33 h33";; s3) a="stores:f32 f33 p34 u34 n34 back34";; r1) a="restore:bk31 bk31n bk32";; r2) a="restore:bk33 bkh33 bk34";; r3) a="restore:bkback34 bk34f${OWNER:+ owner}";; *) a=$2;; esac
 PART=${a%%:*} STORES="${a#*:}" BACKUPS="${a#*:}" TAG=$1-$2 TAMP_DIST=${!1} OUTF=$LOGS/$1-$2.json timeout 280 node tests/c35same.js > $LOGS/$1-$2.txt 2>&1; }; export -f one
for v in A B; do for g in $G; do echo $v $g; done; done | xargs -P4 -L1 bash -c 'one $0 $1'
n=0; for g in $G; do cmp $LOGS/A-$g.json $LOGS/B-$g.json && n=$((n+1)); tail -qn1 $LOGS/A-$g.txt $LOGS/B-$g.txt; done; echo "identical $n/$(echo $G | wc -w)"
