import { Feather } from '@expo/vector-icons';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../state/AppState';
import { useOpenProfile } from '../state/nav';
import { colors } from '../theme';

const initials = (name?: string) =>
  (name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');

/** Profile photo, or initials, or a person icon. */
export function Avatar({ size }: { size: number }) {
  const { photo, settings } = useApp();
  const ini = initials(settings.profileName);
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (photo) return <Image source={{ uri: photo }} style={[box, s.ring]} accessibilityIgnoresInvertColors />;
  return (
    <View style={[box, s.ring, s.blank]}>
      {ini ? (
        <Text style={[s.ini, { fontSize: size * 0.38 }]} maxFontSizeMultiplier={1}>{ini}</Text>
      ) : (
        <Feather name="user" size={size * 0.5} color={colors.sub} />
      )}
    </View>
  );
}

/** Top-right button that opens the profile. */
export function ProfileButton() {
  const open = useOpenProfile();
  return (
    <Pressable onPress={open} hitSlop={10} accessibilityRole="button" accessibilityLabel="Profile and settings">
      <Avatar size={40} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  ring: { borderWidth: 1.5, borderColor: colors.line },
  blank: { backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  ini: { color: colors.text, fontWeight: '800' },
});
