package com.gmsmarthotel.tv;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Brings the hotel's screen back: after a power cut, after an update, and when the staff's 15 minutes are over. */
public class Return extends BroadcastReceiver {
    @Override public void onReceive(Context c, Intent i) {
        if (Lock.isOwner(c)) { Lock.resume(c); home(c); }
    }
    static void home(Context c) {
        c.startActivity(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME).setClass(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }
}
