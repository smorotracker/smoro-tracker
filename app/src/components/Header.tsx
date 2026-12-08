import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

/** Top bar: menu, avatar, more. The avatar is a placeholder until codie's picture is added. */
export function Header({ onMenu, onMore }: { onMenu?: () => void; onMore?: () => void }) {
  return (
    <View style={s.bar}>
      <Pressable style={s.round} onPress={onMenu} accessibilityLabel="Menu">
        <Feather name="menu" size={24} color={colors.text} />
      </Pressable>
      <View style={s.avatar}>
        <Text style={s.avatarText}>S</Text>
      </View>
      <Pressable style={s.round} onPress={onMore} accessibilityLabel="More">
        <Feather name="more-horizontal" size={24} color={colors.text} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 18, paddingTop: 6, paddingBottom: 18 },
  round: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#E9DCCB', alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 24, fontWeight: '800', color: '#3A2E22' },
});
