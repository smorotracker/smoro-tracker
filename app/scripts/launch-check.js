// Stops an App Store build that still has a "not ready yet" setting in it.
// EAS runs this before every build (package.json "eas-build-pre-install"). It only blocks the
// "production" profile, so test builds for your own phone still work. Run it yourself any time:
//   node scripts/launch-check.js --all
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

/** Returns a list of problems (empty = ready). `files` maps path -> text, for tests. */
function launchProblems(files = {}) {
  const get = (f) => (f in files ? files[f] : read(f));
  const problems = [];

  const purchases = get('src/services/purchases.ts');
  if (!/export const STORE_LIVE = true;/.test(purchases))
    problems.push('STORE_LIVE is still false in src/services/purchases.ts. Pro would show the free preview switch to Apple.');

  const config = get('src/config.ts');
  const privacy = /export const PRIVACY_URL = '([^']*)'/.exec(config);
  if (!privacy || !/^https:\/\/\S+$/.test(privacy[1]))
    problems.push('PRIVACY_URL in src/config.ts is empty. Publish the privacy policy and paste its https link there.');

  const shared = get('src/components/map/shared.ts');
  const tile = /TILE_URL = '([^']*)'/.exec(shared);
  if (tile && /arcgisonline\.com/.test(tile[1]) && !/token=|apiKey=|key=/i.test(tile[1]))
    problems.push('Map tiles (src/components/map/shared.ts) have no ArcGIS key. A paid app needs an Esri ArcGIS Location Platform key.');

  const app = JSON.parse(get('app.json')).expo;
  if (!/^\d+\.\d+\.\d+$/.test(app.version || '')) problems.push('app.json "version" must look like 1.0.0.');
  const plist = (app.ios && app.ios.infoPlist) || {};
  for (const k of ['NSLocationWhenInUseUsageDescription', 'NSLocationAlwaysAndWhenInUseUsageDescription', 'NSMotionUsageDescription'])
    if (!plist[k]) problems.push(`app.json is missing the ${k} permission text.`);

  return problems;
}

module.exports = { launchProblems };

if (require.main === module) {
  const profile = process.env.EAS_BUILD_PROFILE;
  const strict = process.argv.includes('--all') || profile === 'production';
  if (!strict) {
    console.log(`launch-check: skipped for "${profile || 'local'}" build (only App Store builds are checked).`);
    process.exit(0);
  }
  const problems = launchProblems();
  if (problems.length) {
    console.error('\nNot ready for the App Store:\n' + problems.map((p, i) => `  ${i + 1}. ${p}`).join('\n') + '\n');
    process.exit(1);
  }
  console.log('launch-check: ready for the App Store.');
}
