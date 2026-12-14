import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { cueManager } from '../audio/cueManager';

interface AudioSettings {
  volume: number; // 0..1
  setVolume: (v: number) => void;
}

export const useAudioSettings = create<AudioSettings>()(
  persist(
    (set) => ({
      volume: 0.8,
      setVolume: (v) => {
        const volume = Math.min(1, Math.max(0, v));
        cueManager.setVolume(volume);
        set({ volume });
      },
    }),
    {
      name: 'audio-settings-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ volume: s.volume }),
      onRehydrateStorage: () => (s) => s && cueManager.setVolume(s.volume),
    },
  ),
);
