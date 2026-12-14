import { useEffect, useMemo, useState } from 'react';
import { Alert, BackHandler, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { usePractices } from '../src/state/practices';
import { useSessionRunner } from '../src/state/useSessionRunner';
import { useAppSettings } from '../src/state/appSettings';
import { Lotus } from '../src/ui/Lotus';
import { Ring } from '../src/ui/Ring';
import { useAutoDim } from '../src/ui/useAutoDim';
import { clock } from '../src/ui/format';
import { Button } from '../src/ui/components';
import { colors, fonts, space } from '../src/ui/theme';
import { Practice } from '../src/domain/schema';

export default function SessionScreen() {
  const { practiceId, resume } = useLocalSearchParams<{ practiceId: string; resume?: string }>();
  const practice = usePractices((s) => s.practices.find((p) => p.id === practiceId));
  if (!practice) return null;
  return <Session practice={practice} resume={resume === '1'} />;
}

function Session({ practice, resume }: { practice: Practice; resume: boolean }) {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const r = useSessionRunner(practice, resume);
  const dimAfter = useAppSettings((s) => s.dimAfterSeconds);
  const st = r.state;
  const ended = st?.status === 'completed' || st?.status === 'stopped';
  const touch = useAutoDim(!!st && !ended, dimAfter);
  const size = Math.min(width - 64, 320);

  const confirmStop = () => {
    Alert.alert('Stop this Kriya?', 'Your progress in this session will be lost.', [
      { text: 'Keep going', style: 'cancel' },
      { text: 'Stop', style: 'destructive', onPress: () => r.stop() },
    ]);
  };

  // Android back button asks for confirmation instead of silently ending the session.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (ended || !st) return false;
      confirmStop();
      return true;
    });
    return () => sub.remove();
  }, [ended, st]);

  // Brief pulse when a repetition is counted.
  const [pulse, setPulse] = useState(false);
  useEffect(() => {
    if (!r.justCounted) return;
    setPulse(true);
    const t = setTimeout(() => setPulse(false), 700);
    return () => clearTimeout(t);
  }, [r.justCounted]);

  const body = useMemo(() => {
    if (!st) return null;
    const step = st.step;
    if (st.status === 'completed') return { ring: 1, big: '✓', small: 'Kriya complete', color: colors.accent };
    if (st.status === 'stopped') return { ring: 0, big: '–', small: 'Stopped', color: colors.inkSoft };
    if (st.phase === 'transition') {
      const next = practice.steps[st.stepIndex + 1];
      return { ring: st.progress ?? 0, big: String(Math.ceil((st.remainingMs ?? 0) / 1000)), small: `Next · ${next?.name ?? ''}`, color: colors.gold };
    }
    if (step.type === 'timer') return { ring: st.progress ?? 0, big: clock(st.remainingMs ?? 0), small: 'remaining', color: colors.accent };
    if (step.type === 'repetition') return { ring: st.progress ?? 0, big: String(st.repetitions), small: `of ${step.targetRepetitions}`, color: colors.accent };
    return { ring: 0, big: '∞', small: 'tap Done when finished', color: colors.accent };
  }, [st, practice]);

  if (!st || !body) return <SafeAreaView style={styles.root} />;
  const step = st.step;
  const paused = st.status === 'paused';
  const inTransition = st.phase === 'transition' && !ended;

  return (
    <SafeAreaView style={styles.root} onTouchStart={touch}>
      <View style={styles.top}>
        <Text style={styles.practice}>{practice.name.toUpperCase()}</Text>
        <Text style={styles.stepCount}>Step {Math.min(st.stepIndex + (inTransition ? 2 : 1), st.stepCount)} of {st.stepCount}</Text>
      </View>

      <View style={styles.center}>
        <Text style={styles.stepName} numberOfLines={2}>{inTransition ? 'Get ready' : ended ? practice.name : step.name}</Text>
        <Ring size={size} progress={body.ring} color={body.color} stroke={pulse ? 16 : 10}>
          {st.status === 'completed' ? <Lotus size={Math.round(size * 0.55)} /> : <Text style={[styles.big, body.big.length > 4 && { fontSize: 64 }]}>{body.big}</Text>}
          <Text style={styles.small}>{paused ? 'Paused' : body.small}</Text>
        </Ring>

        {step.type === 'repetition' && !ended && !inTransition ? (
          <View style={{ alignItems: 'center', marginTop: space.md }}>
            <Text style={styles.micLine}>
              {r.mic === 'listening' ? (r.chantingSeconds > 0 ? `Listening · chant ${r.chantingSeconds}s` : 'Listening…')
                : r.mic === 'denied' || r.mic === 'error' ? (r.micMessage ?? 'Microphone unavailable. Count with +')
                : step.detectionMode === 'manual' ? 'Count with the + button' : ' '}
            </Text>
            <View style={styles.repRow}>
              <RoundBtn label="−" onPress={() => r.setRepetitions(st.repetitions - 1)} />
              <RoundBtn label="+" onPress={() => r.setRepetitions(st.repetitions + 1)} />
            </View>
          </View>
        ) : null}
        {step.type === 'manual' && !ended && !inTransition ? (
          <Button label="Done" style={{ marginTop: space.md, minWidth: 160 }} onPress={() => r.finishStep()} />
        ) : null}
      </View>

      <View style={styles.controls}>
        {ended ? (
          <Button label="Back to Kriyas" style={{ flex: 1 }} onPress={() => router.replace('/')} />
        ) : (
          <>
            <Button label="Stop" kind="ghost" style={{ flex: 1 }} onPress={confirmStop} />
            <Button label={paused ? 'Resume' : 'Pause'} style={{ flex: 2 }} onPress={() => (paused ? r.resume() : r.pause())} />
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

function RoundBtn({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.round} hitSlop={8}>
      <Text style={styles.roundText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: space.md },
  top: { alignItems: 'center', marginTop: space.md },
  practice: { fontFamily: fonts.bodyMedium, fontSize: 11, letterSpacing: 3, color: colors.accent },
  stepCount: { fontFamily: fonts.body, fontSize: 14, color: colors.inkSoft, marginTop: 4 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stepName: { fontFamily: fonts.displayBold, fontSize: 34, color: colors.ink, textAlign: 'center', marginBottom: space.md, paddingHorizontal: space.sm },
  big: { fontFamily: fonts.display, fontVariant: ['lining-nums', 'tabular-nums'], fontSize: 84, color: colors.ink, includeFontPadding: false },
  small: { fontFamily: fonts.body, fontSize: 15, color: colors.inkSoft, marginTop: 2, letterSpacing: 0.5 },
  micLine: { fontFamily: fonts.body, fontSize: 13, color: colors.inkSoft, textAlign: 'center', minHeight: 20, paddingHorizontal: space.md },
  repRow: { flexDirection: 'row', gap: 28, marginTop: space.sm },
  round: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  roundText: { fontSize: 26, color: colors.ink, marginTop: -2 },
  controls: { flexDirection: 'row', gap: 12, paddingBottom: space.md },
});
