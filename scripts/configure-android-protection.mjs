import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const gradlePath = process.argv[2] || 'android/app/build.gradle';
const proguardPath = process.argv[3] || path.join(path.dirname(gradlePath), 'proguard-rules.pro');
const guardPath =
  process.argv[4] ||
  path.join(
    path.dirname(gradlePath),
    'src/main/java/id/my/lenteraramadan/app/SignatureGuard.java'
  );

// 1. Enable R8/ProGuard minification, obfuscation & resource shrinking for release builds
let gradle = fs.readFileSync(gradlePath, 'utf8');

const releaseBlockRegex = /(buildTypes\s*\{[\s\S]*?release\s*\{)([\s\S]*?)(\n[ \t]*\})/;
const match = gradle.match(releaseBlockRegex);
if (!match) {
  throw new Error(`Could not locate buildTypes.release block in ${gradlePath}`);
}

let releaseBody = match[2];

if (/minifyEnabled\s+\w+/.test(releaseBody)) {
  releaseBody = releaseBody.replace(/minifyEnabled\s+\w+/, 'minifyEnabled true');
} else {
  releaseBody = `\n            minifyEnabled true${releaseBody}`;
}

if (/shrinkResources\s+\w+/.test(releaseBody)) {
  releaseBody = releaseBody.replace(/shrinkResources\s+\w+/, 'shrinkResources true');
} else {
  releaseBody = releaseBody.replace(
    /minifyEnabled\s+true/,
    'minifyEnabled true\n            shrinkResources true'
  );
}

releaseBody = releaseBody.replace(
  /proguard-android\.txt/g,
  'proguard-android-optimize.txt'
);

if (!releaseBody.includes('proguard-rules.pro')) {
  releaseBody +=
    "\n            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'";
}

gradle = gradle.replace(releaseBlockRegex, `$1${releaseBody}$3`);
fs.writeFileSync(gradlePath, gradle, 'utf8');
console.log(`Enabled R8 minifyEnabled + shrinkResources in release build: ${gradlePath}`);

// 2. Append safe R8/ProGuard keep rules for Capacitor & native Adzan components
const MARKER = '# --- Lentera Ramadan R8 Protection Rules ---';
const rules = `
${MARKER}
-allowaccessmodification
-repackageclasses ''

# Keep Capacitor core, bridge annotations, and plugins
-keep class com.getcapacitor.** { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
    @android.webkit.JavascriptInterface <methods>;
}

# Keep Capacitor plugin classes referenced by name
-keep class * extends com.getcapacitor.Plugin { *; }
-keep class com.capacitorjs.** { *; }

# Keep AndroidManifest entry points (MainActivity & native Adzan services/receivers)
-keep public class id.my.lenteraramadan.app.MainActivity { *; }
-keep public class id.my.lenteraramadan.app.AdzanAlarmPlugin { *; }
-keep public class id.my.lenteraramadan.app.AdzanAlarmReceiver { *; }
-keep public class id.my.lenteraramadan.app.AdzanPlaybackService { *; }
-keep public class id.my.lenteraramadan.app.AdzanStopReceiver { *; }

# Keep Javascript / JSON / Annotation metadata required by Capacitor WebView bridge
-keepattributes *Annotation*,JavascriptInterface,Signature,InnerClasses,EnclosingMethod

# Strip verbose debug logs from release bytecode
-assumenosideeffects class android.util.Log {
    public static int v(...);
    public static int d(...);
    public static int i(...);
}

# Suppress non-fatal third-party warnings
-dontwarn org.apache.**
-dontwarn javax.annotation.**
-dontwarn com.getcapacitor.**
`;

const existingRules = fs.existsSync(proguardPath) ? fs.readFileSync(proguardPath, 'utf8') : '';
if (!existingRules.includes(MARKER)) {
  fs.writeFileSync(proguardPath, `${existingRules.trimEnd()}\n${rules}`, 'utf8');
  console.log(`Appended R8/ProGuard rules to: ${proguardPath}`);
} else {
  console.log(`R8/ProGuard rules already present in: ${proguardPath}`);
}

// 3. Inject per-build XOR-masked SHA-256 certificate digest into SignatureGuard.java
const rawSha = (process.env.EXPECTED_CERT_SHA256 || '')
  .replace(/[^a-fA-F0-9]/g, '')
  .toUpperCase();

if (rawSha && fs.existsSync(guardPath)) {
  if (rawSha.length !== 64) {
    throw new Error(`EXPECTED_CERT_SHA256 must be 64 hex chars (32 bytes), got length ${rawSha.length}`);
  }

  const digestBytes = Buffer.from(rawSha, 'hex');
  const maskBytes = crypto.randomBytes(32);
  const xorBytes = Array.from(digestBytes, (b, i) => b ^ maskBytes[i]);
  const maskArr = Array.from(maskBytes);

  let guardSrc = fs.readFileSync(guardPath, 'utf8');
  guardSrc = guardSrc.replace(
    /private static final int\[\] EXPECTED_XOR = new int\[\] \{[^}]*\};/,
    `private static final int[] EXPECTED_XOR = new int[] { ${xorBytes.join(', ')} };`
  );
  guardSrc = guardSrc.replace(
    /private static final int\[\] MASK = new int\[\] \{[^}]*\};/,
    `private static final int[] MASK = new int[] { ${maskArr.join(', ')} };`
  );

  fs.writeFileSync(guardPath, guardSrc, 'utf8');
  console.log(`Injected XOR-masked SHA-256 signature guard into: ${guardPath}`);
} else {
  console.log('No EXPECTED_CERT_SHA256 provided; SignatureGuard left in passthrough mode.');
}
