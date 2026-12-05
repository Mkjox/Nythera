import React from 'react';
import {
  Modal,
  Pressable,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
} from 'react-native';
import TrackPlayer from 'react-native-track-player';
import { useTranslation } from 'react-i18next';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, radius, typography } from '../theme';
import { Track } from '../types/music';
import { useMusicStore } from '../store/MusicProvider';
import { deleteTrackFile } from '../services/trackDeletionService';

type Props = {
  track: Track;
  onPress?: () => void;
  showMenu?: boolean;
};

export default function TrackItem({ track, onPress, showMenu = true }: Props) {
  const { t } = useTranslation();
  const { state, dispatch } = useMusicStore();
  const [optionsModal, setOptionsModal] = React.useState<'menu' | 'confirm' | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<'deletedCancelled' | 'deleteFailed' | null>(null);

  const handleMenuPress = (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
    setDeleteError(null);
    setOptionsModal('menu');
  };

  const toggleFavorite = () => {
    dispatch({ type: 'TOGGLE_FAVORITE', trackId: track.id });
    setOptionsModal(null);
  };

  const confirmDelete = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      const deleted = await deleteTrackFile(track);
      if (!deleted) {
        setDeleteError('deletedCancelled');
        return;
      }

      const isCurrentTrack = state.currentTrack?.id === track.id;
      const hasOtherQueuedTracks = state.queue.some((queuedTrack) => queuedTrack.id !== track.id);
      if (isCurrentTrack && !hasOtherQueuedTracks) {
        try {
          await TrackPlayer.reset();
        } catch (error) {
          console.warn('Failed to clear the player after deleting the track:', error);
        }
      }
      dispatch({ type: 'REMOVE_TRACK', trackId: track.id });
      setOptionsModal(null);
    } catch (error) {
      console.warn('Failed to delete track:', error);
      setDeleteError('deleteFailed');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <>
      <TouchableOpacity style={styles.container} onPress={onPress} activeOpacity={0.7}>
        {/* Art */}
        <View style={styles.artWrapper}>
          <View style={styles.artBg}>
            {track.artwork || track.albumArt ? <Image source={{ uri: track.artwork || track.albumArt }} style={styles.artImage} /> : <Ionicons name="musical-note" size={16} color={colors.accentLight} />}
          </View>
        </View>

        {/* Info */}
        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={1}>{track.title}</Text>
        </View>

        {/* Right side */}
        <View style={styles.right}>
          {track.isFavorite && (
            <Ionicons name="heart" size={14} color={colors.pink} style={styles.badge} />
          )}
          <Text style={styles.duration}>{track.duration}</Text>
          {showMenu && (
            <TouchableOpacity
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 6 }}
              style={styles.menuBtn}
              onPress={handleMenuPress}
              accessibilityLabel={t('trackItem.openOptions')}
            >
              <Ionicons name="ellipsis-vertical" size={16} color={colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>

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
            accessibilityLabel={t('trackItem.closeOptions')}
          />
          <View style={styles.optionsSheet}>
            <View style={styles.sheetHandle} />
            {optionsModal === 'menu' ? (
              <>
                <View style={styles.sheetHeader}>
                  <View style={styles.sheetArt}>
                    {track.artwork || track.albumArt
                      ? <Image source={{ uri: track.artwork || track.albumArt }} style={styles.sheetArtImage} />
                      : <Ionicons name="musical-note" size={20} color={colors.accentLight} />}
                  </View>
                  <View style={styles.sheetTrackInfo}>
                    <Text style={styles.sheetTitle} numberOfLines={1}>{track.title}</Text>
                    <Text style={styles.sheetSubtitle}>{track.artist || track.duration}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.closeBtn}
                    onPress={() => setOptionsModal(null)}
                    accessibilityLabel={t('trackItem.closeOptions')}
                  >
                    <Ionicons name="close" size={20} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.optionRow} onPress={toggleFavorite}>
                  <Ionicons
                    name={track.isFavorite ? 'heart-dislike-outline' : 'heart-outline'}
                    size={21}
                    color={track.isFavorite ? colors.pink : colors.accentLight}
                  />
                  <Text style={styles.optionText}>
                    {track.isFavorite ? t('trackItem.removeFromLiked') : t('trackItem.addToLiked')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.optionRow}
                  onPress={() => setOptionsModal('confirm')}
                >
                  <Ionicons name="trash-outline" size={21} color={colors.red} />
                  <Text style={styles.deleteOptionText}>{t('trackItem.delete')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.cancelBtn}
                  onPress={() => setOptionsModal(null)}
                >
                  <Text style={styles.cancelText}>{t('trackItem.cancel')}</Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <View style={styles.confirmIcon}>
                  <Ionicons name="trash-outline" size={24} color={colors.red} />
                </View>
                <Text style={styles.confirmTitle}>{t('trackItem.deleteTitle')}</Text>
                <Text style={styles.confirmMessage}>
                  {t('trackItem.deleteMessage', { title: track.title })}
                </Text>
                {deleteError && <Text style={styles.deleteError}>{t(`trackItem.${deleteError}`)}</Text>}
                <View style={styles.confirmActions}>
                  <TouchableOpacity
                    style={[styles.confirmButton, styles.cancelConfirmButton]}
                    onPress={() => {
                      setOptionsModal('menu');
                      setDeleteError(null);
                    }}
                    disabled={isDeleting}
                  >
                    <Text style={styles.cancelText}>{t('trackItem.cancel')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.confirmButton, styles.deleteConfirmButton]}
                    onPress={confirmDelete}
                    disabled={isDeleting}
                  >
                    <Text style={styles.deleteConfirmText}>
                      {isDeleting ? t('trackItem.deleting') : t('trackItem.delete')}
                    </Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    gap: spacing.md,
  },
  artWrapper: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    overflow: 'hidden',
    flexShrink: 0,
  },
  artBg: {
    flex: 1,
    backgroundColor: colors.cardAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  artImage: { width: '100%', height: '100%' },
  info: {
    flex: 1,
  },
  title: {
    fontSize: typography.base,
    fontWeight: typography.medium,
    color: colors.textPrimary,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badge: {
    marginRight: 2,
  },
  duration: {
    fontSize: typography.xs,
    color: colors.textMuted,
    minWidth: 32,
    textAlign: 'right',
  },
  menuBtn: {
    paddingLeft: 4,
  },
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
