import TrackPlayer, { Event } from 'react-native-track-player';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSleepTimer, initializeSleepTimer, onSleepTimerTrackEnded } from './src/services/sleepTimerService';

const QUEUE_STORAGE_KEY = '@nythera_queue';

async function skipInAppQueue(direction) {
  try {
    const savedQueueJson = await AsyncStorage.getItem(QUEUE_STORAGE_KEY);
    if (!savedQueueJson) {
      console.warn('Cannot skip notification track: saved queue is unavailable');
      return;
    }

    const savedQueue = JSON.parse(savedQueueJson);
    if (!Array.isArray(savedQueue.queue) || savedQueue.queue.length === 0) {
      console.warn('Cannot skip notification track: saved queue is empty');
      return;
    }

    const activeTrack = await TrackPlayer.getActiveTrack();
    const activeIndex = activeTrack?.id
      ? savedQueue.queue.findIndex((track) => track.uri === activeTrack.id || track.id === activeTrack.id)
      : -1;
    const currentIndex = activeIndex >= 0
      ? activeIndex
      : Math.max(0, Math.min(savedQueue.queueIndex ?? 0, savedQueue.queue.length - 1));

    if (direction === 'previous' && (await TrackPlayer.getPosition()) > 3) {
      await TrackPlayer.seekTo(0);
      await TrackPlayer.play();
      return;
    }

    if (direction === 'next' && savedQueue.repeat === 'one') {
      await TrackPlayer.seekTo(0);
      await TrackPlayer.play();
      return;
    }

    let nextIndex = currentIndex + (direction === 'next' ? 1 : -1);
    if (nextIndex >= savedQueue.queue.length) {
      if (savedQueue.repeat !== 'all') return;
      nextIndex = 0;
    } else if (nextIndex < 0) {
      nextIndex = savedQueue.repeat === 'all' ? savedQueue.queue.length - 1 : 0;
    }

    const nextTrack = savedQueue.queue[nextIndex];
    if (!nextTrack?.uri) {
      console.warn('Cannot skip notification track: selected queue item has no URI');
      return;
    }

    await TrackPlayer.reset();
    await TrackPlayer.add({
      id: nextTrack.uri,
      url: nextTrack.uri,
      title: nextTrack.title ?? 'Track',
      artist: nextTrack.artist,
      artwork: nextTrack.artwork || nextTrack.albumArt,
    });
    await TrackPlayer.play();
    await AsyncStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify({
      ...savedQueue,
      currentTrack: nextTrack,
      queueIndex: nextIndex,
    }));
  } catch (error) {
    console.warn(`Notification ${direction} track action failed`, error);
  }
}

module.exports = async function() {
  initializeSleepTimer().catch((e) => console.warn('Sleep timer startup error', e));
  TrackPlayer.addEventListener(Event.RemotePlay, () => TrackPlayer.play());
  TrackPlayer.addEventListener(Event.RemotePause, () => TrackPlayer.pause());
  TrackPlayer.addEventListener(Event.RemoteNext, () => skipInAppQueue('next'));
  TrackPlayer.addEventListener(Event.RemotePrevious, () => skipInAppQueue('previous'));
  TrackPlayer.addEventListener(Event.RemoteStop, () => TrackPlayer.destroy());
  TrackPlayer.addEventListener(Event.PlaybackActiveTrackChanged, (event) => {
    if (event.lastTrack?.id) {
      onSleepTimerTrackEnded(event.lastTrack.id).catch((e) => console.warn('Sleep timer track-end error', e));
    }
  });
  TrackPlayer.addEventListener(Event.PlaybackQueueEnded, () => {
    const timer = getSleepTimer();
    if (timer?.waitingForTrackEnd && timer.trackId) {
      onSleepTimerTrackEnded(timer.trackId).catch((e) => console.warn('Sleep timer queue-end error', e));
    }
  });
  TrackPlayer.addEventListener(Event.RemoteSeek, async (data) => {
    try {
      // data.position is in seconds
      await TrackPlayer.seekTo(data.position);
    } catch (e) { console.warn('RemoteSeek error', e); }
  });
  TrackPlayer.addEventListener(Event.RemoteJumpForward, async () => {
    try {
      const pos = await TrackPlayer.getPosition();
      await TrackPlayer.seekTo(pos + 15);
    } catch (e) { console.warn('RemoteJumpForward error', e); }
  });
  TrackPlayer.addEventListener(Event.RemoteJumpBackward, async () => {
    try {
      const pos = await TrackPlayer.getPosition();
      await TrackPlayer.seekTo(Math.max(0, pos - 15));
    } catch (e) { console.warn('RemoteJumpBackward error', e); }
  });
};
