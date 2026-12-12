import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Pressable, Modal, Linking, Platform, PermissionsAndroid } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, spacing, radius, typography } from '../theme';
import { useMusicStore } from '../store/MusicProvider';

// NOTE: real audio routing requires native support (AVRoutePicker/AudioManager/Cast SDKs).
// This screen will attempt a BLE scan via `react-native-ble-plx` when available; otherwise
// it provides a quick link to system Bluetooth settings as a fallback.

export default function OutputScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const { state, setOutputDevice } = useMusicStore();
  const selected = state.outputDevice ?? 'phone';

  const [devices, setDevices] = useState<Array<{ id: string; name: string; type: string }>>([]);
  const [scanning, setScanning] = useState(false);
  const [bleAvailable, setBleAvailable] = useState<boolean | null>(null);
  const [permissionModalVisible, setPermissionModalVisible] = useState(false);
  const [permissionModalReason, setPermissionModalReason] = useState<'denied' | 'unsupported'>('denied');

  const openBluetoothSettings = useCallback(async () => {
    try {
      if (Platform.OS === 'ios') await Linking.openURL('App-Prefs:Bluetooth');
      else await Linking.openSettings();
    } catch (error) {
      console.warn('Failed to open Bluetooth settings:', error);
      if (Platform.OS === 'ios') {
        try {
          await Linking.openSettings();
        } catch (fallbackError) {
          console.warn('Failed to open app settings:', fallbackError);
        }
      }
    }
  }, []);

  const scanForBluetooth = useCallback(async () => {
    setDevices([]);
    setScanning(true);
    // Request permissions on Android
    if (Platform.OS === 'android') {
      const androidVersion = Number(Platform.Version);
      if (androidVersion < 31) {
        setScanning(false);
        setPermissionModalReason('unsupported');
        setPermissionModalVisible(true);
        return;
      }

      setPermissionModalReason('denied');
      try {
        const permissions = [
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        ];
        const results = await PermissionsAndroid.requestMultiple(permissions);
        if (!permissions.every((permission) => results[permission] === PermissionsAndroid.RESULTS.GRANTED)) {
          setScanning(false);
          setPermissionModalVisible(true);
          return;
        }
      } catch (error) {
        console.warn('Bluetooth permission request failed:', error);
        setScanning(false);
        setPermissionModalVisible(true);
        return;
      }
    }
    try {
      const BlePlx = require('react-native-ble-plx');
      const BleManager = BlePlx?.BleManager || BlePlx?.default || BlePlx;
      // @ts-ignore
      const manager = new BleManager();
      setBleAvailable(true);
      const found = new Map<string, { id: string; name: string; type: string }>();
      // @ts-ignore
      manager.startDeviceScan(null, null, (error: any, device: any) => {
        if (error) {
          console.warn('BLE scan error', error);
          return;
        }
        if (device && device.id) {
          const name = device.name || device.localName || `Device ${device.id.slice(0, 6)}`;
          if (!found.has(device.id)) {
            found.set(device.id, { id: device.id, name, type: 'bluetooth' });
            setDevices(Array.from(found.values()));
          }
        }
      });
      setTimeout(() => {
        try {
          // @ts-ignore
          manager.stopDeviceScan();
        } catch (e) {}
        setScanning(false);
      }, 4000);
    } catch (e) {
      // Avoid raising a yellow-box in dev when optional BLE library is missing.
      console.info('BLE library not available');
      setBleAvailable(false);
      setScanning(false);
    }
  }, [t]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('output.title')}</Text>
        <TouchableOpacity style={styles.scanBtn} onPress={() => scanForBluetooth()}>
          <Ionicons name={scanning ? 'refresh' : 'refresh'} size={18} color={colors.accentLight} />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        {/* Phone speaker */}
        <Text style={styles.sectionLabel}>{t('output.thisDevice')}</Text>
        <TouchableOpacity style={[styles.deviceCard, selected === 'phone' && styles.deviceCardActive]} onPress={() => setOutputDevice('phone')}>
          <View style={[styles.deviceIcon, selected === 'phone' && styles.deviceIconActive]}>
            <Ionicons name="phone-portrait-outline" size={22} color={selected === 'phone' ? colors.white : colors.textSecondary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.deviceName}>{t('output.phoneSpeaker')}</Text>
            <Text style={styles.deviceSub}>{t('output.internalOutput')}</Text>
          </View>
          {selected === 'phone' && (
            <View style={styles.activeBadge}>
              <Ionicons name="volume-high" size={14} color={colors.accentLight} />
              <Text style={styles.activeTxt}>{t('output.active')}</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Bluetooth */}
        <Text style={styles.sectionLabel}>{t('output.bluetooth')}</Text>
        {bleAvailable === false && (
          <View style={{ paddingVertical: 12 }}>
            <Text style={{ color: colors.textMuted }}>{t('output.bluetoothUnavailable')}</Text>
            <TouchableOpacity style={{ marginTop: 8 }} onPress={openBluetoothSettings}>
              <Text style={{ color: colors.accentLight }}>{t('output.openBluetoothSettings')}</Text>
            </TouchableOpacity>
          </View>
        )}
        {bleAvailable === null && (
          <View style={{ paddingVertical: 8 }}>
            <Text style={{ color: colors.textMuted }}>{t('output.scanHint')}</Text>
          </View>
        )}
        {devices.map((d) => (
          <TouchableOpacity key={d.id} style={[styles.deviceCard, selected === d.id && styles.deviceCardActive]} onPress={() => setOutputDevice(d.id)}>
            <View style={[styles.deviceIcon, selected === d.id && styles.deviceIconActive]}>
              <Ionicons name="bluetooth" size={22} color={selected === d.id ? colors.white : colors.textSecondary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.deviceName}>{d.name}</Text>
              <Text style={styles.deviceSub}>{t('output.available')}</Text>
            </View>
            {selected === d.id && <Ionicons name="checkmark-circle" size={20} color={colors.accentLight} />}
          </TouchableOpacity>
        ))}

        {/* Cast */}
        <Text style={styles.sectionLabel}>{t('output.castToDevice')}</Text>
        <View style={{ paddingVertical: 8 }}>
          <Text style={{ color: colors.textMuted }}>{t('output.castUnavailable')}</Text>
        </View>

        {/* Now casting info */}
        {selected !== 'phone' && (
          <View style={styles.castingCard}>
            <Ionicons name="musical-notes" size={18} color={colors.accentLight} />
            <View style={{ flex: 1 }}>
              <Text style={styles.castingTxt}>{t('output.casting', { title: state.currentTrack?.title ?? t('output.currentMusic') })}</Text>
              <Text style={styles.castingTo}>{t('output.castingTo', { name: devices.find((d) => d.id === selected)?.name ?? selected })}</Text>
            </View>
            <TouchableOpacity onPress={() => setOutputDevice('phone')}>
              <Text style={styles.stopCast}>{t('output.stop')}</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>

      <Modal
        visible={permissionModalVisible}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setPermissionModalVisible(false)}
      >
        <View style={styles.permissionOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setPermissionModalVisible(false)}
            accessibilityLabel={t('common.close')}
          />
          <View style={styles.permissionCard}>
            <View style={styles.permissionIcon}>
              <Ionicons name="bluetooth" size={26} color={colors.accentLight} />
            </View>
            <Text style={styles.permissionTitle}>
              {t(permissionModalReason === 'unsupported' ? 'output.bluetoothLegacyTitle' : 'output.permissionTitle')}
            </Text>
            <Text style={styles.permissionMessage}>
              {t(permissionModalReason === 'unsupported' ? 'output.bluetoothLegacyUnavailable' : 'output.bluetoothPermission')}
            </Text>
            <View style={styles.permissionActions}>
              <TouchableOpacity
                style={[styles.permissionButton, styles.permissionCancel]}
                onPress={() => setPermissionModalVisible(false)}
              >
                <Text style={styles.permissionCancelText}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              {permissionModalReason === 'denied' && (
                <TouchableOpacity
                  style={[styles.permissionButton, styles.permissionSettings]}
                  onPress={() => {
                    setPermissionModalVisible(false);
                    void Linking.openSettings().catch((error) => {
                      console.warn('Failed to open app settings:', error);
                    });
                  }}
                >
                  <Text style={styles.permissionSettingsText}>{t('output.openAppSettings')}</Text>
                </TouchableOpacity>
              )}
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
  scanBtn: { padding: spacing.xs + 2 },
  content: { paddingHorizontal: spacing.base },
  sectionLabel: { fontSize: typography.xs, fontWeight: typography.bold, color: colors.textMuted, letterSpacing: 1.5, marginTop: spacing.lg, marginBottom: spacing.sm },
  deviceCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.md, marginBottom: spacing.sm },
  deviceCardActive: { borderColor: colors.accent, backgroundColor: colors.accentGlow },
  deviceIcon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  deviceIconActive: { backgroundColor: colors.accent },
  deviceName: { fontSize: typography.base, fontWeight: typography.semibold, color: colors.textPrimary },
  deviceSub: { fontSize: typography.sm, color: colors.textSecondary, marginTop: 2 },
  deviceRight: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  batteryRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  batteryTxt: { fontSize: typography.xs, color: colors.textMuted },
  activeBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.accentGlow, borderRadius: radius.full, paddingHorizontal: 8, paddingVertical: 4 },
  activeTxt: { fontSize: typography.xs, color: colors.accentLight, fontWeight: typography.semibold },
  castingCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.accent, borderRadius: radius.xl, padding: spacing.md, marginTop: spacing.md },
  castingTxt: { fontSize: typography.base, fontWeight: typography.medium, color: colors.textPrimary },
  castingTo: { fontSize: typography.sm, color: colors.textSecondary, marginTop: 2 },
  stopCast: { fontSize: typography.sm, fontWeight: typography.semibold, color: colors.red },
  permissionOverlay: { flex: 1, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.68)', padding: spacing.base },
  permissionCard: { alignItems: 'center', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.lg },
  permissionIcon: { width: 56, height: 56, borderRadius: radius.full, backgroundColor: colors.accentGlow, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.md },
  permissionTitle: { fontSize: typography.lg, fontWeight: typography.bold, color: colors.textPrimary, textAlign: 'center' },
  permissionMessage: { fontSize: typography.base, color: colors.textSecondary, textAlign: 'center', lineHeight: 22, marginTop: spacing.sm },
  permissionActions: { flexDirection: 'row', gap: spacing.sm, width: '100%', marginTop: spacing.lg },
  permissionButton: { flex: 1, minHeight: 46, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm },
  permissionCancel: { backgroundColor: colors.card },
  permissionCancelText: { fontSize: typography.sm, fontWeight: typography.semibold, color: colors.textSecondary },
  permissionSettings: { backgroundColor: colors.accent },
  permissionSettingsText: { fontSize: typography.sm, fontWeight: typography.semibold, color: colors.white, textAlign: 'center' },
});
