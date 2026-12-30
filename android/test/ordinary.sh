#!/bin/bash
# On a TV that isn't the hotel's, the app has to behave like any other: open, show the screen, and let go.
set -u; id=com.gmsmarthotel.tv; bad=0; mkdir -p shots
top() { adb shell dumpsys activity activities | grep -m1 -E 'topResumedActivity=|mResumedActivity:|ResumedActivity:'; }
ok() { if [ "$2" = 0 ]; then echo "PASS  $1"; else echo "FAIL  $1"; top; bad=1; fi; }
adb install -r "$1" | grep -q Success; ok "it installs without any setup" $?
adb shell am start -n $id/.MainActivity >/dev/null; sleep 12; adb exec-out screencap -p > shots/0-ordinary.png
[[ $(top) == *$id* ]]; ok "it opens" $?
[[ $(adb shell dumpsys activity activities) != *mLockTaskModeState=LOCKED* ]]; ok "it doesn't lock the TV" $?
adb shell input keyevent 3; sleep 4; [[ $(top) != *$id* && $(top) != *ResolverActivity* ]]; ok "Home leaves it, and nobody is asked to change their home screen" $?; adb exec-out screencap -p > shots/0-left.png
adb reboot; sleep 5; adb wait-for-device; until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; do sleep 1; done; sleep 15
[[ $(top) != *$id* ]]; ok "it doesn't start by itself" $?
adb uninstall $id | grep -q Success; ok "it can be uninstalled" $?
adb reverse tcp:4173 tcp:4173; exit $bad
