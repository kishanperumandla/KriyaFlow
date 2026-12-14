import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Button, Card, Header, Screen } from '../src/ui/components';
import { colors, fonts, space } from '../src/ui/theme';
import { currentStreak, HistoryEntry, weekMinutes } from '../src/storage/history';
import { historyStore } from '../src/state/services';
import { formatSeconds } from '../src/ui/format';
import { WeekChart } from '../src/ui/WeekChart';
import { Lotus } from '../src/ui/Lotus';

export default function History() {
  const [items, setItems] = useState<HistoryEntry[]>([]);
  const [now, setNow] = useState(0);
  useFocusEffect(useCallback(() => { setNow(Date.now()); historyStore.list().then(setItems); }, []));
  const removeOne = (item: HistoryEntry) =>
    Alert.alert('Delete this entry?', `${item.practiceName} · ${new Date(item.startedAt).toLocaleDateString()}`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await historyStore.remove(item.id); setItems(await historyStore.list()); } },
    ]);
  const clearAll = () =>
    Alert.alert('Delete all history?', 'Every entry will be removed. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete all', style: 'destructive', onPress: async () => { await historyStore.clear(); setItems([]); } },
    ]);
  const streak = currentStreak(items, now);
  const week = weekMinutes(items, now);
  const completed = items.filter((i) => i.status === 'completed').length;
  return (
    <Screen>
      <Header eyebrow="LOG" title="History" />
      <View style={styles.stats}>
        <Stat n={streak} label={streak === 1 ? 'day streak' : 'day streak'} />
        <Stat n={completed} label="completed" />
        <Stat n={items.length} label="sessions" />
      </View>
      {items.length ? (
        <View style={styles.chartCard}>
          <Text style={styles.chartTitle}>LAST 7 DAYS · MINUTES</Text>
          <WeekChart days={week} width={300} />
        </View>
      ) : null}
      <FlatList
        data={items}
        keyExtractor={(i) => i.id}
        ListEmptyComponent={<View style={{ alignItems: 'center', marginTop: space.lg }}><Lotus size={88} halo opacity={0.85} /><Text style={styles.empty}>Kriyas you complete will appear here.</Text></View>}
        renderItem={({ item }) => (
          <Card>
            <Text style={styles.name}>{item.practiceName}</Text>
            <Text style={styles.sub}>
              {new Date(item.startedAt).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
              {' · '}{formatSeconds(Math.round((item.endedAt - item.startedAt) / 1000))}
            </Text>
            <Text style={[styles.status, item.status === 'completed' ? { color: '#5E7A4F' } : { color: colors.inkSoft }]}>
              {item.status === 'completed' ? 'Completed' : `Stopped · ${item.stepsCompleted} of ${item.stepCount} steps`}
            </Text>
            <Pressable onPress={() => removeOne(item)} hitSlop={8} style={styles.del} accessibilityLabel="Delete entry">
              <Text style={styles.delText}>Delete</Text>
            </Pressable>
          </Card>
        )}
        ListFooterComponent={items.length ? <Button label="Delete all history" kind="ghost" onPress={clearAll} /> : undefined}
      />
    </Screen>
  );
}

const Stat = ({ n, label }: { n: number; label: string }) => (
  <View style={{ flex: 1, alignItems: 'center' }}>
    <Text style={styles.statN}>{n}</Text>
    <Text style={styles.statL}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.line, paddingVertical: space.md, marginBottom: space.md },
  statN: { fontFamily: fonts.displayBold, fontVariant: ['lining-nums'], fontSize: 36, color: colors.accent },
  statL: { fontFamily: fonts.body, fontSize: 12, color: colors.inkSoft },
  name: { fontFamily: fonts.displayBold, fontSize: 20, color: colors.ink },
  sub: { fontFamily: fonts.body, fontSize: 13, color: colors.inkSoft, marginTop: 2 },
  status: { fontFamily: fonts.bodyMedium, fontSize: 12, marginTop: 6 },
  chartCard: { backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: space.md, marginBottom: space.md, alignItems: 'center' },
  chartTitle: { fontFamily: fonts.bodyMedium, fontSize: 11, letterSpacing: 1.6, color: colors.inkSoft, marginBottom: space.sm, alignSelf: 'flex-start' },
  del: { position: 'absolute', right: 14, top: 14 },
  delText: { fontFamily: fonts.bodyMedium, fontSize: 13, color: colors.accent },
  empty: { fontFamily: fonts.body, color: colors.inkSoft, textAlign: 'center', marginTop: space.xl },
});
