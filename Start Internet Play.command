#!/bin/zsh
cd -- "${0:A:h}" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
echo "This shares Bayline publicly through localhost.run until you press Control-C."
echo "Anyone with the link can play. Keep it among friends."
echo "Open the HTTPS link printed by the tunnel. Choose Free Drive and enter the room code below."
echo "After starting, copy your full browser address to friends so they get the same route."
export HOST=127.0.0.1 PORT=0
exec node serve.mjs --internet
