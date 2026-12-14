import fs from 'node:fs';

const manifestPath = process.argv[2] || 'android/app/src/main/AndroidManifest.xml';
let xml = fs.readFileSync(manifestPath, 'utf8');

const permissions = [
  'android.permission.INTERNET',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.USE_EXACT_ALARM',
  'android.permission.RECEIVE_BOOT_COMPLETED',
  'android.permission.WAKE_LOCK',
  'android.permission.VIBRATE',
  'android.permission.FOREGROUND_SERVICE',
  'android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'android.permission.ACCESS_FINE_LOCATION',
  'android.permission.ACCESS_COARSE_LOCATION',
];

for (const perm of permissions) {
  if (!xml.includes(perm)) {
    xml = xml.replace('<application', `<uses-permission android:name="${perm}" />\n    <application`);
  }
}

if (!xml.includes('AdzanPlaybackService')) {
  const components = `
        <service
            android:name=".AdzanPlaybackService"
            android:exported="false"
            android:foregroundServiceType="mediaPlayback" />
        <receiver
            android:name=".AdzanAlarmReceiver"
            android:exported="false">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
                <action android:name="android.intent.action.MY_PACKAGE_REPLACED" />
            </intent-filter>
        </receiver>
        <receiver
            android:name=".AdzanStopReceiver"
            android:exported="false" />
    </application>`;
  xml = xml.replace('</application>', components);
}

fs.writeFileSync(manifestPath, xml, 'utf8');
console.log('Configured AndroidManifest.xml:', manifestPath);
