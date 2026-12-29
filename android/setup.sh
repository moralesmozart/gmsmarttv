#!/bin/bash
# Locks one TV box to the hotel's screen. Run it from a computer on the same network:
#   android/setup.sh <the TV's address, such as 192.168.1.40> <hotel-tv.apk>
# It can be run again at any time, also to update the app.
set -euo pipefail
tv=${1:?The address of the TV is missing}; apk=${2:?The app file is missing}; id=com.gmsmarthotel.tv
adb=$(command -v adb || true)
if [ -z "$adb" ]; then # Google's own tool, in a temporary folder, so nothing is installed on the computer
  dir=$(mktemp -d); os=$([ "$(uname)" = Darwin ] && echo darwin || echo linux)
  echo "Getting Google's tool to talk to the TV…"
  curl -fsSL "https://dl.google.com/android/repository/platform-tools-latest-$os.zip" -o "$dir/t.zip"; unzip -q "$dir/t.zip" -d "$dir"; adb=$dir/platform-tools/adb
fi
case $tv in emulator-*|usb:*) tv=${tv#usb:} ;; *:*) ;; *) tv=$tv:5555 ;; esac
on() { "$adb" -s "$tv" "$@"; }
if [[ $tv == *:* ]]; then
  echo "Connecting. If the TV asks, choose Always allow, then OK."
  "$adb" connect "$tv" >/dev/null
  for _ in $(seq 60); do [ "$(on get-state 2>/dev/null)" = device ] && break; sleep 1; "$adb" connect "$tv" >/dev/null || true; done
fi
[ "$(on get-state 2>/dev/null)" = device ] || { echo "The TV didn't answer. Check the address, and that USB debugging is on."; exit 1; }
prop() { on shell getprop "$1" | tr -d '\r'; }
echo "TV: $(prop ro.product.manufacturer) $(prop ro.product.model), Android $(prop ro.build.version.release)"
owner=$(on shell dpm list-owners 2>/dev/null | tr -d '\r' || true)
if [[ $owner != *$id* ]]; then
  if ! [[ $(on shell pm list features) == *android.software.device_admin* ]]; then echo "This model can't be locked: its maker left that part of Android out."; exit 2; fi
  if [[ $(on shell dumpsys account) == *'Account {'* ]]; then echo "Remove the Google account first: Settings, Accounts. It can be added again later."; exit 3; fi
fi
on install -r "$apk"
[[ $owner == *$id* ]] || on shell dpm set-device-owner $id/.Admin
on shell am start -W -a android.intent.action.MAIN -c android.intent.category.HOME -n $id/.MainActivity >/dev/null
for _ in $(seq 20); do [[ $(on shell dumpsys activity activities) == *mLockTaskModeState=LOCKED* ]] && { echo "Done. The TV is locked to the hotel's screen."; exit 0; }; sleep 1; done
echo "The app is installed, but the TV didn't lock."; exit 4
