import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Tab, TabBar } from './src/components/TabBar';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { SavingsScreen } from './src/screens/SavingsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TodayScreen } from './src/screens/TodayScreen';
import { AppProvider, useApp } from './src/state/AppState';
import { colors } from './src/theme';

export default function App() {
  const [tab, setTab] = useState<Tab>('today');

  return (
    <SafeAreaProvider>
      <AppProvider>
        <View style={s.outer}>
          <SafeAreaView style={s.phone} edges={['top']}>
            <StatusBar style="light" />
            <View style={{ flex: 1 }}>
              {tab === 'today' && <TodayScreen />}
              {tab === 'history' && <HistoryScreen />}
              {tab === 'savings' && <SavingsScreen />}
              {tab === 'settings' && <SettingsScreen />}
            </View>
            <Tabs tab={tab} onChange={setTab} />
          </SafeAreaView>
        </View>
      </AppProvider>
    </SafeAreaProvider>
  );
}

// Red dot on Settings when an auto-saved place needs checking. No notifications.
function Tabs({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const { pendingCount } = useApp();
  return <TabBar tab={tab} onChange={onChange} dot={pendingCount > 0 ? 'settings' : undefined} />;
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
