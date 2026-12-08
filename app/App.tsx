import { useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Header } from './src/components/Header';
import { Tab, TabBar, TAB_BAR_SPACE } from './src/components/TabBar';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { AppProvider } from './src/state/AppState';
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

export default function App() {
  const [tab, setTab] = useState<Tab>('today');

  return (
    <SafeAreaProvider>
      <AppProvider>
        <View style={s.outer}>
          <SafeAreaView style={s.phone} edges={['top']}>
            <StatusBar style="light" />
            <Header onMenu={() => setTab('settings')} onMore={() => setTab('history')} />
            <View style={{ flex: 1 }}>
              {tab === 'today' && <TodayScreen onOpenWeek={() => setTab('history')} />}
              {tab === 'history' && <HistoryScreen />}
              {tab === 'savings' && <SavingsScreen />}
              {tab === 'settings' && <SettingsScreen />}
            </View>
            <TabBar tab={tab} onChange={setTab} />
          </SafeAreaView>
        </View>
      </AppProvider>
    </SafeAreaProvider>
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
