#!/usr/bin/env bash
# Generates BonaMind.xcodeproj from project.yml. The project file is ignored on
# purpose: every source file under BonaMind/ and BonaMindTests/ is picked up
# automatically, so adding a screen never means merging a .pbxproj by hand.
set -euo pipefail

cd "$(dirname "$0")/.."

if ! command -v xcodegen >/dev/null 2>&1; then
  cat >&2 <<'EOF'
xcodegen is required.

  brew install xcodegen

Then run this script again.
EOF
  exit 1
fi

xcodegen generate --spec project.yml

echo
echo "Generated BonaMind.xcodeproj"
echo "Open it with:  open BonaMind.xcodeproj"
echo "Or build it:   xcodebuild -project BonaMind.xcodeproj -scheme BonaMind -destination 'generic/platform=iOS Simulator' build"
