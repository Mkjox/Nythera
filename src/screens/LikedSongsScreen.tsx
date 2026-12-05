import React from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, spacing, typography } from '../theme';
import { useLibrary, usePlayer } from '../store/MusicProvider';
import TrackItem from '../components/TrackItem';

export default function LikedSongsScreen() {
  const navigation = useNavigation<any>();
  const { getFavoriteTracks } = useLibrary();
  const { playTrack } = usePlayer();
  const likedTracks = getFavoriteTracks();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Liked Songs</Text>
        <Text style={styles.count}>{likedTracks.length}</Text>
      </View>
      <FlatList
        data={likedTracks}
        keyExtractor={(track) => track.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        renderItem={({ item, index }) => (
          <TrackItem
            track={item}
            showMenu={false}
            onPress={() => playTrack(item, likedTracks, index)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="heart-outline" size={48} color={colors.textMuted} />
            <Text style={styles.emptyTitle}>No liked songs yet</Text>
            <Text style={styles.emptySub}>Tap the heart on a song to add it here.</Text>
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
  count: { fontSize: typography.sm, color: colors.textMuted },
  list: { flexGrow: 1, paddingHorizontal: spacing.base, paddingBottom: spacing.xl },
  empty: { alignItems: 'center', paddingTop: 80, gap: spacing.md },
  emptyTitle: { fontSize: typography.md, color: colors.textMuted },
  emptySub: { fontSize: typography.sm, color: colors.textMuted, textAlign: 'center' },
});
