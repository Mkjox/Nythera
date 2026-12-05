import React, { useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, Pressable,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { colors, spacing, radius, typography } from '../theme';
import { useLibrary, usePlayer } from '../store/MusicProvider';
import { scanAudioFiles, requestMediaPermission } from '../services/scanService';
import { Playlist, Track } from '../types/music';
import PlaylistCard from '../components/PlaylistCard';
import AlbumPickerModal from '../components/AlbumPickerModal';
import TrackItem from '../components/TrackItem';

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const { playlists, isScanning, hasPermission, dispatch, getAllTracks, getFavoriteTracks, removeFolder } = useLibrary();
  const [pickerVisible, setPickerVisible] = React.useState(false);
  const [folderToDelete, setFolderToDelete] = React.useState<Playlist | null>(null);
  const { playTrack } = usePlayer();

  const allTracks = getAllTracks();
  const favoriteTracks = getFavoriteTracks();
  const hasMusic = allTracks.length > 0;

  const handleImport = useCallback(async () => {
    let perm = hasPermission;
    if (!perm) {
      perm = await requestMediaPermission();
      dispatch({ type: 'SET_PERMISSION', value: perm });
    }
    if (!perm) return;

    dispatch({ type: 'SET_SCANNING', value: true });
    try {
      const { tracks, playlists: scannedPlaylists } = await scanAudioFiles();
      const trackMap: Record<string, Track> = {};
      for (const t of tracks) trackMap[t.id] = t;
      dispatch({ type: 'SET_LIBRARY', tracks: trackMap, playlists: scannedPlaylists });
    } catch (e) {
      console.warn('Scan error:', e);
    }
    dispatch({ type: 'SET_SCANNING', value: false });
  }, [hasPermission, dispatch]);

  const handleShuffleAll = useCallback(() => {
    if (allTracks.length === 0) return;
    const shuffled = [...allTracks].sort(() => Math.random() - 0.5);
    playTrack(shuffled[0], shuffled, 0);
  }, [allTracks, playTrack]);

  const handlePlayAll = useCallback(() => {
    if (allTracks.length === 0) return;
    playTrack(allTracks[0], allTracks, 0);
  }, [allTracks, playTrack]);

  const handleDeleteFolder = useCallback((playlist: Playlist) => {
    setFolderToDelete(playlist);
  }, []);

  const confirmDeleteFolder = () => {
    if (!folderToDelete) return;
    removeFolder(folderToDelete.id);
    setFolderToDelete(null);
  };

  // Greeting based on time of day
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.header}>
            <View>
              <Text style={styles.greeting}>{greeting}</Text>
              <Text style={styles.headerTitle}>Your music</Text>
            </View>
            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.headerIcon}
                onPress={handleImport}
                disabled={isScanning}
                accessibilityLabel="Scan device for music"
              >
                <Ionicons
                  name={isScanning ? 'sync' : 'scan-outline'}
                  size={20}
                  color={isScanning ? colors.accentLight : colors.textSecondary}
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.headerIcon}
                onPress={() => navigation.navigate('Settings')}
                accessibilityLabel="Settings"
              >
                <Ionicons name="settings-outline" size={20} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.libraryCard}>
            <View style={styles.libraryGlow} />
            <View style={styles.libraryCardTop}>
              <View style={styles.libraryCardCopy}>
                <Text style={styles.libraryEyebrow}>YOUR LIBRARY</Text>
                <Text style={styles.libraryHeadline}>
                  {hasMusic ? 'A home for your music' : 'Bring your music together'}
                </Text>
                <Text style={styles.librarySummary}>
                  {allTracks.length} songs  |  {playlists.length} folders
                </Text>
              </View>
              <View style={styles.libraryIcon}>
                <Ionicons name="musical-notes" size={25} color={colors.accentLight} />
              </View>
            </View>
            <View style={styles.libraryActions}>
              <TouchableOpacity
                style={[styles.primaryAction, !hasMusic && styles.disabledAction]}
                onPress={handlePlayAll}
                disabled={!hasMusic}
              >
                <Ionicons name="play" size={18} color={colors.white} />
                <Text style={styles.primaryActionText}>Play</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryAction}
                onPress={handleShuffleAll}
                disabled={!hasMusic}
              >
                <Ionicons name="shuffle" size={18} color={colors.accentLight} />
                <Text style={styles.secondaryActionText}>Shuffle all</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Liked songs</Text>
                <Text style={styles.sectionSubtitle}>
                  {favoriteTracks.length > 0
                    ? `${favoriteTracks.length} songs saved`
                    : 'Songs you heart will show up here'}
                </Text>
              </View>
              {/* <TouchableOpacity
                style={styles.sectionAction}
                onPress={() => navigation.navigate('LikedSongs')}
              >
                <Text style={styles.sectionActionText}>See all</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.accentLight} />
              </TouchableOpacity> */}
            </View>

            {favoriteTracks.length > 0 ? (
              <View style={styles.likedCard}>
                <TouchableOpacity
                  style={styles.likedBanner}
                  onPress={() => navigation.navigate('LikedSongs')}
                  activeOpacity={0.8}
                >
                  <View style={styles.heartIcon}>
                    <Ionicons name="heart" size={22} color={colors.white} />
                  </View>
                  <View style={styles.likedBannerCopy}>
                    <Text style={styles.likedBannerTitle}>Your favorites</Text>
                    <Text style={styles.likedBannerSubtitle}>A collection made by you</Text>
                  </View>
                  <Ionicons name="arrow-forward-circle" size={26} color={colors.pink} />
                </TouchableOpacity>
                <View style={styles.likedTracks}>
                  {favoriteTracks.slice(0, 3).map((track, index) => (
                    <TrackItem
                      key={track.id}
                      track={track}
                      onPress={() => playTrack(track, favoriteTracks, index)}
                    />
                  ))}
                </View>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.emptyLikedCard}
                onPress={() => navigation.navigate('LikedSongs')}
                activeOpacity={0.8}
              >
                <View style={styles.emptyHeartIcon}>
                  <Ionicons name="heart-outline" size={22} color={colors.pink} />
                </View>
                <View style={styles.likedBannerCopy}>
                  <Text style={styles.emptyCardTitle}>No liked songs yet</Text>
                  <Text style={styles.emptyCardSubtitle}>Tap a song's heart to save it here.</Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Your folders</Text>
                <Text style={styles.sectionSubtitle}>
                  {playlists.length > 0
                    ? `${playlists.length} folders in your library`
                    : 'Organize music from your device'}
                </Text>
              </View>
              <View style={styles.folderHeaderActions}>
                <TouchableOpacity
                  style={styles.sectionAction}
                  onPress={() => setPickerVisible(true)}
                  accessibilityLabel="Import folders"
                >
                  <Ionicons name="add-circle-outline" size={22} color={colors.accentLight} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.sectionAction}
                  onPress={() => navigation.navigate('Library')}
                >
                  <Text style={styles.sectionActionText}>See all</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.accentLight} />
                </TouchableOpacity>
              </View>
            </View>

            {playlists.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.folderList}
              >
                {playlists.slice(0, 10).map((playlist) => (
                  <PlaylistCard
                    key={playlist.id}
                    playlist={playlist}
                    onPress={() => navigation.navigate('Playlist', { playlistId: playlist.id })}
                    onDelete={() => handleDeleteFolder(playlist)}
                    size={142}
                  />
                ))}
              </ScrollView>
            ) : (
              <TouchableOpacity
                style={styles.emptyFoldersCard}
                onPress={() => setPickerVisible(true)}
                activeOpacity={0.8}
              >
                <View style={styles.emptyFolderIcon}>
                  <Ionicons name="folder-open-outline" size={23} color={colors.accentLight} />
                </View>
                <View style={styles.likedBannerCopy}>
                  <Text style={styles.emptyCardTitle}>Import your folders</Text>
                  <Text style={styles.emptyCardSubtitle}>Choose music folders to add to your library.</Text>
                </View>
                <Ionicons name="add" size={21} color={colors.accentLight} />
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.footerSpace} />
        </ScrollView>
      </SafeAreaView>
      <AlbumPickerModal visible={pickerVisible} onClose={() => setPickerVisible(false)} />
      <Modal
        visible={folderToDelete !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setFolderToDelete(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setFolderToDelete(null)}
            accessibilityLabel="Close folder removal confirmation"
          />
          <View style={styles.confirmCard}>
            <View style={styles.deleteIcon}>
              <Ionicons name="folder-open-outline" size={24} color={colors.red} />
            </View>
            <Text style={styles.confirmTitle}>Remove folder?</Text>
            <Text style={styles.confirmMessage}>
              Remove "{folderToDelete?.name}" and its tracks from your library? The files on your device will not be deleted.
            </Text>
            <View style={styles.confirmActions}>
              <TouchableOpacity
                style={[styles.confirmButton, styles.cancelButton]}
                onPress={() => setFolderToDelete(null)}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.confirmButton, styles.removeButton]}
                onPress={confirmDeleteFolder}
              >
                <Text style={styles.removeText}>Remove</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.base, paddingBottom: spacing.xl },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: spacing.md, paddingBottom: spacing.lg },
  greeting: { fontSize: typography.sm, color: colors.textSecondary, marginBottom: 3 },
  headerTitle: { fontSize: typography.xxl, fontWeight: typography.extrabold, color: colors.textPrimary },
  headerActions: { flexDirection: 'row', gap: spacing.sm },
  headerIcon: { width: 42, height: 42, borderRadius: radius.full, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  libraryCard: { backgroundColor: colors.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, overflow: 'hidden', marginBottom: spacing.xxl },
  libraryGlow: { position: 'absolute', width: 190, height: 190, borderRadius: 95, backgroundColor: 'rgba(124,58,237,0.18)', top: -90, right: -38 },
  libraryCardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  libraryCardCopy: { flex: 1, paddingRight: spacing.md },
  libraryEyebrow: { fontSize: typography.xs, fontWeight: typography.bold, color: colors.accentLight, letterSpacing: 1.6, marginBottom: spacing.xs },
  libraryHeadline: { fontSize: typography.lg, fontWeight: typography.bold, color: colors.textPrimary },
  librarySummary: { fontSize: typography.sm, color: colors.textSecondary, marginTop: spacing.xs },
  libraryIcon: { width: 54, height: 54, borderRadius: radius.lg, backgroundColor: 'rgba(124,58,237,0.16)', alignItems: 'center', justifyContent: 'center' },
  libraryActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg },
  primaryAction: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, backgroundColor: colors.accent, borderRadius: radius.full, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  disabledAction: { opacity: 0.45 },
  primaryActionText: { color: colors.white, fontSize: typography.sm, fontWeight: typography.semibold },
  secondaryAction: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.full, paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  secondaryActionText: { color: colors.textPrimary, fontSize: typography.sm, fontWeight: typography.medium },
  section: { marginBottom: spacing.xxl },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  sectionTitle: { fontSize: typography.lg, fontWeight: typography.bold, color: colors.textPrimary },
  sectionSubtitle: { fontSize: typography.sm, color: colors.textMuted, marginTop: 3 },
  sectionAction: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: spacing.xs, paddingLeft: spacing.sm },
  sectionActionText: { fontSize: typography.sm, fontWeight: typography.semibold, color: colors.accentLight },
  likedCard: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.md },
  likedBanner: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  heartIcon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: colors.pink, alignItems: 'center', justifyContent: 'center' },
  likedBannerCopy: { flex: 1 },
  likedBannerTitle: { fontSize: typography.base, fontWeight: typography.bold, color: colors.textPrimary },
  likedBannerSubtitle: { fontSize: typography.xs, color: colors.textSecondary, marginTop: 3 },
  likedTracks: { paddingTop: spacing.xs },
  emptyLikedCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.md },
  emptyHeartIcon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: 'rgba(236,72,153,0.12)', alignItems: 'center', justifyContent: 'center' },
  emptyCardTitle: { fontSize: typography.base, fontWeight: typography.semibold, color: colors.textPrimary },
  emptyCardSubtitle: { fontSize: typography.xs, color: colors.textSecondary, marginTop: 3 },
  folderHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  folderList: { gap: spacing.md, paddingRight: spacing.base },
  emptyFoldersCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderStyle: 'dashed', borderRadius: radius.xl, padding: spacing.md },
  emptyFolderIcon: { width: 44, height: 44, borderRadius: radius.md, backgroundColor: 'rgba(124,58,237,0.15)', alignItems: 'center', justifyContent: 'center' },
  footerSpace: { height: spacing.sm },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl, backgroundColor: 'rgba(0,0,0,0.68)' },
  confirmCard: { width: '100%', maxWidth: 420, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xl, padding: spacing.lg },
  deleteIcon: { width: 52, height: 52, borderRadius: radius.full, backgroundColor: 'rgba(239,68,68,0.12)', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: spacing.md },
  confirmTitle: { fontSize: typography.lg, fontWeight: typography.bold, color: colors.textPrimary, textAlign: 'center' },
  confirmMessage: { fontSize: typography.sm, lineHeight: 21, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm, marginBottom: spacing.lg },
  confirmActions: { flexDirection: 'row', gap: spacing.md },
  confirmButton: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, paddingVertical: spacing.md },
  cancelButton: { backgroundColor: colors.card },
  cancelText: { fontSize: typography.base, fontWeight: typography.semibold, color: colors.textSecondary },
  removeButton: { backgroundColor: colors.red },
  removeText: { fontSize: typography.base, fontWeight: typography.semibold, color: colors.white },
});
