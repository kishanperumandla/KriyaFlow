export interface CueDefinition {
  id: string;
  label: string;
  description: string;
  /** require()d asset, or a { uri } for user-supplied files. */
  source: number | { uri: string };
  builtIn: boolean;
}

const builtIns: CueDefinition[] = [
  { id: 'chime', label: 'Soft chime', description: 'Starts an activity', source: require('../../assets/sounds/chime.wav'), builtIn: true },
  { id: 'temple-bell', label: 'Temple bell', description: 'Completes an activity', source: require('../../assets/sounds/temple-bell.wav'), builtIn: true },
  { id: 'attention', label: 'Gentle reminder', description: 'Om step: nothing heard for a while', source: require('../../assets/sounds/attention.wav'), builtIn: true },
];

const registry = new Map<string, CueDefinition>(builtIns.map((c) => [c.id, c]));

export const cueLibrary = {
  list: () => [...registry.values()],
  get: (id: string) => registry.get(id),
  /** Add or replace a (custom) cue at runtime. */
  register: (cue: CueDefinition) => void registry.set(cue.id, cue),
  unregister: (id: string) => {
    if (!registry.get(id)?.builtIn) registry.delete(id);
  },
};
