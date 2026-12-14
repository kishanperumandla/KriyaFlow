import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Header, Screen } from '../../src/ui/components';
import { colors, fonts, space } from '../../src/ui/theme';
import { usePractices } from '../../src/state/practices';
import { Waves } from '../../src/ui/Waves';
import { measureOf, measureShort } from '../../src/domain/practiceOps';
import { estimatePractice, formatDuration } from '../../src/domain/practice';
import { formatSeconds, plural, stepSummary } from '../../src/ui/format';

export default function PracticeDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const practice = usePractices((s) => s.practices.find((p) => p.id === id));
  const { duplicate, remove } = usePractices.getState();
  if (!practice) return <Screen><Header title="Not found" /></Screen>;
  const est = estimatePractice(practice);

  return (
    <Screen>
      <Waves height={150} />
      <ScrollView contentContainerStyle={{ paddingBottom: 130 }}>
        <Header eyebrow="KRIYA" title={practice.name} />
        {practice.description ? <Text style={styles.desc}>{practice.description}</Text> : null}
        <Text style={styles.meta}>{plural(practice.steps.length, 'step', 'steps')} · {est.exact ? '' : '≈ '}{formatDuration(est.seconds)} · {formatSeconds(practice.transitionSeconds)} between steps</Text>

        <View style={{ marginTop: space.md }}>
          {practice.steps.map((step, i) => (
            <View key={step.id}>
              <Card style={styles.step}>
                <Text style={styles.num}>{i + 1}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={styles.stepName}>{step.name}</Text>
                  <Text style={styles.stepSub}>{measureShort[measureOf(step)]} · {stepSummary(step)}</Text>
                </View>
              </Card>
              {i < practice.steps.length - 1 ? (
                <Text style={styles.transition}>{practice.transitionSeconds > 0 ? `· ${formatSeconds(practice.transitionSeconds)} pause ·` : '·'}</Text>
              ) : null}
            </View>
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: 10, marginTop: space.md }}>
          <Button label="Edit" kind="ghost" style={{ flex: 1 }} onPress={() => router.push(`/practice/edit/${practice.id}`)} />
          <Button label="Duplicate" kind="ghost" style={{ flex: 1 }} onPress={async () => { const c = await duplicate(practice.id); if (c) router.replace(`/practice/${c.id}`); }} />
          <Button label="Delete" kind="danger" style={{ flex: 1 }} onPress={() => Alert.alert('Delete Kriya?', `“${practice.name}” will be removed from this phone. Your history is kept.`, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delete', style: 'destructive', onPress: async () => { await remove(practice.id); router.replace('/'); } },
          ])} />
        </View>
      </ScrollView>
      <View style={styles.fab}>
        <Button label="Start Kriya" onPress={() => router.push({ pathname: '/session', params: { practiceId: practice.id } })} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  desc: { fontFamily: fonts.body, fontSize: 15, color: colors.inkSoft, lineHeight: 22 },
  meta: { fontFamily: fonts.bodyMedium, fontSize: 12, letterSpacing: 0.5, color: colors.accentDeep, marginTop: space.sm },
  step: { flexDirection: 'row', alignItems: 'center', marginBottom: 0 },
  num: { fontFamily: fonts.displayBold, fontVariant: ['lining-nums'], fontSize: 32, color: colors.accent, width: 40 },
  stepName: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink },
  stepSub: { fontFamily: fonts.body, fontSize: 13, color: colors.inkSoft, marginTop: 2 },
  transition: { textAlign: 'center', fontFamily: fonts.body, fontSize: 12, color: colors.inkSoft, paddingVertical: 6 },
  fab: { position: 'absolute', left: space.md, right: space.md, bottom: space.md },
});
