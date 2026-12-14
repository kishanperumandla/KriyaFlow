import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View, LayoutChangeEvent } from 'react-native';
import { useRouter } from 'expo-router';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { Button, Chips, Header, Row, Screen } from '../src/ui/components';
import { cueLibrary } from '../src/audio/library';
import { cueManager } from '../src/audio/cueManager';
import { useAudioSettings } from '../src/state/audioSettings';
import { useAppSettings } from '../src/state/appSettings';
import { Lotus } from '../src/ui/Lotus';
import { usePractices } from '../src/state/practices';
import { androidSession } from '../src/platform/androidSession';
import { colors, fonts, space } from '../src/ui/theme';

export default function Settings() {
  const router = useRouter();
  const { volume, setVolume } = useAudioSettings();
  const app = useAppSettings();
  const [trackW, setTrackW] = useState(1);
  const [playing, setPlaying] = useState<string | null>(null);
  const [battery, setBattery] = useState(androidSession.isIgnoringBatteryOptimizations());

  const preview = async (id: string) => {
    await cueManager.configure();
    setPlaying(id);
    cueManager.play(id);
    setTimeout(() => setPlaying((p) => (p === id ? null : p)), 1500);
  };

  const exportAll = async () => {
    try {
      const file = new File(Paths.cache, `kriyas-${new Date().toISOString().slice(0, 10)}.json`);
      if (file.exists) file.delete();
      file.create();
      file.write(usePractices.getState().exportText());
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Export Kriyas' });
    } catch (e: any) {
      Alert.alert('Export failed', e?.message ?? String(e));
    }
  };

  const importFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
      if (res.canceled) return;
      const text = await new File(res.assets[0].uri).text();
      const { added, skipped } = await usePractices.getState().importText(text);
      Alert.alert('Import complete', `${added} ${added === 1 ? 'Kriya' : 'Kriyas'} added${skipped ? `, ${skipped} skipped (invalid)` : ''}.`);
    } catch (e: any) {
      Alert.alert('Import failed', e?.message ?? String(e));
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: space.xl }}>
        <Header eyebrow="SETTINGS" title="Settings" />

        <Text style={styles.section}>VOLUME</Text>
        <Pressable onLayout={(e: LayoutChangeEvent) => setTrackW(e.nativeEvent.layout.width)} onPress={(e) => setVolume(e.nativeEvent.locationX / trackW)} style={{ paddingVertical: space.sm }}>
          <View style={styles.track}><View style={[styles.fill, { width: `${volume * 100}%` }]} /></View>
        </Pressable>
        <View style={styles.volRow}>
          <Pressable onPress={() => setVolume(volume - 0.1)} style={styles.step}><Text style={styles.stepText}>−</Text></Pressable>
          <Text style={styles.volText}>{Math.round(volume * 100)}%</Text>
          <Pressable onPress={() => setVolume(volume + 0.1)} style={styles.step}><Text style={styles.stepText}>+</Text></Pressable>
        </View>
        <Text style={styles.note}>Relative to your phone's media volume. Raise the media volume to hear cues clearly with eyes closed.</Text>

        <Text style={styles.section}>CUES</Text>
        {cueLibrary.list().map((c) => (
          <Row key={c.id} title={c.label} sub={c.description} onPress={() => preview(c.id)} right={<Text style={styles.link}>{playing === c.id ? 'Playing…' : 'Preview'}</Text>} />
        ))}
        <Text style={styles.note}>To use your own sounds, replace the files in assets/sounds and rebuild (see docs).</Text>

        <Text style={styles.section}>DURING KRIYA</Text>
        <Text style={styles.label}>Vibrate on cues</Text>
        <Chips options={[{ value: 'off', label: 'Off' }, { value: 'on', label: 'On' }]} value={app.vibration ? 'on' : 'off'} onChange={(v) => app.set({ vibration: v === 'on' })} />
        <Text style={styles.label}>Dim the screen after</Text>
        <Chips options={[{ value: '0', label: 'Never' }, { value: '10', label: '10 s' }, { value: '20', label: '20 s' }, { value: '60', label: '1 min' }]} value={String(app.dimAfterSeconds)} onChange={(v) => app.set({ dimAfterSeconds: Number(v) })} />

        <Text style={styles.section}>OM DETECTION</Text>
        <Text style={styles.label}>Sensitivity</Text>
        <Chips options={[{ value: 'low', label: 'Low' }, { value: 'normal', label: 'Normal' }, { value: 'high', label: 'High' }]} value={app.omSensitivity} onChange={(v) => app.set({ omSensitivity: v })} />
        <Text style={styles.note}>High picks up quieter chanting but is easier to fool with background hum. Use the test to find what works in your room.</Text>
        <Button label="Test Om detection" kind="ghost" onPress={() => router.push('/om-test')} />

        <Text style={styles.section}>RELIABILITY</Text>
        <Text style={styles.note}>{battery ? 'Battery optimisation is off for this app: good.' : 'Some phones stop apps in the background to save battery. Allow this app to run unrestricted for the most reliable sessions.'}</Text>
        {!battery ? <Button label="Allow unrestricted battery use" kind="ghost" onPress={async () => { await androidSession.requestIgnoreBatteryOptimizations(); setTimeout(() => setBattery(androidSession.isIgnoringBatteryOptimizations()), 1500); }} /> : null}

        <Text style={styles.section}>YOUR DATA</Text>
        <Button label="Export Kriyas" kind="ghost" onPress={exportAll} style={{ marginBottom: space.sm }} />
        <Button label="Import Kriyas" kind="ghost" onPress={importFile} style={{ marginBottom: space.sm }} />
        <Button label="Restore default Kriyas" kind="ghost" onPress={() => Alert.alert('Restore defaults?', 'The built-in Kriyas return to how they shipped. Your own Kriyas are not touched.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Restore', onPress: () => usePractices.getState().restoreDefaults() },
        ])} />
        <View style={{ alignItems: 'center', marginTop: space.xl }}>
          <Lotus size={56} halo />
          <Text style={styles.aboutName}>KriyaFlow</Text>
          <Text style={styles.note}>Your practice. Your rhythm. Your awareness.</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { fontFamily: fonts.bodyMedium, fontSize: 12, letterSpacing: 2, color: colors.inkSoft, marginTop: space.lg, marginBottom: space.sm },
  label: { fontFamily: fonts.body, fontSize: 14, color: colors.ink, marginBottom: 8 },
  aboutName: { fontFamily: fonts.displayBold, fontSize: 24, color: colors.accentDeep, marginTop: 6 },
  link: { fontFamily: fonts.bodyMedium, color: colors.accent, fontSize: 14 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.sand, overflow: 'hidden' },
  fill: { height: 8, backgroundColor: colors.accent },
  volRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.lg },
  step: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  stepText: { fontSize: 22, color: colors.ink },
  volText: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, minWidth: 80, textAlign: 'center' },
  note: { fontFamily: fonts.body, fontSize: 13, color: colors.inkSoft, marginVertical: space.sm, lineHeight: 19 },
});
