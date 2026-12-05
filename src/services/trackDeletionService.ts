import * as MediaLibrary from 'expo-media-library';
import { Track } from '../types/music';

async function findMediaLibraryId(uri: string): Promise<string> {
  let after: string | undefined;

  while (true) {
    const page = await MediaLibrary.getAssetsAsync({
      mediaType: MediaLibrary.MediaType.audio,
      first: 500,
      after,
    });
    const asset = page.assets.find((item) => item.uri === uri);
    if (asset) return asset.id;
    if (!page.hasNextPage || !page.endCursor) break;
    after = page.endCursor;
  }

  throw new Error('The track could not be found in the device media library.');
}

export async function deleteTrackFile(track: Track): Promise<boolean> {
  const mediaLibraryId = track.mediaLibraryId ?? await findMediaLibraryId(track.uri);
  return MediaLibrary.deleteAssetsAsync(mediaLibraryId);
}
