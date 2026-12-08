// Background tasks must be defined before anything renders.
import '../location/tracking';

import { Tabs } from 'expo-router';
import { ORANGE } from '../ui/format';

export default function Layout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: ORANGE, headerTitleStyle: { fontWeight: '800' } }}>
      <Tabs.Screen name="index" options={{ title: 'Today' }} />
      <Tabs.Screen name="history" options={{ title: 'History' }} />
      <Tabs.Screen name="places" options={{ title: 'Places' }} />
    </Tabs>
  );
}
