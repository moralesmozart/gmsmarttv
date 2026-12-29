package com.gmsmarthotel.tv;

import android.app.Application;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;

public class App extends Application {
    @Override public void onCreate() {
        super.onCreate();
        // Switched off while watching Netflix: the next person to turn it on sees the welcome screen.
        registerReceiver(new BroadcastReceiver() {
            @Override public void onReceive(Context c, Intent i) { if (Lock.isOwner(c) && !Lock.paused(c)) Return.home(c); }
        }, new IntentFilter(Intent.ACTION_SCREEN_OFF));
    }
}
