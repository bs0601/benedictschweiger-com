#!/bin/bash
# Build script for Netlify

# Build Hugo site
hugo --cleanDestinationDir || exit 1
python3 scripts/check-waitlist.py || exit 1
python3 scripts/humanizer.py verify || exit 1

# Inject Google Client ID into auth-init page
if [ ! -z "$GOOGLE_CLIENT_ID" ]; then
  find public -name "*.html" -exec sed -i "s|GOOGLE_CLIENT_ID_PLACEHOLDER|$GOOGLE_CLIENT_ID|g" {} \;
  echo "✓ Google Client ID injected"
else
  echo "⚠ Warning: GOOGLE_CLIENT_ID environment variable not set"
fi
