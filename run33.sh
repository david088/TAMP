#!/bin/bash
# usage: OUT=<fixtures> TAMP_DIST=<build> OLDSRC=<C32 src/successor.js> LOGS=<dir> ./run33.sh "inv orders fall". Order: d31 (on C31-R1), dump and frozen (on C32), mk, then any; back (on C32), then rec. At most four parts at once.
cd "$(dirname "$0")"; L=${LOGS:-/tmp}; for x in $1; do PART=$x timeout 280 node tests/c33.js > $L/c33-$x.txt 2>&1 & done; wait; for x in $1; do echo "== $x"; grep -v "^PASS" $L/c33-$x.txt | cut -c1-1300; done
