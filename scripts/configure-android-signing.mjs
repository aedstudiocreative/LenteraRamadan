import fs from 'node:fs';

const gradlePath = process.argv[2] || 'android/app/build.gradle';
let gradle = fs.readFileSync(gradlePath, 'utf8');

// Explicitly enable v1 (JAR -> produces META-INF/AED.SF & META-INF/AED.RSA) and v2 signing
// so both legacy signature inspection and modern Android installs succeed.
const signingBlock = `    signingConfigs {
        release {
            storeFile file("signing.keystore")
            storePassword System.getenv("KEYSTORE_PASSWORD")
            keyAlias (System.getenv("KEY_ALIAS") ?: "AED")
            keyPassword System.getenv("KEY_PASSWORD")
            enableV1Signing true
            enableV2Signing true
        }
    }
    buildTypes {`;

if (!gradle.includes('signingConfigs')) {
  gradle = gradle.replace(/^[ \t]*buildTypes\s*\{/m, signingBlock);
} else {
  // Replace existing signingConfigs.release options if re-run
  gradle = gradle.replace(
    /signingConfigs\s*\{[\s\S]*?buildTypes\s*\{/,
    signingBlock.trimStart()
  );
}

if (!gradle.includes('signingConfig signingConfigs.release')) {
  gradle = gradle.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{)/,
    '$1\n            signingConfig signingConfigs.release'
  );
}

fs.writeFileSync(gradlePath, gradle, 'utf8');
console.log('Configured release signingConfigs (v1 + v2 -> AED.SF/AED.RSA) in:', gradlePath);
