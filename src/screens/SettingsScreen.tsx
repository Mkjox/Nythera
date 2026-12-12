import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Alert, BackHandler, Pressable, View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import i18n, { APP_LANGUAGES, APP_LANGUAGE_STORAGE_KEY, changeAppLanguage, isAppLanguage, type AppLanguage } from '../i18n';
import { colors, spacing, radius, typography } from '../theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as audioService from '../services/audioService';
import { getSleepTimer, subscribeToSleepTimer } from '../services/sleepTimerService';
import type { SleepTimerState } from '../services/sleepTimerService';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useLibrary } from '../store/MusicProvider';
import type { Playlist, Track } from '../types/music';
import { parseAppDataBackup, type AppDataBackup } from '../services/appDataBackupService';

const PLAYLISTS_STORAGE_KEY = '@nythera_playlists';
const TRACKS_STORAGE_KEY = '@nythera_tracks';
const EQUALIZER_STORAGE_KEY = '@nythera_equalizer_settings';

type ToggleRowProps = { label: string; sub?: string; value: boolean; onToggle: () => void };
const ToggleRow = ({ label, sub, value, onToggle }: ToggleRowProps) => (
  <TouchableOpacity style={styles.toggleRow} onPress={onToggle} activeOpacity={0.7}>
    <View style={{ flex: 1 }}>
      <Text style={styles.toggleLabel}>{label}</Text>
      {sub && <Text style={styles.toggleSub}>{sub}</Text>}
    </View>
    <View style={[styles.toggle, value && styles.toggleOn]}>
      <View style={[styles.toggleThumb, value && styles.toggleThumbOn]} />
    </View>
  </TouchableOpacity>
);

type NavRowProps = { icon: string; label: string; value?: string; onPress: () => void; danger?: boolean; disabled?: boolean };
const NavRow = ({ icon, label, value, onPress, danger, disabled }: NavRowProps) => (
  <TouchableOpacity style={styles.navRow} onPress={onPress} activeOpacity={0.7} disabled={disabled}>
    <View style={[styles.navIcon, danger && { backgroundColor: colors.red + '22' }]}>
      <Ionicons name={icon as any} size={18} color={danger ? colors.red : colors.accentLight} />
    </View>
    <Text style={[styles.navLabel, danger && { color: colors.red }]}>{label}</Text>
    <View style={styles.navRight}>
      {value && <Text style={styles.navValue}>{value}</Text>}
      {!danger && <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />}
    </View>
  </TouchableOpacity>
);

export default function SettingsScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const { playlists, tracks, dispatch } = useLibrary();
  const [crossfade, setCrossfade] = useState(true);
  const [gapless, setGapless] = useState(false);
  const [normalize, setNormalize] = useState(true);
  const [autoplay, setAutoplay] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [openPlayerOnPlay, setOpenPlayerOnPlay] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [sleepTimer, setSleepTimer] = useState<SleepTimerState | null>(getSleepTimer());
  const [languagePickerVisible, setLanguagePickerVisible] = useState(false);
  const [changingLanguage, setChangingLanguage] = useState(false);
  const [dataBusy, setDataBusy] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const successToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pendingBackup, setPendingBackup] = useState<AppDataBackup | null>(null);
  const currentLanguage: AppLanguage = isAppLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'en';

  // Persistence keys
  const KEYS = {
    OPEN_PLAYER: '@nythera_open_player_on_play',
    CROSSF: '@nythera_crossfade',
    GAPLESS: '@nythera_gapless',
    NORMALIZE: '@nythera_normalize',
    AUTOPLAY: '@nythera_autoplay',
    NOTIFS: '@nythera_media_notifications',
  } as const;

  const showSuccessToast = useCallback((message: string) => {
    if (successToastTimer.current) clearTimeout(successToastTimer.current);
    setSuccessToast(message);
    successToastTimer.current = setTimeout(() => {
      setSuccessToast(null);
      successToastTimer.current = null;
    }, 2600);
  }, []);

  useEffect(() => () => {
    if (successToastTimer.current) clearTimeout(successToastTimer.current);
  }, []);

  useFocusEffect(useCallback(() => {
    let active = true;
    AsyncStorage.getItem('@nythera_playback_speed').then((storedSpeed) => {
      const parsedSpeed = storedSpeed ? Number(storedSpeed) : 1;
      if (active && [0.5, 0.75, 1, 1.25, 1.5, 2].includes(parsedSpeed)) setPlaybackSpeed(parsedSpeed);
    }).catch((e) => console.warn('Failed to load playback speed', e));
    return () => { active = false; };
  }, []));

  useEffect(() => {
    return subscribeToSleepTimer(setSleepTimer);
  }, []);

  useEffect(() => {
    if (!languagePickerVisible && !pendingBackup) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (changingLanguage) return true;
      if (pendingBackup) setPendingBackup(null);
      else setLanguagePickerVisible(false);
      return true;
    });
    return () => subscription.remove();
  }, [languagePickerVisible, pendingBackup, changingLanguage]);

  useEffect(() => {
    (async () => {
      try {
        const [openVal, crossVal, gapVal, normVal, autoVal, notifVal] = await Promise.all([
          AsyncStorage.getItem(KEYS.OPEN_PLAYER),
          AsyncStorage.getItem(KEYS.CROSSF),
          AsyncStorage.getItem(KEYS.GAPLESS),
          AsyncStorage.getItem(KEYS.NORMALIZE),
          AsyncStorage.getItem(KEYS.AUTOPLAY),
          AsyncStorage.getItem(KEYS.NOTIFS),
        ]);

        if (openVal !== null) setOpenPlayerOnPlay(openVal === '1');
        if (crossVal !== null) setCrossfade(crossVal === '1');
        if (gapVal !== null) setGapless(gapVal === '1');
        if (normVal !== null) setNormalize(normVal === '1');
        if (autoVal !== null) setAutoplay(autoVal === '1');
        if (notifVal !== null) {
          const notificationsEnabled = notifVal === '1';
          setNotifications(notificationsEnabled);
          await audioService.setMediaNotificationEnabled(notificationsEnabled);
        }
      } catch (e) {
        console.warn('Failed to load settings', e);
      }
    })();
  }, []);

  const toggleOpenPlayer = useCallback(async () => {
    try {
      const next = !openPlayerOnPlay;
      setOpenPlayerOnPlay(next);
      await AsyncStorage.setItem(KEYS.OPEN_PLAYER, next ? '1' : '0');
    } catch (e) {
      console.warn('Failed to persist open-player setting', e);
    }
  }, [openPlayerOnPlay]);

  const toggleCrossfade = useCallback(async () => {
    try {
      const next = !crossfade;
      setCrossfade(next);
      await AsyncStorage.setItem(KEYS.CROSSF, next ? '1' : '0');
    } catch (e) { console.warn('Failed to persist crossfade', e); }
  }, [crossfade]);

  const toggleGapless = useCallback(async () => {
    try {
      const next = !gapless;
      setGapless(next);
      await AsyncStorage.setItem(KEYS.GAPLESS, next ? '1' : '0');
    } catch (e) { console.warn('Failed to persist gapless', e); }
  }, [gapless]);

  const toggleNormalize = useCallback(async () => {
    try {
      const next = !normalize;
      setNormalize(next);
      await AsyncStorage.setItem(KEYS.NORMALIZE, next ? '1' : '0');
    } catch (e) { console.warn('Failed to persist normalize', e); }
  }, [normalize]);

  const toggleAutoplay = useCallback(async () => {
    try {
      const next = !autoplay;
      setAutoplay(next);
      await AsyncStorage.setItem(KEYS.AUTOPLAY, next ? '1' : '0');
    } catch (e) { console.warn('Failed to persist autoplay', e); }
  }, [autoplay]);

  const toggleNotifications = useCallback(async () => {
    try {
      const next = !notifications;
      setNotifications(next);
      await AsyncStorage.setItem(KEYS.NOTIFS, next ? '1' : '0');
      await audioService.setMediaNotificationEnabled(next);
    } catch (e) { console.warn('Failed to persist notifications', e); }
  }, [notifications]);

  const handleLanguageChange = useCallback(async (language: AppLanguage) => {
    if (changingLanguage) return;
    if (language === currentLanguage) {
      setLanguagePickerVisible(false);
      return;
    }

    setChangingLanguage(true);
    try {
      await changeAppLanguage(language);
      setLanguagePickerVisible(false);
    } catch (error) {
      console.warn('Failed to change app language:', error);
      Alert.alert(t('settings.languageSaveFailed'));
    } finally {
      setChangingLanguage(false);
    }
  }, [changingLanguage, currentLanguage, t]);

  const handleExportData = useCallback(async () => {
    if (dataBusy) return;
    setDataBusy(true);
    try {
      const settingsKeys = [KEYS.CROSSF, KEYS.GAPLESS, KEYS.NORMALIZE, KEYS.AUTOPLAY, KEYS.NOTIFS, APP_LANGUAGE_STORAGE_KEY, EQUALIZER_STORAGE_KEY];
      const storedSettings = new Map(await AsyncStorage.multiGet(settingsKeys));
      const exportedPlaylists = playlists
        .filter((playlist) => playlist.isFolder === false || !playlist.folderUri)
        .map((playlist) => {
          const trackIds = playlist.trackIds.filter((trackId) => !!tracks[trackId]);
          return { ...playlist, isFolder: false, trackIds, trackCount: trackIds.length };
        });
      const exportedTracks: Record<string, Track> = {};
      for (const playlist of exportedPlaylists) {
        for (const trackId of playlist.trackIds) exportedTracks[trackId] = tracks[trackId];
      }

      const equalizerJson = storedSettings.get(EQUALIZER_STORAGE_KEY);
      const savedEqualizer = equalizerJson
        ? JSON.parse(equalizerJson)
        : { preset: 'Custom', gains: [0, 3, -2, 0, 2, 4, 1], bassBoost: 40, enabled: true, customPresets: [] };
      const equalizer = {
        ...savedEqualizer,
        customPresets: Array.isArray(savedEqualizer.customPresets) ? savedEqualizer.customPresets : [],
      };
      const languageValue = storedSettings.get(APP_LANGUAGE_STORAGE_KEY);
      const language = isAppLanguage(languageValue) ? languageValue : currentLanguage;
      const readSwitch = (key: string, fallback: boolean) => {
        const value = storedSettings.get(key);
        return value === null ? fallback : value === '1';
      };
      const backup = parseAppDataBackup(JSON.stringify({
        format: 'nythera-app-data',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: {
          playlists: exportedPlaylists,
          tracks: exportedTracks,
          equalizer,
          language,
          settings: {
            crossfade: readSwitch(KEYS.CROSSF, crossfade),
            gapless: readSwitch(KEYS.GAPLESS, gapless),
            normalize: readSwitch(KEYS.NORMALIZE, normalize),
            autoplay: readSwitch(KEYS.AUTOPLAY, autoplay),
            notifications: readSwitch(KEYS.NOTIFS, notifications),
          },
        },
      }));

      const filename = `nythera-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      const backupJson = JSON.stringify(backup, null, 2);
      if (Platform.OS === 'android') {
        const directory = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!directory.granted || !directory.directoryUri) return;
        const fileUri = await FileSystem.StorageAccessFramework.createFileAsync(
          directory.directoryUri,
          filename,
          'application/json'
        );
        await FileSystem.writeAsStringAsync(fileUri, backupJson, {
          encoding: FileSystem.EncodingType.UTF8,
        });
        showSuccessToast(t('settings.dataExportSaved'));
        return;
      }

      if (!FileSystem.cacheDirectory) throw new Error('Cache directory is unavailable');
      const fileUri = `${FileSystem.cacheDirectory}${filename}`;
      await FileSystem.writeAsStringAsync(fileUri, backupJson, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      if (!(await Sharing.isAvailableAsync())) throw new Error('File sharing is unavailable');
      await Sharing.shareAsync(fileUri, {
        mimeType: 'application/json',
        dialogTitle: t('settings.exportData'),
        UTI: 'public.json',
      });
      showSuccessToast(t('settings.dataExportSaved'));
    } catch (error) {
      console.warn('Failed to export app data:', error);
      Alert.alert(t('settings.dataExportFailed'));
    } finally {
      setDataBusy(false);
    }
  }, [dataBusy, playlists, tracks, currentLanguage, crossfade, gapless, normalize, autoplay, notifications, showSuccessToast, t]);

  const applyBackup = useCallback(async (backup: AppDataBackup) => {
    setDataBusy(true);
    try {
      const mergedTracks: Record<string, Track> = { ...backup.data.tracks, ...tracks };
      const mergedPlaylistMap = new Map<string, Playlist>(playlists.map((playlist) => [playlist.id, playlist]));

      for (const imported of backup.data.playlists) {
        const existing = mergedPlaylistMap.get(imported.id);
        if (existing?.isFolder) throw new Error('A device folder conflicts with an imported playlist');
        const trackIds = [...new Set([...(existing?.trackIds ?? []), ...imported.trackIds])];
        mergedPlaylistMap.set(imported.id, {
          ...(existing ?? imported),
          isFolder: false,
          trackIds,
          trackCount: trackIds.length,
        });
      }

      const mergedPlaylists = [...mergedPlaylistMap.values()];
      const { equalizer, settings, language } = backup.data;
      await AsyncStorage.multiSet([
        [PLAYLISTS_STORAGE_KEY, JSON.stringify(mergedPlaylists)],
        [TRACKS_STORAGE_KEY, JSON.stringify(mergedTracks)],
        [EQUALIZER_STORAGE_KEY, JSON.stringify(equalizer)],
        [KEYS.CROSSF, settings.crossfade ? '1' : '0'],
        [KEYS.GAPLESS, settings.gapless ? '1' : '0'],
        [KEYS.NORMALIZE, settings.normalize ? '1' : '0'],
        [KEYS.AUTOPLAY, settings.autoplay ? '1' : '0'],
        [KEYS.NOTIFS, settings.notifications ? '1' : '0'],
      ]);
      await changeAppLanguage(language);

      dispatch({ type: 'SET_LIBRARY', tracks: mergedTracks, playlists: mergedPlaylists });
      setCrossfade(settings.crossfade);
      setGapless(settings.gapless);
      setNormalize(settings.normalize);
      setAutoplay(settings.autoplay);
      setNotifications(settings.notifications);

      await audioService.setEqualizerEnabled(equalizer.enabled);
      await audioService.setEqualizerPreset(equalizer.gains);
      for (const [index, gain] of equalizer.gains.entries()) {
        await audioService.setEqualizerBand(index, gain);
      }
      await audioService.setBassBoost(equalizer.bassBoost);
      await audioService.setMediaNotificationEnabled(settings.notifications);
      showSuccessToast(t('settings.dataImportSuccess'));
    } catch (error) {
      console.warn('Failed to import app data:', error);
      Alert.alert(t('settings.dataImportFailed'));
    } finally {
      setDataBusy(false);
    }
  }, [tracks, playlists, dispatch, showSuccessToast, t]);

  const confirmImport = useCallback(() => {
    if (!pendingBackup) return;
    const backup = pendingBackup;
    setPendingBackup(null);
    void applyBackup(backup);
  }, [pendingBackup, applyBackup]);

  const handleImportData = useCallback(async () => {
    if (dataBusy) return;
    setDataBusy(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;

      const selectedFile = result.assets[0];
      if (!selectedFile) throw new Error('No backup file was selected');
      const json = await FileSystem.readAsStringAsync(selectedFile.uri);
      setPendingBackup(parseAppDataBackup(json));
    } catch (error) {
      console.warn('Failed to read app data backup:', error);
      Alert.alert(t('settings.dataImportFailed'));
    } finally {
      setDataBusy(false);
    }
  }, [dataBusy, applyBackup, t]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('settings.title')}</Text>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* Playback */}
        <Text style={styles.section}>{t('settings.playback')}</Text>
        <View style={styles.card}>
          <ToggleRow label={t('settings.crossfade')} sub={t('settings.crossfadeSubtitle')} value={crossfade} onToggle={toggleCrossfade} />
          <View style={styles.divider} />
          <ToggleRow label={t('settings.gapless')} sub={t('settings.gaplessSubtitle')} value={gapless} onToggle={toggleGapless} />
          <View style={styles.divider} />
          <ToggleRow label={t('settings.normalization')} sub={t('settings.normalizationSubtitle')} value={normalize} onToggle={toggleNormalize} />
          <View style={styles.divider} />
          <ToggleRow label={t('settings.autoplay')} sub={t('settings.autoplaySubtitle')} value={autoplay} onToggle={toggleAutoplay} />
          <View style={styles.divider} />
          <NavRow icon="speedometer-outline" label={t('settings.playbackSpeed')} value={`${playbackSpeed}×`} onPress={() => navigation.navigate('PlaybackSpeed')} />
          <View style={styles.divider} />
          <NavRow icon="options-outline" label={t('settings.equalizer')} onPress={() => navigation.navigate('Equalizer')} />
        </View>

        {/* Language */}
        <Text style={styles.section}>{t('settings.languageSection')}</Text>
        <View style={styles.card}>
          <NavRow
            icon="language-outline"
            label={t('settings.language')}
            value={t(`settings.language${currentLanguage === 'en' ? 'English' : currentLanguage === 'tr' ? 'Turkish' : 'Russian'}`)}
            onPress={() => setLanguagePickerVisible(true)}
          />
        </View>

        {/* App data */}
        <Text style={styles.section}>{t('settings.dataManagement')}</Text>
        <View style={styles.card}>
          <NavRow
            icon="share-outline"
            label={t('settings.exportData')}
            value={dataBusy ? t('settings.working') : undefined}
            onPress={handleExportData}
            disabled={dataBusy}
          />
          <View style={styles.divider} />
          <NavRow
            icon="download-outline"
            label={t('settings.importData')}
            value={dataBusy ? t('settings.working') : undefined}
            onPress={handleImportData}
            disabled={dataBusy}
          />
          <Text style={styles.dataBackupNote}>{t('settings.dataBackupSubtitle')}</Text>
        </View>

        {/* Sleep Timer */}
        <Text style={styles.section}>{t('settings.sleepTimerSection')}</Text>
        <View style={styles.card}>
          <NavRow
            icon="moon-outline"
            label={t('settings.sleepTimer')}
            value={
              sleepTimer
                ? sleepTimer.waitingForTrackEnd
                  ? t('settings.endOfTrack')
                  : t('settings.minutes', { count: Math.ceil(Math.max(0, (sleepTimer.endAt ?? Date.now()) - Date.now()) / 60_000) })
                : t('settings.off')
            }
            onPress={() => navigation.navigate('SleepTimer')}
          />
        </View>

        {/* Notifications */}
        <Text style={styles.section}>{t('settings.notifications')}</Text>
        <View style={styles.card}>
          <ToggleRow label={t('settings.mediaNotification')} sub={t('settings.mediaNotificationSubtitle')} value={notifications} onToggle={toggleNotifications} />
        </View>

        {/* About */}
        <Text style={styles.section}>{t('settings.about')}</Text>
        <View style={styles.card}>
          <NavRow icon="information-circle-outline" label={t('settings.version')} value="1.0.3" onPress={() => navigation.navigate('Version')} />
          <View style={styles.divider} />
          <NavRow icon="shield-checkmark-outline" label={t('settings.privacy')} value={t('settings.offline')} onPress={() => navigation.navigate('Privacy')} />
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>

      {languagePickerVisible && (
        <View style={styles.languageOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => !changingLanguage && setLanguagePickerVisible(false)}
            accessibilityLabel={t('common.close')}
          />
          <View style={styles.languageSheet}>
            <View style={styles.sheetHandle} />
            <View style={styles.languageHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.languageTitle}>{t('settings.languageTitle')}</Text>
                <Text style={styles.languageSubtitle}>{t('settings.selectLanguage')}</Text>
              </View>
              <TouchableOpacity
                style={styles.languageClose}
                onPress={() => setLanguagePickerVisible(false)}
                disabled={changingLanguage}
                accessibilityLabel={t('common.close')}
              >
                <Ionicons name="close" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            {APP_LANGUAGES.map((language) => {
              const selected = language === currentLanguage;
              return (
                <TouchableOpacity
                  key={language}
                  style={[styles.languageOption, selected && styles.languageOptionSelected]}
                  onPress={() => handleLanguageChange(language)}
                  disabled={changingLanguage}
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.languageOptionText, selected && styles.languageOptionTextSelected]}>
                    {t(`settings.language${language === 'en' ? 'English' : language === 'tr' ? 'Turkish' : 'Russian'}`)}
                  </Text>
                  {selected && <Ionicons name="checkmark-circle" size={20} color={colors.accentLight} />}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}
      {pendingBackup && (
        <View style={styles.dataConfirmOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setPendingBackup(null)}
            accessibilityLabel={t('common.close')}
          />
          <View style={styles.dataConfirmCard}>
            <View style={styles.dataConfirmIcon}>
              <Ionicons name="download-outline" size={24} color={colors.accentLight} />
            </View>
            <Text style={styles.dataConfirmTitle}>{t('settings.dataImportConfirmTitle')}</Text>
            <Text style={styles.dataConfirmMessage}>{t('settings.dataImportConfirmMessage')}</Text>
            <View style={styles.dataConfirmActions}>
              <TouchableOpacity style={styles.dataConfirmCancel} onPress={() => setPendingBackup(null)}>
                <Text style={styles.dataConfirmCancelText}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.dataConfirmImport} onPress={confirmImport}>
                <Text style={styles.dataConfirmImportText}>{t('settings.importData')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
      {successToast && (
        <View style={styles.successToast} pointerEvents="none" accessibilityLiveRegion="polite">
          <Ionicons name="checkmark-circle" size={20} color={colors.accentLight} />
          <Text style={styles.successToastText}>{successToast}</Text>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { paddingHorizontal: spacing.base, paddingTop: spacing.md, paddingBottom: spacing.base },
  title: { fontSize: typography.xxl, fontWeight: typography.bold, color: colors.textPrimary },
  content: { paddingHorizontal: spacing.base },
  section: { fontSize: typography.xs, fontWeight: typography.bold, color: colors.textMuted, letterSpacing: 1.5, marginTop: spacing.lg, marginBottom: spacing.sm },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, overflow: 'hidden', marginBottom: spacing.xs },
  divider: { height: 1, backgroundColor: colors.borderSubtle, marginLeft: spacing.base + 44 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.base, gap: spacing.md },
  toggleLabel: { fontSize: typography.base, fontWeight: typography.medium, color: colors.textPrimary },
  toggleSub: { fontSize: typography.sm, color: colors.textSecondary, marginTop: 2 },
  toggle: { width: 44, height: 24, borderRadius: 12, backgroundColor: colors.border, justifyContent: 'center', paddingHorizontal: 2 },
  toggleOn: { backgroundColor: colors.accent },
  toggleThumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: colors.textMuted },
  toggleThumbOn: { backgroundColor: colors.white, alignSelf: 'flex-end' },
  navRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.base, gap: spacing.md },
  navIcon: { width: 34, height: 34, borderRadius: radius.md, backgroundColor: colors.accentGlow, alignItems: 'center', justifyContent: 'center' },
  navLabel: { flex: 1, fontSize: typography.base, fontWeight: typography.medium, color: colors.textPrimary },
  navRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  navValue: { fontSize: typography.sm, color: colors.textSecondary },
  dataBackupNote: { fontSize: typography.xs, color: colors.textMuted, lineHeight: 18, paddingHorizontal: spacing.base, paddingBottom: spacing.base },
  successToast: { position: 'absolute', left: spacing.base, right: spacing.base, bottom: spacing.xl, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, paddingHorizontal: spacing.base, paddingVertical: spacing.md, zIndex: 20, elevation: 8 },
  successToastText: { flex: 1, fontSize: typography.sm, fontWeight: typography.medium, color: colors.textPrimary },
  languageOverlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.64)', zIndex: 10 },
  languageSheet: { backgroundColor: colors.surface, borderTopLeftRadius: radius.xxl, borderTopRightRadius: radius.xxl, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing.base, paddingBottom: spacing.xl },
  sheetHandle: { width: 40, height: 4, borderRadius: radius.full, backgroundColor: colors.textMuted, alignSelf: 'center', marginTop: spacing.md, marginBottom: spacing.lg },
  languageHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingBottom: spacing.base, borderBottomWidth: 1, borderColor: colors.border },
  languageTitle: { fontSize: typography.lg, fontWeight: typography.bold, color: colors.textPrimary },
  languageSubtitle: { fontSize: typography.sm, color: colors.textSecondary, marginTop: 2 },
  languageClose: { width: 36, height: 36, borderRadius: radius.full, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  languageOption: { minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginLeft: spacing.sm, paddingHorizontal: spacing.md, borderBottomWidth: 1, borderColor: colors.borderSubtle },
  languageOptionSelected: { backgroundColor: colors.accentGlow, borderRadius: radius.md },
  languageOptionText: { fontSize: typography.base, color: colors.textPrimary },
  languageOptionTextSelected: { color: colors.accentLight, fontWeight: typography.semibold },
  dataConfirmOverlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.68)', paddingHorizontal: spacing.base, zIndex: 30 },
  dataConfirmCard: { width: '100%', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xxl, padding: spacing.lg },
  dataConfirmIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', borderRadius: radius.full, backgroundColor: colors.accentGlow, marginBottom: spacing.md },
  dataConfirmTitle: { fontSize: typography.lg, fontWeight: typography.bold, color: colors.textPrimary, textAlign: 'center' },
  dataConfirmMessage: { fontSize: typography.sm, lineHeight: 20, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm, marginBottom: spacing.lg },
  dataConfirmActions: { flexDirection: 'row', gap: spacing.sm },
  dataConfirmCancel: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, backgroundColor: colors.card },
  dataConfirmCancelText: { fontSize: typography.sm, fontWeight: typography.semibold, color: colors.textSecondary },
  dataConfirmImport: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, backgroundColor: colors.accent },
  dataConfirmImportText: { fontSize: typography.sm, fontWeight: typography.semibold, color: colors.white },
});
