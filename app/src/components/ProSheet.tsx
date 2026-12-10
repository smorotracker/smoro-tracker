import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { buyPro, manageSubscription, PRICE_TEXT, PRO_MONTHLY, PRO_YEARLY, proActive, proPrices, storeAvailable } from '../services/purchases';
import { useApp } from '../state/AppState';
import { colors } from '../theme';
import { Sheet } from './Sheet';
import { Button } from './ui';

// Smoro Pro. Tracking stays free forever; Pro checks your pay. Subscription: monthly or yearly, 7 days free.
// Real payments go through the App Store (services/purchases.ts). Until STORE_LIVE is on, Pro has a free preview switch.

/** Short price line for rows and buttons. */
export const PRO_PRICE_SHORT = `${PRICE_TEXT.trialDays} days free`;

// Apple's standard licence (EULA). The privacy policy URL goes here once it's published.
const TERMS_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';
const PRIVACY_URL = '';

export const PRO_FEATURES: { icon: keyof typeof Feather.glyphMap; text: string }[] = [
  { icon: 'dollar-sign', text: 'Payslip check, and a back-pay request to send your boss' },
  { icon: 'printer', text: 'PDF timesheets and invoices' },
  { icon: 'briefcase', text: 'Tax time pack: hours, pay and work km for the year' },
  { icon: 'truck', text: 'Car logbook: 12 weeks of work trips for the ATO, filled in for you' },
  { icon: 'percent', text: 'Tax estimate for the year, so tax time has no surprises' },
];

type Plan = 'yearly' | 'monthly';

export function ProSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { settings, updateSettings } = useApp();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [plan, setPlan] = useState<Plan>('yearly');
  const [prices, setPrices] = useState({ monthly: PRICE_TEXT.monthly, yearly: PRICE_TEXT.yearly });
  const live = storeAvailable(); // real App Store subscription (after the Apple account exists)

  useEffect(() => {
    if (visible && live)
      void proPrices().then((p) => p && setPrices((old) => ({ monthly: p.monthly ?? old.monthly, yearly: p.yearly ?? old.yearly })));
  }, [visible, live]);

  const close = () => {
    setMsg('');
    onClose();
  };

  const price = plan === 'yearly' ? `${prices.yearly} a year` : `${prices.monthly} a month`;

  const start = async () => {
    if (!live) return setMsg('Payments open when Smoro is on the App Store. For now you can try Pro free.');
    setBusy(true);
    setMsg('');
    const r = await buyPro(plan === 'yearly' ? PRO_YEARLY : PRO_MONTHLY, () => updateSettings({ pro: true }).then(() => undefined));
    setBusy(false);
    if (r === 'bought') close();
    else if (r === 'failed') setMsg("Couldn't finish. You haven't been charged. Try again.");
    else if (r === 'unavailable') setMsg("Can't reach the App Store right now. Try again soon.");
  };

  const restore = async () => {
    setBusy(true);
    setMsg('');
    const active = await proActive();
    setBusy(false);
    if (active) {
      await updateSettings({ pro: true });
      close();
    } else setMsg(active === null ? "Can't reach the App Store right now." : 'No Pro subscription on this Apple ID.');
  };

  return (
    <Sheet visible={visible} title="Smoro Pro" onClose={close}>
      <View style={s.wrap}>
        <Text style={s.lead}>Tracking, History and timesheets are free, always. Pro checks your pay.</Text>
        {PRO_FEATURES.map((f) => (
          <View key={f.text} style={s.row}>
            <View style={s.icon}>
              <Feather name={f.icon} size={18} color={colors.orange} />
            </View>
            <Text style={s.text}>{f.text}</Text>
          </View>
        ))}
      </View>

      {settings.pro ? (
        live ? (
          <>
            <Text style={[s.note, { color: colors.text }]}>Pro is on. Thanks for backing Smoro.</Text>
            <View style={s.buttons}>
              <Button title="Manage subscription" kind="secondary" onPress={() => void manageSubscription()} />
            </View>
          </>
        ) : (
          <View style={s.buttons}>
            <Button
              title="Turn Pro off (preview)"
              kind="secondary"
              onPress={async () => {
                await updateSettings({ pro: false });
                close();
              }}
            />
          </View>
        )
      ) : (
        <>
          <View style={s.plans}>
            <PlanCard on={plan === 'yearly'} title="Yearly" price={`${prices.yearly} a year`} tag="Best value" onPress={() => setPlan('yearly')} />
            <PlanCard on={plan === 'monthly'} title="Monthly" price={`${prices.monthly} a month`} onPress={() => setPlan('monthly')} />
          </View>
          <View style={s.buttons}>
            <Button title={busy ? 'One moment…' : `Start ${PRICE_TEXT.trialDays}-day free trial`} onPress={start} />
          </View>
          <Text style={s.fine}>
            Free for {PRICE_TEXT.trialDays} days, then {price}. Renews automatically unless you cancel at least 24 hours before it ends. Cancel any
            time in iPhone Settings › Apple ID › Subscriptions.
          </Text>
          {live ? (
            <View style={s.buttons}>
              <Button title="Restore purchase" kind="secondary" onPress={restore} />
            </View>
          ) : (
            <View style={s.buttons}>
              <Button
                title="Try Pro free (preview)"
                kind="secondary"
                onPress={async () => {
                  await updateSettings({ pro: true });
                  close();
                }}
              />
            </View>
          )}
          {msg ? <Text style={s.note}>{msg}</Text> : null}
          <View style={s.links}>
            <Pressable onPress={() => void Linking.openURL(TERMS_URL)} accessibilityRole="link" hitSlop={8}>
              <Text style={s.link}>Terms of Use</Text>
            </Pressable>
            {PRIVACY_URL ? (
              <Pressable onPress={() => void Linking.openURL(PRIVACY_URL)} accessibilityRole="link" hitSlop={8}>
                <Text style={s.link}>Privacy Policy</Text>
              </Pressable>
            ) : null}
          </View>
        </>
      )}
    </Sheet>
  );
}

function PlanCard({ on, title, price, tag, onPress }: { on: boolean; title: string; price: string; tag?: string; onPress: () => void }) {
  return (
    <Pressable style={[s.plan, on && s.planOn]} onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Feather name={on ? 'check-circle' : 'circle'} size={20} color={on ? colors.orange : colors.sub} />
        <Text style={s.planTitle}>{title}</Text>
        {tag ? <Text style={s.tag}>{tag}</Text> : null}
      </View>
      <Text style={s.planPrice}>{price}</Text>
    </Pressable>
  );
}

/** Small card that invites you to Pro. */
export function ProTeaser({ title, onOpen }: { title: string; onOpen: () => void }) {
  return (
    <View style={s.teaser}>
      <View style={s.teaserHead}>
        <View style={s.badge}>
          <Text style={s.badgeText}>PRO</Text>
        </View>
        <Text style={s.teaserTitle}>{title}</Text>
      </View>
      {PRO_FEATURES.slice(0, 3).map((f) => (
        <Text key={f.text} style={s.teaserLine}>
          • {f.text}
        </Text>
      ))}
      <View style={{ flexDirection: 'row', marginTop: 14 }}>
        <Button title="See Pro" onPress={onOpen} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginHorizontal: 20, marginBottom: 8 },
  lead: { fontSize: 18, lineHeight: 25, color: colors.text, fontWeight: '600', marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  icon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.pill, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, fontSize: 16, lineHeight: 22, color: colors.text },
  buttons: { flexDirection: 'row', marginHorizontal: 16, marginTop: 10, marginBottom: 4 },
  note: { color: colors.amber, fontSize: 15, marginHorizontal: 20, marginTop: 8, lineHeight: 21, fontWeight: '600' },
  plans: { marginHorizontal: 16, gap: 10, marginTop: 6 },
  plan: { borderRadius: 18, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.card, padding: 14 },
  planOn: { borderColor: colors.orange },
  planTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  planPrice: { fontSize: 16, color: colors.sub, marginTop: 4, marginLeft: 28 },
  tag: { fontSize: 12, fontWeight: '900', color: colors.bg, backgroundColor: colors.orange, borderRadius: 7, paddingHorizontal: 7, paddingVertical: 2, overflow: 'hidden' },
  fine: { fontSize: 13, lineHeight: 18, color: colors.sub, marginHorizontal: 20, marginTop: 8 },
  links: { flexDirection: 'row', justifyContent: 'center', gap: 24, marginTop: 14, marginBottom: 6 },
  link: { fontSize: 14, color: colors.orange, fontWeight: '700' },
  teaser: { backgroundColor: colors.card, borderRadius: 28, padding: 22, marginHorizontal: 16, marginBottom: 16, borderWidth: 1.5, borderColor: colors.orange },
  teaserHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  badge: { backgroundColor: colors.orange, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { color: colors.bg, fontWeight: '900', fontSize: 13 },
  teaserTitle: { flex: 1, fontSize: 19, fontWeight: '800', color: colors.text },
  teaserLine: { fontSize: 15, color: colors.sub, lineHeight: 22 },
});
