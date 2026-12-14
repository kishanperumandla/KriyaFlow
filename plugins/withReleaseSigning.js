// Expo config plugin: signs release builds with your own keystore (keystore.properties in the project root).
// Without that file, release builds fall back to the debug key so the build still works.
const { withAppBuildGradle } = require('@expo/config-plugins');

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let g = cfg.modResults.contents;
    if (g.includes('keystore.properties')) return cfg; // already applied

    const loader = `
def keystorePropertiesFile = rootProject.file("../keystore.properties")
def keystoreProperties = new Properties()
if (keystorePropertiesFile.exists()) {
    keystorePropertiesFile.withInputStream { keystoreProperties.load(it) }
}
`;
    g = g.replace(/\nandroid \{/, `${loader}\nandroid {`);

    g = g.replace(
      /signingConfigs \{\n(\s*)debug \{/,
      `signingConfigs {\n$1release {\n$1    if (keystorePropertiesFile.exists()) {\n$1        storeFile rootProject.file("../" + keystoreProperties['storeFile'])\n$1        storePassword keystoreProperties['storePassword']\n$1        keyAlias keystoreProperties['keyAlias']\n$1        keyPassword keystoreProperties['keyPassword']\n$1    }\n$1}\n$1debug {`,
    );

    g = g.replace(
      /(release \{\n(?:\s*\/\/.*\n)*\s*)signingConfig signingConfigs\.debug/,
      `$1signingConfig keystorePropertiesFile.exists() ? signingConfigs.release : signingConfigs.debug`,
    );
    cfg.modResults.contents = g;
    return cfg;
  });
};
