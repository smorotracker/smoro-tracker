// Adds the Siri / Shortcuts / Action Button "Clock on" and "Clock off" App Intents
// (plugins/swift/SmoroClockIntents.swift) to the main app target at prebuild.
// App Shortcuts have to be in the app target itself, not a pod, for iOS to find them.
const fs = require('fs');
const path = require('path');
const { withDangerousMod, withXcodeProject, IOSConfig } = require('expo/config-plugins');

const FILE = 'SmoroClockIntents.swift';

function withClockIntents(config) {
  config = withDangerousMod(config, [
    'ios',
    async (c) => {
      const name = IOSConfig.XcodeUtils.getProjectName(c.modRequest.projectRoot);
      const dest = path.join(c.modRequest.platformProjectRoot, name, FILE);
      fs.copyFileSync(path.join(__dirname, 'swift', FILE), dest);
      return c;
    },
  ]);
  config = withXcodeProject(config, (c) => {
    const project = c.modResults;
    const name = IOSConfig.XcodeUtils.getProjectName(c.modRequest.projectRoot);
    const filepath = `${name}/${FILE}`;
    if (!project.hasFile(filepath)) {
      IOSConfig.XcodeUtils.addBuildSourceFileToGroup({ filepath, groupName: name, project });
    }
    return c;
  });
  return config;
}

module.exports = withClockIntents;
