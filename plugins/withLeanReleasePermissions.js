// Expo config plugin: removes permissions the app never uses from RELEASE builds only.
// The dev build keeps INTERNET / SYSTEM_ALERT_WINDOW because the Metro dev server and dev menu need them.
// With no INTERNET permission, the release app cannot make network connections at all.
const { withDangerousMod } = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const REMOVE = [
  'android.permission.INTERNET',
  'android.permission.ACCESS_NETWORK_STATE',
  'android.permission.SYSTEM_ALERT_WINDOW',
];

module.exports = function withLeanReleasePermissions(config) {
  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const dir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'release');
      fs.mkdirSync(dir, { recursive: true });
      const lines = REMOVE.map((p) => `  <uses-permission android:name="${p}" tools:node="remove" />`).join('\n');
      fs.writeFileSync(
        path.join(dir, 'AndroidManifest.xml'),
        `<manifest xmlns:android="http://schemas.android.com/apk/res/android" xmlns:tools="http://schemas.android.com/tools">\n${lines}\n</manifest>\n`,
      );
      return cfg;
    },
  ]);
};
