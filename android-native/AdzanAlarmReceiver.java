package id.my.lenteraramadan.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.core.content.ContextCompat;

public class AdzanAlarmReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent != null ? intent.getAction() : null;
        if (Intent.ACTION_BOOT_COMPLETED.equals(action) || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
            AdzanAlarmPlugin.rescheduleFromStorage(context);
            return;
        }

        Intent serviceIntent = new Intent(context, AdzanPlaybackService.class);
        serviceIntent.setAction(AdzanPlaybackService.ACTION_START);
        if (intent != null) {
            serviceIntent.putExtra(
                AdzanPlaybackService.EXTRA_NOTIF_ID,
                intent.getIntExtra(AdzanPlaybackService.EXTRA_NOTIF_ID, 7701)
            );
            serviceIntent.putExtra(
                AdzanPlaybackService.EXTRA_TITLE,
                intent.getStringExtra(AdzanPlaybackService.EXTRA_TITLE)
            );
            serviceIntent.putExtra(
                AdzanPlaybackService.EXTRA_BODY,
                intent.getStringExtra(AdzanPlaybackService.EXTRA_BODY)
            );
            serviceIntent.putExtra(
                AdzanPlaybackService.EXTRA_SOUND_ENABLED,
                intent.getBooleanExtra(AdzanPlaybackService.EXTRA_SOUND_ENABLED, true)
            );
            serviceIntent.putExtra(
                AdzanPlaybackService.EXTRA_MUADZIN_URL,
                intent.getStringExtra(AdzanPlaybackService.EXTRA_MUADZIN_URL)
            );
        }

        ContextCompat.startForegroundService(context, serviceIntent);
    }
}
