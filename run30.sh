#!/bin/bash
# usage: run30.sh "inv orders cut" ; needs OUT, TAMP_DIST. Order: dump (on C29), mk, then any; back (on C29), then rec. At most four parts at once.
cd "$(dirname "$0")"; L=${LOGS:-/tmp}; for x in $1; do PART=$x OLDSRC=${OLDSRC:-src/successor.js} timeout 280 node tests/c30.js > $L/c30-$x.txt 2>&1 & done; wait; for x in $1; do echo "== $x"; grep -v "^PASS" $L/c30-$x.txt | cut -c1-1300; done
