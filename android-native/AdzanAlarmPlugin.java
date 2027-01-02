package id.my.lenteraramadan.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(name = "AdzanAlarm")
public class AdzanAlarmPlugin extends Plugin {
    private static final String PREFS_NAME = "lentera_adzan_prefs";
    private static final String KEY_PAYLOAD = "scheduled_payload";
    private static final String KEY_IDS = "scheduled_ids";

    @PluginMethod
    public void schedulePrayers(PluginCall call) {
        JSArray events = call.getArray("events");
        boolean soundEnabled = call.getBoolean("soundEnabled", true);
        String muadzinUrl = call.getString("muadzinUrl", "");

        if (events == null) {
            call.resolve();
            return;
        }

        try {
            JSONObject stored = new JSONObject();
            stored.put("soundEnabled", soundEnabled);
            stored.put("muadzinUrl", muadzinUrl);
            stored.put("events", new JSONArray(events.toString()));

            SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            prefs.edit().putString(KEY_PAYLOAD, stored.toString()).apply();

            int count = applySchedule(getContext(), stored);
            JSObject result = new JSObject();
            result.put("scheduledCount", count);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Failed to schedule Adzan alarms", e);
        }
    }

    @PluginMethod
    public void testAdzan(PluginCall call) {
        String title = call.getString("title", "Uji Suara Adzan · Lentera Ramadan");
        String body = call.getString("body", "Ketuk notifikasi atau buka panah untuk menghentikan adzan.");
        boolean soundEnabled = call.getBoolean("soundEnabled", true);
        String muadzinUrl = call.getString("muadzinUrl", "");

        Intent serviceIntent = new Intent(getContext(), AdzanPlaybackService.class);
        serviceIntent.setAction(AdzanPlaybackService.ACTION_START);
        serviceIntent.putExtra(AdzanPlaybackService.EXTRA_NOTIF_ID, 9999);
        serviceIntent.putExtra(AdzanPlaybackService.EXTRA_TITLE, title);
        serviceIntent.putExtra(AdzanPlaybackService.EXTRA_BODY, body);
        serviceIntent.putExtra(AdzanPlaybackService.EXTRA_SOUND_ENABLED, soundEnabled);
        serviceIntent.putExtra(AdzanPlaybackService.EXTRA_MUADZIN_URL, muadzinUrl);

        ContextCompat.startForegroundService(getContext(), serviceIntent);
        call.resolve();
    }

    @PluginMethod
    public void stopAdzan(PluginCall call) {
        getContext().stopService(new Intent(getContext(), AdzanPlaybackService.class));
        androidx.core.app.NotificationManagerCompat.from(getContext()).cancel(9999);
        call.resolve();
    }

    @PluginMethod
    public void exitApp(PluginCall call) {
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> getActivity().finishAffinity());
        }
        call.resolve();
    }

    @PluginMethod
    @SuppressWarnings("deprecation")
    public void getAppVersion(PluginCall call) {
        try {
            PackageManager pm = getContext().getPackageManager();
            PackageInfo info = pm.getPackageInfo(getContext().getPackageName(), 0);
            long versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? info.getLongVersionCode()
                : info.versionCode;
            JSObject result = new JSObject();
            result.put("versionName", info.versionName != null ? info.versionName : "1.0.0");
            result.put("versionCode", versionCode);
            call.resolve(result);
        } catch (Exception e) {
            call.reject("Failed to read app version", e);
        }
    }

    @PluginMethod
    public void openExternalUrl(PluginCall call) {
        String url = call.getString("url", "");
        if (url == null || !url.startsWith("https://")) {
            call.reject("Only HTTPS URLs are allowed");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to open external URL", e);
        }
    }

    public static void rescheduleFromStorage(Context context) {
        try {
            SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
            String raw = prefs.getString(KEY_PAYLOAD, null);
            if (raw != null && !raw.isEmpty()) {
                applySchedule(context, new JSONObject(raw));
            }
        } catch (Exception ignored) {
        }
    }

    private static int applySchedule(Context context, JSONObject payload) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return 0;

        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String oldIdsRaw = prefs.getString(KEY_IDS, "[]");
        try {
            JSONArray oldIds = new JSONArray(oldIdsRaw);
            for (int i = 0; i < oldIds.length(); i++) {
                int oldId = oldIds.optInt(i, -1);
                if (oldId != -1) {
                    Intent cancelIntent = new Intent(context, AdzanAlarmReceiver.class);
                    PendingIntent existing = PendingIntent.getBroadcast(
                        context,
                        oldId,
                        cancelIntent,
                        PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
                    );
                    if (existing != null) {
                        alarmManager.cancel(existing);
                        existing.cancel();
                    }
                }
            }
        } catch (Exception ignored) {
        }

        boolean soundEnabled = payload.optBoolean("soundEnabled", true);
        String muadzinUrl = payload.optString("muadzinUrl", "");
        JSONArray events = payload.optJSONArray("events");
        if (events == null) return 0;

        long nowMs = System.currentTimeMillis();
        JSONArray newIds = new JSONArray();
        int scheduled = 0;

        for (int i = 0; i < events.length(); i++) {
            JSONObject ev = events.optJSONObject(i);
            if (ev == null) continue;
            int id = ev.optInt("id", i + 100);
            long ts = ev.optLong("timestamp", 0L);
            if (ts <= nowMs + 1500) continue;

            Intent alarmIntent = new Intent(context, AdzanAlarmReceiver.class);
            alarmIntent.putExtra(AdzanPlaybackService.EXTRA_NOTIF_ID, id);
            alarmIntent.putExtra(AdzanPlaybackService.EXTRA_TITLE, ev.optString("title", "Waktu Sholat"));
            alarmIntent.putExtra(AdzanPlaybackService.EXTRA_BODY, ev.optString("body", ""));
            alarmIntent.putExtra(AdzanPlaybackService.EXTRA_SOUND_ENABLED, soundEnabled);
            alarmIntent.putExtra(AdzanPlaybackService.EXTRA_MUADZIN_URL, muadzinUrl);

            PendingIntent pi = PendingIntent.getBroadcast(
                context,
                id,
                alarmIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            boolean canExact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarmManager.canScheduleExactAlarms();
            if (canExact) {
                alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ts, pi);
            } else {
                alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ts, pi);
            }

            newIds.put(id);
            scheduled++;
        }

        prefs.edit().putString(KEY_IDS, newIds.toString()).apply();
        return scheduled;
    }
}
