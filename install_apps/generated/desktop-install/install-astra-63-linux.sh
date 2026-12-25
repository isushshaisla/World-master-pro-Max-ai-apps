#!/usr/bin/env bash
set -euo pipefail
APP_URL="https://ais-dev-n55o4fzko2ukw5mskycaqa-856490334677.asia-east1.run.app"
DESKTOP_FILE="$HOME/.local/share/applications/astra-63-ai.desktop"
mkdir -p "$(dirname "$DESKTOP_FILE")"
cat > "$DESKTOP_FILE" <<EOF
[Desktop Entry]
Name=ASTRA 6.3
Comment=World Master Pro Max AI · ASTRA 6.3
Exec=google-chrome --app=$APP_URL
Terminal=false
Type=Application
Categories=Utility;Network;
EOF
chmod +x "$DESKTOP_FILE"
echo "Created Linux desktop app launcher at $DESKTOP_FILE"
