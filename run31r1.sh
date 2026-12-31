#!/bin/bash
# usage: OUT=<fixtures> TAMP_DIST=<build> LOGS=<dir> ./run31r1.sh "mk", then "new cut bad rev"
cd "$(dirname "$0")"; L=${LOGS:-/tmp}; for x in $1; do PART=$x timeout 280 node tests/c31r1.js > $L/c31r1-$x.txt 2>&1 & done; wait; for x in $1; do echo "== $x"; grep -v "^PASS" $L/c31r1-$x.txt | cut -c1-1500; done
