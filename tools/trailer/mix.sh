#!/bin/bash
# Music (src/assets/music/fogpoint.ogg) and the rendered sounds, for both cuts. -14.5 LUFS.
cd "$(dirname "$0")"; M=../../src/assets/music/fogpoint.ogg; END="[1:a]volume=1.35[s];[m][s]amix=inputs=2:normalize=0,volume=0.84,alimiter=limit=0.84:level=false[o]"
ffmpeg -v error -y -i $M -i work/au/t2main.wav -filter_complex "[0:a]aresample=48000,asplit[a][b];[a]atrim=9.6:77.73,asetpts=PTS-STARTPTS,afade=t=in:d=1.2[p];[b]atrim=96.87:116.6,asetpts=PTS-STARTPTS[q];[p][q]acrossfade=d=0.06:c1=tri:c2=tri,apad,atrim=0:87.7,afade=t=out:st=86.2:d=1.5[m];$END" -map "[o]" work/au/t2_mix.wav
ffmpeg -v error -y -ss 99.3 -t 17.2 -i $M -i work/au/t2short.wav -filter_complex "[0:a]aresample=48000,afade=t=in:d=0.4,afade=t=out:st=16:d=1.2[m];$END" -map "[o]" work/au/t2short_mix.wav
