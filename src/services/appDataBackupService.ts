import type { Playlist, Track } from '../types/music';
import { isAppLanguage, type AppLanguage } from '../i18n';

export type BackupEqualizerPreset = {
  name: string;
  gains: number[];
  bassBoost?: number;
};

export type AppDataBackup = {
  format: 'nythera-app-data';
  version: 1;
  exportedAt: string;
  data: {
    playlists: Playlist[];
    tracks: Record<string, Track>;
    equalizer: {
      preset: string;
      gains: number[];
      bassBoost: number;
      enabled: boolean;
      customPresets: BackupEqualizerPreset[];
    };
    language: AppLanguage;
    settings: {
      crossfade: boolean;
      gapless: boolean;
      normalize: boolean;
      autoplay: boolean;
      notifications: boolean;
    };
  };
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function parseGains(value: unknown): number[] {
  if (!Array.isArray(value) || value.length !== 7) {
    throw new Error('Invalid equalizer gains');
  }
  return value.map((gain) => {
    if (typeof gain !== 'number' || !Number.isFinite(gain) || gain < -12 || gain > 12) {
      throw new Error('Invalid equalizer gains');
    }
    return gain;
  });
}

function parseTrack(value: unknown, key: string): Track {
  if (
    !isRecord(value) ||
    value.id !== key ||
    typeof value.title !== 'string' ||
    typeof value.duration !== 'string' ||
    typeof value.durationSec !== 'number' ||
    !Number.isFinite(value.durationSec) ||
    typeof value.uri !== 'string' ||
    typeof value.isFavorite !== 'boolean'
  ) {
    throw new Error('Invalid track entry');
  }

  if (
    (value.mediaLibraryId !== undefined && typeof value.mediaLibraryId !== 'string') ||
    (value.artist !== undefined && typeof value.artist !== 'string') ||
    (value.artwork !== undefined && typeof value.artwork !== 'string') ||
    (value.albumArt !== undefined && typeof value.albumArt !== 'string')
  ) {
    throw new Error('Invalid track metadata');
  }

  return {
    id: key,
    title: value.title,
    duration: value.duration,
    durationSec: value.durationSec,
    uri: value.uri,
    isFavorite: value.isFavorite,
    ...(typeof value.mediaLibraryId === 'string' ? { mediaLibraryId: value.mediaLibraryId } : {}),
    ...(typeof value.artist === 'string' ? { artist: value.artist } : {}),
    ...(typeof value.artwork === 'string' ? { artwork: value.artwork } : {}),
    ...(typeof value.albumArt === 'string' ? { albumArt: value.albumArt } : {}),
  };
}

function parsePlaylist(value: unknown): Playlist {
  if (
    !isRecord(value) ||
    typeof value.id !== 'string' ||
    typeof value.name !== 'string' ||
    typeof value.trackCount !== 'number' ||
    !Number.isFinite(value.trackCount) ||
    typeof value.colorA !== 'string' ||
    typeof value.colorB !== 'string' ||
    typeof value.folderUri !== 'string' ||
    !isStringArray(value.trackIds) ||
    value.isFolder === true
  ) {
    throw new Error('Invalid playlist entry');
  }

  return {
    id: value.id,
    name: value.name,
    trackCount: value.trackCount,
    colorA: value.colorA,
    colorB: value.colorB,
    folderUri: value.folderUri,
    trackIds: value.trackIds,
    isFolder: false,
  };
}

function parseEqualizerPreset(value: unknown): BackupEqualizerPreset {
  if (
    !isRecord(value) ||
    typeof value.name !== 'string' ||
    value.name.trim().length === 0 ||
    (value.bassBoost !== undefined &&
      (typeof value.bassBoost !== 'number' || !Number.isFinite(value.bassBoost) || value.bassBoost < 0 || value.bassBoost > 100))
  ) {
    throw new Error('Invalid custom equalizer preset');
  }

  return {
    name: value.name,
    gains: parseGains(value.gains),
    ...(typeof value.bassBoost === 'number' ? { bassBoost: value.bassBoost } : {}),
  };
}

export function parseAppDataBackup(json: string): AppDataBackup {
  const parsed: unknown = JSON.parse(json);
  if (
    !isRecord(parsed) ||
    parsed.format !== 'nythera-app-data' ||
    parsed.version !== 1 ||
    typeof parsed.exportedAt !== 'string' ||
    !isRecord(parsed.data)
  ) {
    throw new Error('Unsupported app data backup');
  }

  const data = parsed.data;
  if (!Array.isArray(data.playlists) || !isRecord(data.tracks) || !isRecord(data.equalizer) || !isRecord(data.settings)) {
    throw new Error('Invalid app data backup');
  }

  const playlists = data.playlists.map(parsePlaylist);
  const tracks = Object.fromEntries(
    Object.entries(data.tracks).map(([key, track]) => [key, parseTrack(track, key)])
  );
  const language = data.language;
  if (playlists.some((playlist) => playlist.trackIds.some((trackId) => !tracks[trackId]))) {
    throw new Error('Playlist references a missing track');
  }

  const equalizer = data.equalizer;
  if (!Array.isArray(equalizer.customPresets)) {
    throw new Error('Invalid custom equalizer presets');
  }
  const customPresets = equalizer.customPresets.map(parseEqualizerPreset);
  if (
    typeof equalizer.preset !== 'string' ||
    typeof equalizer.bassBoost !== 'number' ||
    !Number.isFinite(equalizer.bassBoost) ||
    equalizer.bassBoost < 0 ||
    equalizer.bassBoost > 100 ||
    typeof equalizer.enabled !== 'boolean'
  ) {
    throw new Error('Invalid equalizer settings');
  }

  const settings = data.settings;
  if (
    !isAppLanguage(language) ||
    typeof settings.crossfade !== 'boolean' ||
    typeof settings.gapless !== 'boolean' ||
    typeof settings.normalize !== 'boolean' ||
    typeof settings.autoplay !== 'boolean' ||
    typeof settings.notifications !== 'boolean'
  ) {
    throw new Error('Invalid app preferences');
  }

  return {
    format: 'nythera-app-data',
    version: 1,
    exportedAt: parsed.exportedAt,
    data: {
      playlists,
      tracks,
      equalizer: {
        preset: equalizer.preset,
        gains: parseGains(equalizer.gains),
        bassBoost: equalizer.bassBoost,
        enabled: equalizer.enabled,
        customPresets,
      },
      language,
      settings: {
        crossfade: settings.crossfade,
        gapless: settings.gapless,
        normalize: settings.normalize,
        autoplay: settings.autoplay,
        notifications: settings.notifications,
      },
    },
  };
}
