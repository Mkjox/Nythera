import React, { useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Modal, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import TrackPlayer, { useProgress } from 'react-native-track-player';
import { colors, spacing, radius, typography } from '../theme';
import { usePlayer, useMusicStore } from '../store/MusicProvider';
import { deleteTrackFile } from '../services/trackDeletionService';

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];
const SPEED_LABELS = ['0.5×', '0.75×', '1×', '1.25×', '1.5×', '2×'];

export default function NowPlayingScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<any>();
  const { state, dispatch } = useMusicStore();
  const { currentTrack, isPlaying, positionMs, durationMs, shuffle, repeat, togglePlayPause, nextTrack, prevTrack, seekTo } = usePlayer();
  const [speedIdx, setSpeedIdx] = React.useState(2);
  const [nativeArtwork, setNativeArtwork] = React.useState<string | undefined>();
  const [optionsModal, setOptionsModal] = React.useState<'menu' | 'confirm' | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<'deleteCancelled' | 'deleteFailed' | null>(null);

  React.useEffect(() => {
    let active = true;
    TrackPlayer.getActiveTrack().then((track) => {
      const artwork = typeof track?.artwork === 'string' ? track.artwork : undefined;
      if (active) setNativeArtwork(artwork);
    }).catch(() => {});
    return () => { active = false; };
  }, [currentTrack?.id]);

  // useProgress gives more frequent native updates for smooth UI
  const prog = useProgress(250);
  const progPosMs = Math.floor((prog.position || 0) * 1000);
  // fall back to state.durationMs if native duration is temporarily unavailable
  const nativeDurMs = Math.floor((prog.duration || 0) * 1000);
  const progDurMs = nativeDurMs > 0 ? nativeDurMs : state.durationMs;
  const progress = progDurMs > 0 ? progPosMs / progDurMs : 0;
  const currentSec = Math.floor((prog.position || (state.positionMs / 1000)));
  const totalSec = Math.floor(progDurMs / 1000);

  const [barWidth, setBarWidth] = React.useState(1);
  const [dragRatio, setDragRatio] = React.useState<number | null>(null);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleSeekMove = useCallback((event: any, commit: boolean) => {
    const { locationX } = event.nativeEvent;
    const ratio = barWidth > 0 ? Math.max(0, Math.min(1, locationX / barWidth)) : 0;
    setDragRatio(ratio);
    if (commit) {
      seekTo(ratio * progDurMs);
      setDragRatio(null);
    }
  }, [barWidth, progDurMs, seekTo]);

  const handleSpeedChange = useCallback(async () => {
    const newIdx = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(newIdx);
    const { setPlaybackSpeed } = require('../services/audioService');
    await setPlaybackSpeed(SPEEDS[newIdx]);
  }, [speedIdx]);

  const confirmDelete = async () => {
    if (!currentTrack) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const deleted = await deleteTrackFile(currentTrack);
      if (!deleted) {
        setDeleteError('deleteCancelled');
        return;
      }

      if (!state.queue.some((track) => track.id !== currentTrack.id)) {
        try {
          await TrackPlayer.reset();
        } catch (error) {
          console.warn('Failed to clear the player after deleting the track:', error);
        }
      }
      dispatch({ type: 'REMOVE_TRACK', trackId: currentTrack.id });
      setOptionsModal(null);
    } catch (error) {
      console.warn('Failed to delete track:', error);
      setDeleteError('deleteFailed');
    } finally {
      setIsDeleting(false);
    }
  };

  if (!currentTrack) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.topBtn}>
            <Ionicons name="chevron-down" size={26} color={colors.textPrimary} />
          </TouchableOpacity>
          <View style={styles.topCenter}>
            <Text style={styles.topEyebrow}>{t('nowPlaying.title')}</Text>
          </View>
          <View style={styles.topBtn} />
        </View>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md }}>
          <Ionicons name="musical-notes-outline" size={64} color={colors.textMuted} />
          <Text style={{ color: colors.textMuted, fontSize: typography.md }}>{t('nowPlaying.noTrack')}</Text>
          <Text style={{ color: colors.textMuted, fontSize: typography.sm }}>{t('nowPlaying.selectTrack')}</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top bar */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.topBtn}>
          <Ionicons name="chevron-down" size={26} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.topCenter}>
          <Text style={styles.topEyebrow}>{t('nowPlaying.title')}</Text>
        </View>
        <TouchableOpacity
          style={styles.topBtn}
          onPress={() => {
            setDeleteError(null);
            setOptionsModal('menu');
          }}
          accessibilityLabel={t('nowPlaying.options')}
        >
          <Ionicons name="ellipsis-horizontal" size={22} color={colors.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Album Art */}
      <View style={styles.artContainer}>
        <View style={styles.artGlow} />
        <View style={styles.artFrame}>
          <View style={styles.artInner}>
            {currentTrack.artwork || currentTrack.albumArt || nativeArtwork ? <Image source={{ uri: currentTrack.artwork || currentTrack.albumArt || nativeArtwork }} style={styles.artImage} /> : <Ionicons name="musical-note" size={96} color={colors.accentLight} />}
          </View>
        </View>
      </View>

      {/* Track info + fav */}
      <View style={styles.infoRow}>
        <View style={styles.infoLeft}>
          <Text style={styles.trackTitle} numberOfLines={2}>{currentTrack.title}</Text>
        </View>
        <TouchableOpacity
          onPress={() => dispatch({ type: 'TOGGLE_FAVORITE', trackId: currentTrack.id })}
          style={styles.favBtn}
          accessibilityLabel={t(currentTrack.isFavorite ? 'nowPlaying.removeFromLiked' : 'nowPlaying.addToLiked')}
        >
          <Ionicons
            name={currentTrack.isFavorite ? 'heart' : 'heart-outline'}
            size={26}
            color={currentTrack.isFavorite ? colors.pink : colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      {/* Seek bar */}
      <View style={styles.seekContainer}>
        <View
          style={styles.seekTrack}
          onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => handleSeekMove(e, false)}
          onResponderMove={(e) => handleSeekMove(e, false)}
          onResponderRelease={(e) => handleSeekMove(e, true)}
        >
          <View style={[styles.seekFill, { width: `${(dragRatio ?? progress) * 100}%` }]} />
          <View style={[styles.seekThumb, { left: `${(dragRatio ?? progress) * 100}%` }]} />
        </View>
        <View style={styles.timeRow}>
          <Text style={styles.timeTxt}>{formatTime(currentSec)}</Text>
          <Text style={styles.timeTxt}>-{formatTime(Math.max(0, totalSec - currentSec))}</Text>
        </View>
      </View>

      {/* Main controls */}
      <View style={styles.controls}>
        <TouchableOpacity
          onPress={() => dispatch({ type: 'SET_SHUFFLE', value: !shuffle })}
          accessibilityLabel={t('nowPlaying.shuffle')}
        >
          <Ionicons name="shuffle" size={22} color={shuffle ? colors.accentLight : colors.textMuted} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.skipBtn} onPress={prevTrack} accessibilityLabel={t('nowPlaying.previousTrack')}>
          <Ionicons name="play-skip-back" size={28} color={colors.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.playPauseBtn}
          onPress={togglePlayPause}
          accessibilityLabel={t(isPlaying ? 'nowPlaying.pause' : 'nowPlaying.play')}
        >
          <Ionicons name={isPlaying ? 'pause' : 'play'} size={32} color={colors.white} />
        </TouchableOpacity>
        <TouchableOpacity style={styles.skipBtn} onPress={nextTrack} accessibilityLabel={t('nowPlaying.nextTrack')}>
          <Ionicons name="play-skip-forward" size={28} color={colors.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => {
          const next = repeat === 'off' ? 'all' : repeat === 'all' ? 'one' : 'off';
          dispatch({ type: 'SET_REPEAT', value: next });
        }} accessibilityLabel={t('nowPlaying.repeat')}>
          <View>
            <Ionicons name="repeat-outline" size={22} color={repeat !== 'off' ? colors.accentLight : colors.textMuted} />
            {repeat === 'one' && <View style={styles.repeatOneDot} />}
          </View>
        </TouchableOpacity>
      </View>

      {/* Secondary controls */}
      <View style={styles.secondary}>
        <TouchableOpacity style={styles.secBtn} onPress={() => navigation.navigate('Queue')}>
          <Ionicons name="list" size={20} color={colors.textSecondary} />
          <Text style={styles.secTxt}>{t('nowPlaying.queue')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secBtn} onPress={handleSpeedChange}>
          <Text style={[styles.speedBadge, speedIdx !== 2 && { color: colors.accentLight }]}>{SPEED_LABELS[speedIdx]}</Text>
          <Text style={styles.secTxt}>{t('nowPlaying.speed')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secBtn} onPress={() => navigation.navigate('Output')}>
          <Ionicons name="bluetooth" size={20} color={colors.textSecondary} />
          <Text style={styles.secTxt}>{t('nowPlaying.output')}</Text>
        </TouchableOpacity>
      </View>

      <Modal
        visible={optionsModal !== null}
        transparent
        animationType="slide"
        statusBarTranslucent
        onRequestClose={() => {
          if (isDeleting) return;
          setOptionsModal(optionsModal === 'confirm' ? 'menu' : null);
          setDeleteError(null);
        }}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={StyleSheet.absoluteFill}
            disabled={isDeleting}
            onPress={() => {
              setOptionsModal(null);
              setDeleteError(null);
            }}
            accessibilityLabel={t('nowPlaying.closeOptions')}
          />
          <View style={styles.optionsSheet}>
            <View style={styles.sheetHandle} />
            {optionsModal === 'menu' ? (
              <>
                <View style={styles.sheetHeader}>
                  <View style={styles.sheetArt}>
                    {currentTrack.artwork || currentTrack.albumArt || nativeArtwork
                      ? <Image source={{ uri: currentTrack.artwork || currentTrack.albumArt || nativeArtwork }} style={styles.sheetArtImage} />
                      : <Ionicons name="musical-note" size={20} color={colors.accentLight} />}
                  </View>
                  <View style={styles.sheetTrackInfo}>
                    <Text style={styles.sheetTitle} numberOfLines={1}>{currentTrack.title}</Text>
                    <Text style={styles.sheetSubtitle} numberOfLines={1}>
                      {currentTrack.artist || t('nowPlaying.nowPlaying')}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.closeBtn}
                    onPress={() => setOptionsModal(null)}
                    accessibilityLabel={t('nowPlaying.closeOptions')}
                  >
                    <Ionicons name="close" size={20} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={styles.optionRow}
                  onPress={() => setOptionsModal('confirm')}
                >
                  <Ionicons name="trash-outline" size={21} color={colors.red} />
                  <Text style={styles.deleteOptionText}>{t('nowPlaying.deleteTrack')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setOptionsModal(null)}
                >
                  <Text style={styles.cancelText}>{t('nowPlaying.cancel')}</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <View style={styles.confirmIcon}>
                  <Ionicons name="trash-outline" size={24} color={colors.red} />
                </View>
                <Text style={styles.confirmTitle}>{t('nowPlaying.deleteTitle')}</Text>
                <Text style={styles.confirmMessage}>
                  {t('nowPlaying.deleteMessage', { title: currentTrack.title })}
                </Text>
                {deleteError && <Text style={styles.deleteError}>{t(`nowPlaying.${deleteError}`)}</Text>}
                <View style={styles.confirmActions}>
                  <TouchableOpacity
                    style={[styles.confirmButton, styles.cancelConfirmButton]}
                    onPress={() => {
                      setOptionsModal('menu');
                      setDeleteError(null);
                    }}
                    disabled={isDeleting}
                  >
                    <Text style={styles.cancelText}>{t('nowPlaying.cancel')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.confirmButton, styles.deleteConfirmButton]}
                    onPress={confirmDelete}
                    disabled={isDeleting}
                  >
                    <Text style={styles.deleteConfirmText}>
                      {isDeleting ? t('nowPlaying.deleting') : t('nowPlaying.delete')}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.base, paddingVertical: spacing.sm },
  topBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  topCenter: { flex: 1, alignItems: 'center' },
  topEyebrow: { fontSize: typography.xs, fontWeight: typography.bold, color: colors.textMuted, letterSpacing: 1.5 },
  artContainer: { alignItems: 'center', justifyContent: 'center', paddingVertical: spacing.xl, position: 'relative' },
  artGlow: { position: 'absolute', width: 260, height: 260, borderRadius: 130, backgroundColor: colors.accentGlow, transform: [{ scaleX: 1.3 }] },
  artFrame: { width: 240, height: 240, borderRadius: radius.xxl, overflow: 'hidden', shadowColor: colors.accent, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.4, shadowRadius: 24, elevation: 16 },
  artInner: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.xxl, alignItems: 'center', justifyContent: 'center' },
  artImage: { width: '100%', height: '100%' },
  infoRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.xl, marginBottom: spacing.lg },
  infoLeft: { flex: 1 },
  trackTitle: { fontSize: typography.xl, fontWeight: typography.extrabold, color: colors.textPrimary },
  favBtn: { padding: spacing.sm },
  seekContainer: { paddingHorizontal: spacing.xl, marginBottom: spacing.lg },
  seekTrack: { height: 4, backgroundColor: colors.border, borderRadius: 2, position: 'relative', marginBottom: spacing.sm },
  seekFill: { height: 4, backgroundColor: colors.accent, borderRadius: 2 },
  seekThumb: { position: 'absolute', top: -6, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.white, marginLeft: -8, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 4 },
  timeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  timeTxt: { fontSize: typography.xs, color: colors.textMuted },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xxl, marginBottom: spacing.xl },
  skipBtn: { padding: spacing.sm },
  playPauseBtn: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', shadowColor: colors.accent, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.5, shadowRadius: 16, elevation: 12 },
  repeatOneDot: { position: 'absolute', bottom: -4, alignSelf: 'center', width: 4, height: 4, borderRadius: 2, backgroundColor: colors.accentLight },
  secondary: { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: spacing.base, marginBottom: spacing.lg },
  secBtn: { alignItems: 'center', gap: 4 },
  secTxt: { fontSize: typography.xs, color: colors.textMuted },
  speedBadge: { fontSize: typography.sm, fontWeight: typography.bold, color: colors.textSecondary, height: 20, lineHeight: 20 },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.64)',
  },
  optionsSheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xxl,
    borderTopRightRadius: radius.xxl,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.xl,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: colors.textMuted,
    alignSelf: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingBottom: spacing.base,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  sheetArt: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    overflow: 'hidden',
    backgroundColor: colors.cardAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetArtImage: { width: '100%', height: '100%' },
  sheetTrackInfo: { flex: 1 },
  sheetTitle: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.textPrimary,
  },
  sheetSubtitle: {
    fontSize: typography.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xs,
    borderBottomWidth: 1,
    borderColor: colors.borderSubtle,
  },
  optionText: {
    fontSize: typography.base,
    color: colors.textPrimary,
  },
  cancelBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    marginTop: spacing.md,
    paddingVertical: spacing.md,
  },
  cancelText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.textSecondary,
  },
  deleteOptionText: {
    fontSize: typography.base,
    color: colors.red,
  },
  confirmIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.full,
    backgroundColor: 'rgba(239,68,68,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: spacing.md,
  },
  confirmTitle: {
    fontSize: typography.lg,
    fontWeight: typography.bold,
    color: colors.textPrimary,
    textAlign: 'center',
  },
  confirmMessage: {
    fontSize: typography.base,
    color: colors.textSecondary,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.lg,
  },
  deleteError: {
    fontSize: typography.sm,
    color: colors.red,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  confirmActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  confirmButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
  },
  cancelConfirmButton: {
    backgroundColor: colors.card,
  },
  deleteConfirmButton: {
    backgroundColor: colors.red,
  },
  deleteConfirmText: {
    fontSize: typography.base,
    fontWeight: typography.semibold,
    color: colors.white,
  },
});
