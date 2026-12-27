#!/bin/bash
# Run against a disposable dummy app. No signing or Apple service access.
set -euo pipefail
root=$(mktemp -d)
trap 'rm -rf "$root"' EXIT
mkdir -p "$root/tools" "$root/bin" "$root/src-tauri/target/release/bundle/macos/Flight Deck.app"
cp tools/notarize-mac.sh "$root/tools/"
cd "$root"
touch LICENSE
export PATH="$root/bin:$PATH"
export NOTARY_PROFILE=Test
unset DEVELOPER_ID_SHA1
cat >bin/stub <<'STUB'
#!/bin/bash
set -eu
case $(basename "$0") in
 security) echo '  1) 0123456789ABCDEF0123456789ABCDEF01234567 "Developer ID Application: Test"' ;;
 codesign) echo 'Authority=Developer ID Application: Test'; echo 'Timestamp=now'; echo 'flags=runtime' ;;
 ditto) mkdir "$2" ;;
 hdiutil) if [[ $1 == create ]]; then touch "${!#}"; fi ;;
 spctl) [[ "$RESULT" != Blocked ]] ;;
 xcrun)
 case "$1 $2" in
   '--find '*) ;;
   'notarytool history') ;;
   'notarytool submit') echo '{"id":"example"}'; echo submitted >> submissions ;;
   'notarytool wait') [[ $RESULT != 'In Progress' ]] ;;
   'notarytool info') printf '{"status":"%s"}' "${RESULT/Blocked/Accepted}" ;;
   'notarytool log') echo rejected > "${!#}" ;;
   'stapler staple'|'stapler validate') ;;
   *) exit 2 ;;
 esac ;;
esac
STUB
chmod +x bin/stub
for name in codesign ditto hdiutil spctl xcrun security; do ln -s stub "bin/$name"; done
export RESULT='In Progress'
if bash tools/notarize-mac.sh submit; then exit 1; fi
dir=$(find src-tauri -type d -name 'notary.*')
test -s "$dir/submission.json"
for RESULT in Invalid Blocked; do
  if bash tools/notarize-mac.sh finish "$dir"; then exit 1; fi
  test ! -e "$dir/Flight-Deck.dmg"
done
test -s "$dir/log.json"
RESULT=Accepted bash tools/notarize-mac.sh finish "$dir"
test -e "$dir/Flight-Deck.dmg"
test "$(wc -l < submissions)" -eq 1
echo 'Simulated release tests passed.'
