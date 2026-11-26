package com.jhm.kuck;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;

/**
 * While a trip is still being saved for offline use, this foreground service keeps Kuck running when the user
 * leaves the app (Android would otherwise freeze it). It shows one quiet notification with the progress and
 * stops as soon as the app reports that everything is saved. Type "dataSync": a user-started transfer.
 */
public class KeepAliveService extends Service {
    static final int ID = 7101;
    static final String CHANNEL = "kuck_offline";
    static volatile boolean running = false;

    static Notification build(Context c, String title, String text, int progress) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 26 && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "Offline downloads", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        PendingIntent pi = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_kuck)
            .setContentTitle(title == null ? "Kuck" : title)
            .setContentText(text == null ? "" : text)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setContentIntent(pi)
            .setCategory(NotificationCompat.CATEGORY_PROGRESS)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setForegroundServiceBehavior(NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE);
        if (progress >= 0) b.setProgress(100, progress, false); else b.setProgress(0, 0, true);
        return b.build();
    }

    /** Update the text and progress of the running service (no new start: also allowed from the background). */
    static void update(Context c, String title, String text, int progress) {
        c.getSystemService(NotificationManager.class).notify(ID, build(c, title, text, progress));
    }

    @Override
    public int onStartCommand(Intent i, int flags, int startId) {
        Notification n = build(this, i == null ? null : i.getStringExtra("title"), i == null ? null : i.getStringExtra("text"), i == null ? -1 : i.getIntExtra("progress", -1));
        if (Build.VERSION.SDK_INT >= 29) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC);
        else startForeground(ID, n);
        running = true;
        return START_NOT_STICKY;
    }

    // Android 15+: a dataSync service gets at most 6 h per day; when the time is up, stop cleanly.
    @Override
    public void onTimeout(int startId) { stopSelf(); }

    @Override
    public void onTimeout(int startId, int fgsType) { stopSelf(); }

    @Override
    public void onDestroy() { running = false; super.onDestroy(); }

    @Override
    public IBinder onBind(Intent intent) { return null; }
}
