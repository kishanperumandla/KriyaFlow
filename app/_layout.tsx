import { useCallback, useEffect, useState } from 'react';
import * as SplashScreen from 'expo-splash-screen';
import { AnimatedSplash } from '../src/ui/AnimatedSplash';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts, CormorantGaramond_500Medium, CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond';
import { Inter_400Regular, Inter_500Medium } from '@expo-google-fonts/inter';
import { colors } from '../src/ui/theme';
import { usePractices } from '../src/state/practices';
import { useAudioSettings } from '../src/state/audioSettings';

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 250, fade: true });

export default function RootLayout() {
  const [splash, setSplash] = useState(true);
  const endSplash = useCallback(() => setSplash(false), []);
  const [loaded] = useFonts({ CormorantGaramond_500Medium, CormorantGaramond_600SemiBold, Inter_400Regular, Inter_500Medium });
  const init = usePractices((s) => s.init);
  const ready = usePractices((s) => s.loaded);
  useEffect(() => { init(); useAudioSettings.persist.rehydrate(); }, [init]);
  const showApp = loaded && ready;
  useEffect(() => { if (showApp) SplashScreen.hide(); }, [showApp]);
  if (!showApp) return null;
  return (
    <>
      <StatusBar style="dark" />
      {splash ? <AnimatedSplash onDone={endSplash} /> : null}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'fade' }} />
    </>
  );
}
