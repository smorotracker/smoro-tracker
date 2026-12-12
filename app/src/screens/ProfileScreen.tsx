import { TAB_BAR_SPACE } from '../components/TabBar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Feather } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Avatar } from '../components/Avatar';
import { WidgetPreviewSheet } from '../components/WidgetPreview';
import { Logo } from '../components/Logo';
import { Sheet } from '../components/Sheet';
import { Button, Card, SectionTitle } from '../components/ui';
import { DEFAULT_OVERTIME, DEMO_RATE, OvertimeStep, overtimeSteps, overtimeText, rates } from '../engine/rates';
import { AuState, holidayState, STATE_NAMES, STATES } from '../engine/holidays';
import { breaks, BreakSettings, windowText } from '../engine/breaks';
import { DAY_SHORT, dayKey, fmtDayShort, fmtMins, fmtTime, MIN } from '../engine/time';
import { DEFAULT_WORK_WEEK, fmtHours, weekTargetMins, workWeek } from '../engine/workWeek';
import { makeBackup, unpackBackup } from '../services/backup';
import { backupToCloud, CLOUD_WHY, cloudOn, cloudReady, lastCloudBackup, restoreFromCloud } from '../services/icloud';
import { loadRange } from '../services/days';
import { daysCsv } from '../engine/week';
import { fyStart } from '../engine/totals';
import { shareText } from '../services/share';
import { PRO_PRICE_SHORT, ProSheet } from '../components/ProSheet';
import { canLock, pickPhoto, unlock } from '../services/profile';
import { storeAvailable } from '../services/purchases';
import { APP_VERSION, PRIVACY_URL, TERMS_URL } from '../config';
import { useApp } from '../state/AppState';
import { colors } from '../theme';

type TextField = 'profileName' | 'profileTrade' | 'profileAbn' | 'billTo';
const FIELDS: Record<TextField, { label: string; placeholder: string; multiline?: boolean }> = {
  profileName: { label: 'Name', placeholder: 'Your name' },
  profileTrade: { label: 'Job', placeholder: 'e.g. Electrician, plumber, carpenter' },
  profileAbn: { label: 'ABN', placeholder: 'Only if you invoice' },
  billTo: { label: 'Invoices go to', placeholder: 'Business name and address', multiline: true },
};

/** Profile: photo, account info, security, then everything that used to be the Settings tab. */
export function ProfileScreen({ onBack }: { onBack: () => void }) {
  const { settings, updateSettings, lastPing, now, canTrack, photo, setPhoto, reload } = useApp();
  const [field, setField] = useState<TextField | null>(null);
  const [lockMsg, setLockMsg] = useState('');
  const [msg, setMsg] = useState('');
  const [toSettings, setToSettings] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [proOpen, setProOpen] = useState(false);
  const [dataMsg, setDataMsg] = useState('');
  const [rateOpen, setRateOpen] = useState<RateField | null>(null);
  const [stateOpen, setStateOpen] = useState(false);
  const [otOpen, setOtOpen] = useState(false);
  const [breakOpen, setBreakOpen] = useState(false);
  const setBreak = (p: Partial<BreakSettings>) => void updateSettings({ breaks: { ...settings.breaks, ...p } });
  const [weekOpen, setWeekOpen] = useState(false);
  const [widgetsOpen, setWidgetsOpen] = useState(false);
  const [cloudAt, setCloudAt] = useState<number | null>(null);
  const [cloudSure, setCloudSure] = useState(false);
  const [cloudBusy, setCloudBusy] = useState(false);
  useEffect(() => {
    void lastCloudBackup().then(setCloudAt);
  }, []);

  const cloudNow = async () => {
    if (settings.demo) return setDataMsg('Demo data is never backed up. Turn on tracking first.');
    setCloudBusy(true);
    setDataMsg('Backing up to iCloud…');
    const r = await backupToCloud();
    setCloudBusy(false);
    if (r.ok) {
      setCloudAt(r.at);
      setDataMsg(`Backed up to iCloud: ${r.days} day${r.days === 1 ? '' : 's'} of tracking.`);
    } else setDataMsg(CLOUD_WHY[r.why]);
  };

  const cloudRestore = async () => {
    if (!cloudReady()) return setDataMsg(CLOUD_WHY.unavailable);
    if (!cloudSure) {
      setCloudSure(true);
      return setDataMsg('Days in the iCloud backup replace the same days on this phone. Tap Restore again to go ahead.');
    }
    setCloudSure(false);
    setCloudBusy(true);
    setDataMsg('Getting your backup from iCloud…');
    const r = await restoreFromCloud({ onboarded: true, tracking: settings.tracking && !settings.demo });
    setCloudBusy(false);
    if (!r.ok) return setDataMsg(r.message ?? CLOUD_WHY[r.why]);
    await reload();
    setDataMsg(`Restored ${r.days} day${r.days === 1 ? '' : 's'} from iCloud.`);
  };

  const exportCsv = async () => {
    setDataMsg('Getting your days…');
    const today = dayKey(Date.now());
    const csv = daysCsv(await loadRange(settings, fyStart(today), today));
    const r = await shareText(csv, 'Smoro hours');
    setDataMsg(r === 'copied' ? 'Copied. Paste it into Excel or Google Sheets.' : r === 'failed' ? "Couldn't export. Try again." : '');
  };

  const backup = async () => {
    const { text, days } = await makeBackup();
    const r = await shareText(text, 'Smoro backup');
    if (r === 'shared') setDataMsg(`Backup sent: ${days} day${days === 1 ? '' : 's'} of tracking.`);
    else if (r === 'copied') setDataMsg('Backup copied. Paste it into a note or email to yourself.');
    else if (r === 'failed') setDataMsg("Couldn't make the backup. Try again.");
  };
  const sw = { trackColor: { true: colors.orange, false: colors.line }, thumbColor: '#FFFFFF', activeThumbColor: '#FFFFFF' };

  const toggleTracking = async (on: boolean) => {
    setMsg('');
    const res = await updateSettings({ tracking: on });
    if (res === 'no-foreground' || res === 'no-background') setMsg('Location needs "Always". Change it in iPhone Settings › Smoro › Location.');
    if (res === 'no-precise') setMsg('Turn on Precise Location in iPhone Settings › Smoro › Location. Without it Smoro can\'t tell one site from the next.');
    if (res === 'unavailable') setMsg('Tracking only works in the iPhone app.');
    setToSettings(res === 'no-foreground' || res === 'no-background' || res === 'no-precise');
  };

  const toggleLock = async (on: boolean) => {
    setLockMsg('');
    if (!on) return void updateSettings({ lock: false });
    if (!(await canLock())) return setLockMsg(canTrack ? 'Set up Face ID or a passcode in iPhone Settings first.' : 'Face ID lock works in the iPhone app.');
    if (await unlock()) await updateSettings({ lock: true }); // check it works before turning it on
  };
  const changePhoto = async () => {
    const uri = await pickPhoto();
    if (uri) await setPhoto(uri);
  };

  const lastPingText = lastPing ? `${fmtMins((now - lastPing.t) / MIN)} ago` : '—';

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: TAB_BAR_SPACE }}>
      <View style={s.topBar}>
        <Pressable onPress={onBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back" style={s.back}>
          <Feather name="chevron-left" size={28} color={colors.orange} />
          <Text style={s.backText}>Back</Text>
        </Pressable>
        <Text style={s.topTitle}>Profile</Text>
        <View style={{ width: 70 }} />
      </View>

      <View style={s.me}>
        <Pressable onPress={changePhoto} accessibilityRole="button" accessibilityLabel={photo ? 'Change profile photo' : 'Add profile photo'}>
          <Avatar size={104} />
          <View style={s.camera}>
            <Feather name="camera" size={16} color={colors.bg} />
          </View>
        </Pressable>
        <Text style={s.meName}>{settings.profileName || 'Add your name'}</Text>
        <Text style={s.small}>{[settings.profileTrade, settings.pro ? 'Smoro Pro' : 'Free plan'].filter(Boolean).join(' · ')}</Text>
        {photo && (
          <Pressable onPress={() => void setPhoto(null)} hitSlop={8} accessibilityRole="button">
            <Text style={s.removePhoto}>Remove photo</Text>
          </Pressable>
        )}
      </View>

      <SectionTitle>Account info</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {(Object.keys(FIELDS) as TextField[]).map((f, i, all) => (
          <Pressable key={f} onPress={() => setField(f)} accessibilityRole="button" accessibilityLabel={`Edit ${FIELDS[f].label}`}>
            <Row
              label={FIELDS[f].label}
              right={
                <View style={s.valueWrap}>
                  <Text style={s.value} numberOfLines={1}>{settings[f] || 'Add'}</Text>
                  <Feather name="chevron-right" size={18} color={colors.sub} />
                </View>
              }
              last={i === all.length - 1}
            />
          </Pressable>
        ))}
      </Card>
      <Text style={s.note}>Saved on this phone only. Smoro has no sign-in, so there's no password to forget. Name, ABN and "Invoices go to" fill in your PDF timesheets.</Text>

      <SectionTitle>Security</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row label="Lock with Face ID" right={<Switch accessibilityLabel="Lock with Face ID" value={!!settings.lock} onValueChange={toggleLock} {...sw} />} last />
      </Card>
      <Text style={s.note}>{lockMsg || 'Asks for Face ID (or your passcode) each time you open Smoro. Tracking keeps running while locked.'}</Text>

      <SectionTitle>Tracking</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row
          label="Automatic tracking"
          right={<Switch accessibilityLabel="Automatic tracking" value={settings.tracking} onValueChange={toggleTracking} disabled={!canTrack || settings.demo} {...sw} />}
        />
        <Row label="Last ping" value={settings.demo ? 'Demo' : lastPingText} />
        <Row
          label="Demo data"
          right={<Switch accessibilityLabel="Demo data" value={settings.demo} onValueChange={(v) => void updateSettings({ demo: v })} disabled={!canTrack} {...sw} />}
          last
        />
      </Card>
      {!settings.demo && (
        <Text style={s.note}>
          {settings.tracking
            ? 'On: Smoro tracks your day by itself. You can still clock on and off on the Workday screen.'
            : 'Off: no GPS. Clock on and off yourself on the Workday screen.'}
        </Text>
      )}
      {msg ? <Text style={s.msg}>{msg}</Text> : null}
      {toSettings && (
        <Pressable onPress={() => void Linking.openSettings()} hitSlop={10} accessibilityRole="button" style={s.openSettings}>
          <Text style={s.openSettingsText}>Open iPhone Settings</Text>
        </Pressable>
      )}
      {settings.demo && <Text style={s.note}>Demo data is on. Turn it off to track for real.</Text>}

      <SectionTitle>Work week</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Pressable onPress={() => setWeekOpen(true)} accessibilityRole="button" accessibilityLabel="Change your work week">
          <Row label="Work days" right={<Edit text={daysText(workWeek().days)} />} />
          <Row label="Usual hours" right={<Edit text={`${workWeek().hoursPerDay} h a day · ${fmtHours(weekTargetMins())}`} />} />
          <Row label="Pay week" right={<Edit text={`${DAY_SHORT[workWeek().startDay]} – ${DAY_SHORT[(workWeek().startDay + 6) % 7]}`} />} last />
        </Pressable>
      </Card>
      <Text style={s.note}>Sets your weekly target and where each pay week starts. Smoro still tracks any day you work.</Text>

      <SectionTitle>Pay</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {RATE_FIELDS.map((f) => {
          const v = f === 'payRate' ? rates().ordinary : settings[f];
          return (
            <Pressable key={f} onPress={() => setRateOpen(f)} accessibilityRole="button" accessibilityLabel={`Change ${RATE_INFO[f].label}`}>
              <Row
                label={RATE_INFO[f].label}
                right={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={[s.value, v === undefined && { color: colors.sub }]}>{v === undefined ? 'Not set' : `$${v.toFixed(2)}/h`}</Text>
                    <Feather name="edit-2" size={16} color={colors.orange} />
                  </View>
                }
              />
            </Pressable>
          );
        })}
        <Pressable onPress={() => setOtOpen(true)} accessibilityRole="button" accessibilityLabel="Change overtime">
          <Row label="Overtime" right={<Edit text={overtimeText()} />} />
        </Pressable>
        <Pressable onPress={() => setWeekOpen(true)} accessibilityRole="button" accessibilityLabel="Change when overtime starts">
          <Row label="Overtime after" right={<Edit text={`${workWeek().hoursPerDay} h a day`} />} last />
        </Pressable>
      </Card>
      <Text style={s.note}>
        {settings.demo && settings.payRate === undefined ? `Demo uses a sample rate of $${DEMO_RATE}/h. ` : ''}
        Use the rates on your payslip or award. A day with no rate set is paid like a weekday. Weekend and holiday rates cover the whole day, so no overtime is added.
      </Text>

      <SectionTitle>Breaks</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Pressable onPress={() => setBreakOpen(true)} accessibilityRole="button" accessibilityLabel="Change break length and time">
          <Row label="Break length" right={<Edit text={`${breaks().mins} min`} />} />
          <Row label="Usual time" right={<Edit text={windowText()} />} />
        </Pressable>
        <Row label="Paid break" right={<Switch accessibilityLabel="Paid break" value={breaks().paid} onValueChange={(v) => setBreak({ paid: v })} {...sw} />} last />
      </Card>
      <Text style={s.note}>{breaks().paid ? 'Paid breaks are shown on your day but never taken off your hours.' : 'Unpaid: break time comes off your hours.'}</Text>
      <Card style={{ paddingVertical: 4 }}>
        <Row label="Take it off long days" right={<Switch accessibilityLabel="Take a break off long days" value={breaks().autoDeduct} onValueChange={(v) => setBreak({ autoDeduct: v })} {...sw} />} />
        <Row label="Spot breaks from stops" right={<Switch accessibilityLabel="Spot breaks from stops" value={breaks().detect} onValueChange={(v) => setBreak({ detect: v })} {...sw} />} />
        <Row label="Start break button and Siri" right={<Switch accessibilityLabel="Start break button and Siri" value={breaks().quick} onValueChange={(v) => setBreak({ quick: v })} {...sw} />} />
        <Row label="Check my breaks" right={<Switch accessibilityLabel="Check my breaks" value={breaks().check} onValueChange={(v) => setBreak({ check: v })} {...sw} />} last />
      </Card>
      <Text style={s.note}>
        Take it off long days: no break seen on a day of 5 hours or more, your usual length comes off. Off? Add breaks yourself in Fix times. Spot breaks: a 20 to 45 minute stop away from your jobs counts as a break in your usual time, and Smoro asks at other times. Start break: a button on Workday, or say "Start break with Smoro". Check my breaks: the weekly Hours check points out no break, two breaks, or one over 45 minutes.
      </Text>

      <SectionTitle>Public holidays</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row label="Show public holidays" right={<Switch accessibilityLabel="Show public holidays" value={settings.holidays} onValueChange={(v) => void updateSettings({ holidays: v })} {...sw} />} />
        <Pressable onPress={() => setStateOpen(true)} accessibilityRole="button" accessibilityLabel="Change your state">
          <Row label="State" right={<Edit text={STATE_NAMES[holidayState()]} />} last />
        </Pressable>
      </Card>
      <Text style={s.note}>State-wide days only. Local show days aren't included: mark those as a day off or fix the times yourself.</Text>

      <SectionTitle>Reminders</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row
          label="On and off alerts"
          right={<Switch accessibilityLabel="On and off alerts" value={settings.shiftAlerts} onValueChange={(v) => void updateSettings({ shiftAlerts: v })} {...sw} />}
        />
        <Row
          label={`Week check (${DAY_SHORT[(workWeek().startDay + 6) % 7]} 5 pm)`}
          right={<Switch accessibilityLabel="Week check reminder" value={settings.weekReminder} onValueChange={(v) => void updateSettings({ weekReminder: v })} {...sw} />}
          last
        />
      </Card>
      <Text style={s.note}>On and off alerts tell you Smoro saw you start and finish. Week check is a nudge on the last day of the pay week.</Text>

      <SectionTitle>Widgets</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Pressable onPress={() => setWidgetsOpen(true)} accessibilityRole="button">
          <Row label="Lock Screen and Home Screen" right={<Feather name="chevron-right" size={18} color={colors.sub} />} last />
        </Pressable>
      </Card>

      <SectionTitle>Siri and Action Button</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row label="Clock on" value={'"Clock on with Smoro"'} />
        <Row label="Clock off" value={'"Clock off with Smoro"'} />
        <Row label="Breaks" value={'"Start break with Smoro"'} last />
      </Card>
      <Text style={s.note}>Say it to Siri, or add it in the Shortcuts app. For the Action Button: iPhone Settings › Action Button › Shortcut › Smoro.</Text>

      <SectionTitle>Smoro Pro</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Pressable onPress={() => setProOpen(true)} accessibilityRole="button">
          <Row label={settings.pro ? 'Pro is on' : 'Get Pro'} value={settings.pro ? (storeAvailable() ? 'Active' : 'Preview') : PRO_PRICE_SHORT} last />
        </Pressable>
      </Card>

      <SectionTitle>Your data</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <Row
          label="iCloud backup"
          right={<Switch accessibilityLabel="iCloud backup" value={settings.icloudBackup !== false} onValueChange={(v) => void updateSettings({ icloudBackup: v }).then(() => (v && !settings.demo ? cloudNow() : undefined))} {...sw} />}
        />
        <Pressable onPress={cloudNow} disabled={cloudBusy} accessibilityRole="button" accessibilityLabel="Back up to iCloud now">
          <Row
            label="Back up now"
            right={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={[s.value, { color: colors.sub }]}>{cloudAt ? `${fmtDayShort(dayKey(cloudAt))}, ${fmtTime(cloudAt)}` : settings.demo ? 'Demo' : cloudOn(settings) ? 'Not yet' : 'Off'}</Text>
                <Feather name="upload-cloud" size={20} color={colors.orange} />
              </View>
            }
          />
        </Pressable>
        <Pressable onPress={cloudRestore} disabled={cloudBusy} accessibilityRole="button" accessibilityLabel="Restore from iCloud">
          <Row label={cloudSure ? 'Tap to restore from iCloud' : 'Restore from iCloud'} right={<Feather name="download-cloud" size={20} color={colors.orange} />} />
        </Pressable>
        <Pressable onPress={backup} accessibilityRole="button">
          <Row label="Send a backup file" right={<Feather name="share" size={20} color={colors.orange} />} />
        </Pressable>
        <Pressable onPress={() => setRestoreOpen(true)} accessibilityRole="button">
          <Row label="Restore a backup file" right={<Feather name="download" size={20} color={colors.orange} />} />
        </Pressable>
        <Pressable onPress={exportCsv} accessibilityRole="button">
          <Row label="Hours for a spreadsheet" right={<Feather name="grid" size={20} color={colors.orange} />} last />
        </Pressable>
      </Card>
      <Text style={s.note}>{dataMsg || settings.icloudBackup !== false ? 'Backs up to your own iCloud once a day. Smoro never sees it. A new phone can restore it on the welcome screen.' : 'Your hours stay on this phone. Turn on iCloud backup, or send a backup to yourself now and then.'}</Text>

      <Pressable onPress={() => void updateSettings({ onboarded: false })} style={s.again} accessibilityRole="button">
        <Text style={s.againText}>Show welcome screens</Text>
      </Pressable>
      <View style={s.brand}>
        <Logo size={28} />
        <Text style={s.foot}>Smoro · Version {APP_VERSION}</Text>
      </View>
      <View style={s.legal}>
        {PRIVACY_URL ? (
          <Pressable onPress={() => void Linking.openURL(PRIVACY_URL)} accessibilityRole="link" hitSlop={8}>
            <Text style={s.legalLink}>Privacy Policy</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={() => void Linking.openURL(TERMS_URL)} accessibilityRole="link" hitSlop={8}>
          <Text style={s.legalLink}>Terms of Use</Text>
        </Pressable>
      </View>
      <TextSheet field={field} onClose={() => setField(null)} />
      <RestoreSheet visible={restoreOpen} onClose={() => setRestoreOpen(false)} />
      <ProSheet visible={proOpen} onClose={() => setProOpen(false)} />
      <RateSheet field={rateOpen} onClose={() => setRateOpen(null)} />
      <StateSheet visible={stateOpen} onClose={() => setStateOpen(false)} />
      <OvertimeSheet visible={otOpen} onClose={() => setOtOpen(false)} />
      <BreakSheet visible={breakOpen} onClose={() => setBreakOpen(false)} />
      <WorkWeekSheet visible={weekOpen} onClose={() => setWeekOpen(false)} />
      <WidgetPreviewSheet visible={widgetsOpen} onClose={() => setWidgetsOpen(false)} />
    </ScrollView>
  );
}

function RestoreSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { reload } = useApp();
  const [text, setText] = useState('');
  const [sure, setSure] = useState(false);
  const [err, setErr] = useState('');

  const close = () => {
    setText('');
    setSure(false);
    setErr('');
    onClose();
  };

  const restore = async () => {
    const r = unpackBackup(text.trim());
    if ('error' in r) return setErr(r.error);
    if (!sure) return setSure(true);
    try {
      await AsyncStorage.multiSet(r.pairs);
    } catch {
      return setErr("Couldn't save it. Nothing was changed.");
    }
    await reload();
    close();
  };

  return (
    <Sheet visible={visible} title="Restore a backup" onClose={close}>
      <Text style={[s.note, { marginTop: 0 }]}>Paste the backup text you sent yourself.</Text>
      <Card>
        <TextInput
          value={text}
          onChangeText={(v) => {
            setText(v);
            setSure(false);
            setErr('');
          }}
          placeholder='{"app":"smoro", ...}'
          placeholderTextColor={colors.sub}
          style={[s.input, { minHeight: 120, textAlignVertical: 'top' }]}
          multiline
          autoCorrect={false}
          autoCapitalize="none"
        />
      </Card>
      {sure && <Text style={s.msg}>Days in the backup replace the same days on this phone. Tap again to go ahead.</Text>}
      <View style={s.buttons}>
        <Button title={sure ? 'Yes, restore' : 'Restore'} onPress={restore} />
      </View>
      {err ? <Text style={s.msg}>{err}</Text> : null}
    </Sheet>
  );
}

type RateField = 'payRate' | 'satRate' | 'sunRate' | 'holidayRate';
const RATE_FIELDS: RateField[] = ['payRate', 'satRate', 'sunRate', 'holidayRate'];
const RATE_INFO: Record<RateField, { label: string; title: string; note: string }> = {
  payRate: { label: 'Your rate', title: 'Your pay rate', note: "Your ordinary hourly rate before tax. It's on your payslip or your award." },
  satRate: { label: 'Saturday rate', title: 'Saturday rate', note: 'What you get an hour for Saturday work, before tax. Check your payslip or award.' },
  sunRate: { label: 'Sunday rate', title: 'Sunday rate', note: 'What you get an hour for Sunday work, before tax. Check your payslip or award.' },
  holidayRate: { label: 'Public holiday rate', title: 'Public holiday rate', note: 'What you get an hour for working a public holiday, before tax. Check your payslip or award.' },
};

/** Set one of your own hourly rates (before tax). Overtime is a step up from the ordinary rate. */
function RateSheet({ field, onClose }: { field: RateField | null; onClose: () => void }) {
  const { settings, updateSettings } = useApp();
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const close = () => {
    setText('');
    setErr('');
    onClose();
  };
  const info = field ? RATE_INFO[field] : RATE_INFO.payRate;
  const current = field === 'payRate' ? rates().ordinary : field ? settings[field] : undefined;
  return (
    <Sheet visible={!!field} title={info.title} onClose={close}>
      <Text style={[s.note, { marginHorizontal: 20 }]}>{info.note}</Text>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={s.label}>$</Text>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder={current !== undefined ? current.toFixed(2) : '0.00'}
            placeholderTextColor={colors.sub}
            keyboardType="decimal-pad"
            style={[s.input, { flex: 1, minWidth: 0 }]}
            autoFocus
            accessibilityLabel={info.title}
          />
          <Text style={s.value}>an hour</Text>
        </View>
      </Card>
      <View style={s.buttons}>
        <Button
          title="Save"
          onPress={async () => {
            if (!field) return;
            const n = Number(text.replace(/[$,\s]/g, ''));
            if (!(n > 0 && n < 1000)) return setErr('Type your rate, like 24.50');
            await updateSettings({ [field]: Math.round(n * 100) / 100 });
            close();
          }}
        />
      </View>
      {field && settings[field] !== undefined && (
        <Pressable
          onPress={async () => {
            await updateSettings({ [field]: undefined });
            close();
          }}
          style={s.again}
          accessibilityRole="button"
        >
          <Text style={s.againText}>{field === 'payRate' ? 'Clear my rate' : 'Clear: pay this day like a weekday'}</Text>
        </Pressable>
      )}
      {err ? <Text style={s.msg}>{err}</Text> : null}
    </Sheet>
  );
}

const OT_PRESETS: { label: string; steps: OvertimeStep[] }[] = [
  { label: '1.5× for 2 h, then 2×', steps: [{ mins: 120, x: 1.5 }, { x: 2 }] },
  { label: '1.5× for 3 h, then 2×', steps: [{ mins: 180, x: 1.5 }, { x: 2 }] },
  { label: '1.5× for all overtime', steps: [{ x: 1.5 }] },
  { label: '2× for all overtime', steps: [{ x: 2 }] },
  { label: 'No overtime rate (1×)', steps: [{ x: 1 }] },
];
const sameSteps = (a: OvertimeStep[], b: OvertimeStep[]) => JSON.stringify(a) === JSON.stringify(b);

/** How overtime is paid. Most awards: time and a half for the first 2 or 3 hours, then double. */
function OvertimeSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { updateSettings } = useApp();
  const [first, setFirst] = useState('');
  const [x1, setX1] = useState('');
  const [x2, setX2] = useState('');
  const [err, setErr] = useState('');
  const pick = async (steps: OvertimeStep[]) => {
    await updateSettings({ overtime: sameSteps(steps, DEFAULT_OVERTIME) ? undefined : steps });
    onClose();
  };
  const custom = async () => {
    const h = Number(first.replace(',', '.'));
    const a = Number(x1.replace(',', '.'));
    const b = Number(x2.replace(',', '.'));
    if (!(h > 0 && h <= 12 && a >= 1 && a <= 5 && b >= 1 && b <= 5)) return setErr('Fill in all three, like 2 h at 1.5× then 2×');
    setErr('');
    await pick([{ mins: Math.round(h * 60), x: a }, { x: b }]);
  };
  const r = rates().ordinary;
  return (
    <Sheet visible={visible} title="Overtime" onClose={onClose}>
      <Text style={[s.note, { marginTop: 0 }]}>Overtime starts after your usual {workWeek().hoursPerDay} h a day. Check your award or contract for the steps.</Text>
      <Card style={{ paddingVertical: 4 }}>
        {OT_PRESETS.map((p, i) => (
          <Pressable key={p.label} onPress={() => void pick(p.steps)} accessibilityRole="radio" accessibilityState={{ selected: sameSteps(p.steps, overtimeSteps()) }}>
            <Row
              label={p.label}
              right={sameSteps(p.steps, overtimeSteps()) ? <Feather name="check" size={18} color={colors.orange} /> : undefined}
              last={i === OT_PRESETS.length - 1}
            />
          </Pressable>
        ))}
      </Card>
      <SectionTitle>Your own steps: first hours, then the rest</SectionTitle>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <TextInput value={first} onChangeText={setFirst} placeholder="2" placeholderTextColor={colors.sub} keyboardType="decimal-pad" style={[s.input, s.stepInput]} accessibilityLabel="First hours" />
        <Text style={s.value}>h at</Text>
        <TextInput value={x1} onChangeText={setX1} placeholder="1.5" placeholderTextColor={colors.sub} keyboardType="decimal-pad" style={[s.input, s.stepInput]} accessibilityLabel="First rate times" />
        <Text style={s.value}>× then</Text>
        <TextInput value={x2} onChangeText={setX2} placeholder="2" placeholderTextColor={colors.sub} keyboardType="decimal-pad" style={[s.input, s.stepInput]} accessibilityLabel="Then rate times" />
        <Text style={s.value}>×</Text>
      </Card>
      <View style={s.buttons}>
        <Button title="Save my steps" kind="secondary" onPress={custom} />
      </View>
      {err ? <Text style={s.msg}>{err}</Text> : null}
      {r !== undefined && <Text style={s.note}>At your rate: {overtimeSteps().map((st) => `$${(r * st.x).toFixed(2)}/h`).join(', then ')}.</Text>}
    </Sheet>
  );
}

const BREAK_LENGTHS = [15, 20, 30, 45, 60];
const BREAK_FROMS = [10 * 60, 11 * 60, 11 * 60 + 30, 12 * 60, 12 * 60 + 30];
const BREAK_TOS = [12 * 60 + 30, 13 * 60, 13 * 60 + 30, 14 * 60, 15 * 60];

/** Break length and the usual time you take it. */
function BreakSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { settings, updateSettings } = useApp();
  const b = breaks();
  const save = (p: Partial<BreakSettings>) => void updateSettings({ breaks: { ...settings.breaks, ...p } });
  const chip = (on: boolean) => [s.chip, on && s.chipOn];
  const chipText = (on: boolean) => [s.chipText, on && { color: colors.bg }];
  const at = (m: number) => windowText(m, m).split(' – ')[0];
  return (
    <Sheet visible={visible} title="Breaks" onClose={onClose}>
      <SectionTitle>Break length</SectionTitle>
      <View style={s.chips}>
        {BREAK_LENGTHS.map((m) => (
          <Pressable key={m} onPress={() => save({ mins: m })} style={chip(b.mins === m)} accessibilityRole="radio" accessibilityState={{ selected: b.mins === m }}>
            <Text style={chipText(b.mins === m)}>{m} min</Text>
          </Pressable>
        ))}
      </View>
      <SectionTitle>Usual time: from</SectionTitle>
      <View style={s.chips}>
        {BREAK_FROMS.map((m) => (
          <Pressable key={m} onPress={() => save({ from: m, to: Math.max(b.to, m + 60) })} style={chip(b.from === m)} accessibilityRole="radio" accessibilityState={{ selected: b.from === m }} accessibilityLabel={`From ${at(m)}`}>
            <Text style={chipText(b.from === m)}>{at(m)}</Text>
          </Pressable>
        ))}
      </View>
      <SectionTitle>Until</SectionTitle>
      <View style={s.chips}>
        {BREAK_TOS.map((m) => (
          <Pressable key={m} onPress={() => save({ to: m, from: Math.min(b.from, m - 60) })} style={chip(b.to === m)} accessibilityRole="radio" accessibilityState={{ selected: b.to === m }} accessibilityLabel={`Until ${at(m)}`}>
            <Text style={chipText(b.to === m)}>{at(m)}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.note}>A short stop away from your jobs in this time counts as your break. Outside it, Smoro asks first.</Text>
      {settings.breaks && (
        <Pressable onPress={() => void updateSettings({ breaks: undefined })} style={s.again} accessibilityRole="button">
          <Text style={s.againText}>Reset breaks (30 min unpaid, 11:30 am – 1:30 pm)</Text>
        </Pressable>
      )}
    </Sheet>
  );
}

/** Pick the state whose public holidays Smoro shows and pays. */
function StateSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { updateSettings } = useApp();
  const pick = async (st: AuState) => {
    await updateSettings({ holidayState: st });
    onClose();
  };
  return (
    <Sheet visible={visible} title="Your state" onClose={onClose}>
      <Card style={{ paddingVertical: 4 }}>
        {STATES.map((st, i) => (
          <Pressable key={st} onPress={() => void pick(st)} accessibilityRole="button" accessibilityState={{ selected: holidayState() === st }}>
            <Row
              label={STATE_NAMES[st]}
              right={holidayState() === st ? <Feather name="check" size={18} color={colors.orange} /> : undefined}
              last={i === STATES.length - 1}
            />
          </Pressable>
        ))}
      </Card>
    </Sheet>
  );
}

/** Edit one Account info field. */
function TextSheet({ field, onClose }: { field: TextField | null; onClose: () => void }) {
  const { settings, updateSettings } = useApp();
  const [text, setText] = useState('');
  const [openFor, setOpenFor] = useState<TextField | null>(null);
  if (field && openFor !== field) {
    setOpenFor(field);
    setText(settings[field] ?? '');
  }
  const close = () => {
    setOpenFor(null);
    onClose();
  };
  const f = field ? FIELDS[field] : null;
  return (
    <Sheet visible={!!field} title={f?.label ?? ''} onClose={close}>
      <Card>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder={f?.placeholder}
          placeholderTextColor={colors.sub}
          style={[s.input, f?.multiline && { minHeight: 60, textAlignVertical: 'top' }]}
          multiline={f?.multiline}
          autoCapitalize={field === 'profileAbn' ? 'none' : 'words'}
          keyboardType={field === 'profileAbn' ? 'number-pad' : 'default'}
          autoFocus
          accessibilityLabel={f?.label}
        />
      </Card>
      <View style={s.buttons}>
        <Button
          title="Save"
          onPress={async () => {
            if (!field) return;
            await updateSettings({ [field]: text.trim() || undefined });
            close();
          }}
        />
      </View>
    </Sheet>
  );
}

const ORDER = [1, 2, 3, 4, 5, 6, 0]; // Mon first

/** "Mon – Fri", "Mon – Thu", "Mon, Wed, Fri". */
export function daysText(days: number[]) {
  const on = ORDER.filter((d) => days.includes(d));
  if (!on.length) return 'None';
  const idx = on.map((d) => ORDER.indexOf(d));
  const run = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  if (run && on.length > 2) return `${DAY_SHORT[on[0]]} – ${DAY_SHORT[on[on.length - 1]]}`;
  return on.map((d) => DAY_SHORT[d]).join(', ');
}

function Edit({ text }: { text: string }) {
  return (
    <View style={s.valueWrap}>
      <Text style={s.value} numberOfLines={1}>{text}</Text>
      <Feather name="chevron-right" size={18} color={colors.sub} />
    </View>
  );
}

/** Work days, usual hours a day, and the first day of the pay week. */
function WorkWeekSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { updateSettings } = useApp();
  const [days, setDays] = useState<number[]>([]);
  const [hours, setHours] = useState('');
  const [start, setStart] = useState(4);
  const [opened, setOpened] = useState(false);
  const [err, setErr] = useState('');
  if (visible && !opened) {
    const w = workWeek();
    setOpened(true);
    setDays(w.days);
    setHours(String(w.hoursPerDay));
    setStart(w.startDay);
    setErr('');
  }
  const close = () => {
    setOpened(false);
    onClose();
  };
  const h = Number(hours.replace(',', '.'));
  const valid = h > 0 && h <= 16;
  const total = valid ? Math.round(days.length * h * 10) / 10 : null;
  const chip = (on: boolean) => [s.chip, on && s.chipOn];
  const chipText = (on: boolean) => [s.chipText, on && { color: colors.bg }];

  return (
    <Sheet visible={visible} title="Work week" onClose={close}>
      <SectionTitle>Days you work</SectionTitle>
      <View style={s.chips}>
        {ORDER.map((d) => {
          const on = days.includes(d);
          return (
            <Pressable
              key={d}
              onPress={() => setDays(on ? days.filter((x) => x !== d) : [...days, d])}
              style={[...chip(on), s.dayChip]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={DAY_SHORT[d]}
            >
              <Text style={chipText(on)}>{DAY_SHORT[d]}</Text>
            </Pressable>
          );
        })}
      </View>
      <SectionTitle>Usual hours a day</SectionTitle>
      <View style={s.chips}>
        {['7.6', '8', '9', '10'].map((v) => (
          <Pressable key={v} onPress={() => setHours(v)} style={chip(hours === v)} accessibilityRole="radio" accessibilityState={{ selected: hours === v }}>
            <Text style={chipText(hours === v)}>{v} h</Text>
          </Pressable>
        ))}
        <TextInput
          value={['7.6', '8', '9', '10'].includes(hours) ? '' : hours}
          onChangeText={setHours}
          placeholder="Other"
          placeholderTextColor={colors.sub}
          keyboardType="decimal-pad"
          style={[s.chip, s.chipInput]}
          accessibilityLabel="Other hours a day"
        />
      </View>
      <Text style={s.note}>{total !== null ? `${total} h a week. Overtime starts after ${h} h in a day.` : 'Type hours, like 7.5'}</Text>
      <SectionTitle>Pay week starts on</SectionTitle>
      <View style={s.chips}>
        {ORDER.map((d) => (
          <Pressable key={d} onPress={() => setStart(d)} style={[...chip(start === d), s.dayChip]} accessibilityRole="radio" accessibilityState={{ selected: start === d }} accessibilityLabel={`Pay week starts ${DAY_SHORT[d]}`}>
            <Text style={chipText(start === d)}>{DAY_SHORT[d]}</Text>
          </Pressable>
        ))}
      </View>
      <View style={s.buttons}>
        <Button
          title="Save"
          onPress={async () => {
            if (!days.length) return setErr('Pick at least one day');
            if (!valid) return setErr('Type your usual hours, like 7.6');
            await updateSettings({ workWeek: { days, hoursPerDay: h, startDay: start } });
            close();
          }}
        />
      </View>
      {err ? <Text style={s.msg}>{err}</Text> : null}
      <Pressable
        onPress={async () => {
          await updateSettings({ workWeek: undefined });
          close();
        }}
        style={s.again}
        accessibilityRole="button"
      >
        <Text style={s.againText}>Reset (Mon – Fri, {DEFAULT_WORK_WEEK.hoursPerDay} h, Thu – Wed)</Text>
      </Pressable>
    </Sheet>
  );
}

function Row({ label, value, right, last }: { label: string; value?: string; right?: React.ReactNode; last?: boolean }) {
  return (
    <View style={[s.row, !last && s.divider]}>
      <Text style={s.label}>{label}</Text>
      {right ?? <Text style={s.value}>{value}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 },
  h1: { fontSize: 34, fontWeight: '800', color: colors.text },
  brand: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 16 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 8, paddingTop: 8, paddingBottom: 4 },
  back: { flexDirection: 'row', alignItems: 'center', width: 70 },
  backText: { color: colors.orange, fontSize: 17, fontWeight: '600' },
  topTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  me: { alignItems: 'center', gap: 6, paddingTop: 12, paddingBottom: 18 },
  camera: { position: 'absolute', right: 2, bottom: 2, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.bg },
  meName: { fontSize: 24, fontWeight: '800', color: colors.text, marginTop: 8 },
  removePhoto: { color: colors.sub, fontSize: 14, fontWeight: '600', marginTop: 4 },
  valueWrap: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, maxWidth: '60%' },
  small: { fontSize: 14, color: colors.sub },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 50 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.silver },
  label: { fontSize: 17, color: colors.text, fontWeight: '600' },
  value: { fontSize: 17, color: colors.sub },
  remove: { fontSize: 16, color: colors.sub, fontWeight: '700' },
  msg: { fontSize: 15, color: colors.amber, marginHorizontal: 32, marginTop: -6, marginBottom: 12, fontWeight: '600' },
  openSettings: { marginHorizontal: 32, marginTop: -4, marginBottom: 16 },
  openSettingsText: { color: colors.orange, fontSize: 16, fontWeight: '700' },
  note: { fontSize: 14, color: colors.sub, marginHorizontal: 32, marginTop: -6, marginBottom: 18, lineHeight: 19 },
  again: { alignSelf: 'center', padding: 8, marginTop: 8 },
  againText: { color: colors.orange, fontSize: 16, fontWeight: '700' },
  foot: { fontSize: 13, color: colors.sub, textAlign: 'center' },
  legal: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 8 },
  legalLink: { fontSize: 13, color: colors.sub, textDecorationLine: 'underline', paddingVertical: 6 },
  buttons: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 14 },
  chips: { flexDirection: 'row', gap: 8, marginHorizontal: 16, marginBottom: 14, flexWrap: 'wrap' },
  chip: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.line },
  chipOn: { backgroundColor: colors.orange, borderColor: colors.orange },
  chipText: { fontSize: 16, fontWeight: '700', color: colors.text },
  input: { fontSize: 17, color: colors.text, paddingVertical: 4 },
  stepInput: { width: 46, textAlign: 'center', borderBottomWidth: 1, borderBottomColor: colors.line },
  dayChip: { paddingHorizontal: 0, width: 52, alignItems: 'center' },
  chipInput: { width: 84, fontSize: 16, fontWeight: '700', color: colors.text, textAlign: 'center', paddingVertical: 9 },
});

