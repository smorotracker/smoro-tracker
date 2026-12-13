// "New stop": opens after holding on the map (codie, 13 Dec 2026).
// Add it to today as a stop (the day is worked out as if GPS saw you there), or save the spot as a place.
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { dayStart, fmtTime, MIN } from "../engine/time";
import { DayResult, PlaceKind } from "../engine/types";
import { addressFor } from "../services/address";
import { useApp } from "../state/AppState";
import { clock, colors } from "../theme";
import type { LatLon } from "./map/workdayShared";
import { Sheet } from "./Sheet";
import { Button } from "./ui";

const KINDS: { kind: PlaceKind; label: string }[] = [
  { kind: "wholesaler", label: "Supplier" },
  { kind: "shed", label: "Base" },
  { kind: "home", label: "Home" },
];
const round5 = (t: number) => Math.round(t / (5 * MIN)) * 5 * MIN;

export function AddStopSheet({
  r,
  pin,
  onClose,
}: {
  r: DayResult;
  pin: LatLon | null;
  onClose: () => void;
}) {
  const { addStop, addPlaceAt, now } = useApp();
  const [shown, setShown] = useState<LatLon | null>(pin);
  const [address, setAddress] = useState<string | null>(null);
  const [leave, setLeave] = useState(0);
  const [arrive, setArrive] = useState(0);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<PlaceKind>("wholesaler");

  useEffect(() => {
    if (!pin) return;
    setShown(pin);
    const l = Math.max(
      dayStart(r.day) + 6 * 60 * MIN,
      round5(Math.min(now, dayStart(r.day) + 23 * 60 * MIN)),
    );
    setLeave(l);
    setArrive(l - 30 * MIN);
    setName("");
    setAddress(null);
    let live = true;
    void addressFor(pin.lat, pin.lon).then((a) => {
      if (live && a)
        setAddress([a.street, a.suburb].filter(Boolean).join(", "));
    });
    return () => {
      live = false;
    };
    // Only when a new pin drops: the clock ticking must not reset times being edited.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pin]);

  const closed = r.status === "closed";
  const ok = leave > arrive && leave <= Math.max(now, arrive + MIN);
  const steps = (value: number, set: (v: number) => void, label: string) => (
    <View style={s.timeRow}>
      <Text style={s.timeLabel}>{label}</Text>
      <View style={s.steps}>
        {[-15, -5].map((d) => (
          <Pressable
            key={d}
            style={s.step}
            onPress={() => set(value + d * MIN)}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${-d} minutes earlier`}
          >
            <Text style={s.stepText}>{d}</Text>
          </Pressable>
        ))}
        <Text style={s.time}>{clock(fmtTime(value))}</Text>
        {[5, 15].map((d) => (
          <Pressable
            key={d}
            style={s.step}
            onPress={() => set(value + d * MIN)}
            accessibilityRole="button"
            accessibilityLabel={`${label} ${d} minutes later`}
          >
            <Text style={s.stepText}>+{d}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  return (
    <Sheet visible={!!pin} title="New stop" onClose={onClose}>
      {shown && (
        <>
          <Text style={s.address}>{address ?? "Dropped pin"}</Text>

          <View style={s.card}>
            <Text style={s.head}>Add to today</Text>
            {closed ? (
              <Text style={s.note}>
                Today is already closed. Use Fix times to change it.
              </Text>
            ) : (
              <>
                {steps(arrive, setArrive, "Arrived")}
                {steps(leave, setLeave, "Left")}
                {!ok && (
                  <Text style={s.warn}>
                    "Left" must be after "Arrived", and not later than now.
                  </Text>
                )}
                <View style={s.btnRow}>
                  <Button
                    title="Add stop"
                    style={{ opacity: ok ? 1 : 0.5 }}
                    onPress={async () => {
                      if (!ok) return;
                      await addStop(r.day, {
                        lat: shown.lat,
                        lon: shown.lon,
                        arrive,
                        leave,
                      });
                      onClose();
                    }}
                  />
                </View>
                <Text style={s.note}>
                  Smoro works out your day as if it saw you there. Your times
                  win over GPS.
                </Text>
              </>
            )}
          </View>

          <View style={s.card}>
            <Text style={s.head}>Or save this spot</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Name, like Middy's Ashmore"
              placeholderTextColor={colors.sub}
              style={s.input}
              accessibilityLabel="Place name"
            />
            <View style={s.chips}>
              {KINDS.map((k) => (
                <Pressable
                  key={k.kind}
                  style={[s.chip, kind === k.kind && s.chipOn]}
                  onPress={() => setKind(k.kind)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: kind === k.kind }}
                >
                  <Text
                    style={[
                      s.chipText,
                      kind === k.kind && { color: colors.bg },
                    ]}
                  >
                    {k.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={s.btnRow}>
              <Button
                title="Save place"
                kind="secondary"
                style={{ opacity: name.trim() ? 1 : 0.5 }}
                onPress={async () => {
                  if (!name.trim()) return;
                  await addPlaceAt(name.trim(), kind, shown.lat, shown.lon);
                  onClose();
                }}
              />
            </View>
          </View>
        </>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  address: {
    fontSize: 16,
    color: colors.sub,
    marginBottom: 12,
    marginHorizontal: 20,
  },
  btnRow: { flexDirection: "row", marginTop: 4 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    marginHorizontal: 16,
    gap: 10,
  },
  head: { fontSize: 18, fontWeight: "800", color: colors.text },
  timeRow: { gap: 6 },
  timeLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.sub,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  steps: { flexDirection: "row", alignItems: "center", gap: 6 },
  step: {
    minWidth: 44,
    height: 40,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: { fontSize: 15, fontWeight: "700", color: colors.text },
  time: {
    flex: 1,
    textAlign: "center",
    fontSize: 22,
    fontWeight: "800",
    color: colors.text,
  },
  warn: { fontSize: 14, color: colors.amber },
  note: { fontSize: 14, color: colors.sub, lineHeight: 20 },
  input: {
    fontSize: 17,
    color: colors.text,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.line,
  },
  chips: { flexDirection: "row", gap: 8 },
  chip: {
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 19,
    borderWidth: 1.5,
    borderColor: colors.line,
    justifyContent: "center",
  },
  chipOn: { backgroundColor: colors.orange, borderColor: colors.orange },
  chipText: { fontSize: 15, fontWeight: "700", color: colors.text },
});
