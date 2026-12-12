// Launch settings in one place. scripts/launch-check.js stops an App Store (production) build
// while any of these still says "not ready", so a placeholder can't reach Apple review.
import app from '../app.json';

/** Version people see in Profile. Comes from app.json, so it never goes stale. */
export const APP_VERSION: string = app.expo.version;

/** Apple's standard licence (EULA). Apple accepts this for subscription apps. */
export const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

/** Public link to Smoro's privacy policy. Apple needs it in the app and in App Store Connect.
 *  Empty = not published yet: the link is hidden and production builds are blocked. */
export const PRIVACY_URL = '';
