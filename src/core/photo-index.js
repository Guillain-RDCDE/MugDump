/**
 * The Game Boy Camera's own photo index (its "state vector").
 *
 * Bank 0 holds one byte per slot: the number the camera shows for that slot,
 * minus one, or 0xFF when the slot is free. Deleting a photo only writes 0xFF
 * here; the picture stays in its slot until a new shot takes the place.
 *
 *   0x11B2–0x11CF  30 bytes, one per slot
 *   0x11D0–0x11D4  "Magic"
 *   0x11D5         8-bit sum of the 30 bytes, seeded with 0x2F
 *   0x11D6         8-bit XOR of the 30 bytes, seeded with 0x15
 *   0x11D7–0x11FB  backup copy of the 37 bytes above
 *
 * Source: Raphaël Boichot's notes on the save format,
 * https://github.com/Raphael-Boichot/Inject-pictures-in-your-Game-Boy-Camera-saves
 */

const INDEX_OFFSET = 0x11b2;
const BACKUP_OFFSET = 0x11d7;
const SLOT_COUNT = 30;
const FREE_SLOT = 0xff;
const MAGIC = [0x4d, 0x61, 0x67, 0x69, 0x63]; // "Magic"
const SUM_SEED = 0x2f;
const XOR_SEED = 0x15;

/** Read one copy of the index; null unless it is intact and makes sense. */
function readCopy(sav, offset) {
  if (sav.length < offset + SLOT_COUNT + MAGIC.length + 2) return null;
  const vector = Array.from(sav.subarray(offset, offset + SLOT_COUNT));
  const magicAt = offset + SLOT_COUNT;
  if (!MAGIC.every((byte, i) => sav[magicAt + i] === byte)) return null;

  let sum = SUM_SEED;
  let xor = XOR_SEED;
  for (const value of vector) {
    sum = (sum + value) & 0xff;
    xor ^= value;
  }
  const checksumAt = magicAt + MAGIC.length;
  if (sav[checksumAt] !== sum || sav[checksumAt + 1] !== xor) return null;

  // Two slots under one number, or a number past the last slot, give no usable order.
  const used = vector.filter((value) => value !== FREE_SLOT);
  if (used.some((value) => value >= SLOT_COUNT) || new Set(used).size !== used.length) return null;
  return vector;
}

/**
 * Read the photo index of a save, falling back on its backup copy.
 * @param {Uint8Array} sav
 * @returns {{ numbers: Array<number|null>, fromBackup: boolean }|null} for each slot the
 *   number the camera shows (1–30) or null when the slot is free; null without a valid index
 */
export function readPhotoIndex(sav) {
  const primary = readCopy(sav, INDEX_OFFSET);
  const vector = primary ?? readCopy(sav, BACKUP_OFFSET);
  if (!vector) return null;
  return {
    numbers: vector.map((value) => (value === FREE_SLOT ? null : value + 1)),
    fromBackup: !primary,
  };
}

/**
 * What a slot holds:
 *  - album:   a photo the camera lists
 *  - deleted: a picture still in a slot the camera counts as free
 *  - missing: a photo the camera lists, but whose data is not in the file (partial dump)
 *  - empty:   nothing
 * Without a valid index every filled slot counts as album, numbered by slot.
 * @typedef {'album'|'deleted'|'missing'|'empty'} PhotoStatus
 * @typedef {{ index: number, pixels: Uint8Array|null, isEmpty: boolean,
 *             status: PhotoStatus, number: number|null }} Photo `index` is the slot (0–29)
 */

/**
 * Photos in display order: the album as the camera numbers it, then the deleted
 * pictures and the empty slots, by slot.
 * @param {Photo[]} photos
 */
export function orderPhotos(photos) {
  const listed = photos.filter((p) => p.number !== null).sort((a, b) => a.number - b.number);
  const deleted = photos.filter((p) => p.status === 'deleted');
  const empty = photos.filter((p) => p.number === null && p.status !== 'deleted');
  return [...listed, ...deleted, ...empty];
}

/**
 * Photos a whole-roll export writes: the album, plus the deleted ones on request.
 * @param {Photo[]} photos
 * @param {boolean} includeDeleted
 */
export function photosToExport(photos, includeDeleted) {
  return orderPhotos(photos).filter(
    (p) => p.status === 'album' || (includeDeleted && p.status === 'deleted'),
  );
}

/** @param {Photo[]} photos */
export const countDeleted = (photos) => photos.filter((p) => p.status === 'deleted').length;

const twoDigits = (n) => String(n).padStart(2, '0');

/** Name shown to the user: the camera's number, or the slot of a deleted picture. */
export function photoLabel(photo) {
  return photo.status === 'deleted'
    ? `Deleted photo (slot ${photo.index + 1})`
    : `Photo ${photo.number}`;
}

/** Part of a file name that identifies a photo: "03", or "deleted_17" (by slot). */
export function photoFileTag(photo) {
  return photo.status === 'deleted'
    ? `deleted_${twoDigits(photo.index + 1)}`
    : twoDigits(photo.number);
}
