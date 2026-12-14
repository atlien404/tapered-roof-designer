import { StyleSheet, Text, View } from 'react-native';
import { money, type PriceResult } from '../calculators/pricing';
import { colors } from '../theme';

export function CostCard({ result, heading = 'Cost' }: { result: PriceResult; heading?: string }) {
  return (
    <View style={styles.card}>
      <Text style={styles.kicker}>{heading}</Text>
      <Text style={styles.total}>{money(result.total)}</Text>
      <Text style={styles.meta}>Updates as soon as the quantities or your prices change.</Text>
      {result.materials.map((line) => (
        <View key={line.id} style={styles.row}>
          <Text style={styles.name}>
            {line.label}
            <Text style={styles.qty}>
              {' '}
              {trim(line.qty)} {line.unit}
            </Text>
          </Text>
          <Text style={styles.money}>{money(line.extended)}</Text>
        </View>
      ))}
      <View style={styles.row}>
        <Text style={styles.name}>Labor · {trim(result.laborSquares)} squares</Text>
        <Text style={styles.money}>{money(result.labor)}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.name}>Disposal · {trim(result.disposalSquares)} squares</Text>
        <Text style={styles.money}>{money(result.disposal)}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.name}>Markup / margin</Text>
        <Text style={styles.money}>{money(result.markupAmount)}</Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.name}>Tax</Text>
        <Text style={styles.money}>{money(result.tax)}</Text>
      </View>
    </View>
  );
}

function trim(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.ink,
    borderRadius: 16,
    padding: 14,
    gap: 6,
  },
  kicker: { color: '#cbbba6', fontSize: 12, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  total: { color: colors.sheet, fontSize: 32, fontWeight: '700' },
  meta: { color: '#cbbba6', fontSize: 12, marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  name: { color: colors.sheet, flex: 1, fontSize: 14 },
  qty: { color: '#cbbba6' },
  money: { color: colors.sheet, fontSize: 14, fontVariant: ['tabular-nums'] },
});
