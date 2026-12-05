import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, spacing, radius, typography } from '../theme';
import { setPlaybackSpeed } from '../services/audioService';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const SPEED_KEY = '@nythera_playback_speed';

export default function PlaybackSpeedScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    AsyncStorage.getItem(SPEED_KEY).then((storedSpeed) => {
      const parsedSpeed = storedSpeed ? Number(storedSpeed) : 1;
      if (SPEEDS.includes(parsedSpeed)) setSpeed(parsedSpeed);
    }).catch((error) => console.warn('Failed to load playback speed', error));
  }, []);

  const chooseSpeed = async (nextSpeed: number) => {
    setSpeed(nextSpeed);
    await setPlaybackSpeed(nextSpeed);
    await AsyncStorage.setItem(SPEED_KEY, String(nextSpeed));
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('playbackSpeed.title')}</Text>
      </View>

      <View style={styles.content}>
        <Text style={styles.label}>{t('playbackSpeed.speed')}</Text>
        <View style={styles.card}>
          {SPEEDS.map((option, index) => (
            <React.Fragment key={option}>
              <TouchableOpacity style={styles.option} onPress={() => chooseSpeed(option)} activeOpacity={0.7}>
                <Text style={[styles.optionText, speed === option && styles.optionTextActive]}>{option}×</Text>
                {speed === option && <Ionicons name="checkmark" size={22} color={colors.accentLight} />}
              </TouchableOpacity>
              {index < SPEEDS.length - 1 && <View style={styles.divider} />}
            </React.Fragment>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.base, paddingVertical: spacing.md },
  backBtn: { marginRight: spacing.sm },
  title: { fontSize: typography.xl, fontWeight: typography.bold, color: colors.textPrimary },
  content: { paddingHorizontal: spacing.base },
  label: { fontSize: typography.xs, fontWeight: typography.bold, color: colors.textMuted, letterSpacing: 1.5, marginTop: spacing.lg, marginBottom: spacing.sm },
  card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, overflow: 'hidden' },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.base, paddingVertical: spacing.md },
  optionText: { fontSize: typography.base, color: colors.textPrimary },
  optionTextActive: { color: colors.accentLight, fontWeight: typography.bold },
  divider: { height: 1, backgroundColor: colors.borderSubtle, marginLeft: spacing.base },
});
