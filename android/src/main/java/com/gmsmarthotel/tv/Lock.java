package com.gmsmarthotel.tv;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.UserManager;
import java.util.Arrays;

/** What makes this the hotel's TV. All of it needs the app to be the device owner, which is set once with a computer. */
final class Lock {
    static final long BREAK = 15 * 60000;
    // A factory reset from the menu, and a computer that was already allowed, still work on purpose: they are the way out if this app breaks.
    // Guests can't reach either, because the lock keeps them out of the settings.
    private static final String[] RULES = { UserManager.DISALLOW_SAFE_BOOT, UserManager.DISALLOW_ADD_USER, UserManager.DISALLOW_INSTALL_UNKNOWN_SOURCES, UserManager.DISALLOW_MODIFY_ACCOUNTS };

    // Hidden while locked. Otherwise Google TV shows its own home for some seconds after a power cut, before Android lets this app start.
    private static final String[] LAUNCHERS = { "com.google.android.apps.tv.launcherx", "com.google.android.tvlauncher" };

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("tv", Context.MODE_PRIVATE); }
    static ComponentName admin(Context c) { return new ComponentName(c, Admin.class); }
    private static DevicePolicyManager dpm(Context c) { return c.getSystemService(DevicePolicyManager.class); }
    static boolean isOwner(Context c) { return dpm(c).isDeviceOwnerApp(c.getPackageName()); }

    /** True while the staff has the TV open. It never lasts more than 15 minutes, even if the clock changes. */
    static boolean paused(Context c) { long left = prefs(c).getLong("until", 0) - System.currentTimeMillis(); return left > 0 && left <= BREAK; }

    static void apply(Context c) {
        if (!isOwner(c)) return;
        DevicePolicyManager d = dpm(c); ComponentName a = admin(c);
        String[] apps = Apps.packages(), all = Arrays.copyOf(apps, apps.length + 1); all[apps.length] = c.getPackageName();
        d.setLockTaskPackages(a, all);
        d.setLockTaskFeatures(a, DevicePolicyManager.LOCK_TASK_FEATURE_HOME);
        takeHome(c, true);
        IntentFilter f = new IntentFilter(Intent.ACTION_MAIN); f.addCategory(Intent.CATEGORY_HOME); f.addCategory(Intent.CATEGORY_DEFAULT);
        d.addPersistentPreferredActivity(a, f, homeName(c));
        for (String r : RULES) d.addUserRestriction(a, r);
        for (String p : LAUNCHERS) d.setApplicationHidden(a, p, true);
    }
    private static ComponentName homeName(Context c) { return new ComponentName(c, "com.gmsmarthotel.tv.Home"); }
    private static void takeHome(Context c, boolean on) {
        c.getPackageManager().setComponentEnabledSetting(homeName(c), on ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
    }
    private static void lift(Context c) {
        dpm(c).clearPackagePersistentPreferredActivities(admin(c), c.getPackageName());
        for (String r : RULES) dpm(c).clearUserRestriction(admin(c), r);
        for (String p : LAUNCHERS) dpm(c).setApplicationHidden(admin(c), p, false);
    }

    private static PendingIntent alarm(Context c) { return PendingIntent.getBroadcast(c, 0, new Intent(c, Return.class), PendingIntent.FLAG_IMMUTABLE); }
    static void pause(Context c) {
        prefs(c).edit().putLong("until", System.currentTimeMillis() + BREAK).commit(); lift(c);
        c.getSystemService(AlarmManager.class).setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, System.currentTimeMillis() + BREAK, alarm(c));
    }
    static void resume(Context c) { prefs(c).edit().remove("until").commit(); c.getSystemService(AlarmManager.class).cancel(alarm(c)); apply(c); }

    /** Gives the TV back: from here on it is an ordinary TV with one more app. */
    @SuppressWarnings("deprecation") // Android keeps this for tests and has no other way to leave without erasing the TV
    static void remove(Context c) { resume(c); lift(c); prefs(c).edit().remove("pin").commit(); dpm(c).clearDeviceOwnerApp(c.getPackageName()); takeHome(c, false); /* last, because Android closes the screen that was opened as home */ }
}
