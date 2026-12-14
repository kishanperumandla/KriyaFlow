import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Vibration } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { Practice } from '../domain/schema';
import { newId } from '../domain/ids';
import { PracticeSession, SessionEvent, SessionState } from '../engine/session';
import { systemClock } from '../engine/ports';
import { cueManager } from '../audio/cueManager';
import { androidSession } from '../platform/androidSession';
import { MicListener, sensitivityMarginDb } from '../detection/micListener';
import { historyStore, sessionStore } from './services';
import { useAppSettings } from './appSettings';

export type MicStatus = 'not-needed' | 'off' | 'listening' | 'denied' | 'error';

const TICK_MS = 250;
const CHECKPOINT_MS = 2000;
/** Ignore the microphone briefly after our own cues so they cannot be mistaken for chanting. */
const CUE_SUPPRESS_MS = 3000;

export interface Runner {
  state: SessionState | null;
  mic: MicStatus;
  micMessage?: string;
  /** Seconds of the chant currently being heard (0 when quiet). */
  chantingSeconds: number;
  /** True for ~1 s after a repetition was counted, for a subtle visual pulse. */
  justCounted: number;
  pause(): void;
  resume(): void;
  stop(): void;
  setRepetitions(n: number): void;
  finishStep(): void;
}

/** Wires the engine to audio, the Android service, the microphone detector and storage. */
export function useSessionRunner(practice: Practice, resume: boolean): Runner {
  const [state, setState] = useState<SessionState | null>(null);
  const [mic, setMic] = useState<MicStatus>('not-needed');
  const [micMessage, setMicMessage] = useState<string>();
  const [chantingSeconds, setChanting] = useState(0);
  const [justCounted, setJustCounted] = useState(0);
  const sessionRef = useRef<PracticeSession | null>(null);

  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    let appSub: { remove(): void } | undefined;
    let stopNativeTick: (() => void) | undefined;
    let unsubscribe: (() => void) | undefined;
    const listener = new MicListener();
    const startedAt = Date.now();
    let stepsDone = 0;
    let micGranted = false;
    let micWanted = false;
    let lastCheckpoint = 0;
    let finished = false;
    const needsMic = practice.steps.some((s) => s.type === 'repetition' && s.detectionMode === 'automatic');
    let session: PracticeSession;

    const vibrate = (ms: number) => {
      if (useAppSettings.getState().vibration) Vibration.vibrate(ms);
    };

    const startMic = async () => {
      if (micWanted || !micGranted) return;
      micWanted = true;
      const margin = sensitivityMarginDb[useAppSettings.getState().omSensitivity];
      const ok = await listener.start(
        {
          onChant: () => {
            session.addRepetition();
            setJustCounted(Date.now());
          },
          onFrame: (f) => {
            if (Math.round(f.atMs / 32) % 6 === 0) setChanting(Math.round(f.chantSeconds)); // ~5 updates/s
          },
          onError: (m) => {
            micWanted = false;
            setMic('error');
            setMicMessage(m);
          },
        },
        { marginDb: margin },
      );
      if (ok && !disposed) {
        listener.suppressFor(CUE_SUPPRESS_MS);
        setMic('listening');
      } else if (!ok) {
        micWanted = false;
        setMic('error');
      }
    };

    const stopMic = async () => {
      if (!micWanted && !listener.listening) return;
      micWanted = false;
      setChanting(0);
      await listener.stop();
      if (!disposed) setMic((m) => (m === 'listening' ? 'off' : m));
    };

    /** Microphone runs only while an automatic repetition step is actively running. */
    const syncMic = (s: SessionState) => {
      const want = s.status === 'running' && s.step.type === 'repetition' && s.step.detectionMode === 'automatic';
      if (want) startMic();
      else stopMic();
    };

    const finish = async (s: SessionState) => {
      if (finished) return;
      finished = true;
      clearInterval(timer);
      stopNativeTick?.();
      await stopMic();
      await sessionStore.clear();
      await historyStore.add({
        id: newId('h'),
        practiceId: practice.id,
        practiceName: practice.name,
        startedAt,
        endedAt: Date.now(),
        status: s.status === 'completed' ? 'completed' : 'stopped',
        stepsCompleted: stepsDone,
        stepCount: practice.steps.length,
      });
      deactivateKeepAwake('practice');
      await androidSession.stopForeground();
    };

    const onEvent = (s: SessionState, e?: SessionEvent) => {
      if (disposed) return;
      setState(s);
      if (e?.type === 'step-started') {
        vibrate(150);
        androidSession.startForeground(practice.name, `${s.step.name} · step ${s.stepIndex + 1} of ${s.stepCount}`, micGranted && needsMic);
        if (listener.listening) listener.suppressFor(CUE_SUPPRESS_MS);
      }
      if (e?.type === 'step-completed') {
        stepsDone++;
        vibrate(400);
      }
      if (e?.type === 'silence' && listener.listening) listener.suppressFor(CUE_SUPPRESS_MS);

      if (s.status === 'completed' || s.status === 'stopped' || s.status === 'error') {
        finish(s);
        return;
      }
      syncMic(s);
      const now = Date.now();
      if (e || now - lastCheckpoint > CHECKPOINT_MS) {
        lastCheckpoint = now;
        sessionStore.save(session.snapshot());
      }
    };

    (async () => {
      await cueManager.configure();
      for (const step of practice.steps) {
        if (step.startCue) cueManager.preload(step.startCue);
        if (step.completionCue) cueManager.preload(step.completionCue);
      }
      if (needsMic) {
        micGranted = await androidSession.ensureMicrophonePermission();
        if (!micGranted) {
          setMic('denied');
          setMicMessage('Microphone access is off, so repetitions will not be counted automatically. Use the + button to count.');
        } else setMic('off');
      }
      await androidSession.ensureNotificationPermission();
      await androidSession.startForeground(practice.name, 'Starting…', micGranted && needsMic);
      await activateKeepAwakeAsync('practice');
      if (disposed) return;

      session = new PracticeSession(practice, systemClock, cueManager);
      sessionRef.current = session;
      unsubscribe = session.subscribe(onEvent);
      const snap = resume ? await sessionStore.load() : null;
      if (snap && snap.practiceId === practice.id) {
        stepsDone = snap.stepIndex;
        session.restore(snap);
      } else {
        session.start();
      }
      timer = setInterval(() => session.tick(), TICK_MS); // while the screen is on
      stopNativeTick = androidSession.startTicker(TICK_MS, () => session.tick()); // also when it is off
      appSub = AppState.addEventListener('change', (st) => {
        if (st === 'active') session.tick(); // catch up immediately after returning
      });
    })();

    return () => {
      disposed = true;
      clearInterval(timer);
      stopNativeTick?.();
      appSub?.remove();
      unsubscribe?.();
      const s = sessionRef.current;
      if (s && !finished) {
        // Leaving the screen on purpose ends the session; an app kill never gets here and keeps its checkpoint.
        s.stop();
        const st = s.getState();
        finished = true;
        listener.stop();
        sessionStore.clear();
        historyStore.add({ id: newId('h'), practiceId: practice.id, practiceName: practice.name, startedAt, endedAt: Date.now(), status: 'stopped', stepsCompleted: stepsDone, stepCount: st.stepCount });
        deactivateKeepAwake('practice');
        androidSession.stopForeground();
      }
      setTimeout(() => cueManager.release(), 7000); // let a final bell ring out
    };
  }, [practice, resume]);

  const s = () => sessionRef.current;
  return {
    state,
    mic,
    micMessage,
    chantingSeconds,
    justCounted,
    pause: useCallback(() => s()?.pause(), []),
    resume: useCallback(() => s()?.resume(), []),
    stop: useCallback(() => s()?.stop(), []),
    setRepetitions: useCallback((n: number) => s()?.setRepetitions(n), []),
    finishStep: useCallback(() => s()?.finishStep(), []),
  };
}
