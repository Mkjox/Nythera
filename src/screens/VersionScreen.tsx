import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, spacing, radius, typography } from '../theme';

export default function VersionScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('version.title')}</Text>
      </View>
      <View style={styles.content}>
        <View style={styles.icon}><Ionicons name="musical-notes" size={30} color={colors.accentLight} /></View>
        <Text style={styles.appName}>Nythera</Text>
        <Text style={styles.version}>{t('version.version', { number: '1.0.1' })}</Text>
        <Text style={styles.description}>{t('version.description')}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.base, paddingVertical: spacing.md },
  backBtn: { marginRight: spacing.sm },
  title: { fontSize: typography.xl, fontWeight: typography.bold, color: colors.textPrimary },
  content: { alignItems: 'center', paddingHorizontal: spacing.xl, paddingTop: spacing.xxl },
  icon: { width: 72, height: 72, borderRadius: radius.xl, backgroundColor: colors.accentGlow, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.lg },
  appName: { fontSize: typography.xxl, fontWeight: typography.bold, color: colors.textPrimary },
  version: { fontSize: typography.base, color: colors.accentLight, marginTop: spacing.sm },
  description: { fontSize: typography.base, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xl, lineHeight: 24 },
});
