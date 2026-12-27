#!/bin/bash
# Sign a copy of the local Mac build. Only submit sends the image to Apple.
set -euo pipefail
cd "$(dirname "$0")/.."
profile=${NOTARY_PROFILE:-FlightDeck}
bundle=src-tauri/target/release/bundle
source_app="$bundle/macos/Flight Deck.app"
fail() { printf '%s\n' "$*" >&2; exit 1; }
action=${1:-check}
case "$action" in
  check|submit|finish) ;;
  *) fail "Usage: $0 check | submit | finish <submission-directory>" ;;
esac
[[ $(uname -s) == Darwin ]] || fail "Use macOS."
xcrun --find notarytool >/dev/null
xcrun --find stapler >/dev/null
if [[ "$action" != finish ]]; then
  identities=$(security find-identity -v -p codesigning | awk '/"Developer ID Application: / { print $2 }')
  identity=${DEVELOPER_ID_SHA1:-$identities}
  [[ "$identity" =~ ^[0-9A-Fa-f]{40}$ ]] && grep -Fxiq "$identity" <<<"$identities" ||
    fail "Install a valid Developer ID Application certificate with its private key. If you have several, select one using DEVELOPER_ID_SHA1."
  [[ -d "$source_app" ]] || fail "Build the Tauri application first."
  codesign --verify --deep --strict "$source_app"
  xcrun notarytool history --keychain-profile "$profile" >/dev/null ||
    fail "Unable to authenticate. Check the Keychain profile and network."
  echo "Signing identity, application and Apple credentials verified."
  [[ "$action" == submit ]] || exit 0
  dir=$(mktemp -d "$bundle/notary.XXXXXXXX")
  echo "Submission directory: $dir"
  stage="$dir/stage"
  mkdir "$stage"
  app="$stage/Flight Deck.app"
  ditto "$source_app" "$app"
  cp LICENSE "$stage/LICENSE.txt"
  ln -s /Applications "$stage/Applications"
  codesign --force --sign "$identity" --timestamp --options runtime "$app"
  codesign --verify --deep --strict "$app"
  details=$(codesign -dv --verbose=4 "$app" 2>&1)
  grep -q '^Authority=Developer ID Application:' <<<"$details"
  grep -q '^Timestamp=' <<<"$details"
  grep -q 'flags=.*runtime' <<<"$details"
  image="$dir/submission.dmg"
  hdiutil create -format UDZO -volname 'Flight Deck' -srcfolder "$stage" "$image"
  codesign --force --sign "$identity" --timestamp --identifier com.tpeek.flightdeck.dmg "$image"
  codesign --verify --strict "$image"
  hdiutil verify "$image"
  xcrun notarytool submit "$image" --keychain-profile "$profile" --no-wait --output-format json > "$dir/submission.json"
else
  dir=${2:?Supply the original submission directory}
  image="$dir/submission.dmg"
  [[ -f "$image" && -f "$dir/submission.json" ]] || fail "Missing image or submission receipt."
fi
id=$(plutil -extract id raw -o - "$dir/submission.json")
echo "Apple submission $id. Resume with: npm run mac:finish -- '$dir'"
xcrun notarytool wait "$id" --keychain-profile "$profile" --timeout 30m || echo 'Checking final status…'
xcrun notarytool info "$id" --keychain-profile "$profile" --output-format json > "$dir/status.json"
status=$(plutil -extract status raw -o - "$dir/status.json")
if [[ "$status" != Accepted ]]; then
  if [[ "$status" != 'In Progress' ]]; then
    xcrun notarytool log "$id" --keychain-profile "$profile" "$dir/log.json" || true
  fi
  fail "Apple status: $status. No release was produced."
fi
candidate="$dir/candidate.dmg"
cp "$image" "$candidate"
xcrun stapler staple "$candidate"
xcrun stapler validate "$candidate"
codesign --verify --strict "$candidate"
hdiutil verify "$candidate"
spctl --assess --type open --context context:primary-signature -vv "$candidate"
release="$dir/Flight-Deck.dmg"
mv "$candidate" "$release"
echo "Verified release: $release"
shasum -a 256 "$release"
