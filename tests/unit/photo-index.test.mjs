import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeFirstPhoto, isPhotoEmpty, parseSav } from '../../src/core/gbcam.js';
import {
  countDeleted,
  orderPhotos,
  photoFileTag,
  photoLabel,
  photosToExport,
  readPhotoIndex,
} from '../../src/core/photo-index.js';
import { coerceGbCamSave } from '../../src/core/savestate.js';
import {
  breakIndexCopy,
  buildSav,
  buildSta,
  defaultSav,
  indexedSav,
  patterns,
  writePhotoIndex,
  writeRawIndex,
  writeSlotInfo,
} from '../fixtures/synthetic-sav.mjs';

const slots = (photos) => photos.map((p) => p.index);
const filled = (photos) => slots(orderPhotos(photos).filter((p) => !p.isEmpty));

test('checksums match an index written by a real camera', () => {
  // Two photos, slots 0 and 1: the camera writes 0x14 0x14 after "Magic".
  const sav = writePhotoIndex(buildSav(), [0, 1]);
  assert.deepEqual([...sav.subarray(0x11d5, 0x11d7)], [0x14, 0x14]);
  assert.deepEqual(sav.subarray(0x11d7, 0x11fc), sav.subarray(0x11b2, 0x11d7));
});

test('the album follows the camera numbering, not the slots', () => {
  const { photos, index, activeCount } = parseSav(indexedSav());
  assert.equal(index, 'primary');
  assert.equal(activeCount, 5);
  assert.deepEqual(filled(photos), [5, 0, 9, 2, 12]);
  assert.deepEqual([photos[5].number, photos[0].number, photos[9].number], [1, 2, 3]);
  assert.deepEqual(slots(photos), [...Array(30).keys()], 'the photos array stays in slot order');
  assert.equal(orderPhotos(photos).length, 30, 'no slot is dropped');
  assert.deepEqual(decodeFirstPhoto(indexedSav()), patterns.diagonal());
});

test('deleted photos are kept apart and exported only on request', () => {
  const { photos } = parseSav(indexedSav());
  assert.equal(countDeleted(photos), 2);
  assert.equal(photos[2].status, 'deleted');
  assert.deepEqual(photos[2].pixels, patterns.circle());
  assert.deepEqual(slots(photosToExport(photos, false)), [5, 0, 9]);
  assert.deepEqual(slots(photosToExport(photos, true)), [5, 0, 9, 2, 12]);
  assert.equal(photoLabel(photos[5]), 'Photo 1');
  assert.equal(photoFileTag(photos[5]), '01');
  assert.equal(photoLabel(photos[12]), 'Deleted photo (slot 13)');
  assert.equal(photoFileTag(photos[12]), 'deleted_13');
});

test('a dark photo is shown whether the camera lists it or not', () => {
  const sav = buildSav({ 0: patterns.dark(), 1: patterns.dark() });
  assert.equal(isPhotoEmpty(sav, 0), true, 'the byte statistics alone would hide it');
  const { photos } = parseSav(writePhotoIndex(sav, [0]));
  assert.equal(photos[0].status, 'album');
  assert.deepEqual(photos[0].pixels, patterns.dark());
  assert.equal(photos[1].status, 'deleted');
});

test('without a valid index, a dark photo is shown when the camera wrote its slot', () => {
  const sav = buildSav({ 0: patterns.dark(), 1: patterns.dark(), 2: patterns.circle() });
  writeSlotInfo(sav, 0);
  const { photos, index } = parseSav(sav);
  assert.equal(index, null);
  assert.equal(photos[0].status, 'album');
  assert.deepEqual(photos[0].pixels, patterns.dark());
  assert.equal(photos[1].status, 'empty', 'no information block: the statistics decide');
  assert.deepEqual(filled(photos), [0, 2]);
});

test('a deleted photo that is nearly or fully plain is not counted as an empty slot', () => {
  const nearlyWhite = new Uint8Array(128 * 112);
  nearlyWhite[0] = 3;
  const sav = buildSav({
    0: patterns.circle(),
    1: nearlyWhite,
    2: new Uint8Array(128 * 112).fill(3), // plain black
    3: new Uint8Array(128 * 112), // all zeros: what the camera leaves in a cleared slot
  });
  for (const slot of [0, 1, 2, 3]) writeSlotInfo(sav, slot);
  const { photos } = parseSav(writePhotoIndex(sav, [0]));
  assert.deepEqual(
    photos.slice(0, 5).map((p) => p.status),
    ['album', 'deleted', 'deleted', 'empty', 'empty'],
  );
});

test('a plain black photo is told from a slot absent from the file', () => {
  const sav = writePhotoIndex(buildSav(), [0, 1]); // both slots all 0xFF
  writeSlotInfo(sav, 0);
  const { photos } = parseSav(sav);
  assert.equal(photos[0].status, 'album');
  assert.equal(photos[1].status, 'missing');
  assert.equal(photos[1].isEmpty, true);
  assert.equal(photos[1].number, 2);
  assert.deepEqual(slots(photosToExport(photos, true)), [0]);
});

test('a savestate cut short keeps the numbers of the photos it lost', () => {
  const sta = buildSta(indexedSav(), { prefix: 0x1000, suffix: 0 });
  const { photos, index } = parseSav(coerceGbCamSave(sta.subarray(0, 0x1000 + 0x5000)));
  assert.equal(index, 'primary');
  assert.deepEqual(filled(photos), [0, 2]);
  assert.deepEqual(
    orderPhotos(photos)
      .slice(0, 3)
      .map((p) => p.status),
    ['missing', 'album', 'missing'],
  );
});

test('the backup copy is used when the primary one is damaged', () => {
  const sav = indexedSav();
  breakIndexCopy(sav, 0);
  assert.equal(readPhotoIndex(sav).fromBackup, true);
  const { photos, index } = parseSav(sav);
  assert.equal(index, 'backup');
  assert.deepEqual(filled(photos), [5, 0, 9, 2, 12]);
});

test('without a valid index every filled slot is shown and exported in slot order', () => {
  const sav = indexedSav();
  breakIndexCopy(sav, 0);
  breakIndexCopy(sav, 1);
  for (const input of [sav, defaultSav()]) {
    const { photos, index } = parseSav(input);
    assert.equal(index, null);
    const expected = slots(photos).filter((i) => !isPhotoEmpty(input, i));
    assert.deepEqual(filled(photos), expected);
    assert.deepEqual(slots(photosToExport(photos, false)), expected);
    assert.equal(countDeleted(photos), 0);
    for (const i of expected) assert.equal(photos[i].number, i + 1);
  }
});

test('an index with good checksums but impossible numbers is refused', () => {
  for (const numbers of [
    [0, 0],
    [30, 1],
  ]) {
    const sav = defaultSav();
    writeRawIndex(
      sav,
      Uint8Array.from({ length: 30 }, (_, i) => numbers[i] ?? 0xff),
    );
    assert.equal(readPhotoIndex(sav), null);
  }
});

test('an album emptied on the camera still offers its photos', () => {
  const { photos, index } = parseSav(writePhotoIndex(defaultSav(), []));
  assert.equal(index, 'primary');
  assert.deepEqual(slots(photosToExport(photos, false)), []);
  assert.deepEqual(slots(photosToExport(photos, true)), [0, 1, 2, 7]);
});

test('a gap in the numbering keeps the camera numbers', () => {
  const sav = defaultSav();
  writeRawIndex(
    sav,
    Uint8Array.from({ length: 30 }, (_, i) => (i === 1 ? 1 : 0xff)),
  );
  const { photos } = parseSav(sav);
  assert.equal(photos[1].number, 2);
  assert.deepEqual(filled(photos), [1, 0, 2, 7]);
});
