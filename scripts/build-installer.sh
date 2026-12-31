#!/bin/sh
# Builds "build/Install Crate.command": one file that puts Crate on a Linux NAS. See installer/install.sh.
# It holds the web app and the server, so whoever has the file doesn't need access to this repository.
set -eu
cd "$(dirname "$0")/.."

version=$(sed -n "s/^const VERSION = 'crate-v\(.*\)';.*/\1/p" web/sw.js)
[ -n "$version" ] || { echo "No VERSION in web/sw.js" >&2; exit 1; }
lines=$(($(wc -l < installer/install.sh) + 1))
out="build/Install Crate.command"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

mkdir -p build "$tmp/crate/server"
cp -R web Dockerfile .dockerignore compose.yaml "$tmp/crate/"
cp server/crate_server.py server/run.py "$tmp/crate/server/"
find "$tmp" -name .DS_Store -delete

sed -e "s/^VERSION=@VERSION@/VERSION=$version/" -e "s/^PAYLOAD_LINE=@PAYLOAD_LINE@/PAYLOAD_LINE=$lines/" installer/install.sh > "$out"
COPYFILE_DISABLE=1 tar -czf - -C "$tmp" crate >> "$out"
chmod +x "$out"
(cd build && rm -f "Install Crate.zip" && zip -q "Install Crate.zip" "Install Crate.command") # a zip keeps it runnable
echo "$out and build/Install Crate.zip (version $version)"
