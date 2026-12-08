#!/usr/bin/env bash
# jarvis.sh - speaks, then opens Spotify, TradingView, Webull and Discord.
# Uses the desktop app if installed, otherwise opens the website.
# Works on macOS and Linux.

speak() {
  echo "Jarvis: $1"
  if command -v say >/dev/null; then say "$1"            # macOS
  elif command -v spd-say >/dev/null; then spd-say -w "$1" # Linux
  elif command -v espeak >/dev/null; then espeak "$1"      # Linux
  fi
}

# launch "<App name>" "<linux command>" "<website>"
launch() {
  speak "Opening $1"
  if [[ "$OSTYPE" == darwin* ]]; then
    open -a "$1" 2>/dev/null || open "$3"
  elif command -v "$2" >/dev/null; then
    nohup "$2" >/dev/null 2>&1 &
  else
    xdg-open "$3" >/dev/null 2>&1
  fi
}

speak "Good to see you. Getting your workspace ready."
launch "Spotify"     spotify     "https://open.spotify.com"
launch "TradingView" tradingview "https://www.tradingview.com/chart"
launch "Webull"      webull      "https://app.webull.com"
launch "Discord"     discord     "https://discord.com/app"
speak "All set."
