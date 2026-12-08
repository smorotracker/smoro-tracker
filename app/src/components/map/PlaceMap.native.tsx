import { View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { Place } from '../../engine/types';
import { colors } from '../../theme';

// Small Apple Map showing where the place was saved, with its 60 m circle.
export function PlaceMap({ place }: { place: Place }) {
  const center = { latitude: place.lat, longitude: place.lon };
  return (
    <View style={{ borderRadius: 14, overflow: 'hidden' }}>
      <MapView
        style={{ height: 180 }}
        mapType="mutedStandard"
        initialRegion={{ ...center, latitudeDelta: 0.004, longitudeDelta: 0.004 }}
        scrollEnabled={false}
        zoomEnabled={false}
        pitchEnabled={false}
        rotateEnabled={false}
        toolbarEnabled={false}
      >
        <Circle center={center} radius={place.radius} strokeColor={colors.orange} fillColor="rgba(255,106,19,0.15)" />
        <Marker coordinate={center} pinColor={colors.orange} />
      </MapView>
    </View>
  );
}
