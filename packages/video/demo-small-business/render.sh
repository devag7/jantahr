#!/usr/bin/env bash
# Renders the JantaHR small-business demo (16:9 and 9:16) from the scene stills, the voiceover and the pitch video's music.
set -euo pipefail
cd /home/user/work/demo
MUSIC=/home/user/jantahr/packages/video/public/audio/music.mp3
starts=(0 4.30 11.75 15.60 20.60 27.30 34.55)
END=41.9; X=0.4; FPS=30
for tag in 16x9 9x16; do
  if [ "$tag" = 16x9 ]; then W=1920; H=1080; else W=1080; H=1920; fi
  files=(s0-hook s1-payroll s2-payslips s3-app s4-calendar s5-price s6-cta)
  inputs=(); filters=""
  for i in "${!files[@]}"; do
    s=${starts[$i]}; if [ "$i" -lt 6 ]; then e=${starts[$((i+1))]}; else e=$END; fi
    d=$(python3 -c "print(round($e-$s+($X if $i<6 else 0),3))")
    inputs+=(-loop 1 -framerate $FPS -t "$d" -i "${files[$i]}-$tag.png")
    # slow push-in: 100% to 104% over the scene, rendered at 2x for smooth motion
    filters+="[$i:v]scale=$((W*2)):$((H*2)),zoompan=z='1+0.04*on/($d*$FPS)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=${W}x${H}:fps=$FPS,trim=duration=$d,setpts=PTS-STARTPTS,format=yuv420p[v$i];"
  done
  chain="[v0]"
  for i in 1 2 3 4 5 6; do
    off=$(python3 -c "print(round(${starts[$i]}-0.0,3))")
    filters+="${chain}[v$i]xfade=transition=fade:duration=$X:offset=$off[x$i];"; chain="[x$i]"
  done
  filters+="[7:a]adelay=300|300,volume=1.0[vo];[8:a]volume=0.11,afade=t=in:d=1,afade=t=out:st=$(python3 -c "print($END-2)"):d=2[mu];[vo][mu]amix=inputs=2:duration=longest:normalize=0,atrim=duration=$END,loudnorm=I=-14:TP=-1.5:LRA=11[a]"
  ffmpeg -y -v error "${inputs[@]}" -i vo.mp3 -i "$MUSIC" -filter_complex "$filters" -map "${chain}" -map "[a]" \
    -c:v libx264 -preset slow -crf 20 -pix_fmt yuv420p -r $FPS -c:a aac -b:a 160k -movflags +faststart -t $END "jantahr-demo-$tag.mp4"
done
ls -la jantahr-demo-*.mp4
