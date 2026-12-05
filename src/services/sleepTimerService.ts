import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';
import TrackPlayer from 'react-native-track-player';
import * as audioService from './audioService';

const NytheraAppControl = NativeModules.NytheraAppControl as
  | { closeApp: () => Promise<void> }
  | undefined;

export type SleepTimerAction =
  | 'Pause playback'
  | 'Stop playback'
  | 'Finish current track'
  | 'Close app';

export type SleepTimerState = {
  durationMinutes: number;
  endAt: number | null;
  action: SleepTimerAction;
  trackId: string | null;
  waitingForTrackEnd: boolean;
};

const STORAGE_KEY = '@nythera_sleep_timer';
const listeners = new Set<(timer: SleepTimerState | null) => void>();

let timer: SleepTimerState | null = null;
let interval: ReturnType<typeof setInterval> | null = null;
let restorePromise: Promise<void> | null = null;
let isExecuting = false;

function publish() {
  const snapshot = timer ? { ...timer } : null;
  listeners.forEach((listener) => listener(snapshot));
}

function stopInterval() {
  if (interval !== null) {
    clearInterval(interval);
    interval = null;
  }
}

function persistTimer(next: SleepTimerState | null) {
  const operation = next
    ? AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    : AsyncStorage.removeItem(STORAGE_KEY);
  return operation.catch((error) => {
    console.warn('Failed to persist sleep timer:', error);
    throw error;
  });
}

async function completeTimer(action: SleepTimerAction) {
  if (isExecuting) return;
  isExecuting = true;
  timer = null;
  stopInterval();
  publish();

  try {
    try {
      await persistTimer(null);
    } catch (error) {
      console.warn('Failed to clear completed sleep timer:', error);
    }

    if (action === 'Pause playback') {
      await audioService.pause();
    } else {
      await audioService.stop();
    }

    if (action === 'Close app' && Platform.OS === 'android') {
      if (!NytheraAppControl) {
        throw new Error('Android app-close native module is unavailable.');
      }
      await NytheraAppControl.closeApp();
    }
  } catch (error) {
    console.warn('Failed to apply sleep timer action:', error);
  } finally {
    isExecuting = false;
  }
}

async function tick() {
  if (!timer || timer.waitingForTrackEnd || timer.endAt === null || isExecuting) return;

  if (Date.now() < timer.endAt) {
    publish();
    return;
  }

  if (timer.action !== 'Finish current track') {
    await completeTimer(timer.action);
    return;
  }

  try {
    const activeTrack = await TrackPlayer.getActiveTrack();
    if (!activeTrack) {
      await completeTimer('Stop playback');
      return;
    }

    timer = {
      ...timer,
      endAt: null,
      trackId: activeTrack.id,
      waitingForTrackEnd: true,
    };
    await persistTimer(timer);
    stopInterval();
    publish();
  } catch (error) {
    console.warn('Failed to wait for the current track to finish:', error);
    await completeTimer('Stop playback');
  }
}

function startInterval() {
  stopInterval();
  if (timer && !timer.waitingForTrackEnd) {
    interval = setInterval(() => {
      void tick();
    }, 1000);
  }
}

export function getSleepTimer(): SleepTimerState | null {
  return timer ? { ...timer } : null;
}

export function subscribeToSleepTimer(listener: (timer: SleepTimerState | null) => void) {
  listeners.add(listener);
  listener(getSleepTimer());
  return () => {
    listeners.delete(listener);
  };
}

export function initializeSleepTimer(): Promise<void> {
  if (restorePromise) return restorePromise;

  restorePromise = AsyncStorage.getItem(STORAGE_KEY)
    .then((stored) => {
      if (!stored) return;
      const restored = JSON.parse(stored) as SleepTimerState;
      if (
        typeof restored.durationMinutes !== 'number'
        || (restored.durationMinutes !== -1 && restored.durationMinutes <= 0)
        || !['Pause playback', 'Stop playback', 'Finish current track', 'Close app'].includes(restored.action)
        || (restored.endAt !== null && typeof restored.endAt !== 'number')
        || (restored.trackId !== null && typeof restored.trackId !== 'string')
        || typeof restored.waitingForTrackEnd !== 'boolean'
        || (restored.waitingForTrackEnd && !restored.trackId)
        || (!restored.waitingForTrackEnd && restored.endAt === null)
      ) {
        throw new Error('Stored sleep timer has an invalid format');
      }

      timer = restored;
      publish();
      startInterval();
      void tick();
    })
    .catch((error) => {
      restorePromise = null;
      throw error;
    });

  return restorePromise;
}

export async function startSleepTimer(durationMinutes: number, action: SleepTimerAction) {
  await initializeSleepTimer();
  if (durationMinutes !== -1 && (!Number.isInteger(durationMinutes) || durationMinutes <= 0)) {
    throw new Error('Choose a valid sleep timer duration.');
  }

  const isEndOfTrack = durationMinutes === -1;
  const activeTrack = isEndOfTrack ? await TrackPlayer.getActiveTrack() : null;
  if (isEndOfTrack && !activeTrack) {
    throw new Error('Start playback before setting an end-of-track timer.');
  }

  const nextTimer: SleepTimerState = {
    durationMinutes,
    endAt: isEndOfTrack ? null : Date.now() + durationMinutes * 60_000,
    action,
    trackId: activeTrack?.id ?? null,
    waitingForTrackEnd: isEndOfTrack,
  };
  await persistTimer(nextTimer);
  timer = nextTimer;
  startInterval();
  publish();
}

export async function cancelSleepTimer() {
  await initializeSleepTimer();
  await persistTimer(null);
  timer = null;
  stopInterval();
  publish();
}

export async function onSleepTimerTrackEnded(trackId: string) {
  if (!timer?.waitingForTrackEnd || timer.trackId !== trackId) return;
  await completeTimer(timer.action);
}
