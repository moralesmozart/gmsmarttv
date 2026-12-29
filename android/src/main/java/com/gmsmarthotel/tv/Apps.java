package com.gmsmarthotel.tv;

import android.app.ActivityOptions;
import android.app.admin.DevicePolicyManager;
import android.content.Context;
import android.content.Intent;
import android.util.Log;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;

/** The only apps a guest can open. The hotel writes the name in Admin, and it has to match one of these. */
final class Apps {
    private static final Map<String, String> LIST = new LinkedHashMap<>();
    static {
        LIST.put("netflix", "com.netflix.ninja");
        LIST.put("youtube", "com.google.android.youtube.tv");
        LIST.put("primevideo", "com.amazon.amazonvideo.livingroom");
        LIST.put("disney+", "com.disney.disneyplus");
        LIST.put("spotify", "com.spotify.tv.android");
        LIST.put("dazn", "com.dazn");
    }
    static String[] packages() { return LIST.values().toArray(new String[0]); }

    private static Intent find(Context c, String name) {
        String p = LIST.get(name.toLowerCase(Locale.ROOT).replace(" ", "")); if (p == null) return null;
        Intent i = c.getPackageManager().getLeanbackLaunchIntentForPackage(p);
        return i != null ? i : c.getPackageManager().getLaunchIntentForPackage(p);
    }
    static boolean has(Context c, String name) { return find(c, name) != null; }
    static void open(Context c, String name) {
        Intent i = find(c, name); if (i == null) return;
        ActivityOptions o = ActivityOptions.makeBasic();
        if (Lock.isOwner(c) && !Lock.paused(c)) o.setLockTaskEnabled(true);
        try { c.startActivity(i, o.toBundle()); } catch (RuntimeException e) { Log.w("HotelTv", "Couldn't open " + name, e); }
    }

    /** Signs the last guest out of everything, by erasing what the apps kept. */
    static void forget(Context c) {
        if (!Lock.isOwner(c)) return;
        for (String p : packages()) {
            if (c.getPackageManager().getLaunchIntentForPackage(p) == null && c.getPackageManager().getLeanbackLaunchIntentForPackage(p) == null) continue;
            try {
                c.getSystemService(DevicePolicyManager.class).clearApplicationUserData(Lock.admin(c), p, c.getMainExecutor(), (name, ok) -> Log.i("HotelTv", "Forgot " + name + ": " + ok));
            } catch (RuntimeException e) { Log.w("HotelTv", "Couldn't clear " + p, e); }
        }
    }
}
