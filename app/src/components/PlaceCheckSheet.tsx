import { StyleSheet, Text, View } from 'react-native';
import { Place } from '../engine/types';
import { useApp } from '../state/AppState';
import { colors } from '../theme';
import { PlaceMap } from './map/PlaceMap';
import { Sheet } from './Sheet';
import { Button, Card } from './ui';

// Check an auto-saved wholesaler: map, name, address. Keep or Delete.
export function PlaceCheckSheet({ place, onClose }: { place: Place | null; onClose: () => void }) {
  const { keepPlace, removePlace } = useApp();
  return (
    <Sheet visible={!!place} title="New place" onClose={onClose}>
      {place && (
        <>
          <Card>
            <PlaceMap place={place} />
            <Text style={s.name}>{place.name}</Text>
            <Text style={s.kind}>Wholesaler · found automatically</Text>
            {place.detail ? <Text style={s.small}>{place.detail}</Text> : null}
            {place.address ? <Text style={s.small}>{place.address}</Text> : null}
          </Card>
          <View style={s.buttons}>
            <Button
              title="Keep"
              onPress={async () => {
                await keepPlace(place.id);
                onClose();
              }}
            />
            <View style={{ width: 12 }} />
            <Button
              title="Delete"
              kind="secondary"
              onPress={async () => {
                await removePlace(place.id);
                onClose();
              }}
            />
          </View>
          <Text style={s.hint}>Delete: time there stops counting as work.{"\n"}Closed days stay as they are.</Text>
        </>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  name: { fontSize: 24, fontWeight: '800', color: colors.text, marginTop: 14 },
  kind: { fontSize: 15, fontWeight: '600', color: colors.sub, marginTop: 2, marginBottom: 8 },
  small: { fontSize: 13, color: colors.sub, marginTop: 2 },
  buttons: { flexDirection: 'row', marginHorizontal: 16 },
  hint: { fontSize: 14, color: colors.sub, textAlign: 'center', marginTop: 12 },
});
