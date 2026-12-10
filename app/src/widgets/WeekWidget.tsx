// Home Screen widget: this pay week's hours and today's status. iPhone only (expo-widgets).
import { ProgressView, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font, foregroundStyle, padding, tint } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';

export type WeekWidgetProps = {
  week: string; // "33h 40m"
  of: string; // "of 38h"
  progress: number; // 0..1
  today: string; // "On since 5:53 am" / "Not started" / "Off 2:14 pm"
};

const WeekWidget = (p: WeekWidgetProps) => {
  'widget';
  return (
    <VStack alignment="leading" spacing={4} modifiers={[padding({ all: 2 }), containerBackground('#0E141B', 'widget')]}>
      <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle('#8A97A6')]}>This week</Text>
      <Text modifiers={[font({ size: 28, weight: 'heavy' }), foregroundStyle('#FFFFFF')]}>{p.week}</Text>
      <Text modifiers={[font({ size: 13 }), foregroundStyle('#8A97A6')]}>{p.of}</Text>
      <ProgressView value={p.progress} modifiers={[tint('#7DD3FC')]} />
      <Spacer />
      <Text modifiers={[font({ size: 13, weight: 'semibold' }), foregroundStyle('#7DD3FC')]}>{p.today}</Text>
    </VStack>
  );
};

export default createWidget('SmoroWeek', WeekWidget, { week: '0h 0m', of: 'of 38h', progress: 0, today: 'Not started' });
