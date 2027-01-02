package id.my.lenteraramadan.app;

import android.app.AlertDialog;
import android.os.Bundle;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AdzanAlarmPlugin.class);
        super.onCreate(savedInstanceState);
        SignatureGuard.verifyOrExit(this);

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    getBridge().getWebView().evaluateJavascript(
                        "(window.__lenteraHandleBack ? window.__lenteraHandleBack() : false)",
                        result -> {
                            if (!"true".equals(result)) {
                                showNativeExitDialog();
                            }
                        }
                    );
                } else {
                    showNativeExitDialog();
                }
            }
        });
    }

    private void showNativeExitDialog() {
        runOnUiThread(() -> {
            if (isFinishing() || isDestroyed()) return;
            new AlertDialog.Builder(this)
                .setTitle("Keluar dari Lentera Ramadan?")
                .setMessage("Pengingat waktu sholat dan suara adzan tetap aktif di latar belakang.")
                .setNegativeButton("Batal", (dialog, which) -> dialog.dismiss())
                .setPositiveButton("Keluar", (dialog, which) -> finishAffinity())
                .show();
        });
    }
}
