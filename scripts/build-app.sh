#!/bin/zsh
# Builds Crate.app into ./build. Works with just the Command Line Tools (no Xcode needed).
# With --share, builds for both Apple silicon and Intel and also makes build/Crate.zip, to give to someone else.
# So that macOS opens that copy without a warning, also set these for --share:
#   CRATE_SIGN_IDENTITY   a "Developer ID Application" identity in your keychain (its name or hash)
#   CRATE_NOTARY_PROFILE  a profile saved with `xcrun notarytool store-credentials`
set -euo pipefail
cd "${0:A:h}/.."

SDK_DIR=/Library/Developer/CommandLineTools/SDKs
# The newest CLT SDKs implement @State as a macro whose plugin ships only with Xcode,
# so prefer the macOS 26 SDK when building without Xcode.
if ! xcode-select -p | grep -q Xcode.app && [[ -d $SDK_DIR/MacOSX26.sdk ]]; then
  export SDKROOT=$SDK_DIR/MacOSX26.sdk
fi

SHARE=0
[[ ${1:-} == --share ]] && SHARE=1

if (( SHARE )); then
  # One build per kind of Mac, joined below: a single build for both needs Xcode.
  BINARIES=()
  for arch in arm64 x86_64; do
    build_args=(-c release --triple $arch-apple-macosx15.0 --scratch-path .build/share-$arch)
    swift build $build_args
    BINARIES+=("$(swift build $build_args --show-bin-path)/Crate")
  done
else
  swift build -c release
fi
APP=build/Crate.app
rm -rf $APP
mkdir -p $APP/Contents/MacOS $APP/Contents/Resources
if (( SHARE )); then
  lipo -create $BINARIES -output $APP/Contents/MacOS/Crate
else
  cp .build/release/Crate $APP/Contents/MacOS/Crate
fi
[[ -f Resources/AppIcon.icns ]] && cp Resources/AppIcon.icns $APP/Contents/Resources/

cat > $APP/Contents/Info.plist <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key><string>Crate</string>
  <key>CFBundleDisplayName</key><string>Crate</string>
  <key>CFBundleIdentifier</key><string>com.michaelbullard.crate</string>
  <key>CFBundleExecutable</key><string>Crate</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>1.0</string>
  <key>CFBundleVersion</key><string>1</string>
  <key>CFBundleIconFile</key><string>AppIcon</string>
  <key>LSMinimumSystemVersion</key><string>15.0</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.lifestyle</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>CFBundleDocumentTypes</key>
  <array>
    <dict>
      <key>CFBundleTypeName</key><string>Discogs Collection Export</string>
      <key>CFBundleTypeRole</key><string>Viewer</string>
      <key>LSHandlerRank</key><string>Alternate</string>
      <key>LSItemContentTypes</key><array><string>public.comma-separated-values-text</string></array>
    </dict>
  </array>
</dict>
</plist>
PLIST

if (( SHARE )) && [[ -n ${CRATE_SIGN_IDENTITY:-} ]]; then
  codesign --force --options runtime --timestamp --sign $CRATE_SIGN_IDENTITY $APP
else
  codesign --force --sign - $APP >/dev/null 2>&1 || true
fi
echo "Built $APP"

if (( SHARE )); then
  codesign --verify --strict $APP
  rm -f build/Crate.zip
  ditto -c -k --keepParent $APP build/Crate.zip
  if [[ -n ${CRATE_NOTARY_PROFILE:-} ]]; then
    xcrun notarytool submit build/Crate.zip --keychain-profile $CRATE_NOTARY_PROFILE --wait
    # Fails if Apple didn't accept the app. Fetching the approval can also just time out, so try a few times.
    for attempt in 1 2 3 4; do
      xcrun stapler staple $APP && break
      (( attempt < 4 )) || exit 1
      sleep 10
    done
    rm build/Crate.zip
    ditto -c -k --keepParent $APP build/Crate.zip
  fi
  echo "Built build/Crate.zip"
fi
