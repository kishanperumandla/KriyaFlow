import { NativeModule, requireOptionalNativeModule } from 'expo';

type Events = {
  onAudio: (e: { data: string }) => void;
  onMicError: (e: { message: string }) => void;
  onTick: (e: { t: number }) => void;
};

declare class PracticeSessionNative extends NativeModule<Events> {
  startForeground(title: string, text: string, withMicrophone: boolean): Promise<void>;
  stopForeground(): Promise<void>;
  startTicker(intervalMs: number): Promise<void>;
  stopTicker(): Promise<void>;
  startMicrophone(sampleRate: number): Promise<void>;
  stopMicrophone(): Promise<void>;
  isIgnoringBatteryOptimizations(): boolean;
  requestIgnoreBatteryOptimizations(): Promise<void>;
}

/** null when running somewhere the native module is not built in (tests, old dev build). */
export default requireOptionalNativeModule<PracticeSessionNative>('PracticeSession');
