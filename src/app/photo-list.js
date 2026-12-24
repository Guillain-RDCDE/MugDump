import { orderPhotos } from '../core/photo-index.js';
import { state } from './state.js';

/** Slot indices of every filled photo in display order: the album, then the deleted ones. */
export function photoIndicesInOrder() {
  return orderPhotos(state.photos)
    .filter((p) => !p.isEmpty)
    .map((p) => p.index);
}

/** Slot index of the first filled photo in display order, or -1. */
export function firstPhotoIndex() {
  return photoIndicesInOrder()[0] ?? -1;
}
