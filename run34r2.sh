#!/bin/bash
# usage: OUT=<fixtures> TAMP_DIST=<build> LOGS=<dir> ./run34r1.sh "ref hist". At most four parts at once.
cd "$(dirname "$0")"; L=${LOGS:-/tmp}; for x in $1; do PART=$x timeout 280 node tests/c34r2.js > $L/c34r2-$x.txt 2>&1 & done; wait; for x in $1; do echo "== $x"; grep -v "^PASS" $L/c34r2-$x.txt | cut -c1-900; done
