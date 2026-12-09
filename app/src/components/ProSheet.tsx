import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { buyPro, proPrice, restorePro, storeAvailable } from '../services/purchases';
import { useApp } from '../state/AppState';
import { colors } from '../theme';
import { Sheet } from './Sheet';
import { Button } from './ui';

// Smoro Pro. Tracking stays free forever; Pro is the smart stuff built on top of your hours.
// Real payments go through the App Store (services/purchases.ts). Until STORE_LIVE is on, Pro has a free preview switch.

export const PRO_PRICE = 'A$9.99';

export const PRO_FEATURES: { icon: keyof typeof Feather.glyphMap; text: string }[] = [
  { icon: 'dollar-sign', text: 'Payslip check, and a back-pay request to send your boss' },
  { icon: 'printer', text: 'PDF timesheets and invoices' },
  { icon: 'briefcase', text: 'Tax time pack: hours, pay and work km for the year' },
  { icon: 'percent', text: 'Tax estimate for the year, so tax time has no surprises' },
];

export function ProSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { settings, updateSettings } = useApp();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [price, setPrice] = useState(PRO_PRICE);
  const live = storeAvailable(); // real App Store purchase (after the Apple account exists)

  useEffect(() => {
    if (visible && live) void proPrice().then((p) => p && setPrice(p));
  }, [visible, live]);

  const close = () => {
    setMsg('');
    onClose();
  };

  const buy = async () => {
    if (!live) return setMsg('Payments open when Smoro is on the App Store. For now you can try Pro free.');
    setBusy(true);
    setMsg('');
    const r = await buyPro(() => updateSettings({ pro: true }).then(() => undefined));
    setBusy(false);
    if (r === 'bought') close();
    else if (r === 'failed') setMsg("Couldn't finish the purchase. You haven't been charged twice. Try again.");
    else if (r === 'unavailable') setMsg("Can't reach the App Store right now. Try again soon.");
  };

  const restore = async () => {
    setBusy(true);
    setMsg('');
    const owned = await restorePro();
    setBusy(false);
    if (owned) {
      await updateSettings({ pro: true });
      close();
    } else setMsg(owned === null ? "Can't reach the App Store right now." : "This Apple ID hasn't bought Pro yet.");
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
        <Text style={s.price}>{price} once. No subscription.</Text>
      </View>

      {settings.pro ? (
        live ? (
          <Text style={[s.note, { color: colors.text }]}>Pro is unlocked. Thanks for backing Smoro.</Text>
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
          <View style={s.buttons}>
            <Button title={busy ? 'One moment…' : `Unlock for ${price}`} onPress={buy} />
          </View>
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
        </>
      )}
    </Sheet>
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
  price: { fontSize: 16, color: colors.sub, marginTop: 6, fontWeight: '700' },
  buttons: { flexDirection: 'row', marginHorizontal: 16, marginTop: 10, marginBottom: 4 },
  note: { color: colors.amber, fontSize: 15, marginHorizontal: 20, marginTop: 8, lineHeight: 21, fontWeight: '600' },
  teaser: { backgroundColor: colors.card, borderRadius: 28, padding: 22, marginHorizontal: 16, marginBottom: 16, borderWidth: 1.5, borderColor: colors.orange },
  teaserHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  badge: { backgroundColor: colors.orange, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { color: colors.bg, fontWeight: '900', fontSize: 13 },
  teaserTitle: { flex: 1, fontSize: 19, fontWeight: '800', color: colors.text },
  teaserLine: { fontSize: 15, color: colors.sub, lineHeight: 22 },
});
