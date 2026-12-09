package com.jhm.kuck;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(KeepAlivePlugin.class);       // the app's own plugin: offline downloads keep running in the background
        registerPlugin(BillingPlugin.class);         // Google Play billing for "Support Kuck"
        registerPlugin(BuzzPlugin.class);            // vibration patterns: the side of a sight, felt in the pocket
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);                      // see-through status and navigation bars on every Android version, as Android 15 does by itself;
                                                      // the page keeps clear of them with the inset values (CSS --sa-*)
    }
}
