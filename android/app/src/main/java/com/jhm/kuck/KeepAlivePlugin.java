package com.jhm.kuck;

import android.content.Intent;
import android.graphics.Color;
import android.view.View;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import android.os.Build;
import android.content.Context;
import android.location.LocationManager;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** JS: KeepAlive.update({ title, text, progress }) starts or updates the notification; KeepAlive.stop() ends it.
 *  KeepAlive.bars({ color, dark }) gives the strips behind the status bar and the navigation bar the app's own
 *  background colour and the matching icon colour (light or dark theme, as chosen in the app). */
@CapacitorPlugin(name = "KeepAlive")
public class KeepAlivePlugin extends Plugin {
    @PluginMethod
    public void update(PluginCall call) {
        String title = call.getString("title", "Kuck"), text = call.getString("text", "");
        int progress = call.getInt("progress", -1);
        try {
            if (KeepAliveService.running) {
                KeepAliveService.update(getContext(), title, text, progress);
            } else {
                Intent i = new Intent(getContext(), KeepAliveService.class);
                i.putExtra("title", title).putExtra("text", text).putExtra("progress", progress);
                if (Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(i); else getContext().startService(i);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));     // e.g. not allowed to start from the background: the app keeps trying in the foreground
        }
    }

    // The home-screen icon: the chosen entry is switched on, the others off. The launcher may take a few seconds to show
    // it, and some move the icon back to the app drawer.
    @PluginMethod
    public void setIcon(PluginCall call) {
        String k = call.getString("icon", "std");
        String[][] all = { { "std", ".IconStd" }, { "night", ".IconNight" }, { "retro", ".IconRetro" }, { "line", ".IconLine" }, { "winter", ".IconWinter" }, { "summer", ".IconSummer" } };
        android.content.pm.PackageManager pm = getContext().getPackageManager(); String pkg = getContext().getPackageName(); boolean known = false;
        for (String[] a : all) if (a[0].equals(k)) known = true;
        if (!known) k = "std";
        for (String[] a : all) if (a[0].equals(k)) pm.setComponentEnabledSetting(new android.content.ComponentName(pkg, pkg + a[1]), android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_ENABLED, android.content.pm.PackageManager.DONT_KILL_APP);
        for (String[] a : all) if (!a[0].equals(k)) pm.setComponentEnabledSetting(new android.content.ComponentName(pkg, pkg + a[1]), android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_DISABLED, android.content.pm.PackageManager.DONT_KILL_APP);
        JSObject r = new JSObject(); r.put("icon", k); call.resolve(r);
    }

    // true only in the debug build (the APK for testing): lets the tester unlock the supporter looks without paying
    @PluginMethod
    public void debug(PluginCall call) {
        JSObject r = new JSObject(); r.put("debug", BuildConfig.DEBUG); call.resolve(r);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        getContext().stopService(new Intent(getContext(), KeepAliveService.class));
        call.resolve();
    }

    @PluginMethod
    public void bars(PluginCall call) {
        final String c = call.getString("color", "#F7F7F5");
        final boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        getActivity().runOnUiThread(() -> {
            try {
                int col = Color.parseColor(c);
                Window w = getActivity().getWindow();
                // every layer that can show behind the system bars: the window, its content frame, the web view's parent
                w.getDecorView().setBackgroundColor(col);
                View content = getActivity().findViewById(android.R.id.content);
                if (content != null) content.setBackgroundColor(col);
                View web = getBridge().getWebView();
                if (web != null && web.getParent() instanceof View) ((View) web.getParent()).setBackgroundColor(col);
                try { w.setStatusBarColor(col); w.setNavigationBarColor(col); } catch (Exception ignored) { }      // no effect on newer Android, where the layers above show through
                WindowInsetsControllerCompat ic = WindowCompat.getInsetsController(w, w.getDecorView());
                ic.setAppearanceLightStatusBars(!dark);
                ic.setAppearanceLightNavigationBars(!dark);
            } catch (Exception ignored) { }
        });
        call.resolve();
    }

    /** KeepAlive.locationOn() → { on }: is the phone's location switched on at all (not: is Kuck allowed to use it). */
    @PluginMethod
    public void locationOn(PluginCall call) {
        boolean on = true;
        try {
            LocationManager lm = (LocationManager) getContext().getSystemService(Context.LOCATION_SERVICE);
            if (lm != null) on = Build.VERSION.SDK_INT >= 28 ? lm.isLocationEnabled() : lm.isProviderEnabled(LocationManager.GPS_PROVIDER) || lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER);
        } catch (Exception e) { /* unknown: say on */ }
        JSObject r = new JSObject(); r.put("on", on); call.resolve(r);
    }
    /** KeepAlive.locationSettings(): the phone's own page with the location switch. */
    @PluginMethod
    public void locationSettings(PluginCall call) {
        try { Intent i = new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS); i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); getContext().startActivity(i); } catch (Exception e) { /* none */ }
        call.resolve();
    }
}
