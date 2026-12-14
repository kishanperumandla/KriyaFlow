import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Button, Card, Screen } from '../src/ui/components';
import { colors, fonts, space } from '../src/ui/theme';
import { usePractices } from '../src/state/practices';
import { estimatePractice, formatDuration } from '../src/domain/practice';
import { sessionStore } from '../src/state/services';
import { plural } from '../src/ui/format';
import { Lotus } from '../src/ui/Lotus';
import { Waves } from '../src/ui/Waves';
import { SessionSnapshot } from '../src/engine/session';

export default function Home() {
  const router = useRouter();
  const practices = usePractices((s) => s.practices);
  const [snap, setSnap] = useState<SessionSnapshot | null>(null);

  useFocusEffect(useCallback(() => {
    sessionStore.load().then(setSnap);
  }, []));

  const resumable = snap && practices.find((p) => p.id === snap.practiceId);

  return (
    <Screen>
      <Waves height={170} />
      <View style={styles.top}>
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Lotus size={26} />
            <Text style={styles.eyebrow}>KRIYAFLOW</Text>
          </View>
          <Text style={styles.title}>Your Kriyas</Text>
        </View>
        <View style={styles.links}>
          <Pressable onPress={() => router.push('/history')} hitSlop={10}><Text style={styles.link}>History</Text></Pressable>
          <Pressable onPress={() => router.push('/settings')} hitSlop={10}><Text style={styles.link}>Settings</Text></Pressable>
        </View>
      </View>

      {resumable && snap ? (
        <Card style={styles.resume}>
          <Text style={styles.resumeTitle}>Resume where you left off</Text>
          <Text style={styles.resumeSub}>{resumable.name} · step {snap.stepIndex + 1} of {resumable.steps.length}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: space.sm }}>
            <Button label="Resume" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/session', params: { practiceId: resumable.id, resume: '1' } })} />
            <Button label="Start over" kind="ghost" style={{ flex: 1 }} onPress={() => {
              sessionStore.clear();
              setSnap(null);
              router.push({ pathname: '/session', params: { practiceId: resumable.id } });
            }} />
          </View>
          <Pressable onPress={() => { sessionStore.clear(); setSnap(null); }} style={{ alignSelf: 'center', marginTop: space.sm }}>
            <Text style={styles.discard}>Discard</Text>
          </Pressable>
        </Card>
      ) : null}

      <FlatList
        data={practices}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingBottom: 120 }}
        ListEmptyComponent={<View style={{ alignItems: 'center', marginTop: space.xl }}><Lotus size={96} halo opacity={0.85} /><Text style={styles.empty}>No Kriyas yet. Create one, or restore the defaults in Settings.</Text></View>}
        renderItem={({ item: p }) => {
          const est = estimatePractice(p);
          return (
            <Card onPress={() => router.push(`/practice/${p.id}`)}>
              <Text style={styles.cardTitle}>{p.name}</Text>
              {p.description ? <Text style={styles.cardDesc}>{p.description}</Text> : null}
              <Text style={styles.meta}>{plural(p.steps.length, 'step', 'steps')} · {est.exact ? '' : '≈ '}{formatDuration(est.seconds)}</Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: space.sm }}>
                <Button label="Start" style={{ flex: 1, paddingVertical: 11 }} onPress={() => router.push({ pathname: '/session', params: { practiceId: p.id } })} />
                <Button label="Edit" kind="ghost" style={{ flex: 1, paddingVertical: 11 }} onPress={() => router.push(`/practice/edit/${p.id}`)} />
              </View>
            </Card>
          );
        }}
      />
      <View style={styles.fab}>
        <Button label="＋  New Kriya" onPress={() => router.push('/practice/edit/new')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: space.md, marginBottom: space.md },
  eyebrow: { fontFamily: fonts.bodyMedium, fontSize: 12, letterSpacing: 3, color: colors.accent },
  title: { fontFamily: fonts.displayBold, fontSize: 38, color: colors.ink },
  links: { gap: 8, alignItems: 'flex-end' },
  link: { fontFamily: fonts.bodyMedium, color: colors.accent, fontSize: 14 },
  cardTitle: { fontFamily: fonts.displayBold, fontSize: 26, color: colors.ink },
  cardDesc: { fontFamily: fonts.body, fontSize: 14, color: colors.inkSoft, marginTop: 2 },
  meta: { fontFamily: fonts.bodyMedium, fontSize: 12, letterSpacing: 0.5, color: colors.accentDeep, marginTop: space.sm },
  resume: { backgroundColor: '#F3E8D2', borderColor: '#DCC79B' },
  resumeTitle: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.ink },
  resumeSub: { fontFamily: fonts.body, fontSize: 14, color: colors.inkSoft, marginTop: 2 },
  discard: { fontFamily: fonts.body, color: colors.inkSoft, fontSize: 13, textDecorationLine: 'underline' },
  empty: { fontFamily: fonts.body, color: colors.inkSoft, textAlign: 'center', marginTop: space.xl },
  fab: { position: 'absolute', left: space.md, right: space.md, bottom: space.md },
});
