# The TV app

A small Android app that opens the hotel's screen (`#tv`) on a Google TV or Android TV box, and locks the box to it. The screens are the same web app as everywhere else, so a new version of the site reaches the TVs without touching them.

## What the lock does

- The hotel's screen opens when the box starts, and Home always comes back to it.
- Guests can open only the apps listed in `Apps.java`, such as Netflix and YouTube. The name in Admin has to match one of them.
- When a guest checks out, the box erases what those apps kept, so the next guest doesn't find their account.
- The settings, the app store and Google TV's own home are out of reach. Google TV's home is hidden until the team unlocks the box.

It can't stop a guest from changing the input of the TV, or unplugging the box.

## Try it on an ordinary TV

On a Google TV or Android TV with Android 9 or later it installs like any other app, and nothing is locked: Home leaves it, and it uninstalls from Settings, Apps. It doesn't start by itself, and check-out doesn't erase the guest's apps. The signed file is `public/tv.apk`, so the site serves it at `/tv.apk`. The Downloader app on the TV can open that address.

## Lock a box

The box needs Android 9 or later, and must accept a "device owner". Many boxes don't, and only trying tells.

1. Start the box and connect it to the network. **Don't sign in to Google.** If someone did, remove the account.
2. In Settings, System, About, press OK on the build number 7 times. In Developer options, turn on **USB debugging**.
3. On a computer on the same network: `android/setup.sh <the box's address> public/tv.apk`. Accept the question on the TV.
4. On the TV, choose a PIN for the team. Then pair it in Admin as any other TV.

## The team's way in

Hold **Back** for 3 seconds and type the PIN. "Open the TV's settings" unlocks the box for 15 minutes, for example to change the Wi-Fi, or to sign in to Google and install Netflix. After that it locks itself again. The same menu removes the lock for good.

## Build and sign

`.github/workflows/android.yml` builds the app and tries the lock on real Android TV systems in an emulator. The build isn't signed, because this project is public. Sign it with the key kept outside the project, and always with the same one, or boxes refuse the update:

```
zipalign -p 4 hotel-tv-release-unsigned.apk public/tv.apk
apksigner sign --ks <key file> public/tv.apk
```

Raise `versionCode` in `build.gradle` for each version. To update a locked box, run `setup.sh` again. To update an ordinary TV, install the new file over the old one.

## When the site moves

For new boxes, change `tvPage` in `gradle.properties`. Boxes already in rooms move by themselves if the old site calls `GMTV.moveTo('https://new-address/#tv')`. They keep the new address only after it opens, and stay paired.
