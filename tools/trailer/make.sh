#!/bin/bash
# make.sh W H every [lanes]: both cuts of the second trailer, from the game to work/trailer*.mp4.
# A quick look: ./make.sh 960 540 2   The real thing: ./make.sh 1920 1080 1
set -e; cd "$(dirname "$0")"; W=${1:-960} H=${2:-540} E=${3:-2} L=${4:-3}; ROOT=$(cd ../.. && pwd)
mkdir -p work/{txt,cards,au,plates}
if [ ! -d work/game ]; then # a copy of the game with the filming hooks; the game itself stays as it is
  mkdir -p work/game; cp -r $ROOT/{src,public,index.html,package.json,tsconfig.json,vite.config.ts} work/game/; ln -s $ROOT/node_modules work/game/node_modules
  patch -s -p1 -d work/game < hooks.patch; (cd work/game && VITE_E2E=1 npx vite build)
fi
node text.cjs; node cards.cjs $((30 / E)); node sfx.cjs; node sfx.cjs short; ./mix.sh
node -e "console.log(Object.keys(require('./shots.2.js').SHOTS).join(' '))" > work/ids
./run.sh $W $H work/shots $E $L shots.2.js $(cat work/ids)
./run.sh $W $H work/shots1 1 $L shots.1.js s04 s06 s07a s07c s12 s17
node edit.cjs work/trailer.mp4 $W $H $((30 / E)) work/shots work/shots1 main
node edit.cjs work/trailer-short.mp4 $W $H $((30 / E)) work/shots work/shots1 short
