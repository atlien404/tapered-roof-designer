import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors } from '../theme';

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const body = scroll ? (
    <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={styles.fill}>{children}</View>
  );
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {body}
    </SafeAreaView>
  );
}

export function TopBar({ title, backTo }: { title: string; backTo?: string }) {
  return (
    <View style={styles.top}>
      {backTo ? (
        <Pressable onPress={() => router.navigate(backTo as never)} hitSlop={10} style={styles.backHit}>
          <Text style={styles.back}>Back</Text>
        </Pressable>
      ) : (
        <View style={styles.backHit} />
      )}
      <Text style={styles.topTitle} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.backHit} />
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function H1({ children }: { children: string }) {
  return <Text style={styles.h1}>{children}</Text>;
}

export function Sub({ children }: { children: ReactNode }) {
  return <Text style={styles.sub}>{children}</Text>;
}

export function Button({
  label,
  onPress,
  tone = 'accent',
}: {
  label: string;
  onPress: () => void;
  tone?: 'accent' | 'ghost' | 'danger';
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.button, tone === 'ghost' && styles.ghost, tone === 'danger' && styles.danger]}
    >
      <Text style={[styles.buttonText, tone !== 'accent' && styles.buttonTextDark]}>{label}</Text>
    </Pressable>
  );
}

export function TextField({
  label,
  value,
  onChange,
  multiline = false,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  hint?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        multiline={multiline}
        style={[styles.input, multiline && styles.multiline]}
        placeholderTextColor={colors.muted}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function NumberField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  hint?: string;
}) {
  const [text, setText] = useState(() => draft(value));
  const [focused, setFocused] = useState(false);
  const shown = focused ? text : draft(value);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        value={shown}
        onChangeText={(next) => {
          setText(next);
          if (next.trim() === '' || next === '-' || next === '.') {
            onChange(0);
            return;
          }
          const parsed = Number(next);
          if (Number.isFinite(parsed)) onChange(parsed);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          setText(draft(value));
        }}
        keyboardType="decimal-pad"
        inputMode="decimal"
        style={styles.input}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function Chips<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.chips}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            style={[styles.chip, selected && styles.chipOn]}
          >
            <Text style={[styles.chipText, selected && styles.chipTextOn]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <View style={styles.toggle}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.accent, false: colors.line }}
        thumbColor={colors.white}
      />
    </View>
  );
}

export function Row2({ children }: { children: ReactNode }) {
  return <View style={styles.row2}>{children}</View>;
}

export function Warn({ children }: { children: ReactNode }) {
  return (
    <View style={styles.warn}>
      <Text style={styles.warnText}>{children}</Text>
    </View>
  );
}

function draft(value: number): string {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 1000) / 1000;
  return String(rounded);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  fill: { flex: 1 },
  scroll: { padding: 16, paddingBottom: 40, gap: 12 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  backHit: { width: 64, minHeight: 44, justifyContent: 'center' },
  back: { color: colors.accent, fontSize: 16, fontWeight: '600' },
  topTitle: { flex: 1, textAlign: 'center', color: colors.ink, fontSize: 17, fontWeight: '700' },
  card: {
    backgroundColor: colors.sheet,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    gap: 10,
  },
  h1: { fontSize: 28, fontWeight: '700', color: colors.ink, letterSpacing: -0.4 },
  sub: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  button: {
    backgroundColor: colors.accent,
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  ghost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.line },
  danger: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.accent },
  buttonText: { color: colors.accentInk, fontSize: 16, fontWeight: '700' },
  buttonTextDark: { color: colors.ink },
  field: { gap: 4, flex: 1 },
  label: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  input: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    minHeight: 48,
    paddingHorizontal: 12,
    fontSize: 16,
    color: colors.ink,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top', paddingTop: 10 },
  hint: { color: colors.muted, fontSize: 12, lineHeight: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { color: colors.ink, fontSize: 15 },
  chipTextOn: { color: colors.sheet },
  toggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 },
  toggleLabel: { flex: 1, color: colors.ink, fontSize: 16 },
  row2: { flexDirection: 'row', gap: 10 },
  warn: { backgroundColor: colors.warnBg, borderRadius: 12, padding: 12 },
  warnText: { color: colors.warnInk, fontSize: 14, lineHeight: 20 },
});
