import { ReactNode, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Onboarding } from './src/components/Onboarding';
import { Tab, TabBar } from './src/components/TabBar';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { PayScreen } from './src/screens/PayScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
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
  if (ready && !settings.onboarded) return <Onboarding />;
  return (
    <>
      <FadeIn key={tab}>
        {tab === 'today' && <TodayScreen onOpenWeek={() => setTab('history')} onOpenSettings={() => setTab('settings')} />}
        {tab === 'history' && <HistoryScreen />}
        {tab === 'pay' && <PayScreen />}
        {tab === 'settings' && <SettingsScreen />}
      </FadeIn>
      <TabBar tab={tab} onChange={setTab} />
      <WarmUp />
    </>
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
