import fs from 'node:fs';

const gradlePath = process.argv[2] || 'android/app/build.gradle';
let gradle = fs.readFileSync(gradlePath, 'utf8');

const rawCode = Number.parseInt(process.env.ANDROID_VERSION_CODE || '', 10);
const versionCode = Number.isInteger(rawCode) && rawCode > 0 ? rawCode : 1;

const rawName = (process.env.ANDROID_VERSION_NAME || '').trim();
const versionName = rawName || `1.0.${versionCode}`;

if (/versionCode\s+\d+/.test(gradle)) {
  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
} else {
  throw new Error(`Could not find versionCode in ${gradlePath}`);
}

if (/versionName\s+["'][^"']*["']/.test(gradle)) {
  gradle = gradle.replace(/versionName\s+["'][^"']*["']/, `versionName "${versionName}"`);
} else {
  throw new Error(`Could not find versionName in ${gradlePath}`);
}

fs.writeFileSync(gradlePath, gradle, 'utf8');
console.log(`Updated Android version in ${gradlePath}: versionName="${versionName}" (versionCode=${versionCode})`);
