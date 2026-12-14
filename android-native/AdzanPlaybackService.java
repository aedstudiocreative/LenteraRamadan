package id.my.lenteraramadan.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;

public class AdzanPlaybackService extends Service {
    public static final String ACTION_START = "id.my.lenteraramadan.app.ACTION_START_ADZAN";
    public static final String ACTION_STOP = "id.my.lenteraramadan.app.ACTION_STOP_ADZAN";

    public static final String EXTRA_NOTIF_ID = "notifId";
    public static final String EXTRA_TITLE = "title";
    public static final String EXTRA_BODY = "body";
    public static final String EXTRA_SOUND_ENABLED = "soundEnabled";
    public static final String EXTRA_MUADZIN_URL = "muadzinUrl";

    private static final String CHANNEL_ID = "adzan_live_playback_v3";
    private static final int DEFAULT_NOTIF_ID = 7701;

    private MediaPlayer mediaPlayer;
    private PowerManager.WakeLock wakeLock;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private Runnable prepareTimeoutRunnable;
    private int activeNotifId = DEFAULT_NOTIF_ID;
    private String activeTitle = "Waktu Sholat Telah Tiba";

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            int stopId = intent.getIntExtra(EXTRA_NOTIF_ID, activeNotifId);
            stopPlaybackAndRemoveNotification(stopId);
            return START_NOT_STICKY;
        }

        activeNotifId = intent != null ? intent.getIntExtra(EXTRA_NOTIF_ID, DEFAULT_NOTIF_ID) : DEFAULT_NOTIF_ID;
        activeTitle = intent != null && intent.getStringExtra(EXTRA_TITLE) != null
            ? intent.getStringExtra(EXTRA_TITLE)
            : "Waktu Sholat Telah Tiba";
        String body = intent != null && intent.getStringExtra(EXTRA_BODY) != null
            ? intent.getStringExtra(EXTRA_BODY)
            : "Ketuk notifikasi atau buka panah untuk menghentikan adzan.";
        boolean soundEnabled = intent == null || intent.getBooleanExtra(EXTRA_SOUND_ENABLED, true);
        String muadzinUrl = intent != null ? intent.getStringExtra(EXTRA_MUADZIN_URL) : null;

        ensureNotificationChannel();
        Notification notification = buildNotification(activeNotifId, activeTitle, body, soundEnabled);

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(activeNotifId, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        } else {
            startForeground(activeNotifId, notification);
        }

        if (!soundEnabled) {
            stopForeground(STOP_FOREGROUND_DETACH);
            stopSelf();
            return START_NOT_STICKY;
        }

        startAdzanAudio(muadzinUrl);
        return START_NOT_STICKY;
    }

    private void ensureNotificationChannel() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CHANNEL_ID) == null) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Notifikasi Adzan Otomatis",
                NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Memutar suara adzan otomatis saat masuk waktu sholat");
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            channel.enableVibration(true);
            // MediaPlayer streams the selected Muadzin directly, so keep channel ringtone silent
            channel.setSound(null, null);
            nm.createNotificationChannel(channel);
        }
    }

    private Notification buildNotification(int notifId, String title, String body, boolean withStopControls) {
        int iconRes = getResources().getIdentifier("ic_stat_icon", "drawable", getPackageName());
        if (iconRes == 0) {
            iconRes = android.R.drawable.ic_lock_idle_alarm;
        }

        Intent stopIntent = new Intent(this, AdzanStopReceiver.class);
        stopIntent.setAction(ACTION_STOP);
        stopIntent.putExtra(EXTRA_NOTIF_ID, notifId);
        PendingIntent stopPendingIntent = PendingIntent.getBroadcast(
            this,
            notifId,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(iconRes)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true);

        if (withStopControls) {
            // Tapping notification, expanding the down arrow -> "Hentikan Adzan", or swiping stops audio
            builder
                .setContentIntent(stopPendingIntent)
                .setDeleteIntent(stopPendingIntent)
                .addAction(0, "Hentikan Adzan", stopPendingIntent);
        }

        return builder.build();
    }

    private void startAdzanAudio(String muadzinUrl) {
        releasePlayer();
        acquireWakeLock();

        if (muadzinUrl == null || muadzinUrl.isEmpty()) {
            playOfflineRawFallback();
            return;
        }

        try {
            mediaPlayer = new MediaPlayer();
            mediaPlayer.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build()
            );
            mediaPlayer.setDataSource(muadzinUrl);
            mediaPlayer.setOnPreparedListener(mp -> {
                cancelTimeout();
                try {
                    mp.start();
                } catch (Exception e) {
                    playOfflineRawFallback();
                }
            });
            mediaPlayer.setOnCompletionListener(mp -> finishAudioKeepNotice());
            mediaPlayer.setOnErrorListener((mp, what, extra) -> {
                cancelTimeout();
                playOfflineRawFallback();
                return true;
            });

            prepareTimeoutRunnable = () -> {
                if (mediaPlayer != null && !mediaPlayer.isPlaying()) {
                    playOfflineRawFallback();
                }
            };
            mainHandler.postDelayed(prepareTimeoutRunnable, 8000);
            mediaPlayer.prepareAsync();
        } catch (Exception e) {
            cancelTimeout();
            playOfflineRawFallback();
        }
    }

    private void playOfflineRawFallback() {
        releasePlayer();
        int rawId = getResources().getIdentifier("adzan_notif", "raw", getPackageName());
        if (rawId == 0) {
            finishAudioKeepNotice();
            return;
        }

        try (AssetFileDescriptor afd = getResources().openRawResourceFd(rawId)) {
            if (afd == null) {
                finishAudioKeepNotice();
                return;
            }
            mediaPlayer = new MediaPlayer();
            mediaPlayer.setAudioAttributes(
                new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ALARM)
                    .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                    .build()
            );
            mediaPlayer.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
            mediaPlayer.setOnCompletionListener(mp -> finishAudioKeepNotice());
            mediaPlayer.setOnErrorListener((mp, what, extra) -> {
                finishAudioKeepNotice();
                return true;
            });
            mediaPlayer.prepare();
            mediaPlayer.start();
        } catch (Exception e) {
            finishAudioKeepNotice();
        }
    }

    private void finishAudioKeepNotice() {
        releasePlayer();
        releaseWakeLock();
        stopForeground(STOP_FOREGROUND_DETACH);
        try {
            Notification doneNotice = buildNotification(
                activeNotifId,
                activeTitle,
                "Adzan selesai dikumandangkan.",
                false
            );
            NotificationManagerCompat.from(this).notify(activeNotifId, doneNotice);
        } catch (SecurityException ignored) {
        }
        stopSelf();
    }

    private void stopPlaybackAndRemoveNotification(int notifId) {
        releasePlayer();
        releaseWakeLock();
        stopForeground(STOP_FOREGROUND_REMOVE);
        NotificationManagerCompat.from(this).cancel(notifId);
        stopSelf();
    }

    private void acquireWakeLock() {
        releaseWakeLock();
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "LenteraRamadan::AdzanWakeLock");
            wakeLock.acquire(5 * 60 * 1000L);
        }
    }

    private void releaseWakeLock() {
        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
            } catch (Exception ignored) {
            }
        }
        wakeLock = null;
    }

    private void cancelTimeout() {
        if (prepareTimeoutRunnable != null) {
            mainHandler.removeCallbacks(prepareTimeoutRunnable);
            prepareTimeoutRunnable = null;
        }
    }

    private void releasePlayer() {
        cancelTimeout();
        if (mediaPlayer != null) {
            try {
                if (mediaPlayer.isPlaying()) {
                    mediaPlayer.stop();
                }
            } catch (Exception ignored) {
            }
            try {
                mediaPlayer.reset();
                mediaPlayer.release();
            } catch (Exception ignored) {
            }
            mediaPlayer = null;
        }
    }

    @Override
    public void onDestroy() {
        releasePlayer();
        releaseWakeLock();
        super.onDestroy();
    }
}
