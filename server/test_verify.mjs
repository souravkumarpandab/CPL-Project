import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import XLSX from 'xlsx';
import {
  drawNextSixPlayers,
  getFullSnapshot,
  markCurrentPlayerSold,
  markCurrentPlayerUnsold,
  nextPlayerInBatch,
  placeTeamBid,
  resetAuctionState,
  selectCategoryAndRound,
  startBiddingOnCurrentPlayer,
  startOrResumeAuction,
  undoLastAction,
} from './auctionEngine.js';
import {
  exportAuctionWorkbookBuffer,
  importPlayersFromExcelBuffer,
  normalizeCategory,
} from './excel.js';
import { buildCandidatePhotoUrls, extractGoogleDriveFileId } from './imageCache.js';

// 1. Category normalization tests
assert.equal(normalizeCategory('Allrounder'), 'All-Rounder');
assert.equal(normalizeCategory('All-Rounder'), 'All-Rounder');
assert.equal(normalizeCategory('all rounder'), 'All-Rounder');
assert.equal(normalizeCategory('Wicket Keeper Batsman'), 'Wicket Keeper Batsman');
assert.equal(normalizeCategory('Wicketkeeper'), 'Wicket Keeper Batsman');
assert.equal(normalizeCategory('Batsman'), 'Batsman');
assert.equal(normalizeCategory('Bowler'), 'Bowler');

// 2. Google Drive link extraction & candidate generation
const driveId = '1AbCdEfGhIjKlMnOpQrStUvWxYz12345';
assert.equal(
  extractGoogleDriveFileId(`https://drive.google.com/open?id=${driveId}`),
  driveId
);
assert.equal(
  extractGoogleDriveFileId(`https://drive.google.com/file/d/${driveId}/view?usp=sharing`),
  driveId
);
const candidates = buildCandidatePhotoUrls(`https://drive.google.com/open?id=${driveId}`);
assert.ok(candidates.some((u) => u.includes(`thumbnail?id=${driveId}`)));

// 3. Build synthetic Excel buffer matching user's exact column headers (plus a duplicate row)
resetAuctionState({ clearPlayers: true });
const sampleRows = [];
const cats = [
  'Batsman',
  'Bowler',
  'Allrounder',
  'All-Rounder',
  'Wicket Keeper Batsman',
];
for (let i = 1; i <= 14; i++) {
  sampleRows.push({
    'Full Name': `Test Batsman ${i}`,
    'Mobile Number': `98000000${String(i).padStart(2, '0')}`,
    Age: 20 + (i % 8),
    'Select Your Player Type': 'Batsman',
    'Upload Your Recent Photograph': `https://drive.google.com/open?id=${driveId}`,
  });
}
// Duplicate mobile row
sampleRows.push({
  'Full Name': 'Duplicate Player',
  'Mobile Number': '9800000001',
  Age: 21,
  'Select Your Player Type': 'Batsman',
  'Upload Your Recent Photograph': '',
});
// Mixed other categories
cats.slice(1).forEach((cat, idx) => {
  sampleRows.push({
    'Full Name': `Other Cat ${idx + 1}`,
    'Mobile Number': `990000000${idx + 1}`,
    Age: 24,
    'Select Your Player Type': cat,
    'Upload Your Recent Photograph': '',
  });
});

const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sampleRows), 'Form Responses 1');
const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

const importRes = importPlayersFromExcelBuffer(xlsxBuf, 'test-import.xlsx');
assert.equal(importRes.imported, 18);
assert.equal(importRes.duplicatesSkipped, 1);

// 4. Random 6 selection in Batsman category (must all be Batsman and unique)
startOrResumeAuction('Start');
let snap = selectCategoryAndRound({ category: 'Batsman', roundMode: 'MAIN' });
const initialBatchNum = snap.auction.batch_number;
assert.equal(snap.auction.current_batch.length, 6);
assert.ok(snap.auction.current_batch.every((p) => p.category === 'Batsman'));
const batchIds = new Set(snap.auction.current_batch.map((p) => p.id));
assert.equal(batchIds.size, 6);

// 5. Bidding flow: ₹50 -> ₹60 -> ₹70 -> SOLD
snap = startBiddingOnCurrentPlayer();
assert.equal(snap.auction.current_bid, 50);

const t1 = snap.teams[0].id;
const t2 = snap.teams[1].id;

snap = placeTeamBid(t1);
assert.equal(snap.auction.current_bid, 50);
assert.equal(snap.auction.leading_team.id, t1);

snap = placeTeamBid(t2);
assert.equal(snap.auction.current_bid, 60);
assert.equal(snap.auction.leading_team.id, t2);

snap = placeTeamBid(t1);
assert.equal(snap.auction.current_bid, 70);
assert.equal(snap.auction.leading_team.id, t1);

// Same team cannot outbid itself
assert.throws(() => placeTeamBid(t1), /already the highest bidder/);

const t1Before = snap.teams[0].remaining_purse;
snap = markCurrentPlayerSold();
assert.equal(snap.teams[0].remaining_purse, t1Before - 70);
assert.equal(snap.stats.total_sold, 1);

// 6. Undo SOLD restores purse and player state
const undoRes = undoLastAction();
snap = undoRes.snapshot;
assert.equal(snap.teams[0].remaining_purse, t1Before);
assert.equal(snap.stats.total_sold, 0);

// 7. Re-sell and process all 6 in batch to verify automatic next-6 load
snap = markCurrentPlayerSold();
for (let i = 0; i < 5; i++) {
  nextPlayerInBatch();
  startBiddingOnCurrentPlayer();
  if (i % 2 === 0) {
    placeTeamBid(t2);
    snap = markCurrentPlayerSold();
  } else {
    snap = markCurrentPlayerUnsold();
  }
}
// After 6th player in batch is processed, next batch of 6 should auto-load!
assert.equal(snap.auction.batch_number, initialBatchNum + 1);
assert.equal(snap.auction.current_batch.length, 6);
assert.ok(snap.auction.current_batch.every((p) => !batchIds.has(p.id)));

// 8. Verify Unsold round sees unsold players
snap = selectCategoryAndRound({ category: 'Batsman', roundMode: 'UNSOLD' });
assert.equal(snap.auction.current_batch.length, 2);

// 9. Verify Excel export workbook is readable
const outBuf = exportAuctionWorkbookBuffer();
const outWb = XLSX.read(outBuf, { type: 'buffer' });
assert.ok(outWb.SheetNames.includes('Sold Players'));
assert.ok(outWb.SheetNames.includes('Team Squads'));
assert.ok(outWb.SheetNames.includes('Bid History'));

// 10. Clean up test DB state back to clean empty ready state
resetAuctionState({ clearPlayers: true });
console.log('ALL AUCTION ENGINE & EXCEL VERIFICATION TESTS PASSED!');
