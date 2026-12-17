#!/usr/bin/env bash
# Rebuilds the web-sized images in assets/img from the originals in _src.
# Needs ImageMagick (magick) and cwebp; the share card also needs Chrome.
# Run from the repository root:
#   bin/build-images.sh
# The originals are never published: Jekyll skips folders that start with "_".
set -euo pipefail

SRC=_src/img
OUT=assets/img
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT
mkdir -p "$OUT/photos" "$OUT/logos"

photo() { # photo <source> <name> <width>...
  local src=$1 name=$2
  shift 2
  for w in "$@"; do
    magick "$src" -auto-orient -resize "${w}x>" -strip "$TMP/img.png"
    cwebp -quiet -q 78 -m 6 -sharp_yuv "$TMP/img.png" -o "$OUT/photos/${name}-${w}.webp"
  done
}

# Portrait. prof_pic.jpg keeps its old address because other sites may link to it.
for w in 320 640 960; do
  magick "$OUT/prof_pic.jpg" -auto-orient -resize "${w}x" -strip "$TMP/img.png"
  cwebp -quiet -q 82 -m 6 -sharp_yuv "$TMP/img.png" -o "$OUT/portrait-${w}.webp"
done

# Hobbies
photo "$SRC/fut-mit.jpg" fut-mit 800 1600
photo "$SRC/fut-tst.jpg" fut-tst 800 1600
photo "$SRC/surf-drop.jpg" surf-drop 800 1600
photo "$SRC/surf-turn.jpg" surf-turn 800 1600

# Experience page media
photo "$SRC/pixel-reel.png" pixel-reel 480
magick "$SRC/Max-Recommendation.png" -strip "$TMP/img.png"
cwebp -quiet -q 90 -m 6 -sharp_yuv "$TMP/img.png" -o "$OUT/photos/recommendation-1056.webp"

# Logos: square marks at 144 px, wordmarks at 288 px wide.
logo() { # logo <source> <name> <geometry> [extra magick args...]
  local src=$1 name=$2 geo=$3
  shift 3
  magick -background none "$src" "$@" -resize "$geo" -strip "$OUT/logos/${name}.png"
}
logo "$SRC/logos/runa.png" runa 144x144
logo "$SRC/logos/jhuapl.png" jhuapl 144x144
logo "$SRC/logos/mitll.png" mitll 144x144
logo "$SRC/logos/climatetrace.png" climatetrace 144x144
logo "$SRC/logos/uprm.png" uprm 144x144
logo "$SRC/logos/youtube.png" youtube 144x144 -gravity center -crop 1080x1080+0+0 +repage
logo "$SRC/logos/google.png" google 288x
logo "$SRC/logos/pixel.svg" pixel 288x -density 600
# nsf.svg uses gradients that ImageMagick draws wrongly; assets/img/logos/nsf.png
# was rendered once in a browser at 144 px and is kept as is.

# Touch icon: the mark of the favicon (the first four rows of Rule 30) on a full square; phones round the
# corners. Each cell is 22 px, so the 7 x 4 mark is 154 x 88 px, centred in 180 x 180.
magick -size 180x180 xc:'#0c0c0e' -fill white \
  -draw 'rectangle 79,46 100,67' \
  -draw 'rectangle 57,68 122,89' \
  -draw 'rectangle 35,90 78,111' -draw 'rectangle 123,90 144,111' \
  -draw 'rectangle 13,112 56,133' -draw 'rectangle 79,112 166,133' \
  -strip "$OUT/apple-touch-icon.png"

# Share card: _src/og.html is a 1200 x 630 page; Chrome takes its picture.
CHROME=${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}
if [ -x "$CHROME" ]; then
  "$CHROME" --headless=new --user-data-dir="$TMP/chrome" --hide-scrollbars --force-device-scale-factor=1 \
    --window-size=1200,630 --virtual-time-budget=3000 \
    --screenshot="$PWD/$OUT/og.png" "file://$PWD/_src/og.html" >/dev/null 2>&1
else
  echo "Chrome not found: $OUT/og.png was left as it is (set CHROME to its path)." >&2
fi

echo "Images written to $OUT"
