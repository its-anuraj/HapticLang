const { withProjectBuildGradle, withAppBuildGradle } = require('expo/config-plugins');

const ROOT_SNIPPET = `
subprojects { sub ->
  sub.plugins.withId('com.android.library') {
    def components = sub.extensions.findByName('androidComponents')
    if (components != null) {
      components.finalizeDsl { androidExt ->
        if (androidExt.externalNativeBuild?.cmake?.path != null) {
          def shortName = sub.name.replaceAll('[^a-zA-Z0-9]', '').take(8)
          androidExt.externalNativeBuild.cmake.buildStagingDirectory = new File(rootProject.projectDir, ".cx/" + shortName)
          androidExt.defaultConfig?.externalNativeBuild?.cmake?.arguments("-DCMAKE_OBJECT_PATH_MAX=120")
        }
      }
    }
  }
}
`;

module.exports = function withShortCxxPath(config) {
  config = withProjectBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes('buildStagingDirectory')) {
      mod.modResults.contents += ROOT_SNIPPET;
    }
    return mod;
  });

  config = withAppBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes('CMAKE_OBJECT_PATH_MAX=255')) {
      mod.modResults.contents = mod.modResults.contents.replace(
        'buildConfigField "String", "REACT_NATIVE_RELEASE_LEVEL"',
        'externalNativeBuild { cmake { arguments "-DCMAKE_OBJECT_PATH_MAX=255" } }\n        buildConfigField "String", "REACT_NATIVE_RELEASE_LEVEL"'
      );
      mod.modResults.contents = mod.modResults.contents.replace(
        'signingConfigs {',
        'externalNativeBuild { cmake { buildStagingDirectory = new File(rootProject.projectDir.parentFile, ".c/a") } }\n    signingConfigs {'
      );
    }
    return mod;
  });

  return config;
};
