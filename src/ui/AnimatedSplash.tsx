import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from './theme';
import { Lotus } from './Lotus';
import { Waves } from './Waves';

export const TAGLINE = 'Your practice. Your rhythm.\nYour awareness.';

/**
 * Brief branded screen shown right after the native splash (which shows the same lotus in the
 * same place, so the hand-over is seamless). Fades out and calls onDone.
 */
export function AnimatedSplash({ onDone, hold = 1300 }: { onDone: () => void; hold?: number }) {
  const [progress] = useState(() => new Animated.Value(0));
  const [opacity] = useState(() => new Animated.Value(1));
  const [text] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.timing(text, { toValue: 1, duration: 600, delay: 150, useNativeDriver: true }).start();
    Animated.timing(progress, { toValue: 1, duration: hold, easing: Easing.inOut(Easing.quad), useNativeDriver: false }).start(() => {
      Animated.timing(opacity, { toValue: 0, duration: 350, useNativeDriver: true }).start(onDone);
    });
  }, [hold, onDone, opacity, progress, text]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity }]} pointerEvents="auto">
      <Waves height={190} />
      {/* Lotus sits at the exact screen centre, like the native splash image. */}
      <View style={styles.center}>
        <Lotus size={196} halo />
      </View>
      <Animated.View style={[styles.textBlock, { opacity: text }]}>
        <Text style={styles.name}>KriyaFlow</Text>
        <Text style={styles.tag}>{TAGLINE}</Text>
        <View style={styles.rule}><View style={styles.ruleLine} /><View style={styles.dot} /><View style={styles.ruleLine} /></View>
      </Animated.View>
      <View style={styles.barTrack}>
        <Animated.View style={[styles.bar, { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.bg, zIndex: 10 },
  center: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  textBlock: { position: 'absolute', left: 0, right: 0, top: '50%', marginTop: 120, alignItems: 'center' },
  name: { fontFamily: fonts.displayBold, fontSize: 46, color: colors.accentDeep },
  tag: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.inkSoft, textAlign: 'center', marginTop: 8 },
  rule: { flexDirection: 'row', alignItems: 'center', marginTop: 18, gap: 8 },
  ruleLine: { width: 44, height: 1, backgroundColor: colors.gold, opacity: 0.6 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.gold },
  barTrack: { position: 'absolute', left: 80, right: 80, bottom: 56, height: 3, borderRadius: 2, backgroundColor: colors.sand, overflow: 'hidden' },
  bar: { height: 3, backgroundColor: colors.gold },
});
