import { Alert, PermissionsAndroid, Platform } from 'react-native';
import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from 'expo-audio';
import native from '../../modules/practice-session';

/** Everything Android-specific the session needs. All functions are safe no-ops if the native module is missing. */
export const androidSession = {
  available: () => native !== null,

  async ensureMicrophonePermission(): Promise<boolean> {
    try {
      const current = await getRecordingPermissionsAsync();
      if (current.granted) return true;
      // Explain why before Android shows its own prompt.
      await new Promise<void>((resolve) =>
        Alert.alert(
          'Microphone for counting Om',
          'To count your Om chants automatically, the app listens through the microphone while a chanting step runs. Sound is analysed on this phone and immediately discarded: nothing is recorded, saved or sent anywhere. You can also decline and count with the + button.',
          [{ text: 'Continue', onPress: () => resolve() }],
          { cancelable: false },
        ),
      );
      return (await requestRecordingPermissionsAsync()).granted;
    } catch {
      return false;
    }
  },

  async ensureNotificationPermission(): Promise<void> {
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      try {
        await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS' as any);
      } catch {
        /* the service still runs; only the notification may be hidden */
      }
    }
  },

  /** Keeps the process alive and shows an ongoing notification. */
  async startForeground(title: string, text: string, withMicrophone: boolean): Promise<void> {
    try {
      await native?.startForeground(title, text, withMicrophone);
    } catch {
      /* session still works in the foreground */
    }
  },

  async stopForeground(): Promise<void> {
    try {
      await native?.stopForeground();
    } catch {
      /* ignore */
    }
  },

  /**
   * Calls `onTick` every `intervalMs` from a native thread, even when the screen is off or the app is
   * backgrounded (JS timers stop in those states). Returns a function that stops it.
   */
  startTicker(intervalMs: number, onTick: () => void): () => void {
    if (!native) return () => {};
    const sub = native.addListener('onTick', onTick);
    native.startTicker(intervalMs).catch(() => {});
    return () => {
      sub.remove();
      native?.stopTicker().catch(() => {});
    };
  },

  isIgnoringBatteryOptimizations(): boolean {
    try {
      return native?.isIgnoringBatteryOptimizations() ?? true;
    } catch {
      return true;
    }
  },

  async requestIgnoreBatteryOptimizations(): Promise<void> {
    try {
      await native?.requestIgnoreBatteryOptimizations();
    } catch {
      /* ignore */
    }
  },
};
