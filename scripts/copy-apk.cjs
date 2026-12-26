const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = packageJson.version;
const possibleApks = [
  path.join(root, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk'),
];
const source = possibleApks.find((apk) => fs.existsSync(apk));

if (!source) {
  throw new Error('APK belum ditemukan. Jalankan npm.cmd run android:build terlebih dahulu.');
}

const releaseDirectory = path.join(root, 'releases', `v${version}`);
const destination = path.join(releaseDirectory, `WhatsApp-Archive-v${version}.apk`);
fs.mkdirSync(releaseDirectory, { recursive: true });
fs.copyFileSync(source, destination);

console.log(`APK versi ${version} disimpan di ${path.relative(root, destination)}`);
