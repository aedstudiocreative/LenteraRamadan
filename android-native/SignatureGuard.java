package id.my.lenteraramadan.app;

import android.app.Activity;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;
import android.os.Process;
import java.security.MessageDigest;

/**
 * Verifies the APK signing certificate SHA-256 digest at runtime.
 * During Release CI builds, EXPECTED_XOR and MASK are populated with
 * a per-build XOR-masked copy of the AED certificate SHA-256 fingerprint.
 * When empty (local/debug builds), verification is skipped.
 */
final class SignatureGuard {
    private static final int[] EXPECTED_XOR = new int[] {};
    private static final int[] MASK = new int[] {};

    private SignatureGuard() {}

    static void verifyOrExit(Activity activity) {
        if (EXPECTED_XOR.length != 32 || MASK.length != 32) {
            return;
        }

        byte[] expected = new byte[32];
        for (int i = 0; i < 32; i++) {
            expected[i] = (byte) ((EXPECTED_XOR[i] ^ MASK[i]) & 0xFF);
        }

        if (!matchesAnySignature(activity, expected)) {
            activity.finishAffinity();
            Process.killProcess(Process.myPid());
            System.exit(1);
        }
    }

    @SuppressWarnings("deprecation")
    private static boolean matchesAnySignature(Activity activity, byte[] expectedDigest) {
        try {
            PackageManager pm = activity.getPackageManager();
            String pkg = activity.getPackageName();
            Signature[] signatures;

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageInfo info = pm.getPackageInfo(pkg, PackageManager.GET_SIGNING_CERTIFICATES);
                if (info.signingInfo == null) return false;
                if (info.signingInfo.hasMultipleSigners()) {
                    signatures = info.signingInfo.getApkContentsSigners();
                } else {
                    signatures = info.signingInfo.getSigningCertificateHistory();
                }
            } else {
                PackageInfo info = pm.getPackageInfo(pkg, PackageManager.GET_SIGNATURES);
                signatures = info.signatures;
            }

            if (signatures == null || signatures.length == 0) {
                return false;
            }

            MessageDigest md = MessageDigest.getInstance("SHA-256");
            for (Signature sig : signatures) {
                if (sig == null) continue;
                byte[] actual = md.digest(sig.toByteArray());
                md.reset();
                if (MessageDigest.isEqual(expectedDigest, actual)) {
                    return true;
                }
            }
            return false;
        } catch (Exception e) {
            return false;
        }
    }
}
