import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, PanResponder, Modal, TextInput, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, spacing, radius, typography } from '../theme';
import * as audioService from '../services/audioService';

const PRESETS = ['Flat', 'Bass Boost', 'Treble', 'Vocal', 'Rock', 'Pop', 'Jazz', 'Classical', 'Custom'];
const PRESET_LABEL_KEYS: Record<string, string> = {
  Flat: 'equalizer.preset.flat',
  'Bass Boost': 'equalizer.preset.bassBoost',
  Treble: 'equalizer.preset.treble',
  Vocal: 'equalizer.preset.vocal',
  Rock: 'equalizer.preset.rock',
  Pop: 'equalizer.preset.pop',
  Jazz: 'equalizer.preset.jazz',
  Classical: 'equalizer.preset.classical',
  Custom: 'equalizer.preset.custom',
};
const BANDS = ['60Hz', '150Hz', '400Hz', '1kHz', '2.5k', '6kHz', '16k'];
const DEFAULT_GAINS = [0, 3, -2, 0, 2, 4, 1];
const EQ_SETTINGS_KEY = '@nythera_equalizer_settings';
type CustomPreset = { name: string; gains: number[]; bassBoost?: number };

const PRESET_GAINS: Record<string, number[]> = {
  'Flat': [0, 0, 0, 0, 0, 0, 0],
  'Bass Boost': [6, 4, 1, 0, 0, 0, 0],
  'Treble': [0, 0, 0, 0, 2, 4, 6],
  'Vocal': [-2, -1, 0, 4, 3, 1, -1],
  'Rock': [5, 3, -1, 1, 3, 4, 5],
  'Pop': [-1, 2, 4, 4, 2, -1, -2],
  'Jazz': [3, 2, -2, 2, -1, 2, 3],
  'Classical': [4, 3, -3, 2, 1, 3, 4],
  'Custom': DEFAULT_GAINS,
};

export default function EqualizerScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const [enabled, setEnabled] = useState(true);
  const [preset, setPreset] = useState('Custom');
  const [gains, setGains] = useState(DEFAULT_GAINS);
  const [bassBoost, setBassBoost] = useState(40);
  const [trackWidth, setTrackWidth] = useState(0);
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [customPresets, setCustomPresets] = useState<CustomPreset[]>([]);
  const [savePresetVisible, setSavePresetVisible] = useState(false);
  const [presetName, setPresetName] = useState('');

  React.useEffect(() => {
    AsyncStorage.getItem(EQ_SETTINGS_KEY).then((storedSettings) => {
      if (storedSettings) {
        const saved = JSON.parse(storedSettings);
        if (Array.isArray(saved.gains) && saved.gains.length === BANDS.length) setGains(saved.gains);
        if (typeof saved.preset === 'string') setPreset(saved.preset);
        if (typeof saved.bassBoost === 'number') setBassBoost(Math.max(0, Math.min(100, saved.bassBoost)));
        if (typeof saved.enabled === 'boolean') setEnabled(saved.enabled);
        if (Array.isArray(saved.customPresets)) {
          const valid = saved.customPresets.filter((item: any) =>
            item && typeof item.name === 'string' &&
            Array.isArray(item.gains) &&
            item.gains.length === BANDS.length &&
            item.gains.every((gain: unknown) => typeof gain === 'number' && Number.isFinite(gain))
          );
          setCustomPresets(valid);
          const activeCustom = valid.find((item: CustomPreset) => item.name === saved.preset);
          if (activeCustom) {
            setGains(activeCustom.gains);
            if (typeof activeCustom.bassBoost === 'number') {
              setBassBoost(Math.max(0, Math.min(100, activeCustom.bassBoost)));
            }
          }
        }
      }
    }).catch((error) => console.warn('Failed to load equalizer settings', error))
      .finally(() => setSettingsLoaded(true));
  }, []);

  React.useEffect(() => {
    if (!settingsLoaded) return;
    AsyncStorage.setItem(EQ_SETTINGS_KEY, JSON.stringify({ preset, gains, bassBoost, enabled, customPresets }))
      .catch((error) => console.warn('Failed to save equalizer settings', error));
  }, [settingsLoaded, preset, gains, bassBoost, enabled, customPresets]);

  const updateBassBoost = (locationX: number) => {
    if (trackWidth <= 0) return;
    const nextValue = Math.round((Math.max(0, Math.min(trackWidth, locationX)) / trackWidth) * 100);
    setBassBoost(nextValue);
  };

  const bassResponder = PanResponder.create({
    onStartShouldSetPanResponder: () => enabled,
    onMoveShouldSetPanResponder: () => enabled,
    onPanResponderGrant: (event) => updateBassBoost(event.nativeEvent.locationX),
    onPanResponderMove: (event) => updateBassBoost(event.nativeEvent.locationX),
  });

  const adjustGain = (i: number, delta: number) => {
    setGains((g) => g.map((v, idx) => idx === i ? Math.max(-12, Math.min(12, v + delta)) : v));
    if (!customPresets.some((item) => item.name === preset)) setPreset('Custom');
  };

  const handlePresetSelect = (p: string) => {
    setPreset(p);
    const custom = customPresets.find((item) => item.name === p);
    if (custom) {
      setGains(custom.gains);
      if (typeof custom.bassBoost === 'number') setBassBoost(custom.bassBoost);
    } else if (PRESET_GAINS[p]) {
      setGains(PRESET_GAINS[p]);
    }
  };

  const savePreset = () => {
    setPresetName('');
    setSavePresetVisible(true);
  };

  const confirmSavePreset = async () => {
    const name = presetName.trim();
    if (!name) return;
    try {
      const normalizedName = name.toLocaleLowerCase();
      if (PRESETS.some((item) => item.toLocaleLowerCase() === normalizedName)) {
        Alert.alert(t('equalizer.presetNameConflict'));
        return;
      }
      if (customPresets.some((item) => item.name.toLocaleLowerCase() === normalizedName)) {
        Alert.alert(t('equalizer.presetNameExists'));
        return;
      }
      const next = [...customPresets.filter((item) => item.name !== name), { name, gains: [...gains], bassBoost }];
      await AsyncStorage.setItem(EQ_SETTINGS_KEY, JSON.stringify({ preset: name, gains, bassBoost, enabled, customPresets: next }));
      setCustomPresets(next);
      setPreset(name);
      setSavePresetVisible(false);
    } catch (error) {
      console.warn('Failed to save equalizer preset', error);
    }
  };

  const updateActivePreset = async () => {
    const active = customPresets.find((item) => item.name === preset);
    if (!active) return;
    const next = customPresets.map((item) =>
      item.name === active.name ? { ...item, gains: [...gains], bassBoost } : item
    );
    try {
      await AsyncStorage.setItem(EQ_SETTINGS_KEY, JSON.stringify({
        preset,
        gains,
        bassBoost,
        enabled,
        customPresets: next,
      }));
      setCustomPresets(next);
    } catch (error) {
      console.warn('Failed to update equalizer preset', error);
      Alert.alert(t('equalizer.presetSaveFailed'));
    }
  };

  const deleteActivePreset = () => {
    const activeCustom = customPresets.find((item) => item.name === preset);
    if (!activeCustom) return;
    Alert.alert(
      t('equalizer.deletePreset'),
      t('equalizer.deletePresetMessage', { name: preset }),
      [
        { text: t('equalizer.cancel'), style: 'cancel' },
        {
          text: t('equalizer.delete'),
          style: 'destructive',
          onPress: () => {
            const next = customPresets.filter((item) => item.name !== preset);
            setCustomPresets(next);
            setPreset('Flat');
            setGains(PRESET_GAINS.Flat);
          },
        },
      ]
    );
  };

  // Apply changes to native audio service
  React.useEffect(() => {
    audioService.setEqualizerEnabled(enabled);
  }, [enabled]);

  React.useEffect(() => {
    // apply each band
    gains.forEach((g, i) => {
      audioService.setEqualizerBand(i, g).catch(() => {});
    });
  }, [gains]);

  React.useEffect(() => {
    audioService.setBassBoost(bassBoost).catch(() => {});
  }, [bassBoost]);

  React.useEffect(() => {
    if (preset === 'Custom') return;
    const customPreset = customPresets.find((item) => item.name === preset);
    const presetGains = customPreset?.gains ?? PRESET_GAINS[preset] ?? DEFAULT_GAINS;
    audioService.setEqualizerPreset(presetGains).catch(() => {});
  }, [preset, customPresets]);

  const activeCustomPreset = customPresets.find((item) => item.name === preset);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('equalizer.title')}</Text>
        <TouchableOpacity style={[styles.pill, enabled && styles.pillOn]} onPress={() => setEnabled(!enabled)}>
          <Text style={[styles.pillTxt, enabled && styles.pillTxtOn]}>{enabled ? t('equalizer.on') : t('equalizer.off')}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text style={styles.label}>{t('equalizer.presets')}</Text>
        <View style={styles.presetList}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.presetRow}>
            {PRESETS.map((p) => (
              <TouchableOpacity key={p} style={[styles.presetBtn, preset === p && styles.presetActive]} onPress={() => handlePresetSelect(p)}>
                <Text style={[styles.presetTxt, preset === p && styles.presetTxtActive]}>{t(PRESET_LABEL_KEYS[p])}</Text>
              </TouchableOpacity>
            ))}
            {customPresets.map((item) => (
              <TouchableOpacity
                key={item.name}
                style={[styles.presetBtn, preset === item.name && styles.presetActive]}
                onPress={() => handlePresetSelect(item.name)}
              >
                <Text style={[styles.presetTxt, preset === item.name && styles.presetTxtActive]}>{item.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <TouchableOpacity
            style={styles.presetAddBtn}
            onPress={savePreset}
            accessibilityRole="button"
            accessibilityLabel={t('equalizer.newPreset')}
          >
            <Ionicons name="add" size={20} color={colors.white} />
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>{t('equalizer.bands')}</Text>
        <View style={styles.eqCard}>
          <View style={styles.bands}>
            {BANDS.map((band, i) => {
              const gain = gains[i];
              const barH = (Math.abs(gain) / 12) * 50;
              return (
                <View key={band} style={styles.band}>
                  <TouchableOpacity onPress={() => adjustGain(i, 1)} style={styles.arrow} disabled={!enabled}>
                    <Ionicons name="chevron-up" size={13} color={enabled ? colors.textSecondary : colors.textMuted} />
                  </TouchableOpacity>
                  <Text style={[styles.gainTxt, { color: gain >= 0 ? colors.accentLight : colors.pink }]}>{gain > 0 ? '+' : ''}{gain}</Text>
                  <View style={styles.barWrap}>
                    {gain >= 0 ? (
                      <View style={[styles.barPos, { height: barH, opacity: enabled ? 1 : 0.3 }]} />
                    ) : (
                      <View style={[styles.barNeg, { height: barH, opacity: enabled ? 1 : 0.3 }]} />
                    )}
                    <View style={styles.barCenter} />
                  </View>
                  <TouchableOpacity onPress={() => adjustGain(i, -1)} style={styles.arrow} disabled={!enabled}>
                    <Ionicons name="chevron-down" size={13} color={enabled ? colors.textSecondary : colors.textMuted} />
                  </TouchableOpacity>
                  <Text style={styles.bandTxt}>{band}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <Text style={styles.label}>{t('equalizer.bassBoost')}</Text>
        <View style={styles.sliderCard}>
          <View style={styles.sliderRow}>
            <Text style={styles.sliderLbl}>{t('equalizer.intensity')}</Text>
            <Text style={styles.sliderVal}>{bassBoost}%</Text>
          </View>
          <View
            style={styles.track}
            onLayout={(event) => setTrackWidth(event.nativeEvent.layout.width)}
            {...bassResponder.panHandlers}
          >
            <View style={[styles.fill, { width: `${bassBoost}%`, opacity: enabled ? 1 : 0.3 }]} />
            <View style={[styles.thumb, { left: `${bassBoost}%`, opacity: enabled ? 1 : 0.3 }]} />
          </View>
        </View>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.resetBtn} onPress={() => handlePresetSelect('Flat')}>
            <Ionicons name="refresh" size={16} color={colors.textSecondary} />
            <Text style={styles.resetTxt}>{t('equalizer.reset')}</Text>
          </TouchableOpacity>
          {activeCustomPreset && (
            <TouchableOpacity style={styles.updatePresetBtn} onPress={updateActivePreset}>
              <Text style={styles.updatePresetTxt}>{t('equalizer.updatePreset')}</Text>
            </TouchableOpacity>
          )}
          {activeCustomPreset && (
            <TouchableOpacity style={styles.deletePresetBtn} onPress={deleteActivePreset}>
              <Ionicons name="trash-outline" size={16} color={colors.red} />
            </TouchableOpacity>
          )}
        </View>

        <View style={{ height: 32 }} />
      </ScrollView>
      <Modal
        visible={savePresetVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSavePresetVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t('equalizer.newPreset')}</Text>
            <TextInput
              value={presetName}
              onChangeText={setPresetName}
              placeholder={t('equalizer.presetName')}
              placeholderTextColor={colors.textMuted}
              style={styles.modalInput}
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setSavePresetVisible(false)}>
                <Text style={styles.modalCancelTxt}>{t('equalizer.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={confirmSavePreset}>
                <Text style={styles.modalConfirmTxt}>{t('equalizer.createPreset')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.base, paddingVertical: spacing.md },
  backBtn: { marginRight: spacing.sm },
  title: { flex: 1, fontSize: typography.xl, fontWeight: typography.bold, color: colors.textPrimary },
  pill: { borderWidth: 1, borderColor: colors.border, borderRadius: radius.full, paddingHorizontal: spacing.md, paddingVertical: 5 },
  pillOn: { borderColor: colors.accent, backgroundColor: colors.accentGlow },
  pillTxt: { fontSize: typography.xs, fontWeight: typography.bold, color: colors.textMuted, letterSpacing: 1 },
  pillTxtOn: { color: colors.accentLight },
  content: { paddingHorizontal: spacing.base },
  label: { fontSize: typography.xs, fontWeight: typography.bold, color: colors.textMuted, letterSpacing: 1.5, marginTop: spacing.lg, marginBottom: spacing.sm },
  presetRow: { gap: spacing.sm, paddingBottom: spacing.sm },
  presetList: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  presetAddBtn: { width: 36, height: 36, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent, marginBottom: spacing.sm },
  presetBtn: { paddingHorizontal: spacing.md, paddingVertical: 7, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border },
  presetActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  presetTxt: { fontSize: typography.sm, color: colors.textSecondary, fontWeight: typography.medium },
  presetTxtActive: { color: colors.white },
  eqCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.base },
  bands: { flexDirection: 'row', justifyContent: 'space-around' },
  band: { alignItems: 'center', gap: 3 },
  arrow: { padding: 2 },
  gainTxt: { fontSize: 9, fontWeight: typography.bold },
  barWrap: { height: 80, alignItems: 'center', justifyContent: 'center', position: 'relative', width: 12 },
  barPos: { width: 10, borderRadius: 3, backgroundColor: colors.accent, position: 'absolute', bottom: '50%' },
  barNeg: { width: 10, borderRadius: 3, backgroundColor: colors.pink, position: 'absolute', top: '50%' },
  barCenter: { position: 'absolute', width: 12, height: 1, backgroundColor: colors.border },
  bandTxt: { fontSize: 8, color: colors.textMuted, textAlign: 'center' },
  sliderCard: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.base },
  sliderRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: spacing.md },
  sliderLbl: { fontSize: typography.base, color: colors.textSecondary },
  sliderVal: { fontSize: typography.base, fontWeight: typography.bold, color: colors.accentLight },
  track: { height: 4, backgroundColor: colors.border, borderRadius: 2, position: 'relative' },
  fill: { height: 4, backgroundColor: colors.accent, borderRadius: 2 },
  thumb: { position: 'absolute', top: -6, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.white, marginLeft: -8 },
  actions: { flexDirection: 'row', gap: spacing.md, marginTop: spacing.xl },
  resetBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, paddingVertical: spacing.md },
  resetTxt: { fontSize: typography.sm, color: colors.textSecondary },
  updatePresetBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.xl, borderWidth: 1, borderColor: colors.accent, paddingVertical: spacing.md },
  updatePresetTxt: { fontSize: typography.sm, fontWeight: typography.semibold, color: colors.accentLight },
  deletePresetBtn: { width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.xl, borderWidth: 1, borderColor: colors.red },
  modalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.64)', padding: spacing.base },
  modalCard: { width: '100%', backgroundColor: colors.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, padding: spacing.base },
  modalTitle: { fontSize: typography.lg, fontWeight: typography.bold, color: colors.textPrimary, marginBottom: spacing.md },
  modalInput: { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, color: colors.textPrimary, paddingHorizontal: spacing.md },
  modalActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  modalCancel: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: radius.lg, backgroundColor: colors.card },
  modalCancelTxt: { color: colors.textSecondary, fontWeight: typography.semibold },
  modalConfirm: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: radius.lg, backgroundColor: colors.accent },
  modalConfirmTxt: { color: colors.white, fontWeight: typography.bold },
});
