import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Header, Screen } from '../src/ui/components';
import { colors, fonts, space } from '../src/ui/theme';
import { MicListener, sensitivityMarginDb } from '../src/detection/micListener';
import { androidSession } from '../src/platform/androidSession';
import { useAppSettings } from '../src/state/appSettings';
import { FrameInfo } from '../src/detection/omDetector';

/** Live view of what the detector hears, to tune sensitivity and validate counting in your own room. */
export default function OmTest() {
  const sensitivity = useAppSettings((s) => s.omSensitivity);
  const listener = useRef(new MicListener()).current;
  const [running, setRunning] = useState(false);
  const [frame, setFrame] = useState<FrameInfo | null>(null);
  const [count, setCount] = useState(0);
  const [log, setLog] = useState<string[]>([]);
  const [error, setError] = useState<string>();

  const note = (s: string) => setLog((l) => [s, ...l].slice(0, 8));

  const start = async () => {
    setError(undefined);
    if (!(await androidSession.ensureMicrophonePermission())) {
      setError('Microphone permission is off. Enable it in Android Settings → Apps → KriyaFlow → Permissions.');
      return;
    }
    setCount(0);
    setLog([]);
    const ok = await listener.start(
      {
        onChant: (e) => { setCount((c) => c + 1); note(`✓ Counted: ${(e.durationMs / 1000).toFixed(1)} s at ${Math.round(e.medianF0Hz)} Hz${e.tooLong ? ' (very long)' : ''}`); },
        onRejected: (e) => note(`✗ Ignored ${(e.durationMs / 1000).toFixed(1)} s sound: ${e.reason.replace(/-/g, ' ')}`),
        onFrame: (f) => { if (Math.round(f.atMs / 32) % 4 === 0) setFrame(f); },
        onError: (m) => { setError(m); setRunning(false); },
      },
      { marginDb: sensitivityMarginDb[sensitivity] },
    );
    setRunning(ok);
  };
  const stop = async () => { await listener.stop(); setRunning(false); };
  useEffect(() => () => { listener.stop(); }, [listener]);

  const level = frame ? Math.min(1, Math.max(0, (frame.levelDb + 70) / 60)) : 0;
  const floor = frame ? Math.min(1, Math.max(0, (frame.noiseFloorDb + 70) / 60)) : 0;

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingBottom: space.xl }}>
        <Header eyebrow="TOOLS" title="Om test" />
        <Text style={styles.note}>Chant an Om (about 12 s) and watch it being counted. Try talking, breathing loudly and background noise to see them ignored. Nothing is recorded or saved: audio is analysed live and discarded.</Text>
        <Button label={running ? 'Stop listening' : 'Start listening'} onPress={running ? stop : start} />
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.count}>{count}</Text>
        <Text style={styles.countLabel}>chants counted</Text>

        <View style={styles.meter}>
          <View style={[styles.bar, { width: `${level * 100}%`, backgroundColor: frame?.voiced ? colors.accent : colors.line }]} />
          <View style={[styles.floor, { left: `${floor * 100}%` }]} />
        </View>
        <Text style={styles.stat}>
          {frame ? `${frame.voiced ? 'Voiced' : 'Quiet / not a hum'}  ·  ${frame.f0Hz ? Math.round(frame.f0Hz) + ' Hz' : '— Hz'}  ·  steadiness ${frame.periodicity.toFixed(2)}  ·  ${frame.inChant ? frame.chantSeconds.toFixed(1) + ' s' : ''}` : 'Not listening'}
        </Text>

        {log.map((l, i) => <Text key={i} style={[styles.log, l.startsWith('✓') && { color: '#5E7A4F' }]}>{l}</Text>)}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  note: { fontFamily: fonts.body, fontSize: 14, color: colors.inkSoft, lineHeight: 21, marginBottom: space.md },
  error: { fontFamily: fonts.body, color: '#9A3B26', marginTop: space.sm },
  count: { fontFamily: fonts.display, fontVariant: ['lining-nums'], fontSize: 96, color: colors.ink, textAlign: 'center', marginTop: space.md },
  countLabel: { fontFamily: fonts.body, color: colors.inkSoft, textAlign: 'center', marginBottom: space.md },
  meter: { height: 14, borderRadius: 7, backgroundColor: colors.sand, overflow: 'hidden', marginTop: space.sm },
  bar: { height: 14 },
  floor: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: colors.ink },
  stat: { fontFamily: fonts.body, fontSize: 13, color: colors.inkSoft, marginVertical: space.sm },
  log: { fontFamily: fonts.body, fontSize: 14, color: colors.ink, paddingVertical: 3 },
});
