#!/bin/bash
# Runs on a fresh GitHub-hosted macOS runner. Never log decoded credentials.
set -euo pipefail
umask 077
: "${RUNNER_TEMP:?Use the TestFlight workflow}"
output="$RUNNER_TEMP/ipa"
work=$(mktemp -d "$RUNNER_TEMP/testflight.XXXXXXXX")
keychain="$work/signing.keychain-db"
installed=""
project="ios/App/App.xcodeproj"
cleanup() {
  if [[ -f "$keychain" ]]; then
    security delete-keychain "$keychain" || true
  fi
  if [[ -n "$installed" ]]; then rm -f "$installed"; fi
  if [[ -f "$work/original" ]]; then cp "$work/original" "$project/project.pbxproj"; fi
  rm -rf "$work"
}
trap cleanup EXIT

if [[ ${1:-} == upload ]]; then
  : "${ASC_KEY_ID:?Missing ASC_KEY_ID}" "${ASC_ISSUER_ID:?Missing ASC_ISSUER_ID}" "${ASC_KEY_BASE64:?Missing ASC_KEY_BASE64}"
  [[ "$ASC_KEY_ID" =~ ^[A-Z0-9]{10}$ ]] || { echo "Check ASC_KEY_ID"; exit 1; }
  cd "$work"
  mkdir private_keys
  printf '%s' "$ASC_KEY_BASE64" | base64 -D > "private_keys/AuthKey_$ASC_KEY_ID.p8"
  unset ASC_KEY_BASE64
  export API_PRIVATE_KEYS_DIR="$work/private_keys"
  set -- "$output"/*.ipa
  [[ $# == 1 && -s "$1" ]] || { echo "Expected one signed IPA"; exit 1; }
  xcrun altool --upload-app --type ios --file "$1" --apiKey "$ASC_KEY_ID" --apiIssuer "$ASC_ISSUER_ID"
  echo "Uploaded to Apple. Check TestFlight for processing and compliance." >> "$GITHUB_STEP_SUMMARY"
  exit 0
fi

: "${DISTRIBUTION_P12_BASE64:?Missing DISTRIBUTION_P12_BASE64}" "${P12_PASSWORD:?Missing P12_PASSWORD}" "${PROFILE_BASE64:?Missing PROFILE_BASE64}" "${BUILD_NUMBER:?Missing BUILD_NUMBER}"
printf '%s' "$DISTRIBUTION_P12_BASE64" | base64 -D > "$work/distribution.p12"
printf '%s' "$PROFILE_BASE64" | base64 -D > "$work/app.mobileprovision"
unset DISTRIBUTION_P12_BASE64 PROFILE_BASE64
security cms -D -i "$work/app.mobileprovision" > "$work/profile.plist"
uuid=$(/usr/libexec/PlistBuddy -c 'Print :UUID' "$work/profile.plist")
[[ "$uuid" =~ ^[A-Fa-f0-9-]{36}$ ]] || { echo "Invalid profile UUID"; exit 1; }

password=$(openssl rand -hex 32)
security create-keychain -p "$password" "$keychain"
security set-keychain-settings -lut 3600 "$keychain"
security unlock-keychain -p "$password" "$keychain"
security import "$work/distribution.p12" -k "$keychain" -P "$P12_PASSWORD" -T /usr/bin/codesign -T /usr/bin/security
unset P12_PASSWORD
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$password" "$keychain" >/dev/null
security list-keychains -d user -s "$keychain" "$HOME/Library/Keychains/login.keychain-db"
security find-identity -v -p codesigning "$keychain" > "$work/identities"
cp "$project/project.pbxproj" "$work/original"
python3 scripts/testflight-signing.py "$work" "$project/project.pbxproj"
profiles="$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"
mkdir -p "$profiles"
installed="$profiles/$uuid.mobileprovision"
cp "$work/app.mobileprovision" "$installed"

archive="$work/PianoPebble.xcarchive"
xcodebuild -project "$project" -scheme App -configuration Release \
  -destination 'generic/platform=iOS' -archivePath "$archive" \
  CURRENT_PROJECT_VERSION="$BUILD_NUMBER" archive
xcodebuild -exportArchive -archivePath "$archive" \
  -exportOptionsPlist "$work/export.plist" -exportPath "$output"
app="$archive/Products/Applications/App.app"
codesign --verify --deep --strict "$app"
version=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$app/Info.plist")
echo "Signed PianoPebble $version ($BUILD_NUMBER) for App Store Connect." >> "$GITHUB_STEP_SUMMARY"
