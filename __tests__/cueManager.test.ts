const created: any[] = [];
jest.mock('expo-audio', () => ({
  setAudioModeAsync: jest.fn(() => Promise.resolve()),
  createAudioPlayer: jest.fn((source: unknown) => {
    const p: any = {
      source, volume: 1, playing: false, seeks: 0, plays: 0, removed: false,
      play() { if (p.failPlay) throw new Error('native'); p.playing = true; p.plays++; },
      pause() { p.playing = false; },
      seekTo() { p.seeks++; return Promise.resolve(); },
      remove() { p.removed = true; },
    };
    created.push(p);
    return p;
  }),
}));

import { CueManager } from '../src/audio/cueManager';
import { cueLibrary } from '../src/audio/library';
import { setAudioModeAsync } from 'expo-audio';

beforeEach(() => { created.length = 0; });

describe('CueManager', () => {
  it('plays a cue from the start at the set volume', () => {
    const m = new CueManager();
    m.setVolume(0.5);
    m.play('chime');
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ playing: true, volume: 0.5, seeks: 1 });
  });

  it('never overlaps: starting a cue stops the one still ringing', () => {
    const m = new CueManager();
    m.play('temple-bell');
    m.play('chime');
    const [bell, chime] = created;
    expect(bell.playing).toBe(false);
    expect(chime.playing).toBe(true);
  });

  it('reuses players and replays from the start', () => {
    const m = new CueManager();
    m.play('chime');
    m.play('chime');
    expect(created).toHaveLength(1);
    expect(created[0].plays).toBe(2);
    expect(created[0].seeks).toBe(2);
  });

  it('clamps volume and applies it to loaded players', () => {
    const m = new CueManager();
    m.play('chime');
    m.setVolume(5);
    expect(created[0].volume).toBe(1);
    m.setVolume(-1);
    expect(created[0].volume).toBe(0);
  });

  it('ignores unknown cues without throwing', () => {
    const m = new CueManager();
    expect(() => m.play('does-not-exist')).not.toThrow();
    expect(created).toHaveLength(0);
  });

  it('swallows native playback errors and rebuilds the player next time', () => {
    const m = new CueManager();
    m.play('chime');
    created[0].failPlay = true;
    expect(() => m.play('chime')).not.toThrow();
    m.play('chime');
    expect(created).toHaveLength(2);
    expect(created[1].playing).toBe(true);
  });

  it('configures background-capable, silent-mode audio only once', async () => {
    const m = new CueManager();
    await m.configure();
    await m.configure();
    expect(setAudioModeAsync).toHaveBeenCalledTimes(1);
    expect(setAudioModeAsync).toHaveBeenCalledWith(
      expect.objectContaining({ playsInSilentMode: true, shouldPlayInBackground: true }),
    );
  });

  it('release removes all native players', () => {
    const m = new CueManager();
    m.play('chime');
    m.play('temple-bell');
    m.release();
    expect(created.every((p) => p.removed)).toBe(true);
  });
});

describe('cueLibrary', () => {
  it('has the three built-in cues and protects them from removal', () => {
    expect(cueLibrary.list().map((c) => c.id)).toEqual(expect.arrayContaining(['chime', 'temple-bell', 'attention']));
    cueLibrary.unregister('chime');
    expect(cueLibrary.get('chime')).toBeDefined();
  });

  it('supports custom cues', () => {
    cueLibrary.register({ id: 'mine', label: 'Mine', description: '', source: { uri: 'file:///x.mp3' }, builtIn: false });
    expect(cueLibrary.get('mine')).toBeDefined();
    cueLibrary.unregister('mine');
    expect(cueLibrary.get('mine')).toBeUndefined();
  });
});
