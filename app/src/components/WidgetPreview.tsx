// Shows what the Lock Screen Live Activity and the Home Screen widget say right now,
// using the same content code as the real ones (liveStatus.ts). Profile > Widgets.
import { Feather } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { payWeekStart } from '../engine/time';
import { summariseWeek } from '../engine/week';
import { liveProps, nowWidgetProps } from '../services/liveStatus';
import { useApp, useDay } from '../state/AppState';
import { useWeek } from '../state/useWeek';
import { colors } from '../theme';
import { Sheet } from './Sheet';
import { SectionTitle } from './ui';

const timer = (fromMs: number, nowMs: number) => {
  const s = Math.max(0, Math.floor((nowMs - fromMs) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};

export function WidgetPreviewSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { today } = useApp();
  const r = useDay(today);
  const days = useWeek(payWeekStart(today));
  const week = useMemo(() => (days ? summariseWeek(days, today) : null), [days, today]);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!visible) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [visible]);

  const live = r ? liveProps(r) : null;
  const w = r ? nowWidgetProps(r, week) : null;
  const icon = (transit: boolean, state?: string): keyof typeof Feather.glyphMap =>
    state === 'off' ? 'check-circle' : state === 'idle' ? 'moon' : transit ? 'truck' : 'briefcase';

  return (
    <Sheet visible={visible} title="Widgets" onClose={onClose}>
      <SectionTitle>Lock Screen (during a shift)</SectionTitle>
      {live ? (
        <View style={s.banner}>
          <Feather name={icon(live.transit, live.finished ? 'off' : 'on')} size={22} color={colors.orange} />
          <View style={{ flex: 1 }}>
            <Text style={s.bTitle} numberOfLines={1}>{live.finished ?? live.now}</Text>
            <Text style={s.bSub} numberOfLines={1}>
              {live.finished ? 'Day done' : `On since ${live.since} · ${timer(live.startMs, now)}`}
            </Text>
          </View>
          {!live.finished && <Text style={s.bTimer}>{timer(live.nowSinceMs, now)}</Text>}
        </View>
      ) : (
        <Text style={s.note}>Shows up once your shift starts.</Text>
      )}

      <SectionTitle>Home Screen</SectionTitle>
      {w && (
        <View style={s.widget}>
          <Feather name={icon(w.transit, w.state)} size={20} color={colors.orange} />
          <Text style={s.wTitle} numberOfLines={1}>{w.title}</Text>
          {w.place ? <Text style={s.wPlace} numberOfLines={2}>{w.place}</Text> : null}
          <View style={{ flex: 1 }} />
          {w.state === 'on' && <Text style={s.wTimer}>{timer(w.sinceMs, now)}</Text>}
          <Text style={s.wLine} numberOfLines={1}>{w.line}</Text>
        </View>
      )}

      <Text style={s.note}>
        {'Big number = time at this stop (or driving). Jobs show their street on iPhone.\n\n'}
        {'To add: hold your Home Screen › Edit › Add Widget › Smoro. The Lock Screen one appears by itself when you open Smoro during a shift.\n\n'}
        {'iPhone limit: the timers tick live, but the Home Screen widget can take a few minutes to show a new stop. The Lock Screen one stays current.'}
      </Text>
    </Sheet>
  );
}

const s = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 16, marginBottom: 18, padding: 14, borderRadius: 22, backgroundColor: '#000' },
  bTitle: { color: '#fff', fontSize: 17, fontWeight: '800' },
  bSub: { color: '#9CA3AF', fontSize: 14, marginTop: 2, fontVariant: ['tabular-nums'] },
  bTimer: { color: colors.orange, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  widget: { width: 164, height: 164, marginHorizontal: 16, marginBottom: 18, padding: 14, borderRadius: 24, backgroundColor: '#0E141B', borderWidth: 1, borderColor: colors.line, gap: 3 },
  wTitle: { color: '#fff', fontSize: 18, fontWeight: '900', marginTop: 4 },
  wPlace: { color: '#8A97A6', fontSize: 13, fontWeight: '600' },
  wTimer: { color: colors.orange, fontSize: 26, fontWeight: '900', fontVariant: ['tabular-nums'] },
  wLine: { color: '#8A97A6', fontSize: 12 },
  note: { fontSize: 14, color: colors.sub, marginHorizontal: 20, marginBottom: 18, lineHeight: 19 },
});
