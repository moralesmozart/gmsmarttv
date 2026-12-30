package com.gmsmarthotel.tv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.ActivityManager;
import android.content.Intent;
import android.graphics.Color;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.util.Log;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;

/** One full-screen web page: the same #tv that any browser opens. This file only gives it a remote, a lock and a way to open apps. */
public class MainActivity extends Activity implements Staff.Host {
    private static final long HOLD = 3000;
    private final Handler main = new Handler(Looper.getMainLooper());
    private FrameLayout root; private WebView web; private TextView offline; private Staff staff;
    private boolean failed, held; private ConnectivityManager.NetworkCallback net;
    private final Runnable retry = this::load, hold = () -> { held = true; staff.open(); };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); // no screensaver over the welcome screen
        root = new FrameLayout(this); root.setBackgroundColor(Color.rgb(29, 28, 66)); setContentView(root);
        offline = new TextView(this); offline.setText("This TV can’t reach the internet yet.\nIt keeps trying by itself."); offline.setTextSize(26); offline.setTextColor(Color.WHITE); offline.setGravity(Gravity.CENTER); offline.setVisibility(View.GONE);
        staff = new Staff(this, this); root.addView(offline, -1, -1); root.addView(staff, -1, -1);
        net = new ConnectivityManager.NetworkCallback() { @Override public void onAvailable(Network n) { main.post(() -> { if (failed) load(); }); } };
        getSystemService(ConnectivityManager.class).registerDefaultNetworkCallback(net);
        startWeb();
    }
    @Override protected void onDestroy() { main.removeCallbacksAndMessages(null); getSystemService(ConnectivityManager.class).unregisterNetworkCallback(net); if (web != null) web.destroy(); super.onDestroy(); }
    @Override protected void onResume() {
        super.onResume();
        root.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
        if (!Lock.isOwner(this)) return;
        if (Lock.paused(this)) { staff.menu(); return; }
        lock(); staff.close(); if (!Lock.prefs(this).contains("pin")) staff.choose();
    }
    /** Home on the remote, from here or from any app. */
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); if (i.hasCategory(Intent.CATEGORY_HOME)) send("h"); }

    private void lock() {
        Lock.resume(this);
        if (getSystemService(ActivityManager.class).getLockTaskModeState() == ActivityManager.LOCK_TASK_MODE_NONE) startLockTask();
    }
    @Override public void openSettings() {
        if (Lock.isOwner(this) && !Lock.paused(this)) { Lock.pause(this); unpin(); }
        startActivity(new Intent(Settings.ACTION_SETTINGS));
    }
    @Override public void lockNow() { lock(); staff.close(); }
    @Override public void removeLock() { unpin(); Lock.remove(this); staff.menu(); }
    @Override public void leave() { finishAndRemoveTask(); }
    @Override public void closed() { if (web != null) web.requestFocus(); }
    private void unpin() { try { stopLockTask(); } catch (RuntimeException e) { Log.w("HotelTv", "Wasn't locked", e); } }

    // The page

    private String page() { return Lock.prefs(this).getString("next", Lock.prefs(this).getString("page", BuildConfig.PAGE)); }
    private void load() { main.removeCallbacks(retry); failed = false; if (web == null) startWeb(); else if (page().equals(web.getUrl())) web.reload(); else web.loadUrl(page()); }
    private void fail() {
        failed = true; offline.setVisibility(View.VISIBLE); web.setVisibility(View.INVISIBLE);
        Lock.prefs(this).edit().remove("next").commit(); // a new address that doesn't answer is never kept
        main.removeCallbacks(retry); main.postDelayed(retry, 10000);
    }
    /** Only the hotel's own site can run here, so nothing else can reach the bridge below. */
    private boolean ours(Uri u) { Uri p = Uri.parse(page()); return p.getScheme().equals(u.getScheme()) && p.getEncodedAuthority().equals(u.getEncodedAuthority()); }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"}) // only our own site ever loads, see ours()
    private void startWeb() {
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG); // the tests ask the page questions
        web = new WebView(this); web.setBackgroundColor(Color.rgb(29, 28, 66)); web.setDefaultFocusHighlightEnabled(false);
        WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setTextZoom(100); s.setAllowFileAccess(false); s.setAllowContentAccess(false); s.setUseWideViewPort(true);
        web.addJavascriptInterface(new Bridge(), "GMTV");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !ours(r.getUrl()); }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) fail(); }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse x) { if (r.isForMainFrame()) fail(); }
            @Override public void onPageFinished(WebView v, String url) {
                if (failed || !ours(Uri.parse(url))) return;
                String next = Lock.prefs(MainActivity.this).getString("next", null); if (next != null) Lock.prefs(MainActivity.this).edit().putString("page", next).remove("next").commit();
                offline.setVisibility(View.GONE); web.setVisibility(View.VISIBLE); if (!staff.isOpen()) web.requestFocus();
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { // the page ran out of memory: start it again instead of closing the app
                root.removeView(v); v.destroy(); if (v == web) { web = null; main.removeCallbacks(retry); main.postDelayed(retry, 1000); } return true;
            }
        });
        root.addView(web, 0, new FrameLayout.LayoutParams(-1, -1)); web.loadUrl(page());
    }

    // The remote

    private void send(String key) { if (web != null) web.evaluateJavascript("dispatchEvent(new KeyboardEvent('keydown',{key:'" + key + "'}))", null); }
    private static String name(int k) {
        switch (k) {
            case KeyEvent.KEYCODE_DPAD_UP: return "ArrowUp"; case KeyEvent.KEYCODE_DPAD_DOWN: return "ArrowDown";
            case KeyEvent.KEYCODE_DPAD_LEFT: return "ArrowLeft"; case KeyEvent.KEYCODE_DPAD_RIGHT: return "ArrowRight";
            case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER: case KeyEvent.KEYCODE_NUMPAD_ENTER: return "Enter";
            default: return null;
        }
    }
    /** The keys go straight to the page, because browsers on TVs don't agree on what OK and Back are called. */
    @SuppressLint("RestrictedApi")
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode(); boolean down = e.getAction() == KeyEvent.ACTION_DOWN;
        if (k == KeyEvent.KEYCODE_BACK && (!staff.isOpen() || held)) {
            if (down && e.getRepeatCount() == 0) { held = false; main.postDelayed(hold, HOLD); }
            if (!down) { main.removeCallbacks(hold); if (!held) send("Backspace"); held = false; }
            return true;
        }
        if (staff.isOpen()) return staff.key(e) || super.dispatchKeyEvent(e);
        String name = name(k); if (name == null) return super.dispatchKeyEvent(e);
        if (down) send(name); return true;
    }

    /** What the page can ask of the TV. The other side is src/tv/box.ts. */
    private final class Bridge {
        @JavascriptInterface public boolean open(String app) { if (!Apps.has(MainActivity.this, app)) return false; main.post(() -> Apps.open(MainActivity.this, app)); return true; }
        /** Which stay is in this room. When it changes, the last guest is signed out of the apps, even if the TV was off at check-out. */
        @JavascriptInterface public void stay(String id) {
            String last = Lock.prefs(MainActivity.this).getString("stay", null); if (id.equals(last)) return;
            Lock.prefs(MainActivity.this).edit().putString("stay", id).commit(); if (last != null) main.post(() -> Apps.forget(MainActivity.this));
        }
        /** The TV's pairing, kept outside the browser so that it survives a new site address. */
        @JavascriptInterface public void keep(String saved) { Lock.prefs(MainActivity.this).edit().putString("saved", saved).apply(); }
        @JavascriptInterface public String kept() { return Lock.prefs(MainActivity.this).getString("saved", ""); }
        /** The site has moved. The TV keeps the new address only after it opens. */
        @JavascriptInterface public void moveTo(String page) {
            if (!page.startsWith("https://") || page.equals(page())) return;
            main.post(() -> { Lock.prefs(MainActivity.this).edit().putString("next", page).commit(); load(); });
        }
    }
}
