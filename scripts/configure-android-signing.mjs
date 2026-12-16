import fs from 'node:fs';

const gradlePath = process.argv[2] || 'android/app/build.gradle';
let gradle = fs.readFileSync(gradlePath, 'utf8');

if (!gradle.includes('signingConfigs')) {
  const signingBlock = `    signingConfigs {
        release {
            storeFile file("signing.keystore")
            storePassword System.getenv("KEYSTORE_PASSWORD")
            keyAlias (System.getenv("KEY_ALIAS") ?: "AED")
            keyPassword System.getenv("KEY_PASSWORD")
        }
    }
    buildTypes {`;

  gradle = gradle.replace(/^[ \t]*buildTypes\s*\{/m, signingBlock);
}

if (!gradle.includes('signingConfig signingConfigs.release')) {
  gradle = gradle.replace(
    /(buildTypes\s*\{[\s\S]*?release\s*\{)/,
    '$1\n            signingConfig signingConfigs.release'
  );
}

fs.writeFileSync(gradlePath, gradle, 'utf8');
console.log('Configured release signingConfigs in:', gradlePath);
