// Home Screen + Lock Screen widget: what you're doing now ("In transit", "1st job · Nerang")
// with a live timer for how long. iPhone only (expo-widgets).
// iOS limit: the timer ticks by itself, but a NEW state (arriving at the next job) only shows
// when Smoro updates the widget from a location wake-up, and iOS budgets those refreshes.
// The Live Activity (ShiftActivity) is the always-current version while a shift is open.
import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, lineLimit, monospacedDigit, padding } from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';

export type NowWidgetProps = {
  state: 'on' | 'off' | 'idle';
  title: string; // "In transit" / "1st job" / "Not started" / "Day done"
  place: string; // "12 Smith St, Nerang" / "Shed" / ""
  sinceMs: number; // timer start while on
  transit: boolean;
  line: string; // "On since 5:53 am" / "Off 2:14 pm · 7h 29m" / "This week 30h 10m"
};

const NowWidget = (p: NowWidgetProps, env: WidgetEnvironment) => {
  'widget';
  const blue = '#7DD3FC';
  const grey = '#8A97A6';
  const icon = p.state === 'off' ? 'checkmark.circle.fill' : p.state === 'idle' ? 'moon.fill' : p.transit ? 'car.fill' : 'briefcase.fill';
  const timer =
    p.state === 'on' ? <Text date={new Date(p.sinceMs)} dateStyle="timer" modifiers={[monospacedDigit(), font({ size: 26, weight: 'heavy' }), foregroundStyle(blue)]} /> : null;

  if (env.widgetFamily === 'accessoryInline') {
    return <Text>{p.state === 'on' ? `${p.title}${p.place ? ` · ${p.place}` : ''}` : p.title}</Text>;
  }
  if (env.widgetFamily === 'accessoryRectangular') {
    return (
      <VStack alignment="leading" spacing={1}>
        <HStack spacing={4}>
          <Image systemName={icon} />
          <Text modifiers={[font({ size: 15, weight: 'bold' }), lineLimit(1)]}>{p.title}</Text>
        </HStack>
        {p.place ? <Text modifiers={[font({ size: 13 }), lineLimit(1)]}>{p.place}</Text> : null}
        {p.state === 'on' ? <Text date={new Date(p.sinceMs)} dateStyle="timer" modifiers={[monospacedDigit(), font({ size: 15, weight: 'semibold' })]} /> : <Text modifiers={[font({ size: 13 })]}>{p.line}</Text>}
      </VStack>
    );
  }
  return (
    <VStack alignment="leading" spacing={3} modifiers={[padding({ all: 2 }), containerBackground('#0E141B', 'widget')]}>
      <HStack spacing={6}>
        <Image systemName={icon} color={blue} />
        <Spacer />
      </HStack>
      <Text modifiers={[font({ size: 18, weight: 'heavy' }), foregroundStyle('#FFFFFF'), lineLimit(1)]}>{p.title}</Text>
      {p.place ? <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle(grey), lineLimit(2)]}>{p.place}</Text> : null}
      <Spacer />
      {timer}
      <Text modifiers={[font({ size: 12 }), foregroundStyle(grey), lineLimit(1)]}>{p.line}</Text>
    </VStack>
  );
};

export default createWidget('SmoroNow', NowWidget, { state: 'idle', title: 'Not started', place: '', sinceMs: 0, transit: false, line: 'Smoro' });
