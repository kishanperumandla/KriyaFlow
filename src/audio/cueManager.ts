import { AudioPlayer, createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import type { AudioPort } from '../engine/ports';
import { cueLibrary } from './library';

/**
 * Plays cues one at a time. Starting a cue stops any cue still ringing, so
 * sounds never overlap. All failures are swallowed: audio is best-effort and
 * must never affect the practice timing.
 */
export class CueManager implements AudioPort {
  private players = new Map<string, AudioPlayer>();
  private volume = 1;
  private configured = false;

  /** Call once before a session: lets cues play with the screen off and in silent mode. */
  async configure(): Promise<void> {
    if (this.configured) return;
    try {
      await setAudioModeAsync({
        playsInSilentMode: true,
        interruptionMode: 'duckOthers',
        shouldPlayInBackground: true,
        allowsRecording: false,
        shouldRouteThroughEarpiece: false,
      });
      this.configured = true;
    } catch {
      /* keep going: default audio mode still plays */
    }
  }

  setVolume(v: number): void {
    this.volume = Math.min(1, Math.max(0, v));
    for (const p of this.players.values()) p.volume = this.volume;
  }

  /** Load a cue ahead of time so playback starts instantly later. */
  preload(cueId: string): void {
    this.playerFor(cueId);
  }

  play(cueId: string): void {
    try {
      const player = this.playerFor(cueId);
      if (!player) return;
      this.stopAll();
      player.volume = this.volume;
      player.seekTo(0).catch(() => {});
      player.play();
    } catch {
      this.players.delete(cueId); // rebuild on next use
    }
  }

  stopAll(): void {
    for (const p of this.players.values()) {
      try {
        if (p.playing) p.pause();
      } catch {
        /* ignore */
      }
    }
  }

  /** Free native players, e.g. after the session ends. */
  release(): void {
    for (const p of this.players.values()) {
      try {
        p.remove();
      } catch {
        /* ignore */
      }
    }
    this.players.clear();
  }

  private playerFor(cueId: string): AudioPlayer | undefined {
    const existing = this.players.get(cueId);
    if (existing) return existing;
    const def = cueLibrary.get(cueId);
    if (!def) return undefined;
    const p = createAudioPlayer(def.source);
    p.volume = this.volume;
    this.players.set(cueId, p);
    return p;
  }
}

export const cueManager = new CueManager();
