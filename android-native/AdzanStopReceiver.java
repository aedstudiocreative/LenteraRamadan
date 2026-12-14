package id.my.lenteraramadan.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import androidx.core.app.NotificationManagerCompat;

public class AdzanStopReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        int notifId = intent != null
            ? intent.getIntExtra(AdzanPlaybackService.EXTRA_NOTIF_ID, 7701)
            : 7701;
        context.stopService(new Intent(context, AdzanPlaybackService.class));
        NotificationManagerCompat.from(context).cancel(notifId);
    }
}
