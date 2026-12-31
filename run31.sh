#!/bin/bash
# usage: OUT=<dir with f29.json> TAMP_DIST=<build> LOGS=<dir> ./run31.sh "inv orders cut". Order: dump (on C30-R2), mk, then any; back (on C30-R2), then rec. At most four parts at once.
cd "$(dirname "$0")"; L=${LOGS:-/tmp}; for x in $1; do PART=$x OLDSRC=${OLDSRC:-src/successor.js} timeout 280 node tests/c31.js > $L/c31-$x.txt 2>&1 & done; wait; for x in $1; do echo "== $x"; grep -v "^PASS" $L/c31-$x.txt | cut -c1-1300; done
