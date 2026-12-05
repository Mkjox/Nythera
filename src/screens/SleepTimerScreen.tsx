import React, { useEffect, useState } from 'react';
import { Alert, Platform, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, spacing, radius, typography } from '../theme';
import {
  cancelSleepTimer,
  getSleepTimer,
  initializeSleepTimer,
  startSleepTimer,
  subscribeToSleepTimer,
} from '../services/sleepTimerService';
import type { SleepTimerAction, SleepTimerState } from '../services/sleepTimerService';

const DURATIONS = [
  { labelKey: 'sleepTimer.duration.five', value: 5 },
  { labelKey: 'sleepTimer.duration.ten', value: 10 },
  { labelKey: 'sleepTimer.duration.fifteen', value: 15 },
  { labelKey: 'sleepTimer.duration.twenty', value: 20 },
  { labelKey: 'sleepTimer.duration.thirty', value: 30 },
  { labelKey: 'sleepTimer.duration.fortyFive', value: 45 },
  { labelKey: 'sleepTimer.duration.sixty', value: 60 },
  { labelKey: 'sleepTimer.duration.endOfTrack', value: -1 },
];

const END_ACTIONS: Array<{ value: SleepTimerAction; labelKey: string; icon: string }> = [
  { value: 'Pause playback', labelKey: 'sleepTimer.action.pause', icon: 'pause-circle-outline' },
  { value: 'Stop playback', labelKey: 'sleepTimer.action.stop', icon: 'stop-circle-outline' },
  { value: 'Finish current track', labelKey: 'sleepTimer.action.finishTrack', icon: 'musical-note-outline' },
  ...(Platform.OS === 'android' ? [{ value: 'Close app' as SleepTimerAction, labelKey: 'sleepTimer.action.closeApp', icon: 'power-outline' }] : []),
];

function formatCountdown(milliseconds: number) {
  const totalSeconds = Math.ceil(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export default function SleepTimerScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const [selected, setSelected] = useState<number | null>(null);
  const [selectedAction, setSelectedAction] = useState<SleepTimerAction>('Pause playback');
  const [timer, setTimer] = useState<SleepTimerState | null>(getSleepTimer());
  const active = timer !== null;
  const selectedDuration = timer?.durationMinutes ?? selected;
  const endAction = timer?.action ?? selectedAction;

  useEffect(() => {
    const unsubscribe = subscribeToSleepTimer(setTimer);
    initializeSleepTimer().catch((error) => {
      console.warn('Sleep timer initialization error:', error);
      Alert.alert(t('sleepTimer.errors.unavailableTitle'), t('sleepTimer.errors.restore'));
    });
    return unsubscribe;
  }, [t]);

  const handleStart = async () => {
    if (selected === null) return;
    try {
      await startSleepTimer(selected, selectedAction);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '';
      const errorKey = errorMessage === 'Choose a valid sleep timer duration.'
        ? 'sleepTimer.errors.invalidDuration'
        : errorMessage === 'Start playback before setting an end-of-track timer.'
          ? 'sleepTimer.errors.startPlayback'
          : errorMessage === 'Android app-close native module is unavailable.'
            ? 'sleepTimer.errors.closeUnavailable'
            : null;
      if (!errorKey) console.warn('Failed to start sleep timer:', error);
      Alert.alert(
        t('sleepTimer.errors.startTitle'),
        errorKey ? t(errorKey) : t('sleepTimer.errors.retry'),
      );
    }
  };

  const handleCancel = async () => {
    try {
      await cancelSleepTimer();
      setSelected(null);
    } catch (error) {
      Alert.alert(t('sleepTimer.errors.cancelTitle'), t('sleepTimer.errors.retry'));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('sleepTimer.title')}</Text>
      </View>

      {/* Clock face */}
      <View style={styles.clockWrap}>
        <View style={styles.clockOuter}>
          <View style={styles.clockInner}>
            <Ionicons name="moon" size={36} color={active ? colors.accentLight : colors.textMuted} />
            {active && timer && (
              <Text style={styles.clockTime}>
                {timer.waitingForTrackEnd
                  ? '…'
                  : timer.durationMinutes === -1
                    ? t('sleepTimer.track')
                    : formatCountdown(Math.max(0, (timer.endAt ?? Date.now()) - Date.now()))}
              </Text>
            )}
            {!active && (
              <Text style={styles.clockOff}>{t('sleepTimer.off')}</Text>
            )}
          </View>
        </View>
        {active && timer && (
          <Text style={styles.clockSub}>
            {timer.waitingForTrackEnd
              ? timer.action === 'Finish current track'
                ? t('sleepTimer.finishCurrentTrack')
                : t('sleepTimer.waitingForTrack')
              : t('sleepTimer.musicStopsIn', { time: formatCountdown(Math.max(0, (timer.endAt ?? Date.now()) - Date.now())) })}
          </Text>
        )}
      </View>

      {/* Duration grid */}
      <Text style={styles.sectionLabel}>{t('sleepTimer.setTimer')}</Text>
      <View style={styles.grid}>
        {DURATIONS.map((d) => (
          <TouchableOpacity
            key={d.value}
            style={[styles.durationBtn, selectedDuration === d.value && styles.durationBtnActive, active && styles.disabledOption]}
            onPress={() => setSelected(d.value)}
            disabled={active}
          >
            <Text style={[styles.durationTxt, selectedDuration === d.value && styles.durationTxtActive]}>{t(d.labelKey)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* End action */}
      <Text style={styles.sectionLabel}>{t('sleepTimer.whenTimerEnds')}</Text>
      <View style={styles.actionsCard}>
        {END_ACTIONS.map((a, i) => (
          <View key={a.value}>
            <TouchableOpacity
              style={[styles.actionRow, active && styles.disabledOption]}
              onPress={() => setSelectedAction(a.value)}
              disabled={active}
            >
              <Ionicons name={a.icon as any} size={20} color={endAction === a.value ? colors.accentLight : colors.textSecondary} />
              <Text style={[styles.actionTxt, endAction === a.value && styles.actionTxtActive]}>{t(a.labelKey)}</Text>
              <View style={[styles.radio, endAction === a.value && styles.radioActive]}>
                {endAction === a.value && <View style={styles.radioDot} />}
              </View>
            </TouchableOpacity>
            {i < END_ACTIONS.length - 1 && <View style={styles.divider} />}
          </View>
        ))}
      </View>

      {/* Start / cancel button */}
      <View style={styles.btnWrap}>
        {active ? (
          <TouchableOpacity style={styles.cancelBtn} onPress={handleCancel}>
            <Ionicons name="stop-circle-outline" size={20} color={colors.red} />
            <Text style={styles.cancelTxt}>{t('sleepTimer.cancelTimer')}</Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={[styles.startBtn, selected === null && styles.startBtnDisabled]}
            onPress={handleStart}
            disabled={!selected}
          >
            <Ionicons name="moon" size={18} color={colors.white} />
            <Text style={styles.startTxt}>{t('sleepTimer.startTimer')}</Text>
          </TouchableOpacity>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.base, paddingVertical: spacing.md },
  backBtn: { marginRight: spacing.sm },
  title: { fontSize: typography.xl, fontWeight: typography.bold, color: colors.textPrimary },
  clockWrap: { alignItems: 'center', paddingVertical: spacing.xl },
  clockOuter: { width: 140, height: 140, borderRadius: 70, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  clockInner: { alignItems: 'center', gap: spacing.xs },
  clockTime: { fontSize: typography.lg, fontWeight: typography.bold, color: colors.accentLight },
  clockOff: { fontSize: typography.sm, color: colors.textMuted, fontWeight: typography.bold, letterSpacing: 2 },
  clockSub: { fontSize: typography.sm, color: colors.textSecondary, marginTop: spacing.sm },
  sectionLabel: { fontSize: typography.xs, fontWeight: typography.bold, color: colors.textMuted, letterSpacing: 1.5, paddingHorizontal: spacing.base, marginBottom: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, paddingHorizontal: spacing.base, marginBottom: spacing.xl },
  durationBtn: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 2, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  disabledOption: { opacity: 0.6 },
  durationBtnActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  durationTxt: { fontSize: typography.sm, color: colors.textSecondary, fontWeight: typography.medium },
  durationTxtActive: { color: colors.white },
  actionsCard: { marginHorizontal: spacing.base, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, overflow: 'hidden', marginBottom: spacing.xl },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.base },
  actionTxt: { flex: 1, fontSize: typography.base, color: colors.textSecondary },
  actionTxtActive: { color: colors.textPrimary, fontWeight: typography.medium },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  radioActive: { borderColor: colors.accent },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  divider: { height: 1, backgroundColor: colors.borderSubtle, marginLeft: spacing.base + 20 + spacing.md },
  btnWrap: { paddingHorizontal: spacing.base },
  startBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, backgroundColor: colors.accent, borderRadius: radius.xl, paddingVertical: spacing.md, shadowColor: colors.accent, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.4, shadowRadius: 12, elevation: 8 },
  startBtnDisabled: { backgroundColor: colors.card, shadowOpacity: 0 },
  startTxt: { fontSize: typography.base, fontWeight: typography.bold, color: colors.white },
  cancelBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderWidth: 1, borderColor: colors.red, borderRadius: radius.xl, paddingVertical: spacing.md },
  cancelTxt: { fontSize: typography.base, fontWeight: typography.semibold, color: colors.red },
});
