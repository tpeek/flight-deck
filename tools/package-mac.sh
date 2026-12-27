#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
app="src-tauri/target/release/bundle/macos/Flight Deck.app"
image="src-tauri/target/release/bundle/Flight-Deck-$(uname -m).dmg"
codesign --verify --deep --strict "$app"
stage=$(mktemp -d)
ditto "$app" "$stage/Flight Deck.app"
ln -s /Applications "$stage/Applications"
hdiutil create -ov -format UDZO -volname "Flight Deck" -srcfolder "$stage" "$image"
codesign --force --sign - "$image"
hdiutil verify "$image"
echo "$image"
