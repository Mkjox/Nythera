import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, spacing, radius, typography } from '../theme';

export default function PrivacyScreen() {
  const navigation = useNavigation<any>();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Privacy</Text>
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}><Ionicons name="shield-checkmark-outline" size={30} color={colors.accentLight} /></View>
        <Text style={styles.heading}>Your music stays yours</Text>
        <Text style={styles.body}>Nythera is designed to work offline. Your music library, playlists, playback history, and settings are stored locally on this device.</Text>
        <Text style={styles.subheading}>Permissions</Text>
        <Text style={styles.body}>Nythera requests access to audio files so it can scan and play music from your device. It does not upload your music or personal library.</Text>
        <Text style={styles.subheading}>Data collection</Text>
        <Text style={styles.body}>Nythera does not require an account and does not collect analytics or sell personal information.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.base, paddingVertical: spacing.md },
  backBtn: { marginRight: spacing.sm },
  title: { fontSize: typography.xl, fontWeight: typography.bold, color: colors.textPrimary },
  content: { padding: spacing.base, paddingBottom: spacing.xxl },
  hero: { width: 64, height: 64, borderRadius: radius.xl, backgroundColor: colors.accentGlow, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: spacing.xl },
  heading: { fontSize: typography.xl, fontWeight: typography.bold, color: colors.textPrimary, marginBottom: spacing.md },
  subheading: { fontSize: typography.base, fontWeight: typography.bold, color: colors.textPrimary, marginTop: spacing.xl, marginBottom: spacing.sm },
  body: { fontSize: typography.base, color: colors.textSecondary, lineHeight: 24 },
});
