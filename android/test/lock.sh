#!/bin/bash
# Checks the lock on an emulator with nobody touching it. Run by .github/workflows/android.yml, after android/setup.sh.
# The page is the demo (#tv-1), served from this computer.
set -u # no pipefail: grep -q stops reading early, which would count as a failure
id=com.gmsmarthotel.tv; bad=0; mkdir -p shots
sh() { adb shell "$@" | tr -d '\r' 2>/dev/null; }
key() { for k in "$@"; do adb shell input keyevent "$k"; sleep 1; done; }
top() { sh dumpsys activity activities | grep -m1 -E 'topResumedActivity=|mResumedActivity:|ResumedActivity:' ; }
locked() { sh dumpsys activity activities | grep -q 'mLockTaskModeState=LOCKED'; }
shot() { adb exec-out screencap -p > "shots/$1.png"; }
ok() { if [ "$2" = 0 ]; then echo "PASS  $1"; else echo "FAIL  $1"; top; shot "fail-$RANDOM"; bad=1; fi; }
ours() { for _ in $(seq "${1:-10}"); do top | grep -q $id && return 0; sleep 1; done; return 1; }
is() { "$@"; ok "$name" $?; }
menu() { adb shell input keycombination -t 3600 4 131; sleep 1; } # a finger on Back for 3 seconds; the other key does nothing
page() { adb forward tcp:9222 localabstract:webview_devtools_remote_$(sh pidof $id) >/dev/null; node "$(dirname "$0")/page.mjs" "$1" 2>&1; }

name="the app owns the TV and is locked"; is locked
shot 1-pin
key 20 23; sleep 1   # first start: PIN 9000, saved with OK
sleep 6; key KEYCODE_P; sleep 4; shot 2-welcome
name="Home stays on the hotel's screen"; key 3; is ours
name="Settings can't be opened"; sh am start -a android.settings.SETTINGS >/dev/null; sleep 3; is ours 1
name="the maker's own launcher can't be opened"; sh am start -a android.intent.action.MAIN -c android.intent.category.HOME >/dev/null; sleep 3; is ours 1
if sh pm list packages | grep -q com.google.android.youtube.tv$; then
  key 23 20 23; sleep 8; shot 3-youtube
  name="a guest opens YouTube from the hotel's screen"; top | grep -q youtube; ok "$name" $?
  name="still locked inside YouTube"; is locked
  name="Home comes back from YouTube"; key 3; is ours
  key 23 20 23; sleep 5; name="switching the TV off and on comes back from YouTube"; key 223; sleep 3; key 224; sleep 3; is ours
else echo "SKIP  YouTube isn't on this image"; fi
name="the app can be updated while locked"; adb install -r "$1" | grep -q Success; ok "$name" $?
sleep 5; name="and comes back locked"; ours 20 && locked; ok "$name" $?
adb logcat -d | grep -E "ActivityTaskManager: (START|Background)|Background activity" | tail -8

adb reboot; sleep 5; adb wait-for-device; until [ "$(sh getprop sys.boot_completed)" = 1 ]; do sleep 1; done
boot=$(date +%s); for _ in $(seq 15); do echo "      $(($(date +%s) - boot))s after starting: $(top | grep -oE '[a-z.]+/[A-Za-z.]+')"; ours 1 && break; done
name="after a power cut, the hotel's screen comes by itself"; is ours 60
sleep 5; name="and it is locked"; is locked; shot 4-power-cut-no-site # the tunnel to this computer is gone, as if the internet were down
name="without internet the TV still shows something of the hotel's app"; is ours 1
adb reverse tcp:4173 tcp:4173; sleep 15; shot 5-back-online

name="a new address that doesn't answer is forgotten"; page "GMTV.keep('paired')" >/dev/null; page "GMTV.moveTo('https://nothing.invalid/#tv')" >/dev/null; sleep 25; [[ $(page location.href) == http://localhost:4173/* ]]; ok "$name" $?
if [ "$(sh getprop ro.build.version.sdk)" -ge 33 ]; then # older systems can't pretend to hold a key
name="a wrong PIN doesn't open the menu"; menu; shot 6-ask; key 23 23 23 23; shot 7-wrong; is locked; key 4
menu; key 20 23 23 23 23; shot 8-menu
name="the right PIN opens the TV's settings"; key 23; sleep 4; shot 9-settings; top | grep -qi settings; ok "$name" $?
name="and it is open for the staff"; ! locked; ok "$name" $?
sh am start -n $id/.MainActivity >/dev/null; sleep 3; shot 10-open; key 23; sleep 2
name="the staff locks it again"; is locked
menu; key 20 23 23 23 23; key 20 20 23 23; sleep 2; shot 11-removed
name="the lock can be removed for good"; ! sh dpm list-owners | grep -q $id; ok "$name" $?
name="and the TV is back on its own home"; sleep 3; ! ours 1; ok "$name" $?
sh am start -n $id/.MainActivity >/dev/null; sleep 8
fi
name="the site can move to a new address"; new=https://moralesmozart.github.io/gmsmarttv/; page "GMTV.moveTo('$new#tv-1')" >/dev/null; sleep 20; [[ $(page location.href) == $new* ]]; ok "$name" $?
sh am force-stop $id; sh am start -n $id/.MainActivity >/dev/null; sleep 15
name="and the TV stays there, with its pairing"; [[ $(page location.href+GMTV.kept\(\)) == $new*paired ]]; ok "$name" $?; shot 12-moved
name="nothing crashed"; ! adb logcat -d -b crash | grep -q "Process: $id"; ok "$name" $?; adb logcat -d -b crash | grep -A12 "Process: $id" | head -40
adb logcat -d -s HotelTv | tail -20
exit $bad
