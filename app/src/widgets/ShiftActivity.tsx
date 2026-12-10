// Lock Screen + Dynamic Island while a shift is open: what you're doing right now and for how long.
// "In transit" while driving, or "1st job · 12 Smith St" with a live "time here" timer.
// iPhone only. Built with expo-widgets: the 'widget' code runs in its own small runtime,
// so it may only use its props and Expo UI parts (no hooks, no imports from the app).
import { HStack, Image, Spacer, Text, VStack } from '@expo/ui/swift-ui';
import { font, foregroundStyle, lineLimit, monospacedDigit, padding } from '@expo/ui/swift-ui/modifiers';
import { createLiveActivity, type LiveActivityEnvironment } from 'expo-widgets';

export type ShiftActivityProps = {
  now: string; // "In transit" / "1st job · 12 Smith St" / "Shed"
  nowSinceMs: number; // when this started: the live "time here" timer counts from it
  transit: boolean;
  since: string; // shift start, "5:53 am"
  startMs: number; // shift start, for the whole-shift timer
  finished?: string; // "Off at 2:14 pm · 7h 29m" once the day ends
};

const ShiftActivity = (p: ShiftActivityProps, _env: LiveActivityEnvironment) => {
  'widget';
  const blue = '#7DD3FC';
  const icon = p.finished ? 'checkmark.circle.fill' : p.transit ? 'car.fill' : 'briefcase.fill';
  const here = <Text date={new Date(p.nowSinceMs)} dateStyle="timer" modifiers={[monospacedDigit(), foregroundStyle(blue), font({ size: 15, weight: 'semibold' })]} />;
  const counter = p.finished ? <Text modifiers={[font({ size: 15, weight: 'semibold' })]}>Done</Text> : here;
  const secondary = foregroundStyle({ type: 'hierarchical', style: 'secondary' });
  const shiftLine = p.finished ? (
    <Text modifiers={[font({ size: 14 }), secondary]}>Day done</Text>
  ) : (
    <HStack spacing={4}>
      <Text modifiers={[font({ size: 14 }), secondary]}>{`On since ${p.since} ·`}</Text>
      <Text date={new Date(p.startMs)} dateStyle="timer" modifiers={[font({ size: 14 }), monospacedDigit(), secondary]} />
    </HStack>
  );
  return {
    banner: (
      <HStack spacing={12} modifiers={[padding({ all: 14 })]}>
        <Image systemName={icon} color={blue} />
        <VStack alignment="leading" spacing={2}>
          <Text modifiers={[font({ size: 17, weight: 'bold' }), lineLimit(1)]}>{p.finished ?? p.now}</Text>
          {shiftLine}
        </VStack>
        <Spacer />
        {p.finished ? null : (
          <Text date={new Date(p.nowSinceMs)} dateStyle="timer" modifiers={[monospacedDigit(), foregroundStyle(blue), font({ size: 22, weight: 'bold' })]} />
        )}
      </HStack>
    ),
    compactLeading: <Image systemName={icon} color={blue} />,
    compactTrailing: counter,
    minimal: <Image systemName={icon} color={blue} />,
    expandedLeading: <Image systemName={icon} color={blue} />,
    expandedTrailing: counter,
    expandedBottom: (
      <VStack alignment="leading" spacing={2}>
        <Text modifiers={[font({ size: 16, weight: 'semibold' }), lineLimit(1)]}>{p.finished ?? p.now}</Text>
        {shiftLine}
      </VStack>
    ),
  };
};

export default createLiveActivity('SmoroShift', ShiftActivity);
