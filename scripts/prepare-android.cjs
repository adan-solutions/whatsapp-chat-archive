const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'node_modules', '@capacitor', 'android', 'capacitor');
const destination = path.join(root, 'android', 'capacitor-android');
const settingsFile = path.join(root, 'android', 'capacitor.settings.gradle');

if (!fs.existsSync(source)) {
  throw new Error('Modul Android Capacitor belum terpasang di node_modules. Jalankan npm install dulu.');
}

fs.rmSync(destination, { recursive: true, force: true });
fs.cpSync(source, destination, { recursive: true });

let settings = fs.readFileSync(settingsFile, 'utf8');
settings = settings.replace(
  /new File\('..\/node_modules\/@capacitor\/android\/capacitor'\)/,
  "new File('capacitor-android')",
);
fs.writeFileSync(settingsFile, settings);

console.log('Modul Android Capacitor disalin ke android/capacitor-android agar Gradle dapat membangunnya secara lokal.');
