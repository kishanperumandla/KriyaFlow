import { Practice, SCHEMA_VERSION, Step } from './schema';
import { newId } from './ids';

/** Pure helpers used by the editor and the library; all return new objects. */

export function blankPractice(): Practice {
  return {
    id: newId('practice'),
    name: 'New practice',
    description: '',
    transitionSeconds: 5,
    schemaVersion: SCHEMA_VERSION,
    steps: [newStep('timer')],
  };
}

export function newStep(type: Step['type']): Step {
  const base = { id: newId('step'), name: type === 'timer' ? 'Timer' : type === 'repetition' ? 'Repetitions' : 'Activity', startCue: 'chime', completionCue: 'temple-bell' };
  switch (type) {
    case 'timer':
      return { ...base, type, durationSeconds: 300 };
    case 'repetition':
      return { ...base, type, targetRepetitions: 21, detectionMode: 'automatic', silenceTimeoutSeconds: 60, expectedSecondsPerRepetition: 14 };
    case 'manual':
      return { ...base, type };
  }
}

/** Change a step's type, keeping its name and cues. */
export function changeStepType(step: Step, type: Step['type']): Step {
  if (step.type === type) return step;
  const fresh = newStep(type);
  return { ...fresh, id: step.id, name: step.name, startCue: step.startCue, completionCue: step.completionCue } as Step;
}

/** How a step is measured, in the words the user sees. Maps onto the stored step types. */
export type Measure = 'time' | 'count' | 'chant' | 'done';

export const measureLabels: Record<Measure, string> = {
  time: 'By time',
  count: 'By count (I tap +)',
  chant: 'By chanting (app listens)',
  done: 'Until I tap Done',
};
export const measureShort: Record<Measure, string> = { time: 'By time', count: 'By count', chant: 'By chanting', done: 'Until Done' };

export function measureOf(step: Step): Measure {
  if (step.type === 'timer') return 'time';
  if (step.type === 'manual') return 'done';
  return step.detectionMode === 'automatic' ? 'chant' : 'count';
}

export function setMeasure(step: Step, m: Measure): Step {
  if (measureOf(step) === m) return step;
  if (m === 'time') return changeStepType(step, 'timer');
  if (m === 'done') return changeStepType(step, 'manual');
  const rep = step.type === 'repetition' ? step : (changeStepType(step, 'repetition') as Extract<Step, { type: 'repetition' }>);
  return { ...rep, detectionMode: m === 'chant' ? 'automatic' : 'manual' };
}

export function duplicatePractice(p: Practice): Practice {
  return {
    ...JSON.parse(JSON.stringify(p)),
    id: newId('practice'),
    name: `${p.name} copy`,
    steps: p.steps.map((s) => ({ ...JSON.parse(JSON.stringify(s)), id: newId('step') })),
  };
}

export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length || from === to) return list;
  const copy = list.slice();
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy;
}
