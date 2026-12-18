#!/bin/zsh
cd -- "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
echo "Bayline | Free Drive for up to eight drivers"
echo "Open the Wi-Fi address on each device. Press Y and choose the same room code and departure."
echo "Keep this window open while playing. Press Control-C to stop sharing."
exec node serve.mjs --multiplayer
