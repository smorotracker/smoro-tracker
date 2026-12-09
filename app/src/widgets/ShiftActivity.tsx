// Lock Screen + Dynamic Island while a shift is open: "On since 5:53 am" and a live counter.
// iPhone only. Built with expo-widgets: the 'widget' code runs in its own small runtime,
// so it may only use its props and Expo UI parts (no hooks, no imports from the app).
import { HStack, Image, Text, VStack } from '@expo/ui/swift-ui';
import { font, foregroundStyle, monospacedDigit, padding } from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export type ShiftActivityProps = {
  since: string; // "5:53 am"
  startMs: number; // shift start, for the live counter
  site: string; // "On at Shed"
  finished?: string; // "Off at 2:14 pm · 7h 29m" once the day ends
};

const ShiftActivity = (p: ShiftActivityProps, _env: LiveActivityEnvironment) => {
  'widget';
  const blue = '#7DD3FC';
  const counter = p.finished ? (
    <Text modifiers={[font({ size: 15, weight: 'semibold' })]}>Done</Text>
  ) : (
    <Text date={new Date(p.startMs)} dateStyle="timer" modifiers={[monospacedDigit(), foregroundStyle(blue), font({ size: 15, weight: 'semibold' })]} />
  );
  return {
    banner: (
      <HStack spacing={12} modifiers={[padding({ all: 14 })]}>
        <Image systemName="briefcase.fill" color={blue} />
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ size: 17, weight: 'bold' })]}>{p.finished ?? `On since ${p.since}`}</Text>
          <Text modifiers={[font({ size: 14 }), foregroundStyle({ type: 'hierarchical', style: 'secondary' })]}>{p.site}</Text>
        </VStack>
        {p.finished ? null : (
          <Text date={new Date(p.startMs)} dateStyle="timer" modifiers={[monospacedDigit(), foregroundStyle(blue), font({ size: 22, weight: 'bold' })]} />
        )}
      </HStack>
    ),
    compactLeading: <Image systemName="briefcase.fill" color={blue} />,
    compactTrailing: counter,
    minimal: <Image systemName="briefcase.fill" color={blue} />,
    expandedLeading: <Image systemName="briefcase.fill" color={blue} />,
    expandedTrailing: counter,
    expandedBottom: <Text modifiers={[font({ size: 15 })]}>{p.finished ?? `On since ${p.since} · ${p.site}`}</Text>,
  };
};

export default createLiveActivity('SmoroShift', ShiftActivity);
