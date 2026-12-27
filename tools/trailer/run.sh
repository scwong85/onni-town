#!/bin/bash
# run.sh W H out every lanes shots.js ids...: shots spread over parallel lanes
cd "$(dirname "$0")"; W=$1 H=$2 O=$3 E=$4 L=$5 F=$6; shift 6; ids=("$@"); mkdir -p $O
for ((l=0;l<L;l++)); do s=(); for ((i=l;i<${#ids[@]};i+=L)); do s+=(${ids[i]}); done; [ ${#s[@]} -gt 0 ] && node film.cjs $W $H $O $E ./$F ${s[@]} > $O/lane$l.log 2>&1 & done; wait; cat $O/lane*.log
