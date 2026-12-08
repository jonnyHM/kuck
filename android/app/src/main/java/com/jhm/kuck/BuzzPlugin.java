package com.jhm.kuck;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import com.getcapacitor.JSArray;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** JS: Buzz.pattern({ ms: [on, off, on, ...] }) vibrates in that rhythm (milliseconds). The side of a sight is said
 *  this way: one long buzz, two short ones, three short ones. One call for the whole pattern, so it does not depend
 *  on timers of a page that may be in the background. */
@CapacitorPlugin(name = "Buzz")
public class BuzzPlugin extends Plugin {
    @PluginMethod
    public void pattern(PluginCall call) {
        JSArray ms = call.getArray("ms");
        Vibrator v = (Vibrator) getContext().getSystemService(Context.VIBRATOR_SERVICE);
        if (ms == null || ms.length() == 0 || v == null || !v.hasVibrator()) {
            call.resolve();
            return;
        }
        long[] t = new long[Math.min(ms.length(), 15) + 1];   // the system's form: off, on, off, on, ...
        t[0] = 0;
        for (int i = 1; i < t.length; i++) t[i] = Math.max(1, Math.min(2000, ms.optLong(i - 1, 100)));
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) v.vibrate(VibrationEffect.createWaveform(t, -1));
            else v.vibrate(t, -1);
        } catch (Exception e) { /* no vibration on this device */ }
        call.resolve();
    }
}
