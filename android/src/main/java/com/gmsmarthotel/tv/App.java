package com.gmsmarthotel.tv;

import android.annotation.SuppressLint;
import android.app.Application;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;

public class App extends Application {
    @SuppressLint("UnspecifiedRegisterReceiverFlag") // the flag exists only from Android 13, where it is used
    @Override public void onCreate() {
        super.onCreate();
        // Switched off while watching Netflix: the next person to turn it on sees the welcome screen.
        registerReceiver(new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) { if (Lock.isOwner(c) && !Lock.paused(c)) Return.home(c); }
        }, new IntentFilter(Intent.ACTION_SCREEN_OFF));
        // Google TV always sends the Home button to its own launcher, whatever the device owner says, and the lock then stops it there.
        // Android announces the button to every app, so that is what brings the hotel's screen back.
        BroadcastReceiver button = new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) { if ("homekey".equals(i.getStringExtra("reason")) && Lock.isOwner(c) && !Lock.paused(c)) Return.home(c); }
        };
        IntentFilter home = new IntentFilter("android.intent.action.CLOSE_SYSTEM_DIALOGS");
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(button, home, Context.RECEIVER_NOT_EXPORTED); else registerReceiver(button, home);
    }
}
