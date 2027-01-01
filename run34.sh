#!/bin/bash
# usage: OUT=<fixtures> TAMP_DIST=<build> OLDSRC=<C33 src/successor.js> LOGS=<dir> ./run34.sh "inv orders fall". Order: h27 (on C27-R1), dump, h33 and frozen (on C33), mk, then any; back (on C33), then rec. At most four parts at once.
cd "$(dirname "$0")"; L=${LOGS:-/tmp}; for x in $1; do PART=$x timeout 280 node tests/c34.js > $L/c34-$x.txt 2>&1 & done; wait; for x in $1; do echo "== $x"; grep -v "^PASS" $L/c34-$x.txt | cut -c1-1300; done
