import native from '../../modules/practice-session';
import { decodePcm16 } from '../platform/pcm';
import { DetectorConfig, DetectorHandlers, OmDetector } from './omDetector';

export type Sensitivity = 'low' | 'normal' | 'high';
/** How far above the room's noise a chant must be. Higher sensitivity = smaller margin. */
export const sensitivityMarginDb: Record<Sensitivity, number> = { low: 14, normal: 10, high: 6 };

/**
 * Connects the native microphone stream to an OmDetector. Audio is analysed in memory
 * and discarded: nothing is written to disk or sent anywhere.
 */
export class MicListener {
  private detector: OmDetector | null = null;
  private subs: { remove(): void }[] = [];
  listening = false;

  /** Returns false if the native module is unavailable. Errors are reported via onError. */
  async start(handlers: DetectorHandlers & { onError?: (m: string) => void }, config: Partial<DetectorConfig> = {}): Promise<boolean> {
    if (!native || this.listening) return this.listening;
    const { onError, ...detectorHandlers } = handlers;
    const sampleRate = 16000;
    this.detector = new OmDetector(detectorHandlers, { sampleRate, ...config });
    this.subs = [
      native.addListener('onAudio', (e) => this.detector?.push(decodePcm16(e.data))),
      native.addListener('onMicError', (e) => {
        this.listening = false;
        onError?.(e.message);
      }),
    ];
    this.listening = true;
    try {
      await native.startMicrophone(sampleRate);
    } catch (e: any) {
      this.listening = false;
      onError?.(e?.message ?? 'Microphone could not start');
      this.cleanup();
      return false;
    }
    return true;
  }

  /** Ignore the mic for a while, e.g. while one of our own cues is playing. */
  suppressFor(ms: number) {
    this.detector?.suppressFor(ms);
  }

  async stop() {
    if (!this.listening && !this.detector) return;
    this.listening = false;
    this.detector?.flush();
    try {
      await native?.stopMicrophone();
    } catch {
      /* ignore */
    }
    this.cleanup();
  }

  private cleanup() {
    this.subs.forEach((s) => s.remove());
    this.subs = [];
    this.detector = null;
  }
}
