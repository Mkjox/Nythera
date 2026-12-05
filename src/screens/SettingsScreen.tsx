import React, { useState, useCallback, useEffect } from 'react';
import { Alert, BackHandler, Pressable, View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import i18n, { changeAppLanguage, type AppLanguage } from '../i18n';
import { colors, spacing, radius, typography } from '../theme';
import { useLibrary } from '../store/MusicProvider';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { scanAudioFiles, requestMediaPermission } from '../services/scanService';
import * as audioService from '../services/audioService';
import { getSleepTimer, subscribeToSleepTimer } from '../services/sleepTimerService';
import type { SleepTimerState } from '../services/sleepTimerService';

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

type NavRowProps = { icon: string; label: string; value?: string; onPress: () => void; danger?: boolean };
const NavRow = ({ icon, label, value, onPress, danger }: NavRowProps) => (
  <TouchableOpacity style={styles.navRow} onPress={onPress} activeOpacity={0.7}>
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
  const { hasPermission, dispatch } = useLibrary();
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
  const currentLanguage: AppLanguage = i18n.resolvedLanguage === 'tr' ? 'tr' : 'en';

  // Persistence keys
  const KEYS = {
    OPEN_PLAYER: '@nythera_open_player_on_play',
    CROSSF: '@nythera_crossfade',
    GAPLESS: '@nythera_gapless',
    NORMALIZE: '@nythera_normalize',
    AUTOPLAY: '@nythera_autoplay',
    NOTIFS: '@nythera_media_notifications',
  } as const;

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
    if (!languagePickerVisible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (changingLanguage) return true;
      setLanguagePickerVisible(false);
      return true;
    });
    return () => subscription.remove();
  }, [languagePickerVisible, changingLanguage]);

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

  const handleScanLibrary = useCallback(async () => {
    let perm = hasPermission;
    if (!perm) {
      perm = await requestMediaPermission();
      dispatch({ type: 'SET_PERMISSION', value: perm });
    }
    if (!perm) return;
    dispatch({ type: 'SET_SCANNING', value: true });
    try {
      const { tracks, playlists } = await scanAudioFiles();
      const map: Record<string, any> = {};
      for (const t of tracks) map[t.id] = t;
      dispatch({ type: 'SET_LIBRARY', tracks: map, playlists });
    } catch (e) { console.warn(e); }
    dispatch({ type: 'SET_SCANNING', value: false });
  }, [hasPermission, dispatch]);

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

        {/* Library */}
        <Text style={styles.section}>{t('settings.library')}</Text>
        <View style={styles.card}>
          <NavRow icon="scan-outline" label={t('settings.scanLibrary')} onPress={handleScanLibrary} />
          <View style={styles.divider} />
          <NavRow icon="folder-outline" label={t('settings.manageFolders')} onPress={() => navigation.navigate('Downloads')} />
        </View>

        {/* Language */}
        <Text style={styles.section}>{t('settings.languageSection')}</Text>
        <View style={styles.card}>
          <NavRow
            icon="language-outline"
            label={t('settings.language')}
            value={t(currentLanguage === 'tr' ? 'settings.languageTurkish' : 'settings.languageEnglish')}
            onPress={() => setLanguagePickerVisible(true)}
          />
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
          <NavRow icon="information-circle-outline" label={t('settings.version')} value="1.0.1" onPress={() => navigation.navigate('Version')} />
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
            {(['en', 'tr'] as const).map((language) => {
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
                    {t(language === 'tr' ? 'settings.languageTurkish' : 'settings.languageEnglish')}
                  </Text>
                  {selected && <Ionicons name="checkmark-circle" size={20} color={colors.accentLight} />}
                </TouchableOpacity>
              );
            })}
          </View>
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
});
