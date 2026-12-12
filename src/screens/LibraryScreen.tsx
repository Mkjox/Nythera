import React, { useState, useCallback, useMemo, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Alert, ScrollView, useWindowDimensions, Modal, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { colors, spacing, radius, typography } from '../theme';
import { useLibrary, usePlayer } from '../store/MusicProvider';
import { scanAudioFiles, requestMediaPermission } from '../services/scanService';
import TrackItem from '../components/TrackItem';
import PlaylistCard from '../components/PlaylistCard';
import SectionHeader from '../components/SectionHeader';

const TABS = ['Songs', 'Playlists', 'Folders'];
const SORTS = ['Default', 'TitleAZ', 'TitleZA', 'DurationShort', 'DurationLong', 'Artist'];

export default function LibraryScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const { width: windowWidth } = useWindowDimensions();
  const { playlists, isScanning, hasPermission, dispatch, getAllTracks, removeFolder } = useLibrary();
  const { playTrack } = usePlayer();
  const [activeTab, setActiveTab] = useState('Songs');
  const [activeSort, setActiveSort] = useState('Default');
  const [titleAsc, setTitleAsc] = useState(true);
  const [sortOpen, setSortOpen] = useState(false);
  const [multiSelect, setMultiSelect] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [createPlaylistVisible, setCreatePlaylistVisible] = useState(false);
  const [playlistName, setPlaylistName] = useState('');
  const [addToPlaylistVisible, setAddToPlaylistVisible] = useState(false);
  const swipeRef = useRef<{ active: boolean; startIndex: number; timer: ReturnType<typeof setTimeout> | null; startY?: number }>({
    active: false,
    startIndex: 0,
    timer: null,
  });
  const playlistCardSize = (windowWidth - spacing.base * 2 - spacing.md) / 2;

  const customPlaylists = useMemo(
    () => playlists.filter((playlist) => playlist.isFolder === false || (!playlist.isFolder && !playlist.folderUri)),
    [playlists]
  );
  const folderPlaylists = useMemo(
    () => playlists.filter((playlist) => playlist.isFolder === true || (!playlist.isFolder && !!playlist.folderUri)),
    [playlists]
  );

  const sortedTracks = useMemo(() => {
    const all = getAllTracks();
    const copy = [...all];
    if (activeSort === 'Title' || activeSort === 'TitleAZ' || activeSort === 'TitleZA') {
      const ascending = activeSort === 'TitleZA' ? false : true;
      return copy.sort((a, b) => ascending ? a.title.localeCompare(b.title) : b.title.localeCompare(a.title));
    }
    if (activeSort === 'Duration' || activeSort === 'DurationShort') return copy.sort((a, b) => a.durationSec - b.durationSec);
    if (activeSort === 'DurationLong') return copy.sort((a, b) => b.durationSec - a.durationSec);
    if (activeSort === 'Artist') return copy.sort((a, b) => (a.artist || '').localeCompare(b.artist || ''));
    return copy;
  }, [getAllTracks, activeSort, titleAsc]);

  const sortedPlaylists = useMemo(() => {
    const copy = activeTab === 'Folders' ? [...folderPlaylists] : [...customPlaylists];
    if (activeSort === 'Title') return copy.sort((a, b) => titleAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name));
    if (activeSort === 'Duration') return copy.sort((a, b) => a.trackCount - b.trackCount);
    return copy;
  }, [customPlaylists, folderPlaylists, activeTab, activeSort, titleAsc]);

  const toggleSelect = (id: string) => {
    setSelected((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]);
  };

  const createPlaylist = () => {
    const name = playlistName.trim();
    if (!name) return;
    const palette = ['#7C3AED', '#3B82F6'];
    dispatch({
      type: 'ADD_PLAYLIST',
      playlist: {
        id: `pl_custom_${Date.now()}`,
        name,
        trackCount: 0,
        colorA: palette[0],
        colorB: palette[1],
        folderUri: '',
        trackIds: [],
        isFolder: false,
      },
      tracks: [],
    });
    setPlaylistName('');
    setCreatePlaylistVisible(false);
  };

  const removePlaylist = (playlistId: string, name: string) => {
    Alert.alert(
      t('library.removePlaylistTitle'),
      t('library.removePlaylistMessage', { name }),
      [
        { text: t('library.cancel'), style: 'cancel' },
        {
          text: t('library.remove'),
          style: 'destructive',
          onPress: () => dispatch({ type: 'REMOVE_PLAYLIST', playlistId }),
        },
      ]
    );
  };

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
      const trackMap: Record<string, any> = {};
      for (const t of tracks) trackMap[t.id] = t;
      dispatch({ type: 'SET_LIBRARY', tracks: trackMap, playlists: scannedPlaylists });
    } catch (e) {
      console.warn('Scan error:', e);
    }
    dispatch({ type: 'SET_SCANNING', value: false });
  }, [hasPermission, dispatch]);

  const handleDeleteFolder = useCallback((playlistId: string, name: string) => {
    Alert.alert(
      t('library.removeFolderTitle'),
      t('library.removeFolderMessage', { name }),
      [
        { text: t('library.cancel'), style: 'cancel' },
        { text: t('library.remove'), style: 'destructive', onPress: () => removeFolder(playlistId) },
      ]
    );
  }, [removeFolder, t]);

  const handlePlayTrack = useCallback((track: any, index: number) => {
    playTrack(track, sortedTracks, index);
  }, [sortedTracks, playTrack]);
  const handlePlayTrackAndMaybeOpen = useCallback(async (track: any, index: number) => {
    playTrack(track, sortedTracks, index);
    try {
      const val = await AsyncStorage.getItem('@nythera_open_player_on_play');
      if (val === '1') navigation.navigate('NowPlaying');
    } catch (e) { /* ignore */ }
  }, [sortedTracks, playTrack, navigation]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>{t('library.title')}</Text>
        <View style={styles.headerRight}>
          {activeTab === 'Playlists' && (
            <TouchableOpacity style={styles.iconBtn} onPress={() => setCreatePlaylistVisible(true)}>
              <Ionicons name="add-circle-outline" size={24} color={colors.accentLight} />
            </TouchableOpacity>
          )}
          {activeTab === 'Songs' && (
            <TouchableOpacity style={styles.iconBtn} onPress={() => { setMultiSelect(!multiSelect); setSelected([]); }}>
              <Ionicons name={multiSelect ? 'checkmark-done' : 'checkbox-outline'} size={22} color={multiSelect ? colors.accentLight : colors.textSecondary} />
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.iconBtn} onPress={handleImport}>
            <Ionicons name={isScanning ? 'sync' : 'scan-outline'} size={22} color={isScanning ? colors.accentLight : colors.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabs}>
        {TABS.map((tab) => (
          <TouchableOpacity key={tab} style={[styles.tab, activeTab === tab && styles.tabActive]} onPress={() => setActiveTab(tab)}>
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>{t(`library.tabs.${tab.toLowerCase()}`)}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Sort bar */}
      { (activeTab === 'Songs' || activeTab === 'Folders') && (
        <View style={styles.sortBar}>
          <TouchableOpacity style={styles.sortBtn} onPress={() => setSortOpen(!sortOpen)}>
            <Ionicons name="filter" size={15} color={colors.textSecondary} />
            <Text style={styles.sortTxt}>
              {t(`library.sort.${activeSort === 'Title' ? (titleAsc ? 'titleAZ' : 'titleZA') : activeSort.charAt(0).toLowerCase() + activeSort.slice(1)}`)}
            </Text>
            <Ionicons name={sortOpen ? 'chevron-up' : 'chevron-down'} size={13} color={colors.textMuted} />
          </TouchableOpacity>
          <Text style={styles.countTxt}>{t('library.itemCount', { count: activeTab === 'Songs' ? sortedTracks.length : sortedPlaylists.length })}</Text>
        </View>
      )}

      {/* Sort dropdown */}
      {sortOpen && (
        <View style={styles.dropdown}>
          {SORTS.map((s) => (
            <TouchableOpacity
              key={s}
              style={styles.dropItem}
              onPress={() => {
                setActiveSort(s);
                setTitleAsc(s !== 'TitleZA');
                setSortOpen(false);
              }}
            >
              <Text style={[styles.dropItemTxt, s === activeSort && { color: colors.accentLight }]}>
                {t(`library.sort.${s.charAt(0).toLowerCase() + s.slice(1)}`)}
              </Text>
              {s === activeSort && <Ionicons name="checkmark" size={16} color={colors.accentLight} />}
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Multi-select action bar */}
      {multiSelect && selected.length > 0 && (
        <View style={styles.multiBar}>
          <Text style={styles.multiCount}>{t('library.selected', { count: selected.length })}</Text>
          <View style={styles.multiActions}>
            <TouchableOpacity style={styles.multiAction} onPress={() => {
              for (const id of selected) dispatch({ type: 'TOGGLE_FAVORITE', trackId: id });
              setSelected([]);
            }}>
              <Ionicons name="heart-outline" size={20} color={colors.textSecondary} />
              <Text style={styles.multiActionTxt}>{t('library.favorite')}</Text>
            </TouchableOpacity>
            {customPlaylists.length > 0 && (
              <TouchableOpacity style={styles.multiAction} onPress={() => setAddToPlaylistVisible(true)}>
                <Ionicons name="list-outline" size={20} color={colors.textSecondary} />
                <Text style={styles.multiActionTxt}>{t('library.addToPlaylist')}</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {activeTab === 'Songs' ? (
        sortedTracks.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="musical-notes-outline" size={48} color={colors.textMuted} />
            <Text style={styles.emptyTxt}>{t('library.noSongs')}</Text>
            <Text style={styles.emptySub}>{t('library.scanForMusic')}</Text>
          </View>
        ) : (
          <FlatList
            data={sortedTracks}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            renderItem={({ item, index }) => (
              <View
                style={[styles.selectableRow, multiSelect && selected.includes(item.id) && styles.selectedRow]}
                onTouchStart={(event) => {
                  if (!multiSelect) {
                    swipeRef.current.timer = setTimeout(() => {
                      swipeRef.current.active = true;
                      swipeRef.current.startIndex = index;
                      setMultiSelect(true);
                      setSelected([item.id]);
                    }, 350);
                  } else {
                    swipeRef.current.active = true;
                    swipeRef.current.startIndex = index;
                  }
                  swipeRef.current.startY = event.nativeEvent.pageY;
                }}
                onTouchMove={(event) => {
                  if (!swipeRef.current.active) return;
                  const deltaY = event.nativeEvent.pageY - (swipeRef.current.startY || event.nativeEvent.pageY);
                  const targetIndex = Math.max(0, Math.min(sortedTracks.length - 1,
                    swipeRef.current.startIndex + Math.round(deltaY / 64)));
                  const from = Math.min(swipeRef.current.startIndex, targetIndex);
                  const to = Math.max(swipeRef.current.startIndex, targetIndex);
                  setSelected(sortedTracks.slice(from, to + 1).map((track) => track.id));
                }}
                onTouchEnd={() => {
                  if (swipeRef.current.timer) clearTimeout(swipeRef.current.timer);
                  swipeRef.current.timer = null;
                  swipeRef.current.active = false;
                  swipeRef.current.startY = undefined;
                }}
              >
                {multiSelect && (
                  <TouchableOpacity onPress={() => toggleSelect(item.id)} style={styles.checkBtn}>
                    <View style={[styles.checkbox, selected.includes(item.id) && styles.checkboxChecked]}>
                      {selected.includes(item.id) && <Ionicons name="checkmark" size={12} color={colors.white} />}
                    </View>
                  </TouchableOpacity>
                )}
                <View style={{ flex: 1 }}>
                  <TrackItem track={item} onPress={() => handlePlayTrack(item, index)} />
                </View>
              </View>
            )}
            ListFooterComponent={<View style={{ height: 24 }} />}
          />
        )
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.listContent}>
          {activeTab === 'Playlists' && (
            sortedPlaylists.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="albums-outline" size={48} color={colors.textMuted} />
                <Text style={styles.emptyTxt}>{t('library.noPlaylists')}</Text>
                <Text style={styles.emptySub}>{t('library.createPlaylistHint')}</Text>
              </View>
            ) : (
              <View style={styles.plGrid}>
                {sortedPlaylists.map((pl) => (
                  <PlaylistCard
                    key={pl.id}
                    playlist={pl}
                    onPress={() => navigation.navigate('Playlist', { playlistId: pl.id })}
                    onDelete={() => removePlaylist(pl.id, pl.name)}
                    size={playlistCardSize}
                  />
                ))}
              </View>
            )
          )}

          {activeTab === 'Folders' && (
            sortedPlaylists.length === 0 ? (
              <View style={styles.empty}>
                <Ionicons name="folder-open-outline" size={48} color={colors.textMuted} />
                <Text style={styles.emptyTxt}>{t('library.noFolders')}</Text>
                <TouchableOpacity style={styles.scanBtn} onPress={handleImport}>
                  <Ionicons name="scan" size={16} color={colors.white} />
                  <Text style={styles.scanBtnTxt}>{t('library.scanDevice')}</Text>
                </TouchableOpacity>
              </View>
            ) : (
              sortedPlaylists.map((pl) => (
                <View key={pl.id} style={styles.folderRow}>
                  <TouchableOpacity
                    style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}
                    onPress={() => navigation.navigate('Playlist', { playlistId: pl.id })}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.folderIcon, { backgroundColor: pl.colorA + '33' }]}>
                      <Ionicons name="folder" size={22} color={pl.colorA} />
                    </View>
                    <View style={styles.folderInfo}>
                      <Text style={styles.folderName} numberOfLines={1}>{pl.name}</Text>
                      <Text style={styles.folderMeta}>{t('library.tracks', { count: pl.trackCount })}</Text>
                    </View>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.folderDelete}
                    onPress={() => handleDeleteFolder(pl.id, pl.name)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessibilityLabel={t('library.deleteFolder', { name: pl.name })}
                  >
                    <Ionicons name="trash-outline" size={18} color={colors.red} />
                  </TouchableOpacity>
                </View>
              ))
            )
          )}

          <View style={{ height: 24 }} />
        </ScrollView>
      )}
      <Modal
        visible={createPlaylistVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCreatePlaylistVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{t('library.createPlaylist')}</Text>
            <TextInput
              value={playlistName}
              onChangeText={setPlaylistName}
              placeholder={t('library.playlistNamePlaceholder')}
              placeholderTextColor={colors.textMuted}
              style={styles.modalInput}
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setCreatePlaylistVisible(false)}>
                <Text style={styles.modalCancelTxt}>{t('library.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={createPlaylist}>
                <Text style={styles.modalConfirmTxt}>{t('library.create')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={addToPlaylistVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setAddToPlaylistVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { alignSelf: 'stretch' }]}>
            <Text style={styles.modalTitle}>{t('library.addToPlaylist')}</Text>
            {customPlaylists.map((playlist) => (
              <TouchableOpacity
                key={playlist.id}
                style={styles.playlistPickRow}
                onPress={() => {
                  dispatch({ type: 'ADD_TRACKS_TO_PLAYLIST', playlistId: playlist.id, trackIds: selected });
                  setSelected([]);
                  setAddToPlaylistVisible(false);
                }}
              >
                <Ionicons name="musical-notes-outline" size={20} color={colors.accentLight} />
                <Text style={styles.playlistPickName}>{playlist.name}</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.modalCancel} onPress={() => setAddToPlaylistVisible(false)}>
              <Text style={styles.modalCancelTxt}>{t('library.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.base, paddingTop: spacing.md, paddingBottom: spacing.base },
  title: { fontSize: typography.xxl, fontWeight: typography.bold, color: colors.textPrimary },
  headerRight: { flexDirection: 'row', gap: spacing.xs },
  iconBtn: { padding: spacing.xs + 2 },
  tabs: { flexDirection: 'row', paddingHorizontal: spacing.base, gap: spacing.xs, marginBottom: spacing.md },
  tab: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, borderRadius: radius.full, borderWidth: 1, borderColor: colors.border },
  tabActive: { backgroundColor: colors.accent, borderColor: colors.accent },
  tabText: { fontSize: typography.sm, fontWeight: typography.medium, color: colors.textSecondary },
  tabTextActive: { color: colors.white },
  sortBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.base, marginBottom: spacing.sm },
  sortBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.full, paddingHorizontal: spacing.md, paddingVertical: 6 },
  sortTxt: { fontSize: typography.sm, color: colors.textSecondary },
  countTxt: { fontSize: typography.sm, color: colors.textMuted },
  dropdown: { position: 'absolute', top: 156, left: spacing.base, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, zIndex: 100, overflow: 'hidden', minWidth: 170 },
  dropItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.base, paddingVertical: spacing.sm + 4 },
  dropItemTxt: { fontSize: typography.base, color: colors.textSecondary },
  multiBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.base, paddingVertical: spacing.sm, backgroundColor: colors.card, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
  multiCount: { fontSize: typography.sm, color: colors.accentLight, fontWeight: typography.semibold },
  multiActions: { flexDirection: 'row', gap: spacing.base },
  multiAction: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  multiActionTxt: { fontSize: typography.sm, color: colors.textSecondary },
  listContent: { paddingHorizontal: spacing.base },
  selectableRow: { flexDirection: 'row', alignItems: 'center' },
  selectedRow: { backgroundColor: colors.accentGlow, borderRadius: radius.md },
  checkBtn: { paddingRight: spacing.sm },
  checkbox: { width: 20, height: 20, borderRadius: radius.sm, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkboxChecked: { backgroundColor: colors.accent, borderColor: colors.accent },
  plGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  empty: { alignItems: 'center', paddingTop: 80, gap: spacing.md },
  emptyTxt: { fontSize: typography.md, color: colors.textMuted },
  emptySub: { fontSize: typography.sm, color: colors.textMuted, textAlign: 'center' },
  scanBtn: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, backgroundColor: colors.accent, borderRadius: radius.full, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm + 2, marginTop: spacing.sm },
  scanBtnTxt: { fontSize: typography.sm, fontWeight: typography.bold, color: colors.white },
  folderRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  folderIcon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  folderInfo: { flex: 1, marginLeft: 12 },
  folderName: { fontSize: typography.base, fontWeight: typography.medium, color: colors.textPrimary },
  folderMeta: { fontSize: typography.sm, color: colors.textSecondary, marginTop: 2 },
  folderDelete: { padding: spacing.sm },
  modalOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.64)', padding: spacing.base },
  modalCard: { width: '100%', backgroundColor: colors.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.border, padding: spacing.base },
  modalTitle: { fontSize: typography.lg, fontWeight: typography.bold, color: colors.textPrimary, marginBottom: spacing.md },
  modalInput: { height: 48, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, color: colors.textPrimary, paddingHorizontal: spacing.md },
  modalActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  modalCancel: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: radius.lg, backgroundColor: colors.card },
  modalCancelTxt: { color: colors.textSecondary, fontWeight: typography.semibold },
  modalConfirm: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: radius.lg, backgroundColor: colors.accent },
  modalConfirmTxt: { color: colors.white, fontWeight: typography.bold },
  playlistPickRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 52, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  playlistPickName: { flex: 1, color: colors.textPrimary, fontSize: typography.base },
});
