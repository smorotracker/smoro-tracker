import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Logbook, logbook, logbookEnd, logbookHtml, LOGBOOK_WEEKS, LogbookSetup } from '../engine/logbook';
import { addDays, fmtDayShort, fmtTime } from '../engine/time';
import { loadRange } from '../services/days';
import { sharePdf } from '../services/pdf';
import { useApp } from '../state/AppState';
import { colors } from '../theme';
import { Sheet } from './Sheet';
import { Button, Card } from './ui';

// Car logbook (Pro): 12 weeks of work trips from the drives Smoro already tracks.
// The only things typed in are the car, the rego and the real odometer readings.

const km1 = (n: number) => n.toLocaleString('en-AU', { maximumFractionDigits: 0 });
const num = (t: string) => Number(t.replace(/[,\s]/g, ''));

export function LogbookSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { settings, updateSettings, today, version } = useApp();
  const setup = settings.logbook;
  const started = !!setup?.startDay && setup.startOdo !== undefined;
  const [book, setBook] = useState<Logbook | null>(null);
  const [msg, setMsg] = useState('');
  const [endText, setEndText] = useState('');
  const [sure, setSure] = useState(false);

  useEffect(() => {
    if (!visible || !started) return;
    let live = true;
    const end = logbookEnd(setup.startDay!);
    void loadRange(settings, setup.startDay!, today < end ? today : end).then((days) => {
      if (live) setBook(logbook(days, { ...setup, startDay: setup.startDay! }, today));
    });
    return () => {
      live = false;
    };
  }, [visible, started, setup, settings, today, version]);

  const close = () => {
    setMsg('');
    setEndText('');
    setSure(false);
    onClose();
  };

  if (!started) return <SetupSheet visible={visible} onClose={close} />;

  const share = async () => {
    if (!book) return;
    setMsg('Making your logbook…');
    const r = await sharePdf(logbookHtml(book, setup, settings.profileName), 'Car logbook');
    setMsg(r === 'failed' ? "Couldn't make it. Try again." : '');
  };

  return (
    <Sheet visible={visible} title="Car logbook" onClose={close}>
      <Card>
        <Text style={s.label}>{setup.car || 'Your car'}{setup.rego ? ` · ${setup.rego}` : ''}</Text>
        <Text style={s.big}>{book ? (book.complete ? '12 weeks done' : `Week ${Math.min(LOGBOOK_WEEKS, book.weeksDone + 1)} of ${LOGBOOK_WEEKS}`) : '…'}</Text>
        <Text style={s.small}>
          {fmtDayShort(setup.startDay!)} to {fmtDayShort(logbookEnd(setup.startDay!))}
        </Text>
        <View style={s.bar}>
          <View style={[s.fill, { width: `${((book?.weeksDone ?? 0) / LOGBOOK_WEEKS) * 100}%` }]} />
        </View>
        <View style={s.stats}>
          <Stat k="Work km" v={book ? km1(book.workKm) : '…'} />
          <Stat k="Work trips" v={book ? String(book.trips.length) : '…'} />
          <Stat k="Work use" v={book?.workPct !== undefined ? `${book.workPct.toFixed(0)}%` : '—'} />
        </View>
      </Card>

      {book && book.trips.length > 0 && (
        <Card style={{ paddingVertical: 6 }}>
          {book.trips
            .slice(-3)
            .reverse()
            .map((t, i, a) => (
              <View key={`${t.day}-${t.start}`} style={[s.trip, i < a.length - 1 && s.divider]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.tripTitle} numberOfLines={1}>
                    {t.from} to {t.to}
                  </Text>
                  <Text style={s.small}>
                    {fmtDayShort(t.day)} · {fmtTime(t.start)}
                  </Text>
                </View>
                <Text style={s.km}>{t.km.toFixed(1)} km</Text>
              </View>
            ))}
        </Card>
      )}

      <View style={s.buttons}>
        <Button title="Share logbook (PDF)" onPress={share} />
      </View>
      {msg ? <Text style={s.msg}>{msg}</Text> : null}

      <Card>
        <Text style={s.label}>Odometer at the end</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 }}>
          <TextInput
            value={endText}
            onChangeText={setEndText}
            placeholder={setup.endOdo !== undefined ? String(setup.endOdo) : book?.endOdo !== undefined ? `≈ ${Math.round(book.endOdo)}` : 'km'}
            placeholderTextColor={colors.sub}
            keyboardType="number-pad"
            style={[s.input, { flex: 1 }]}
            accessibilityLabel="Odometer at the end"
          />
          <Pressable
            onPress={async () => {
              const n = num(endText);
              if (!(n >= (setup.startOdo ?? 0) && n < 2_000_000)) return setMsg('Type the km on the dash, at least the start reading.');
              await updateSettings({ logbook: { ...setup, endOdo: Math.round(n) } });
              setEndText('');
              setMsg('');
            }}
            accessibilityRole="button"
          >
            <Text style={s.link}>Save</Text>
          </Pressable>
        </View>
        <Text style={[s.small, { marginTop: 6 }]}>Started at {Math.round(setup.startOdo!).toLocaleString('en-AU')} km. Read the dash on the last day and type it here.</Text>
      </Card>

      <Pressable
        onPress={async () => {
          if (!sure) return setSure(true);
          await updateSettings({ logbook: { car: setup.car, rego: setup.rego } });
          setSure(false);
          setBook(null);
        }}
        style={s.again}
        accessibilityRole="button"
      >
        <Text style={s.againText}>{sure ? 'Tap again to start a new logbook' : 'Start a new logbook'}</Text>
      </Pressable>
      <Text style={s.note}>Work trips are drives between jobs, the shed and wholesalers. Home to the first job and back is private. Keep the PDF for 5 years.</Text>
    </Sheet>
  );
}

/** First time: car, rego, odometer now, and when the 12 weeks start. */
function SetupSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { settings, updateSettings, today } = useApp();
  const [car, setCar] = useState(settings.logbook?.car ?? '');
  const [rego, setRego] = useState(settings.logbook?.rego ?? '');
  const [odo, setOdo] = useState('');
  const [back, setBack] = useState(false);
  const [err, setErr] = useState('');
  const start = back ? addDays(today, -(LOGBOOK_WEEKS * 7 - 1)) : today;

  const save = async () => {
    const n = num(odo);
    if (!(n > 0 && n < 2_000_000)) return setErr('Type the km on the dash, like 84520');
    // Started in the past: the dash reading is today's, so take off the km driven since the start.
    let startOdo = n;
    if (back) {
      const days = await loadRange(settings, start, today);
      startOdo = Math.max(0, n - logbook(days, { startDay: start, startOdo: 0 }, today).trackedKm);
    }
    const s: LogbookSetup = { car: car.trim() || undefined, rego: rego.trim().toUpperCase() || undefined, startDay: start, startOdo: Math.round(startOdo) };
    await updateSettings({ logbook: s });
    setErr('');
  };

  return (
    <Sheet visible={visible} title="Car logbook" onClose={onClose}>
      <Text style={s.note}>The ATO logbook method needs 12 weeks of work trips. Smoro fills it in from the drives it already tracks. You only add the car and the odometer.</Text>
      <Card>
        <TextInput value={car} onChangeText={setCar} placeholder="Car (e.g. 2019 Toyota HiLux 2.8)" placeholderTextColor={colors.sub} style={s.input} accessibilityLabel="Car" />
        <View style={s.divider} />
        <TextInput value={rego} onChangeText={setRego} placeholder="Rego" placeholderTextColor={colors.sub} autoCapitalize="characters" style={s.input} accessibilityLabel="Rego" />
        <View style={s.divider} />
        <TextInput value={odo} onChangeText={setOdo} placeholder="Odometer now (km)" placeholderTextColor={colors.sub} keyboardType="number-pad" style={s.input} accessibilityLabel="Odometer now" />
      </Card>
      <View style={s.choice}>
        <Choice on={!back} text="Start today" onPress={() => setBack(false)} />
        <Choice on={back} text="Last 12 weeks" onPress={() => setBack(true)} />
      </View>
      <Text style={s.note}>
        {back
          ? `Uses days Smoro already tracked, from ${fmtDayShort(start)}. Type today's reading: Smoro works back to the start from GPS km.`
          : `Runs ${fmtDayShort(start)} to ${fmtDayShort(logbookEnd(start))}.`}
      </Text>
      <View style={s.buttons}>
        <Button title="Start logbook" onPress={save} />
      </View>
      {err ? <Text style={s.msg}>{err}</Text> : null}
    </Sheet>
  );
}

function Choice({ on, text, onPress }: { on: boolean; text: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.pill, on && s.pillOn]} accessibilityRole="button" accessibilityState={{ selected: on }}>
      <Text style={[s.pillText, on && { color: colors.bg }]}>{text}</Text>
    </Pressable>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.statV}>{v}</Text>
      <Text style={s.small}>{k}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  label: { fontSize: 15, fontWeight: '700', color: colors.sub },
  big: { fontSize: 28, fontWeight: '800', color: colors.text, marginTop: 4 },
  small: { fontSize: 14, color: colors.sub },
  bar: { height: 8, borderRadius: 4, backgroundColor: colors.pill, marginTop: 12, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: colors.orange },
  stats: { flexDirection: 'row', marginTop: 14 },
  statV: { fontSize: 20, fontWeight: '800', color: colors.text },
  trip: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 10 },
  tripTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  km: { fontSize: 16, fontWeight: '800', color: colors.text },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.silver },
  input: { fontSize: 17, color: colors.text, paddingVertical: 10 },
  buttons: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 14 },
  msg: { fontSize: 15, color: colors.amber, marginHorizontal: 32, marginTop: -6, marginBottom: 12, fontWeight: '600' },
  note: { fontSize: 14, color: colors.sub, marginHorizontal: 32, marginTop: -6, marginBottom: 14, lineHeight: 19 },
  link: { color: colors.orange, fontSize: 16, fontWeight: '700', padding: 6 },
  again: { alignSelf: 'center', padding: 8, marginTop: 2 },
  againText: { color: colors.orange, fontSize: 16, fontWeight: '700' },
  choice: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginBottom: 14 },
  pill: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  pillOn: { backgroundColor: colors.orange, borderColor: colors.orange },
  pillText: { fontSize: 15, fontWeight: '700', color: colors.text },
});
