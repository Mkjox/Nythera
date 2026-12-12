import React, { useCallback, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, Text, StyleSheet, TouchableOpacity, FlatList, Modal, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, spacing, radius, typography } from '../theme';
import { useLibrary, usePlayer } from '../store/MusicProvider';
import TrackItem from '../components/TrackItem';

export default function PlaylistScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { t } = useTranslation();
  const { playlists, tracks: libraryTracks, getPlaylistTracks, dispatch } = useLibrary();
  const { playTrack } = usePlayer();
  const [addTracksVisible, setAddTracksVisible] = useState(false);
  const [selectedTrackIds, setSelectedTrackIds] = useState<string[]>([]);

  const playlistId = route.params?.playlistId;
  const playlist = playlists.find(p => p.id === playlistId);
  const tracks = useMemo(() => (playlist ? getPlaylistTracks(playlistId) : []), [playlistId, playlist?.trackIds?.join(','), getPlaylistTracks]);
  const availableTracks = useMemo(() => {
    const existingIds = new Set(playlist?.trackIds ?? []);
    return Object.values(libraryTracks).filter((track) => !existingIds.has(track.id));
  }, [libraryTracks, playlist?.trackIds]);
  const canEditPlaylist = !!playlist && (playlist.isFolder === false || !playlist.folderUri);

  const toggleTrackSelection = (trackId: string) => {
    setSelectedTrackIds((selected) => selected.includes(trackId)
      ? selected.filter((id) => id !== trackId)
      : [...selected, trackId]);
  };

  const addSelectedTracks = () => {
    if (!playlist || selectedTrackIds.length === 0) return;
    dispatch({ type: 'ADD_TRACKS_TO_PLAYLIST', playlistId: playlist.id, trackIds: selectedTrackIds });
    setSelectedTrackIds([]);
    setAddTracksVisible(false);
  };

  const totalDuration = tracks.reduce((sum, t) => sum + t.durationSec, 0);
  const totalMins = Math.floor(totalDuration / 60);
  const totalHrs = Math.floor(totalMins / 60);
  const remainMins = totalMins % 60;
  const durationLabel = totalHrs > 0
    ? t('playlist.durationHoursMinutes', { hours: totalHrs, minutes: remainMins })
    : t('playlist.durationMinutes', { count: totalMins });

  const handlePlay = useCallback(async () => {
    if (tracks.length > 0) {
      playTrack(tracks[0], tracks, 0);
      try {
        const val = await AsyncStorage.getItem('@nythera_open_player_on_play');
        if (val === '1') navigation.navigate('NowPlaying');
      } catch (e) { /* ignore */ }
    }
  }, [tracks, playTrack, navigation]);

  const handleShuffle = useCallback(async () => {
    if (tracks.length > 0) {
      const shuffled = [...tracks].sort(() => Math.random() - 0.5);
      playTrack(shuffled[0], shuffled, 0);
      try {
        const val = await AsyncStorage.getItem('@nythera_open_player_on_play');
        if (val === '1') navigation.navigate('NowPlaying');
      } catch (e) { /* ignore */ }
    }
  }, [tracks, playTrack, navigation]);

  const handlePlayTrack = useCallback(async (index: number) => {
    playTrack(tracks[index], tracks, index);
    try {
      const val = await AsyncStorage.getItem('@nythera_open_player_on_play');
      if (val === '1') navigation.navigate('NowPlaying');
    } catch (e) { /* ignore */ }
  }, [tracks, playTrack, navigation]);

  if (!playlist) {
    return (
      <SafeAreaView style={styles.safe} edges={['top']}>
        <View style={styles.headerBar}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backBtn}
            accessibilityLabel={t('playlist.goBack')}
          >
            <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.textMuted, fontSize: typography.md }}>{t('playlist.notFound')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          accessibilityLabel={t('playlist.goBack')}
        >
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        {/* removed header ellipsis per UX: no folder-level menu here */}
      </View>

      <FlatList
        style={styles.list}
        data={tracks}
        keyExtractor={(it) => it.id}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            {/* Hero */}
            <View style={[styles.hero, { backgroundColor: playlist.colorA }]}>
              <View style={[styles.heroOverlay, { backgroundColor: playlist.colorB + '66' }]} />
              <View style={styles.heroArt}>
                <Ionicons name="folder-open" size={72} color="rgba(255,255,255,0.35)" />
              </View>
            </View>

            {/* Meta */}
            <View style={styles.meta}>
              <Text style={styles.plName}>{playlist.name}</Text>
              <Text style={styles.plStats}>
                {t('playlist.trackCount', { count: playlist.trackCount })} • {durationLabel}
              </Text>

              {/* Action row */}
              <View style={styles.actions}>
                <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.accent }]} onPress={handlePlay}>
                  <Ionicons name="play" size={18} color={colors.white} />
                  <Text style={styles.actionBtnTxt}>{t('playlist.play')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.actionBtnOutline} onPress={handleShuffle}>
                  <Ionicons name="shuffle" size={16} color={colors.accentLight} />
                  <Text style={styles.actionOutlineTxt}>{t('playlist.shuffle')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.iconAction}
                  onPress={() => {
                    for (const t of tracks) {
                      if (!t.isFavorite) dispatch({ type: 'TOGGLE_FAVORITE', trackId: t.id });
                    }
                  }}
                  accessibilityLabel={t('playlist.favoriteAll')}
                >
                  <Ionicons name="heart-outline" size={22} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>
              {canEditPlaylist && (
                <TouchableOpacity
                  style={styles.addTracksBtn}
                  onPress={() => {
                    setSelectedTrackIds([]);
                    setAddTracksVisible(true);
                  }}
                >
                  <Ionicons name="add" size={18} color={colors.accentLight} />
                  <Text style={styles.addTracksTxt}>{t('playlist.addSongs')}</Text>
                </TouchableOpacity>
              )}
            </View>

            <View style={styles.tracksHeader}>
              <Text style={styles.tracksSectionTitle}>{t('playlist.tracks')}</Text>
            </View>
          </>
        }
        renderItem={({ item, index }) => (
          <View style={styles.trackRow}>
            <Text style={styles.trackNum}>{index + 1}</Text>
            <View style={{ flex: 1 }}>
              <TrackItem track={item} onPress={() => handlePlayTrack(index)} />
            </View>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.emptyTracks}>
            <Ionicons name="musical-notes-outline" size={32} color={colors.textMuted} />
            <Text style={styles.emptyTracksTxt}>{t('playlist.empty')}</Text>
          </View>
        }
        ListFooterComponent={<View style={{ height: 24 }} />}
      />
      <Modal
        visible={addTracksVisible}
        animationType="slide"
        onRequestClose={() => setAddTracksVisible(false)}
      >
        <SafeAreaView style={styles.addModal}>
          <View style={styles.addModalHeader}>
            <Text style={styles.addModalTitle}>{t('playlist.addSongs')}</Text>
            <TouchableOpacity
              style={styles.addModalCloseBtn}
              onPress={() => setAddTracksVisible(false)}
              accessibilityLabel={t('common.close')}
            >
              <Ionicons name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          {availableTracks.length === 0 ? (
            <View style={styles.emptyTracks}>
              <Ionicons name="musical-notes-outline" size={32} color={colors.textMuted} />
              <Text style={styles.emptyTracksTxt}>{t('playlist.noSongsToAdd')}</Text>
            </View>
          ) : (
            <FlatList
              data={availableTracks}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.addTracksList}
              renderItem={({ item }) => {
                const selected = selectedTrackIds.includes(item.id);
                return (
                  <TouchableOpacity
                    style={styles.addTrackRow}
                    onPress={() => toggleTrackSelection(item.id)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                  >
                    <View style={styles.trackArtwork}>
                      {item.artwork || item.albumArt
                        ? <Image source={{ uri: item.artwork || item.albumArt }} style={styles.trackArtworkImage} />
                        : <Ionicons name="musical-note" size={17} color={colors.accentLight} />}
                    </View>
                    <View style={styles.addTrackInfo}>
                      <Text style={styles.addTrackTitle} numberOfLines={1}>{item.title}</Text>
                      <Text style={styles.addTrackArtist} numberOfLines={1}>{item.artist || item.duration}</Text>
                    </View>
                    <Ionicons
                      name={selected ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={selected ? colors.accentLight : colors.textMuted}
                    />
                  </TouchableOpacity>
                );
              }}
            />
          )}
          <View style={styles.addModalFooter}>
            <Text style={styles.selectedTrackCount}>
              {t('playlist.selectedSongs', { count: selectedTrackIds.length })}
            </Text>
            <TouchableOpacity
              style={[styles.addConfirmBtn, selectedTrackIds.length === 0 && styles.addConfirmDisabled]}
              onPress={addSelectedTracks}
              disabled={selectedTrackIds.length === 0}
            >
              <Text style={styles.addConfirmTxt}>{t('playlist.addSelected')}</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  list: { flex: 1 },
  headerBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.base, paddingBottom: spacing.sm, position: 'absolute', top: 56, left: 0, right: 0, zIndex: 10 },
  backBtn: { width: 36, height: 36, borderRadius: radius.full, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  moreBtn: { width: 36, height: 36, borderRadius: radius.full, backgroundColor: 'rgba(0,0,0,0.4)', alignItems: 'center', justifyContent: 'center' },
  hero: { height: 260, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  heroOverlay: { ...StyleSheet.absoluteFillObject },
  heroArt: { opacity: 1 },
  meta: { paddingHorizontal: spacing.base, paddingTop: spacing.lg },
  plName: { fontSize: typography.xxl, fontWeight: typography.extrabold, color: colors.textPrimary },
  plStats: { fontSize: typography.sm, color: colors.textMuted, marginTop: spacing.xs, marginBottom: spacing.lg },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xl },
  addTracksBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderWidth: 1, borderColor: colors.border, borderRadius: radius.full, paddingVertical: spacing.sm, marginBottom: spacing.lg },
  addTracksTxt: { fontSize: typography.sm, fontWeight: typography.semibold, color: colors.accentLight },
  actionBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderRadius: radius.full, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm + 2 },
  actionBtnTxt: { fontSize: typography.base, fontWeight: typography.bold, color: colors.white },
  actionBtnOutline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderRadius: radius.full, paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 2, borderWidth: 1, borderColor: colors.border },
  actionOutlineTxt: { fontSize: typography.sm, fontWeight: typography.semibold, color: colors.accentLight },
  iconAction: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  tracksHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: spacing.base, marginBottom: spacing.sm },
  tracksSectionTitle: { fontSize: typography.md, fontWeight: typography.bold, color: colors.textPrimary },
  trackRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.base },
  trackNum: { width: 24, fontSize: typography.sm, color: colors.textMuted, textAlign: 'center', marginRight: spacing.xs },
  emptyTracks: { alignItems: 'center', paddingVertical: spacing.xxl, gap: spacing.sm },
  emptyTracksTxt: { fontSize: typography.sm, color: colors.textMuted },
  addModal: { flex: 1, backgroundColor: colors.bg, paddingTop: spacing.xl },
  addModalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.base, paddingBottom: spacing.md, borderBottomWidth: 1, borderColor: colors.border },
  addModalCloseBtn: { width: 36, height: 36, borderRadius: radius.full, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  addModalTitle: { fontSize: typography.xl, fontWeight: typography.bold, color: colors.textPrimary },
  addTracksList: { paddingHorizontal: spacing.base, paddingBottom: spacing.md },
  addTrackRow: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderBottomWidth: 1, borderColor: colors.borderSubtle },
  trackArtwork: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  trackArtworkImage: { width: '100%', height: '100%' },
  addTrackInfo: { flex: 1 },
  addTrackTitle: { fontSize: typography.base, fontWeight: typography.medium, color: colors.textPrimary },
  addTrackArtist: { fontSize: typography.sm, color: colors.textSecondary, marginTop: 2 },
  addModalFooter: { padding: spacing.base, borderTopWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  selectedTrackCount: { fontSize: typography.sm, color: colors.textSecondary, marginBottom: spacing.sm },
  addConfirmBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.accent, borderRadius: radius.full },
  addConfirmDisabled: { opacity: 0.45 },
  addConfirmTxt: { fontSize: typography.base, fontWeight: typography.bold, color: colors.white },
});
