import { Platform } from 'react-native';
import type * as IapTypes from 'expo-iap';

// Smoro Pro: one-off App Store purchase (non-consumable). No subscription, no server.
//
// OFF until the Apple developer account exists. To switch on:
//   1. App Store Connect > the app > In-App Purchases > create a Non-Consumable with
//      Product ID PRO_PRODUCT_ID below, price A$9.99, and a review screenshot.
//   2. Set STORE_LIVE = true and make a new build (EAS).
// While STORE_LIVE is false, the Pro sheet keeps its free preview switch.

export const PRO_PRODUCT_ID = 'com.smoro.tracker.pro';
export const STORE_LIVE = false;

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

/** The App Store's own price text for Pro (local currency), or null if the store can't be reached. */
export async function proPrice(): Promise<string | null> {
  if (!iap || !(await connect())) return null;
  try {
    const list = await iap.fetchProducts({ skus: [PRO_PRODUCT_ID], type: 'in-app' });
    const p = (list ?? []).find((x) => x.id === PRO_PRODUCT_ID);
    return p?.displayPrice ?? null;
  } catch {
    return null;
  }
}

export type BuyResult = 'bought' | 'cancelled' | 'failed' | 'unavailable';

/**
 * Buy Pro. Resolves once the App Store says yes or no. The purchase is finished
 * (so Apple doesn't hand it back again) only after `onUnlocked` has saved it.
 */
export async function buyPro(onUnlocked: () => Promise<void>): Promise<BuyResult> {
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
      if (purchase.productId !== PRO_PRODUCT_ID) return;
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
    lib
      .requestPurchase({ request: { apple: { sku: PRO_PRODUCT_ID } }, type: 'in-app' })
      .catch(() => finish('failed'));
  });
}

/** Restore Pro on a new phone or after reinstalling. True if this Apple ID already owns it. */
export async function restorePro(): Promise<boolean | null> {
  if (!iap || !(await connect())) return null;
  try {
    const owned = await iap.getAvailablePurchases();
    return owned.some((p) => p.productId === PRO_PRODUCT_ID);
  } catch {
    return null;
  }
}
