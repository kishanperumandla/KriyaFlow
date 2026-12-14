import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { Sensitivity } from '../detection/micListener';

interface AppSettings {
  vibration: boolean;
  omSensitivity: Sensitivity;
  /** Seconds of no touch before the screen dims during a session. 0 = never dim. */
  dimAfterSeconds: number;
  set: (patch: Partial<Omit<AppSettings, 'set'>>) => void;
}

export const useAppSettings = create<AppSettings>()(
  persist(
    (set) => ({
      vibration: false,
      omSensitivity: 'normal',
      dimAfterSeconds: 20,
      set: (patch) => set(patch),
    }),
    {
      name: 'app-settings-v1',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ vibration, omSensitivity, dimAfterSeconds }) => ({ vibration, omSensitivity, dimAfterSeconds }),
    },
  ),
);
