import { Practice, SCHEMA_VERSION } from './schema';

export const SHAMBHAVI_ID = 'shambhavi-mahamudra';

/** Built-in Kriyas installed on first launch and restorable from Settings. */
export const seedPractices: Practice[] = [
  {
    id: SHAMBHAVI_ID,
    name: 'Shambhavi Mahamudra',
    description: 'My daily Shambhavi Mahamudra Kriya',
    transitionSeconds: 5,
    schemaVersion: SCHEMA_VERSION,
    steps: [
      { id: 'sukha-pranayama', name: 'Sukha Pranayama', type: 'timer', durationSeconds: 300, startCue: 'chime', completionCue: 'temple-bell' },
      { id: 'om-chanting', name: 'Om Chanting', type: 'repetition', targetRepetitions: 21, detectionMode: 'automatic', silenceTimeoutSeconds: 60, expectedSecondsPerRepetition: 14, startCue: 'chime', completionCue: 'temple-bell' },
      { id: 'flutter-breathing', name: 'Flutter Breathing', type: 'timer', durationSeconds: 300, startCue: 'chime', completionCue: 'temple-bell' },
      { id: 'deep-focus', name: 'Deep Focus', type: 'timer', durationSeconds: 360, startCue: 'chime', completionCue: 'temple-bell' },
    ],
  },
];
