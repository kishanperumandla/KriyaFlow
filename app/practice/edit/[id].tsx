import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Chips, Field, Header, Label, NumberField, Screen } from '../../../src/ui/components';
import { colors, fonts, space } from '../../../src/ui/theme';
import { usePractices } from '../../../src/state/practices';
import { Practice, practiceSchema, Step } from '../../../src/domain/schema';
import { blankPractice, measureLabels, measureOf, measureShort, moveItem, newStep, setMeasure, Measure } from '../../../src/domain/practiceOps';
import { newId } from '../../../src/domain/ids';
import { stepSummary } from '../../../src/ui/format';
import { cueLibrary } from '../../../src/audio/library';
import { cueManager } from '../../../src/audio/cueManager';

const measureOptions = (['time', 'count', 'chant', 'done'] as Measure[]).map((m) => ({ value: m, label: measureLabels[m] }));

export default function EditPractice() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const existing = usePractices((s) => s.practices.find((p) => p.id === id));
  const [draft, setDraft] = useState<Practice>(() => (existing ? JSON.parse(JSON.stringify(existing)) : blankPractice()));
  const [open, setOpen] = useState<number | null>(existing ? null : 0);

  const patchStep = (i: number, patch: Partial<Step>) =>
    setDraft((d) => ({ ...d, steps: d.steps.map((s, j) => (j === i ? ({ ...s, ...patch } as Step) : s)) }));
  const setSteps = (steps: Step[]) => setDraft((d) => ({ ...d, steps }));

  const save = async () => {
    const r = practiceSchema.safeParse(draft);
    if (!r.success) {
      Alert.alert('Cannot save yet', r.error.issues.map((i) => i.message).join('\n'));
      return;
    }
    await usePractices.getState().upsert(r.data);
    router.back();
  };

  const cueOptions = [...cueLibrary.list().map((c) => ({ value: c.id as string | null, label: c.label })), { value: null as string | null, label: 'Silent' }];
  const pickCue = (i: number, key: 'startCue' | 'completionCue', v: string | null) => {
    patchStep(i, { [key]: v } as Partial<Step>);
    if (v) { cueManager.configure(); cueManager.play(v); }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
        <Header eyebrow={existing ? 'EDIT' : 'NEW'} title={existing ? 'Edit Kriya' : 'New Kriya'} />
        <Field label="Name" value={draft.name} onChange={(name) => setDraft({ ...draft, name })} />
        <Field label="Description" value={draft.description} onChange={(description) => setDraft({ ...draft, description })} multiline />
        <View style={{ flexDirection: 'row' }}>
          <NumberField label="Pause between steps" value={draft.transitionSeconds} min={0} max={600} suffix="sec" onChange={(transitionSeconds) => setDraft({ ...draft, transitionSeconds })} />
        </View>

        <Text style={styles.section}>STEPS</Text>
        {draft.steps.map((step, i) => {
          const isOpen = open === i;
          return (
            <Card key={step.id} style={{ padding: 0 }}>
              <Pressable onPress={() => setOpen(isOpen ? null : i)} style={styles.stepHead}>
                <Text style={styles.num}>{i + 1}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.stepName}>{step.name || 'Untitled'}</Text>
                  <Text style={styles.stepSub}>{measureShort[measureOf(step)]} · {stepSummary(step)}</Text>
                </View>
                <Text style={styles.chev}>{isOpen ? '▴' : '▾'}</Text>
              </Pressable>
              {isOpen ? (
                <View style={styles.stepBody}>
                  <Field label="Step name" value={step.name} onChange={(name) => patchStep(i, { name })} />
                  <Label>How is this step measured?</Label>
                  <Chips options={measureOptions} value={measureOf(step)} onChange={(m) => setSteps(draft.steps.map((s, j) => (j === i ? setMeasure(s, m) : s)))} />
                  {step.type === 'timer' ? (
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                      <NumberField label="Minutes" value={Math.floor(step.durationSeconds / 60)} max={360} onChange={(m) => patchStep(i, { durationSeconds: Math.max(1, m * 60 + (step.durationSeconds % 60)) } as Partial<Step>)} />
                      <NumberField label="Seconds" value={step.durationSeconds % 60} max={59} onChange={(sec) => patchStep(i, { durationSeconds: Math.max(1, Math.floor(step.durationSeconds / 60) * 60 + sec) } as Partial<Step>)} />
                    </View>
                  ) : null}
                  {step.type === 'repetition' ? (
                    <>
                      <NumberField label="Target repetitions" value={step.targetRepetitions} min={1} max={1000} onChange={(targetRepetitions) => patchStep(i, { targetRepetitions } as Partial<Step>)} />
                      {step.detectionMode === 'automatic' ? (
                        <NumberField label="Remind me if nothing heard for" value={step.silenceTimeoutSeconds} max={3600} suffix="sec (0 = off)" onChange={(silenceTimeoutSeconds) => patchStep(i, { silenceTimeoutSeconds } as Partial<Step>)} />
                      ) : null}
                    </>
                  ) : null}
                  <Label>Start sound</Label>
                  <Chips options={cueOptions} value={step.startCue} onChange={(v) => pickCue(i, 'startCue', v)} />
                  <Label>Completion sound</Label>
                  <Chips options={cueOptions} value={step.completionCue} onChange={(v) => pickCue(i, 'completionCue', v)} />
                  <View style={styles.stepActions}>
                    <Mini label="↑ Up" onPress={() => { setSteps(moveItem(draft.steps, i, i - 1)); setOpen(Math.max(0, i - 1)); }} />
                    <Mini label="↓ Down" onPress={() => { setSteps(moveItem(draft.steps, i, i + 1)); setOpen(Math.min(draft.steps.length - 1, i + 1)); }} />
                    <Mini label="Duplicate" onPress={() => { const c = { ...JSON.parse(JSON.stringify(step)), id: newId('step') }; const s = draft.steps.slice(); s.splice(i + 1, 0, c); setSteps(s); setOpen(i + 1); }} />
                    <Mini label="Remove" danger onPress={() => { if (draft.steps.length === 1) { Alert.alert('A Kriya needs at least one step.'); return; } setSteps(draft.steps.filter((_, j) => j !== i)); setOpen(null); }} />
                  </View>
                </View>
              ) : null}
            </Card>
          );
        })}
        <Button label="＋ Add step" kind="ghost" onPress={() => { setSteps([...draft.steps, newStep('timer')]); setOpen(draft.steps.length); }} />
      </ScrollView>
      <View style={styles.fab}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button label="Cancel" kind="ghost" style={{ flex: 1 }} onPress={() => router.back()} />
          <Button label="Save" style={{ flex: 2 }} onPress={save} />
        </View>
      </View>
    </Screen>
  );
}

function Mini({ label, onPress, danger }: { label: string; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable onPress={onPress} style={styles.mini}>
      <Text style={[styles.miniText, danger && { color: '#9A3B26' }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { fontFamily: fonts.bodyMedium, fontSize: 12, letterSpacing: 2, color: colors.inkSoft, marginTop: space.md, marginBottom: space.sm },
  stepHead: { flexDirection: 'row', alignItems: 'center', padding: space.md },
  num: { fontFamily: fonts.displayBold, fontVariant: ['lining-nums'], fontSize: 28, color: colors.accent, width: 36 },
  stepName: { fontFamily: fonts.displayBold, fontSize: 20, color: colors.ink },
  stepSub: { fontFamily: fonts.body, fontSize: 12, color: colors.inkSoft, marginTop: 2 },
  chev: { color: colors.inkSoft, fontSize: 16 },
  stepBody: { paddingHorizontal: space.md, paddingBottom: space.md, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.md },
  stepActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  mini: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.bg },
  miniText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.ink },
  fab: { position: 'absolute', left: space.md, right: space.md, bottom: space.md },
});
