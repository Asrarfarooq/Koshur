import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../theme';

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <View style={styles.row}>
      <View style={[styles.mark, compact && styles.markCompact]}>
        <Text style={[styles.glyph, compact && styles.glyphCompact]}>ک</Text>
        <View style={styles.markDot} />
      </View>
      {!compact && (
        <View style={styles.wordmark}>
          <Text selectable style={styles.name}>Koshur</Text>
          <Text selectable style={styles.kashmiriName}>کأشُر</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  mark: {
    width: 42,
    height: 42,
    borderRadius: 15,
    borderCurve: 'continuous',
    backgroundColor: colors.inverseSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markCompact: { width: 38, height: 38, borderRadius: 14, borderCurve: 'continuous' },
  glyph: {
    color: colors.inverseLabel,
    fontFamily: 'NotoNastaliqSemiBold',
    fontSize: 23,
    lineHeight: 37,
    marginTop: -7,
  },
  glyphCompact: { fontSize: 21 },
  markDot: {
    position: 'absolute',
    right: 8,
    top: 8,
    width: 5,
    height: 5,
    borderRadius: radius.full,
    backgroundColor: colors.saffron,
  },
  wordmark: { gap: spacing.xxs },
  name: {
    color: colors.text,
    fontFamily: 'InstrumentSansBold',
    fontSize: 18,
    lineHeight: 19,
    letterSpacing: -0.45,
  },
  kashmiriName: {
    color: colors.textMuted,
    fontFamily: 'NotoNastaliq',
    fontSize: 11,
    lineHeight: 17,
    writingDirection: 'rtl',
  },
});
