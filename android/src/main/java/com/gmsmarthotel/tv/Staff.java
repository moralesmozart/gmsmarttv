package com.gmsmarthotel.tv;

import android.content.Context;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;

/** The hotel team's way in: hold Back for 3 seconds, then the PIN. Everything works with the arrows and OK. */
final class Staff extends LinearLayout {
    interface Host { void openSettings(); void lockNow(); void removeLock(); void leave(); void closed(); }
    private static final int TRIES = 5; private static final long WAIT = 5 * 60000;
    private final Host host; private final SharedPreferences prefs; private final TextView title, text, digits;
    private final int[] pin = new int[4]; private int at; private boolean asking, choosing, sure;
    private final Runnable leave = this::close;

    Staff(Context c, Host host) {
        super(c); this.host = host; prefs = Lock.prefs(c);
        setOrientation(VERTICAL); setGravity(Gravity.CENTER); setBackgroundColor(Color.rgb(29, 28, 66)); setVisibility(GONE);
        title = line(34, Color.WHITE); text = line(18, Color.rgb(200, 200, 225)); digits = line(56, Color.rgb(255, 178, 122)); digits.setTypeface(android.graphics.Typeface.MONOSPACE);
    }
    private TextView line(int size, int color) { TextView t = new TextView(getContext()); t.setTextSize(size); t.setTextColor(color); t.setGravity(Gravity.CENTER); t.setPadding(120, 12, 120, 12); return t; }
    private int px(int dp) { return Math.round(dp * getResources().getDisplayMetrics().density); }
    private void page(String head, String body) { removeAllViews(); title.setText(head); text.setText(body); addView(title); addView(text); setVisibility(VISIBLE); stir(); }
    private void stir() { removeCallbacks(leave); if (!choosing) postDelayed(leave, 120000); }
    boolean isOpen() { return getVisibility() == VISIBLE; }
    void close() { if (!isOpen()) return; removeCallbacks(leave); asking = choosing = false; setVisibility(GONE); host.closed(); }

    void open() {
        boolean owner = Lock.isOwner(getContext());
        if (!owner || Lock.paused(getContext())) menu(); else if (!prefs.contains("pin")) choose(); else ask();
    }
    void choose() { asking = choosing = true; clear(); page("Choose a PIN for your team", "They need it to change this TV’s settings. Up and down change a number, left and right move, and OK saves.\nWrite it down."); addView(digits); draw(); }
    private void ask() {
        asking = true; choosing = false; clear(); long wait = prefs.getLong("wait", 0) - System.currentTimeMillis();
        if (wait > 0 && wait <= WAIT) { asking = false; page("Too many tries", "Wait 5 minutes and try again."); return; }
        page("Team PIN", "Press Back to return to the welcome screen."); addView(digits); draw();
    }
    private void clear() { at = 0; java.util.Arrays.fill(pin, 0); }
    private void draw() {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < 4; i++) b.append(i == at ? "[" + pin[i] + "]" : choosing ? " " + pin[i] + " " : i < at ? " • " : " – ");
        digits.setText(b);
    }
    private void done() {
        String p = "" + pin[0] + pin[1] + pin[2] + pin[3];
        if (choosing) { prefs.edit().putString("pin", p).commit(); close(); return; }
        if (p.equals(prefs.getString("pin", null))) { prefs.edit().remove("fails").commit(); asking = false; menu(); return; }
        int f = prefs.getInt("fails", 0) + 1; // saved, so unplugging the TV doesn't give more tries
        if (f >= TRIES) prefs.edit().remove("fails").putLong("wait", System.currentTimeMillis() + WAIT).commit(); else prefs.edit().putInt("fails", f).commit();
        ask(); if (asking) text.setText("That isn’t the PIN. Try again, or press Back.");
    }
    void menu() {
        asking = choosing = sure = false; boolean owner = Lock.isOwner(getContext()), open = Lock.paused(getContext());
        page(!owner ? "This TV isn’t locked" : open ? "This TV is open" : "This TV is locked", !owner ? "Here the hotel’s screen is an ordinary app. The Home button leaves it." : open ? "It locks itself again 15 minutes after you opened it." : "Guests can only use the hotel’s screen and its apps.");
        View first = button("Open the TV’s settings", owner && !open ? "Unlocks it for 15 minutes" : null, () -> host.openSettings());
        if (open && owner) first = button("Lock it now", null, () -> host.lockNow());
        if (owner) { button("Change the PIN", null, this::choose); button("Stop using this TV for the hotel", null, () -> { if (sure) host.removeLock(); else { sure = true; text.setText("This removes the lock and the PIN. Press OK again to confirm."); } }); }
        else button("Close the app", null, () -> host.leave());
        button("Back to the welcome screen", null, () -> { if (open && owner) host.lockNow(); else close(); });
        first.requestFocus();
    }
    private View button(String label, String hint, Runnable go) {
        Button b = new Button(getContext()); b.setAllCaps(false); b.setTextSize(18); b.setText(hint == null ? label : label + "\n" + hint);
        LayoutParams p = new LayoutParams(px(420), LayoutParams.WRAP_CONTENT); p.topMargin = px(6); b.setLayoutParams(p); b.setOnClickListener(v -> go.run()); addView(b); return b;
    }

    /** True when the key was used here. The menu's own buttons get the rest. */
    boolean key(KeyEvent e) {
        int k = e.getKeyCode(); boolean down = e.getAction() == KeyEvent.ACTION_DOWN; if (down) stir();
        if (k == KeyEvent.KEYCODE_BACK) { if (!down && !choosing) { if (Lock.isOwner(getContext()) && Lock.paused(getContext())) host.lockNow(); else close(); } return true; }
        if (!asking) return false;
        int d = k >= KeyEvent.KEYCODE_0 && k <= KeyEvent.KEYCODE_9 ? k - KeyEvent.KEYCODE_0 : -1;
        boolean ok = k == KeyEvent.KEYCODE_DPAD_CENTER || k == KeyEvent.KEYCODE_ENTER || k == KeyEvent.KEYCODE_NUMPAD_ENTER;
        if (down) {
            if (k == KeyEvent.KEYCODE_DPAD_UP) pin[at] = (pin[at] + 1) % 10;
            else if (k == KeyEvent.KEYCODE_DPAD_DOWN) pin[at] = (pin[at] + 9) % 10;
            else if (k == KeyEvent.KEYCODE_DPAD_LEFT) at = Math.max(0, at - 1);
            else if (k == KeyEvent.KEYCODE_DPAD_RIGHT) at = Math.min(3, at + 1);
            else if (d >= 0) { pin[at] = d; at = Math.min(3, at + 1); }
            else if (ok && e.getRepeatCount() == 0) { if (choosing || at == 3) { done(); return true; } at++; }
            else return ok;
            draw();
        }
        return true;
    }
}
