import { ReactNode, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, AppState as RNAppState, Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Onboarding } from './src/components/Onboarding';
import { Tab, TabBar } from './src/components/TabBar';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { Logo } from './src/components/Logo';
import { MapShell } from './src/components/MapShell';
import { Button } from './src/components/ui';
import { LocationsScreen } from './src/screens/LocationsScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { unlock } from './src/services/profile';
import { ProfileNav } from './src/state/nav';
import { TodayScreen } from './src/screens/TodayScreen';
import { AppProvider, useApp } from './src/state/AppState';
import { useTotals } from './src/state/useTotals';
import { colors } from './src/theme';

/** Each tab fades and lifts in a little when you switch to it. */
function FadeIn({ children }: { children: ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    // Skip the motion when iPhone "Reduce Motion" is on.
    AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (reduce) v.setValue(1);
        else Animated.timing(v, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web' }).start();
      });
  }, [v]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  return <Animated.View style={{ flex: 1, opacity: v, transform: [{ translateY }] }}>{children}</Animated.View>;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <View style={s.outer}>
          <SafeAreaView style={s.phone} edges={['top']}>
            <StatusBar style="light" />
            <Main />
          </SafeAreaView>
        </View>
      </AppProvider>
    </SafeAreaProvider>
  );
}

function Main() {
  const { ready, settings } = useApp();
  const [tab, setTab] = useState<Tab>('today');
  const [profile, setProfile] = useState(false);
  const locked = useLock();
  if (ready && !settings.onboarded) return <Onboarding />;
  if (locked) return <LockScreen onUnlock={locked} />;
  if (profile) {
    return (
      <FadeIn key="profile">
        <ProfileScreen onBack={() => setProfile(false)} />
      </FadeIn>
    );
  }
  return (
    <ProfileNav.Provider value={() => setProfile(true)}>
      <MapShell tab={tab}>
        <FadeIn key={tab}>
          {tab === 'today' && <TodayScreen onOpenWeek={() => setTab('history')} onOpenSettings={() => setProfile(true)} />}
          {tab === 'history' && <HistoryScreen />}
          {tab === 'locations' && <LocationsScreen />}
        </FadeIn>
      </MapShell>
      <TabBar tab={tab} onChange={setTab} />
      <WarmUp />
    </ProfileNav.Provider>
  );
}

/**
 * Face ID lock (Profile > Security). Locks when the app starts and when it goes to the background.
 * Returns an unlock function while locked, or null when open.
 */
function useLock() {
  const { ready, settings } = useApp();
  const [locked, setLocked] = useState(false);
  const started = useRef(false);
  const lockOn = useRef(false);
  lockOn.current = !!settings.lock;
  useEffect(() => {
    if (!ready || started.current) return;
    started.current = true;
    if (settings.lock) setLocked(true);
  }, [ready, settings.lock]);
  useEffect(() => {
    const sub = RNAppState.addEventListener('change', (st) => st === 'background' && lockOn.current && setLocked(true));
    return () => sub.remove();
  }, []);
  if (!locked || !settings.lock) return null;
  return async () => {
    if (await unlock()) setLocked(false);
  };
}

function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  useEffect(() => {
    onUnlock(); // ask straight away
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <View style={s.lock}>
      <Logo size={72} />
      <Text style={s.lockText}>Smoro is locked</Text>
      <Button title="Unlock" onPress={onUnlock} style={{ alignSelf: 'stretch', marginHorizontal: 40 }} />
    </View>
  );
}

/** A moment after start, work out the year totals in the background so Pay and History open instantly. */
function WarmUp() {
  const { ready } = useApp();
  const [go, setGo] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const id = setTimeout(() => setGo(true), 1500);
    return () => clearTimeout(id);
  }, [ready]);
  return go ? <Totals /> : null;
}
function Totals() {
  useTotals();
  return null;
}

const s = StyleSheet.create({
  lock: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 20 },
  lockText: { color: colors.text, fontSize: 20, fontWeight: '800' },
  outer: { flex: 1, backgroundColor: Platform.OS === 'web' ? '#05080B' : colors.bg },
  // On web (the preview), keep it phone-width and centred.
  phone: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? 430 : undefined,
    alignSelf: 'center',
    backgroundColor: colors.bg,
  },
});
