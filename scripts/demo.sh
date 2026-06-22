#!/usr/bin/env bash
# End-to-end smoke test: create a reel, upload 10 images, generate, poll.
# Usage: ./scripts/demo.sh /path/to/folder-with-10-images
set -euo pipefail
API=${API:-http://localhost:4000}
DIR=${1:?"pass a folder containing exactly 10 images"}

mapfile -t IMAGES < <(ls "$DIR"/*.{jpg,jpeg,png,JPG,JPEG,PNG} 2>/dev/null | head -10)
[ "${#IMAGES[@]}" -eq 10 ] || { echo "need exactly 10 images, found ${#IMAGES[@]}"; exit 1; }

echo "Creating reel..."
RESP=$(curl -s -X POST "$API/reels" -H 'content-type: application/json' \
  -d '{"style":"romantic","overlay":{"names":"Alex & Sam","date":"06 · 22 · 2026"}}')
REEL_ID=$(echo "$RESP" | python3 -c 'import sys,json;print(json.load(sys.stdin)["reelId"])')
echo "reelId=$REEL_ID"

echo "Uploading images..."
i=0
for url in $(echo "$RESP" | python3 -c 'import sys,json;[print(u["putUrl"]) for u in json.load(sys.stdin)["uploads"]]'); do
  curl -s -X PUT "$url" --data-binary "@${IMAGES[$i]}" -H 'content-type: image/jpeg' >/dev/null
  i=$((i+1))
done

echo "Generating..."
curl -s -X POST "$API/reels/$REEL_ID/generate" -H 'content-type: application/json' -d '{}' >/dev/null

echo "Polling..."
while true; do
  S=$(curl -s "$API/reels/$REEL_ID")
  echo "$S"
  STATUS=$(echo "$S" | python3 -c 'import sys,json;print(json.load(sys.stdin)["status"])')
  [ "$STATUS" = "completed" ] && { echo "DONE -> data/output/$REEL_ID/reel.mp4"; break; }
  [ "$STATUS" = "failed" ] && { echo "FAILED"; exit 1; }
  sleep 3
done
