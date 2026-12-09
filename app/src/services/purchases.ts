import { Platform } from 'react-native';
import type * as IapTypes from 'expo-iap';

// Smoro Pro: App Store subscription, monthly or yearly, with a 7-day free trial.
// (codie 10 Dec 2026: A$6.99 a month or A$49.99 a year, replacing the A$9.99 one-off.)
// No server: Apple's StoreKit says whether the subscription is active.
//
// OFF until the Apple developer account exists. To switch on:
//   1. App Store Connect > the app > Subscriptions > new group "Smoro Pro" with two
//      auto-renewable subscriptions: PRO_MONTHLY (1 month, A$6.99) and PRO_YEARLY
//      (1 year, A$49.99). Give each an Introductory Offer: Free, 1 week.
//   2. Set STORE_LIVE = true and make a new build (EAS).
// While STORE_LIVE is false, the Pro sheet keeps its free preview switch.

export const PRO_MONTHLY = 'com.smoro.tracker.pro.monthly';
export const PRO_YEARLY = 'com.smoro.tracker.pro.yearly';
export const PRO_SKUS = [PRO_MONTHLY, PRO_YEARLY];
export const STORE_LIVE = false;

/** Shown before the App Store answers (and in the web preview). The App Store's own text wins once it loads. */
export const PRICE_TEXT = { monthly: 'A$6.99', yearly: 'A$49.99', trialDays: 7 };

// expo-iap is native only (not in the web preview), so it is loaded only on a phone.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const iap: typeof IapTypes | null = Platform.OS === 'ios' && STORE_LIVE ? require('expo-iap') : null;

let connected: Promise<boolean> | null = null;
function connect(): Promise<boolean> {
  if (!iap) return Promise.resolve(false);
  connected ??= iap.initConnection().catch(() => {
    connected = null;
    return false;
  });
  return connected;
}

export const storeAvailable = () => !!iap;

/** The App Store's own price text (local currency) for each plan, or null if the store can't be reached. */
export async function proPrices(): Promise<{ monthly?: string; yearly?: string } | null> {
  if (!iap || !(await connect())) return null;
  try {
    const list = (await iap.fetchProducts({ skus: PRO_SKUS, type: 'subs' })) ?? [];
    const price = (id: string) => list.find((x) => x.id === id)?.displayPrice;
    return { monthly: price(PRO_MONTHLY), yearly: price(PRO_YEARLY) };
  } catch {
    return null;
  }
}

export type BuyResult = 'bought' | 'cancelled' | 'failed' | 'unavailable';

/**
 * Start a Pro subscription. Resolves once the App Store says yes or no. The purchase is
 * finished (so Apple doesn't hand it back again) only after `onUnlocked` has saved it.
 */
export async function buyPro(sku: string, onUnlocked: () => Promise<void>): Promise<BuyResult> {
  if (!iap || !(await connect())) return 'unavailable';
  const lib = iap;
  return new Promise<BuyResult>((resolve) => {
    let done = false;
    const finish = (r: BuyResult) => {
      if (done) return;
      done = true;
      ok.remove();
      bad.remove();
      resolve(r);
    };
    const ok = lib.purchaseUpdatedListener(async (purchase) => {
      if (!PRO_SKUS.includes(purchase.productId)) return;
      try {
        await onUnlocked();
        await lib.finishTransaction({ purchase, isConsumable: false });
        finish('bought');
      } catch {
        finish('failed');
      }
    });
    const bad = lib.purchaseErrorListener((e) => {
      finish(String(e.code).toLowerCase().includes('cancel') ? 'cancelled' : 'failed');
    });
    lib.requestPurchase({ request: { apple: { sku } }, type: 'subs' }).catch(() => finish('failed'));
  });
}

/**
 * Is a Pro subscription active for this Apple ID right now? Used on app start (so Pro turns
 * off when a subscription lapses) and by Restore. Null if the App Store can't be reached:
 * then leave Pro as it was rather than locking someone out while offline.
 */
export async function proActive(): Promise<boolean | null> {
  if (!iap || !(await connect())) return null;
  try {
    return await iap.hasActiveSubscriptions(PRO_SKUS);
  } catch {
    return null;
  }
}

/** Opens Apple's own screen to change or cancel the subscription. */
export async function manageSubscription(): Promise<void> {
  if (!iap) return;
  await iap.deepLinkToSubscriptions({}).catch(() => {});
}
