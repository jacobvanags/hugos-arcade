#!/bin/sh
set -eu
image=/build/HugosArcade-x86_64.AppImage
test -x "$image"

# Containers have no FUSE device. Locate the payload immediately after
# the ELF64 section table; Rosetta also cannot dispatch the AppImage header.
field() { od -An -tu"$2" -j "$1" -N "$2" "$image"; }
test "$(($(field 18 2)))" = 62
offset=$(($(field 40 8) + $(field 58 2) * $(field 60 2)))
unsquashfs -no-progress -o "$offset" "$image"
Xvfb "$DISPLAY" -screen 0 1280x800x24 -nolisten tcp &
until xdotool getdisplaygeometry 2>/dev/null; do sleep .1; done
./squashfs-root/AppRun &
pid=$!
xdotool search --sync --onlyvisible --name Hugo getwindowgeometry
# Wait for both cover images, not just the Electron window.
until [ "$(import -window root -crop 760x240+260+270 -resize 100x30 -format '%k' info:)" -gt 1500 ]; do
  kill -0 "$pid"
  sleep .25
done
echo 'Arcade room rendered'
xdotool mousemove 1215 37 click 1
wait "$pid"
echo 'Exited successfully'
