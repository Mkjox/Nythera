import React, { useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, spacing, radius, typography } from '../theme';
import { useLibrary, usePlayer } from '../store/MusicProvider';

export default function HistoryScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const { history, tracks, dispatch } = useLibrary();
  const { playTrack } = usePlayer();

  const handlePlay = useCallback((trackId: string) => {
    const track = tracks[trackId];
    if (track) playTrack(track);
  }, [tracks, playTrack]);

  const timeAgo = (timestamp: number) => {
    const diffMin = Math.floor((Date.now() - timestamp) / 60000);
    if (diffMin < 1) return t('history.justNow');
    if (diffMin < 60) return t('history.minutesAgo', { count: diffMin });
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return t('history.hoursAgo', { count: diffHr });
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay === 1) return t('history.yesterday');
    return t('history.daysAgo', { count: diffDay });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>{t('history.title')}</Text>
        <TouchableOpacity style={styles.clearBtn} onPress={() => dispatch({ type: 'CLEAR_HISTORY' })}>
          <Text style={styles.clearTxt}>{t('history.clearAll')}</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={history}
        keyExtractor={(item, i) => item.trackId + i}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item }) => {
          const track = tracks[item.trackId];
          if (!track) return null;
          return (
            <TouchableOpacity style={styles.row} onPress={() => handlePlay(item.trackId)} activeOpacity={0.7}>
              <View style={styles.artBox}>
                <Ionicons name="musical-note" size={16} color={colors.textMuted} />
              </View>
              <View style={styles.info}>
                <Text style={styles.trackTitle} numberOfLines={1}>{track.title}</Text>
                <Text style={styles.trackDur}>{track.duration}</Text>
              </View>
              <Text style={styles.playedAt}>{timeAgo(item.playedAt)}</Text>
            </TouchableOpacity>
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.sep} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="time-outline" size={48} color={colors.textMuted} />
            <Text style={styles.emptyTxt}>{t('history.empty')}</Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.base, paddingVertical: spacing.md },
  backBtn: { marginRight: spacing.sm },
  title: { flex: 1, fontSize: typography.xl, fontWeight: typography.bold, color: colors.textPrimary },
  clearBtn: { padding: spacing.xs + 2 },
  clearTxt: { fontSize: typography.sm, color: colors.red, fontWeight: typography.medium },
  list: { paddingHorizontal: spacing.base, paddingBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm + 2 },
  artBox: { width: 46, height: 46, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1 },
  trackTitle: { fontSize: typography.base, fontWeight: typography.medium, color: colors.textPrimary },
  trackDur: { fontSize: typography.sm, color: colors.textSecondary, marginTop: 2 },
  playedAt: { fontSize: typography.xs, color: colors.textMuted },
  sep: { height: 1, backgroundColor: colors.borderSubtle },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80, gap: spacing.md },
  emptyTxt: { fontSize: typography.md, color: colors.textMuted },
});
