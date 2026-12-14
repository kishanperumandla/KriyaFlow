import { ReactNode, useEffect, useState } from 'react';
import { Pressable, StyleProp, StyleSheet, Text, TextInput, View, ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors, fonts, space } from './theme';

export function Screen({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <SafeAreaView style={[s.screen, style]}>{children}</SafeAreaView>;
}

export function Header({ eyebrow, title, back = true, right }: { eyebrow?: string; title: string; back?: boolean; right?: ReactNode }) {
  const router = useRouter();
  return (
    <View style={{ marginBottom: space.md }}>
      <View style={s.headerTop}>
        {back ? (
          <Pressable onPress={() => router.back()} hitSlop={16}>
            <Text style={s.back}>‹ Back</Text>
          </Pressable>
        ) : <View />}
        {right}
      </View>
      {eyebrow ? <Text style={s.eyebrow}>{eyebrow}</Text> : null}
      <Text style={s.title}>{title}</Text>
    </View>
  );
}

export function Button({ label, onPress, kind = 'primary', disabled, style }: { label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger'; disabled?: boolean; style?: StyleProp<ViewStyle> }) {
  const base = kind === 'primary' ? s.btnPrimary : kind === 'danger' ? s.btnDanger : s.btnGhost;
  const text = kind === 'primary' ? s.btnPrimaryText : kind === 'danger' ? s.btnDangerText : s.btnGhostText;
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [s.btn, base, pressed && { opacity: 0.8 }, disabled && { opacity: 0.4 }, style]}>
      <Text style={text}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, onPress, style }: { children: ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const Comp: any = onPress ? Pressable : View;
  return <Comp onPress={onPress} style={[s.card, style]}>{children}</Comp>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

export function Field({ label, value, onChange, placeholder, multiline }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; multiline?: boolean }) {
  return (
    <View style={{ marginBottom: space.sm }}>
      <Label>{label}</Label>
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.inkSoft} multiline={multiline} style={[s.input, multiline && { minHeight: 64, textAlignVertical: 'top' }]} />
    </View>
  );
}

/** Numeric input that lets the field be empty while typing and commits a clamped integer on blur. */
export function NumberField({ label, value, onChange, min = 0, max = 99999, suffix }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; suffix?: string }) {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  /** Final clamp when the user leaves the field. */
  const commit = () => {
    const n = parseInt(text, 10);
    const v = Number.isNaN(n) ? min : Math.min(max, Math.max(min, n));
    setText(String(v));
    if (v !== value) onChange(v);
  };
  /** Apply valid values immediately: Android's Back key hides the keyboard without blurring the field. */
  const typing = (raw: string) => {
    const digits = raw.replace(/[^0-9]/g, '');
    if (digits === '') return setText('');
    const n = Math.min(max, parseInt(digits, 10));
    setText(n < parseInt(digits, 10) ? String(max) : digits);
    if (n >= min && n !== value) onChange(n);
  };
  return (
    <View style={{ flex: 1, marginBottom: space.sm }}>
      <Label>{label}</Label>
      <View style={s.numWrap}>
        <TextInput value={text} onChangeText={typing} onBlur={commit} onSubmitEditing={commit} keyboardType="number-pad" selectTextOnFocus style={[s.input, { flex: 1 }]} />
        {suffix ? <Text style={s.suffix}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

export function Chips<T extends string | null>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={s.chips}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={String(o.value)} onPress={() => onChange(o.value)} style={[s.chip, on && s.chipOn]}>
            <Text style={[s.chipText, on && s.chipTextOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Row({ title, sub, right, onPress }: { title: string; sub?: string; right?: ReactNode; onPress?: () => void }) {
  return (
    <Card onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1 }}>
        <Text style={s.rowTitle}>{title}</Text>
        {sub ? <Text style={s.rowSub}>{sub}</Text> : null}
      </View>
      {right}
    </Card>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: space.md, paddingTop: space.sm },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: space.md, minHeight: 28 },
  back: { fontFamily: fonts.bodyMedium, color: colors.accent, fontSize: 16 },
  eyebrow: { fontFamily: fonts.bodyMedium, fontSize: 12, letterSpacing: 3, color: colors.accent },
  title: { fontFamily: fonts.displayBold, fontSize: 38, color: colors.ink, marginTop: 2 },
  btn: { borderRadius: 28, paddingVertical: 15, paddingHorizontal: 24, alignItems: 'center', justifyContent: 'center' },
  btnPrimary: { backgroundColor: colors.accent },
  btnPrimaryText: { color: colors.onAccent, fontFamily: fonts.bodyMedium, fontSize: 16, letterSpacing: 0.3 },
  btnGhost: { borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  btnGhostText: { color: colors.ink, fontFamily: fonts.bodyMedium, fontSize: 16 },
  btnDanger: { borderWidth: 1, borderColor: '#D9B3A8', backgroundColor: colors.surface },
  btnDangerText: { color: '#9A3B26', fontFamily: fonts.bodyMedium, fontSize: 16 },
  card: { backgroundColor: colors.surface, borderRadius: 20, padding: space.md, marginBottom: space.sm, borderWidth: 1, borderColor: colors.line },
  label: { fontFamily: fonts.bodyMedium, fontSize: 11, letterSpacing: 1.6, color: colors.inkSoft, marginBottom: 6, textTransform: 'uppercase' },
  input: { fontFamily: fonts.body, fontSize: 16, color: colors.ink, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  numWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  suffix: { fontFamily: fonts.body, color: colors.inkSoft, fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: space.sm },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg },
  chipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.ink },
  chipTextOn: { color: colors.onAccent },
  rowTitle: { fontFamily: fonts.displayBold, fontSize: 21, color: colors.ink },
  rowSub: { fontFamily: fonts.body, fontSize: 13, color: colors.inkSoft, marginTop: 2 },
});
