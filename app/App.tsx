import { ReactNode, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Header } from './src/components/Header';
import { Onboarding } from './src/components/Onboarding';
import { QuickSheet } from './src/components/QuickSheet';
import { Tab, TabBar, TAB_BAR_SPACE } from './src/components/TabBar';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { AppProvider, useApp } from './src/state/AppState';
import { colors } from './src/theme';

function SavingsScreen() {
  // Placeholder: what Savings shows in the web app still needs to be copied over.
  return (
    <View style={s.placeholder}>
      <Text style={s.placeholderTitle}>Savings</Text>
      <Text style={s.placeholderSub}>Coming soon</Text>
    </View>
  );
}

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
  const [quick, setQuick] = useState(false);
  if (ready && !settings.onboarded) return <Onboarding />;
  return (
    <>
      <Header onMenu={() => setTab('settings')} onMore={() => setQuick(true)} />
      <FadeIn key={tab}>
        {tab === 'today' && <TodayScreen onOpenWeek={() => setTab('history')} />}
        {tab === 'history' && <HistoryScreen />}
        {tab === 'savings' && <SavingsScreen />}
        {tab === 'settings' && <SettingsScreen />}
      </FadeIn>
      <TabBar tab={tab} onChange={setTab} />
      {quick && <QuickSheet visible onClose={() => setQuick(false)} onHistory={() => setTab('history')} />}
    </>
  );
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
  placeholder: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: TAB_BAR_SPACE },
  placeholderTitle: { fontSize: 28, fontWeight: '800', color: colors.text },
  placeholderSub: { fontSize: 17, color: colors.sub, marginTop: 6 },
});
