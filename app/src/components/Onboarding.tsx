import { Feather } from '@expo/vector-icons';
import { ReactNode, useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { holidayState, STATE_NAMES } from '../engine/holidays';
import { CLOUD_WHY, cloudInfo, restoreFromCloud } from '../services/icloud';
import { useApp } from '../state/AppState';
import { colors } from '../theme';
import { Logo } from './Logo';

// First open: what Smoro does, why it needs location "Always", saving Home, and your pay rate.
// Apple wants the reason shown before the permission prompt, so step 2 explains it first.
// A new phone with a Smoro backup in iCloud gets "Restore from iCloud" on the first screen.

type Step = 'hello' | 'location' | 'home' | 'pay';

export function Onboarding() {
  const { updateSettings, addPlaceHere, canTrack, reload } = useApp();
  const [step, setStep] = useState<Step>('hello');
  const [msg, setMsg] = useState('');
  const [toSettings, setToSettings] = useState(false); // iOS won't ask twice: send them to Settings
  const [busy, setBusy] = useState(false);
  const [inCloud, setInCloud] = useState(false); // a backup is waiting in iCloud
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    void cloudInfo().then((i) => setInCloud(!!i?.exists));
  }, []);

  const restore = async () => {
    setMsg('');
    setBusy(true);
    const r = await restoreFromCloud({ onboarded: false });
    if (r.ok) await reload();
    setBusy(false);
    if (!r.ok) return setMsg(r.message ?? CLOUD_WHY[r.why]);
    setRestored(true);
    setInCloud(false);
    setMsg(`Restored ${r.days} day${r.days === 1 ? '' : 's'} and your places. Now let Smoro track on this phone.`);
    setStep('location');
  };

  const [rate, setRate] = useState('');
  const saveRate = async () => {
    const n = Number(rate.replace(/[$,\s]/g, ''));
    if (!(n > 0 && n < 1000)) return setMsg('Type your rate, like 32.50, or skip for now.');
    setMsg('');
    await updateSettings({ payRate: Math.round(n * 100) / 100, onboarded: true });
  };

  const finish = (patch: { demo?: boolean } = {}) => updateSettings({ ...patch, onboarded: true });

  const allow = async () => {
    setMsg('');
    setToSettings(false);
    if (!canTrack) return setMsg('Tracking only works in the iPhone app. Try the demo for now.');
    setBusy(true);
    const res = await updateSettings({ demo: false, tracking: true });
    setBusy(false);
    if (res === 'ok' && restored) await finish(); // Home came back with the backup
    else if (res === 'ok') setStep('home');
    else if (res === 'no-precise') setMsg("Turn on Precise Location in iPhone Settings › Smoro › Location. Without it Smoro can't tell one site from the next.");
    else setMsg('Smoro needs location set to "Always". You can change it in iPhone Settings › Smoro › Location.');
    if (res !== 'ok') setToSettings(true);
  };

  const saveHome = async () => {
    setMsg('');
    setBusy(true);
    const ok = await addPlaceHere('Home', 'home');
    setBusy(false);
    if (ok) setStep('pay');
    else setMsg("Couldn't get your spot. You can save Home later in Locations.");
  };

  return (
    <ScrollView style={s.wrap} contentContainerStyle={s.inner}>
      <Dots step={step} />
      {step === 'hello' && (
        <>
          <Logo size={84} />
          <Text style={s.h1}>Your work hours, tracked for you</Text>
          <Point icon="map-pin" text="Knows when you get to work and when you leave" />
          <Point icon="coffee" text="Takes lunch off by itself" />
          <Point icon="edit-2" text="Something wrong? Fix any time in one tap" />
          <Point icon="lock" text="Stays on your phone. No account." />
          <Big title="Next" onPress={() => setStep('location')} />
          {inCloud && <Small title={busy ? 'Getting your backup…' : 'New phone? Restore from iCloud'} onPress={restore} />}
          <Small title="Just look around with demo data" onPress={() => finish({ demo: true })} />
        </>
      )}
      {step === 'location' && (
        <>
          <View style={s.icon}>
            <Feather name="navigation" size={40} color={colors.orange} />
          </View>
          <Text style={s.h1}>Allow location "Always"</Text>
          <Text style={s.body}>
            Smoro works out your hours from where you are. "Always" lets it notice you got to work even when the app is closed.
          </Text>
          <Text style={s.body}>Your location is saved on this phone and never sent to Smoro.</Text>
          <Big title={busy ? 'Waiting…' : 'Allow location'} onPress={allow} />
          <Small title="Try with demo data first" onPress={() => finish({ demo: true })} />
        </>
      )}
      {step === 'home' && (
        <>
          <View style={s.icon}>
            <Feather name="home" size={40} color={colors.orange} />
          </View>
          <Text style={s.h1}>Are you at home now?</Text>
          <Text style={s.body}>Smoro uses Home to know when your day starts and ends. Save it now if you're there.</Text>
          <Big title={busy ? 'Saving…' : "Yes, save this spot as Home"} onPress={saveHome} />
          <Small title="Not now. I'll do it later in Locations." onPress={() => setStep('pay')} />
        </>
      )}
      {step === 'pay' && (
        <>
          <View style={s.icon}>
            <Feather name="dollar-sign" size={40} color={colors.orange} />
          </View>
          <Text style={s.h1}>What do you get an hour?</Text>
          <Text style={s.body}>Your rate before tax, from your payslip. Smoro uses it to show what you should be paid. Overtime and weekend rates are in your profile.</Text>
          <View style={s.rateRow}>
            <Text style={s.rateSign}>$</Text>
            <TextInput
              value={rate}
              onChangeText={setRate}
              placeholder="0.00"
              placeholderTextColor={colors.sub}
              keyboardType="decimal-pad"
              style={s.rateInput}
              accessibilityLabel="Hourly rate"
            />
            <Text style={s.body}>an hour</Text>
          </View>
          <Big title="Save and start" onPress={saveRate} />
          <Small title="Skip. I'll add it later." onPress={() => finish()} />
          <Text style={[s.body, { fontSize: 15, marginTop: 18 }]}>Public holidays: {STATE_NAMES[holidayState()]}, from your phone. Change it in your profile.</Text>
        </>
      )}
      {msg ? <Text style={s.msg}>{msg}</Text> : null}
      {toSettings && <Small title="Open iPhone Settings" onPress={() => void Linking.openSettings()} />}
    </ScrollView>
  );
}

function Dots({ step }: { step: Step }) {
  const all: Step[] = ['hello', 'location', 'home', 'pay'];
  return (
    <View style={s.dots}>
      {all.map((k) => (
        <View key={k} style={[s.dot, k === step && s.dotOn]} />
      ))}
    </View>
  );
}

function Point({ icon, text }: { icon: keyof typeof Feather.glyphMap; text: ReactNode }) {
  return (
    <View style={s.point}>
      <View style={s.pointIcon}>
        <Feather name={icon} size={20} color={colors.orange} />
      </View>
      <Text style={s.pointText}>{text}</Text>
    </View>
  );
}

function Big({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [s.big, pressed && { opacity: 0.8 }]} onPress={onPress} accessibilityRole="button">
      <Text style={s.bigText}>{title}</Text>
    </Pressable>
  );
}

function Small({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable style={s.small} onPress={onPress} hitSlop={8} accessibilityRole="button">
      <Text style={s.smallText}>{title}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.bg },
  inner: { padding: 28, paddingTop: 24, alignItems: 'center', flexGrow: 1 },
  dots: { flexDirection: 'row', gap: 8, marginBottom: 36 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.line },
  dotOn: { width: 24, backgroundColor: colors.orange },
  h1: { fontSize: 32, lineHeight: 38, fontWeight: '900', color: colors.text, textAlign: 'center', marginTop: 24, marginBottom: 24, letterSpacing: -0.5 },
  body: { fontSize: 18, lineHeight: 26, color: colors.sub, textAlign: 'center', marginBottom: 14 },
  icon: { width: 88, height: 88, borderRadius: 28, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line },
  point: { flexDirection: 'row', alignItems: 'center', gap: 14, alignSelf: 'stretch', marginBottom: 16 },
  pointIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.pill, alignItems: 'center', justifyContent: 'center' },
  pointText: { flex: 1, fontSize: 18, lineHeight: 24, color: colors.text, fontWeight: '600' },
  big: { alignSelf: 'stretch', height: 58, borderRadius: 20, backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  bigText: { color: colors.bg, fontSize: 19, fontWeight: '800' },
  small: { marginTop: 18, padding: 6 },
  smallText: { color: colors.orange, fontSize: 17, fontWeight: '700' },
  rateRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  rateSign: { fontSize: 30, fontWeight: '800', color: colors.text },
  rateInput: { fontSize: 30, fontWeight: '800', color: colors.text, minWidth: 120, borderBottomWidth: 2, borderBottomColor: colors.orange, paddingVertical: 4, textAlign: 'center' },
  msg: { color: colors.amber, fontSize: 16, textAlign: 'center', marginTop: 18, lineHeight: 22 },
});
