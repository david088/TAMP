#!/bin/bash
# usage: OUT=<dir with f29.json> TAMP_DIST=<build> LOGS=<dir> ./run30r2.sh "n m v t"
cd "$(dirname "$0")"; L=${LOGS:-/tmp}; for x in $1; do PART=$x node tests/c30r1.js > $L/c30r1-$x.txt 2>&1 & done; wait; for x in $1; do echo "== $x"; grep -v "^PASS" $L/c30r1-$x.txt | cut -c1-700; done
