import crypto from 'crypto';
import {
  CATEGORIES,
  db,
  getAllSettings,
  getSetting,
  popUndoSnapshot,
  pushUndoSnapshot,
} from './db.js';
import { getDisplayPhotoUrl, isImageCached } from './imageCache.js';

function shuffleUnbiased(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getAuctionStateRow() {
  return db.prepare('SELECT * FROM auction_state WHERE id = 1').get();
}

function decoratePlayer(p) {
  if (!p) return null;
  const isLocal =
    Boolean(p.photo_url) &&
    (p.photo_url.startsWith('/uploads/') ||
      p.photo_url.startsWith('/player-photos/') ||
      p.photo_url.startsWith('data:image/'));
  return {
    ...p,
    display_photo_url: getDisplayPhotoUrl(p.photo_url),
    photo_cached: isLocal || isImageCached(p.photo_url),
  };
}

export function getFullSnapshot() {
  const state = getAuctionStateRow();
  const settings = getAllSettings();
  const teams = db.prepare('SELECT * FROM teams ORDER BY slot ASC').all();
  const allPlayers = db
    .prepare(`
      SELECT p.*, t.name AS sold_team_name, t.short_name AS sold_team_short,
             t.color AS sold_team_color, t.logo_url AS sold_team_logo
      FROM players p
      LEFT JOIN teams t ON p.sold_team_id = t.id
      ORDER BY p.id ASC
    `)
    .all()
    .map(decoratePlayer);

  const playerMap = new Map(allPlayers.map((p) => [p.id, p]));
  const batchIds = JSON.parse(state.current_batch_json || '[]');
  const currentBatch = batchIds.map((id) => playerMap.get(id)).filter(Boolean);
  const currentPlayer = state.current_player_id
    ? playerMap.get(state.current_player_id) || null
    : null;
  const leadingTeam = state.leading_team_id
    ? teams.find((t) => t.id === state.leading_team_id) || null
    : null;

  // Build team squads and category counts
  const enrichedTeams = teams.map((t) => {
    const squad = allPlayers.filter(
      (p) => p.status === 'SOLD' && p.sold_team_id === t.id
    );
    const categoryCounts = {};
    for (const cat of CATEGORIES) {
      categoryCounts[cat] = squad.filter((p) => p.category === cat).length;
    }
    return {
      ...t,
      spent: t.initial_budget - t.remaining_purse,
      players_count: squad.length,
      category_counts: categoryCounts,
      squad,
    };
  });

  // Statistics
  const soldPlayers = allPlayers.filter((p) => p.status === 'SOLD');
  const unsoldPlayers = allPlayers.filter((p) => p.status === 'UNSOLD');
  const availablePlayers = allPlayers.filter(
    (p) => p.status === 'AVAILABLE' || p.status === 'LIVE_BIDDING'
  );
  const totalSpending = soldPlayers.reduce((s, p) => s + (p.sold_price || 0), 0);

  const categoryStats = CATEGORIES.map((cat) => {
    const catPlayers = allPlayers.filter((p) => p.category === cat);
    const catSold = catPlayers.filter((p) => p.status === 'SOLD');
    const catUnsold = catPlayers.filter((p) => p.status === 'UNSOLD');
    const catAvail = catPlayers.filter(
      (p) => p.status === 'AVAILABLE' || p.status === 'LIVE_BIDDING'
    );
    const catSpend = catSold.reduce((s, p) => s + (p.sold_price || 0), 0);
    return {
      category: cat,
      total: catPlayers.length,
      sold: catSold.length,
      unsold: catUnsold.length,
      remaining: catAvail.length,
      total_spending: catSpend,
    };
  });

  const transactions = db
    .prepare('SELECT * FROM bid_transactions ORDER BY id DESC LIMIT 150')
    .all();

  const undoCount = db
    .prepare('SELECT COUNT(*) AS c FROM undo_snapshots')
    .get().c;

  let lastOutcome = null;
  if (state.last_outcome_json) {
    try {
      lastOutcome = JSON.parse(state.last_outcome_json);
    } catch {
      lastOutcome = null;
    }
  }

  return {
    settings: {
      ...settings,
      base_price: Number(settings.base_price || 50),
      bid_increment: Number(settings.bid_increment || 10),
      default_team_budget: Number(settings.default_team_budget || 5000),
    },
    auction: {
      status: state.status,
      selected_category: state.selected_category,
      round_mode: state.round_mode,
      batch_number: state.batch_number,
      current_batch: currentBatch,
      current_player: currentPlayer,
      current_bid: state.current_bid,
      leading_team: leadingTeam,
      bidding_active: Boolean(state.bidding_active),
      last_outcome: lastOutcome,
      can_undo: undoCount > 0,
    },
    teams: enrichedTeams,
    players: allPlayers,
    stats: {
      total_registered: allPlayers.length,
      total_auctioned: soldPlayers.length + unsoldPlayers.length,
      total_sold: soldPlayers.length,
      total_unsold: unsoldPlayers.length,
      total_remaining: availablePlayers.length,
      total_spending: totalSpending,
      highest_sale: soldPlayers.reduce(
        (max, p) => (!max || (p.sold_price || 0) > (max.sold_price || 0) ? p : max),
        null
      ),
      category_stats: categoryStats,
    },
    transactions,
  };
}

function getEligiblePool(category, roundMode, excludeIds = []) {
  const targetStatus = roundMode === 'UNSOLD' ? 'UNSOLD' : 'AVAILABLE';
  const rows = db
    .prepare(
      'SELECT * FROM players WHERE category = ? AND status = ? ORDER BY id ASC'
    )
    .all(category, targetStatus);
  const excludeSet = new Set(excludeIds);
  return rows.filter((r) => !excludeSet.has(r.id));
}

function isBatchProcessed(batchIds, roundMode) {
  if (!batchIds.length) return true;
  const placeholders = batchIds.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT id, status FROM players WHERE id IN (${placeholders})`)
    .all(...batchIds);
  if (!rows.length) return true;

  // In MAIN round, unprocessed means AVAILABLE or LIVE_BIDDING.
  // In UNSOLD round, we track live stage or sold; players still UNSOLD might remain unless already processed in this batch.
  // Wait: if someone is marked UNSOLD again during UNSOLD round, how do we know they were processed in the current batch?
  // Let's handle UNSOLD round cleanly: when drawn into an UNSOLD round batch, we track processed IDs or only consider LIVE_BIDDING/current_player!
  // Better: during UNSOLD round, keep batch items until SOLD or skipped/moved; or check if status !== targetStatus.
  // Actually, if a player stays UNSOLD in UNSOLD round, let's remove them from remaining-to-process in the current batch by replacing/advancing, OR store a simple rule:
  // In MAIN round: processed = status is 'SOLD' or 'UNSOLD'.
  if (roundMode === 'MAIN') {
    return rows.every((r) => r.status === 'SOLD' || r.status === 'UNSOLD');
  }
  return rows.every((r) => r.status === 'SOLD');
}

function drawSixBatchInternal(category, roundMode, currentBatchNumber, prevBatchIds = []) {
  const eligible = getEligiblePool(category, roundMode);
  let shuffled = shuffleUnbiased(eligible);
  // If <= 6 players remain and > 1 player exists, avoid returning the identical order on Shuffle
  if (shuffled.length > 1 && shuffled.length <= 6 && prevBatchIds.length === shuffled.length) {
    const prevStr = prevBatchIds.join(',');
    for (let attempt = 0; attempt < 5; attempt++) {
      if (shuffled.map((p) => p.id).join(',') !== prevStr) break;
      shuffled = shuffleUnbiased(eligible);
    }
  }
  const picked = shuffled.slice(0, 6);
  const batchIds = picked.map((p) => p.id);
  const nextBatchNumber = picked.length > 0 ? currentBatchNumber + 1 : currentBatchNumber;
  const firstPlayer = picked[0] || null;
  const basePrice = Number(getSetting('base_price', '50')) || 50;

  db.prepare(`
    UPDATE auction_state
    SET current_batch_json = ?,
        batch_number = ?,
        current_player_id = ?,
        current_bid = ?,
        leading_team_id = NULL,
        bidding_active = 0
    WHERE id = 1
  `).run(
    JSON.stringify(batchIds),
    nextBatchNumber,
    firstPlayer ? firstPlayer.id : null,
    firstPlayer ? firstPlayer.base_price || basePrice : basePrice
  );

  return picked;
}

export function startOrResumeAuction(action = 'START') {
  const state = getAuctionStateRow();
  pushUndoSnapshot(`${action} auction`);

  const nextStatus = 'ACTIVE';
  db.prepare('UPDATE auction_state SET status = ?, last_outcome_json = NULL WHERE id = 1').run(
    nextStatus
  );

  // If no current batch in selected category, automatically draw 6!
  const batchIds = JSON.parse(state.current_batch_json || '[]');
  if (batchIds.length === 0) {
    drawSixBatchInternal(
      state.selected_category,
      state.round_mode,
      state.batch_number
    );
  }
  return getFullSnapshot();
}

export function pauseAuction() {
  pushUndoSnapshot('Pause auction');
  db.prepare(
    "UPDATE auction_state SET status = 'PAUSED', bidding_active = 0 WHERE id = 1"
  ).run();
  return getFullSnapshot();
}

export function selectCategoryAndRound({ category, roundMode }) {
  const state = getAuctionStateRow();
  const targetCat = CATEGORIES.includes(category) ? category : state.selected_category;
  const targetRound = roundMode === 'UNSOLD' ? 'UNSOLD' : 'MAIN';

  // Reset any LIVE_BIDDING player back to AVAILABLE/UNSOLD before switching
  if (state.current_player_id) {
    const cur = db
      .prepare('SELECT id, status FROM players WHERE id = ?')
      .get(state.current_player_id);
    if (cur && cur.status === 'LIVE_BIDDING') {
      const revertStatus = state.round_mode === 'UNSOLD' ? 'UNSOLD' : 'AVAILABLE';
      db.prepare('UPDATE players SET status = ? WHERE id = ?').run(
        revertStatus,
        cur.id
      );
    }
  }

  pushUndoSnapshot(`Switch to ${targetCat} (${targetRound})`);

  db.prepare(`
    UPDATE auction_state
    SET selected_category = ?, round_mode = ?, last_outcome_json = NULL
    WHERE id = 1
  `).run(targetCat, targetRound);

  drawSixBatchInternal(targetCat, targetRound, state.batch_number);
  return getFullSnapshot();
}

export function drawNextSixPlayers() {
  const state = getAuctionStateRow();
  const prevBatchIds = JSON.parse(state.current_batch_json || '[]');
  // Reset any LIVE_BIDDING player back before drawing new batch
  if (state.current_player_id) {
    const cur = db
      .prepare('SELECT id, status FROM players WHERE id = ?')
      .get(state.current_player_id);
    if (cur && cur.status === 'LIVE_BIDDING') {
      const revertStatus = state.round_mode === 'UNSOLD' ? 'UNSOLD' : 'AVAILABLE';
      db.prepare('UPDATE players SET status = ? WHERE id = ?').run(
        revertStatus,
        cur.id
      );
    }
  }

  pushUndoSnapshot('Shuffle 6 players');
  db.prepare('UPDATE auction_state SET last_outcome_json = NULL WHERE id = 1').run();
  drawSixBatchInternal(
    state.selected_category,
    state.round_mode,
    state.batch_number,
    prevBatchIds
  );
  return getFullSnapshot();
}

export function selectStagePlayer(playerId) {
  const state = getAuctionStateRow();
  const player = db.prepare('SELECT * FROM players WHERE id = ?').get(playerId);
  if (!player) throw new Error('Player not found.');
  if (player.category !== state.selected_category) {
    throw new Error('Cannot stage a player from a different category.');
  }

  // Revert previous LIVE_BIDDING player if unfinished
  if (state.current_player_id && state.current_player_id !== player.id) {
    const prev = db
      .prepare('SELECT id, status FROM players WHERE id = ?')
      .get(state.current_player_id);
    if (prev && prev.status === 'LIVE_BIDDING') {
      const revertStatus = state.round_mode === 'UNSOLD' ? 'UNSOLD' : 'AVAILABLE';
      db.prepare('UPDATE players SET status = ? WHERE id = ?').run(
        revertStatus,
        prev.id
      );
    }
  }

  pushUndoSnapshot(`Select player ${player.full_name}`);
  const basePrice = Number(getSetting('base_price', '50')) || 50;

  db.prepare(`
    UPDATE auction_state
    SET current_player_id = ?,
        current_bid = ?,
        leading_team_id = NULL,
        bidding_active = 0,
        last_outcome_json = NULL
    WHERE id = 1
  `).run(player.id, player.base_price || basePrice);

  return getFullSnapshot();
}

export function startBiddingOnCurrentPlayer() {
  const state = getAuctionStateRow();
  if (state.status === 'PAUSED') {
    throw new Error('Auction is paused. Resume the auction first.');
  }
  if (!state.current_player_id) {
    throw new Error('No player is selected on stage.');
  }
  const player = db
    .prepare('SELECT * FROM players WHERE id = ?')
    .get(state.current_player_id);
  if (!player) throw new Error('Player not found.');
  if (player.status === 'SOLD') {
    throw new Error('This player is already sold.');
  }

  pushUndoSnapshot(`Start bidding on ${player.full_name}`);
  const basePrice = Number(getSetting('base_price', '50')) || 50;

  db.prepare('UPDATE players SET status = ? WHERE id = ?').run(
    'LIVE_BIDDING',
    player.id
  );
  db.prepare(`
    UPDATE auction_state
    SET status = 'ACTIVE',
        current_bid = ?,
        leading_team_id = NULL,
        bidding_active = 1,
        last_outcome_json = NULL
    WHERE id = 1
  `).run(player.base_price || basePrice);

  db.prepare(`
    INSERT INTO bid_transactions (player_id, player_name, category, team_id, team_name, action_type, amount, round_mode)
    VALUES (?, ?, ?, NULL, NULL, 'START_BIDDING', ?, ?)
  `).run(
    player.id,
    player.full_name,
    player.category,
    player.base_price || basePrice,
    state.round_mode
  );

  return getFullSnapshot();
}

export function placeTeamBid(teamId) {
  const state = getAuctionStateRow();
  if (state.status === 'PAUSED') {
    throw new Error('Auction is currently paused.');
  }
  if (!state.current_player_id) {
    throw new Error('Select a player first.');
  }

  const player = db
    .prepare('SELECT * FROM players WHERE id = ?')
    .get(state.current_player_id);
  if (!player || player.status === 'SOLD') {
    throw new Error('Current player is not available for bidding.');
  }

  const team = db.prepare('SELECT * FROM teams WHERE id = ?').get(teamId);
  if (!team) throw new Error('Team not found.');

  if (state.leading_team_id === team.id) {
    throw new Error(`${team.name} is already the highest bidder.`);
  }

  const basePrice = Number(getSetting('base_price', '50')) || 50;
  const increment = Number(getSetting('bid_increment', '10')) || 10;

  // Opening bid is at Base Price (₹50); subsequent bids add the increment (₹60, ₹70...)
  const nextAmount =
    state.leading_team_id === null
      ? player.base_price || basePrice
      : state.current_bid + increment;

  if (team.remaining_purse < nextAmount) {
    throw new Error(
      `${team.name} has insufficient purse (Remaining: ₹${team.remaining_purse}, Needed: ₹${nextAmount}).`
    );
  }

  pushUndoSnapshot(`Bid ₹${nextAmount} by ${team.name} for ${player.full_name}`);

  db.prepare('UPDATE players SET status = ? WHERE id = ?').run(
    'LIVE_BIDDING',
    player.id
  );
  db.prepare(`
    UPDATE auction_state
    SET status = 'ACTIVE',
        current_bid = ?,
        leading_team_id = ?,
        bidding_active = 1,
        last_outcome_json = NULL
    WHERE id = 1
  `).run(nextAmount, team.id);

  db.prepare(`
    INSERT INTO bid_transactions (player_id, player_name, category, team_id, team_name, action_type, amount, round_mode)
    VALUES (?, ?, ?, ?, ?, 'BID', ?, ?)
  `).run(
    player.id,
    player.full_name,
    player.category,
    team.id,
    team.name,
    nextAmount,
    state.round_mode
  );

  return getFullSnapshot();
}

export function incrementCurrentBidAdmin() {
  const state = getAuctionStateRow();
  if (state.status === 'PAUSED') {
    throw new Error('Auction is paused.');
  }
  if (!state.current_player_id || !state.leading_team_id) {
    throw new Error('A team must place an opening bid first.');
  }
  const team = db
    .prepare('SELECT * FROM teams WHERE id = ?')
    .get(state.leading_team_id);
  const player = db
    .prepare('SELECT * FROM players WHERE id = ?')
    .get(state.current_player_id);
  const increment = Number(getSetting('bid_increment', '10')) || 10;
  const nextAmount = state.current_bid + increment;

  if (team.remaining_purse < nextAmount) {
    throw new Error(
      `${team.name} cannot exceed remaining purse (₹${team.remaining_purse}).`
    );
  }

  pushUndoSnapshot(`Admin increment bid to ₹${nextAmount}`);
  db.prepare('UPDATE auction_state SET current_bid = ? WHERE id = 1').run(
    nextAmount
  );
  db.prepare(`
    INSERT INTO bid_transactions (player_id, player_name, category, team_id, team_name, action_type, amount, round_mode)
    VALUES (?, ?, ?, ?, ?, 'ADMIN_ADJUST', ?, ?)
  `).run(
    player.id,
    player.full_name,
    player.category,
    team.id,
    team.name,
    nextAmount,
    state.round_mode
  );

  return getFullSnapshot();
}

function advanceBatchAfterOutcome(state, processedPlayerId) {
  const batchIds = JSON.parse(state.current_batch_json || '[]');
  const nextBatchUnprocessed = batchIds.filter((id) => {
    if (id === processedPlayerId) return false;
    const row = db.prepare('SELECT status FROM players WHERE id = ?').get(id);
    if (!row) return false;
    return state.round_mode === 'MAIN'
      ? row.status === 'AVAILABLE'
      : row.status === 'UNSOLD';
  });

  if (nextBatchUnprocessed.length > 0) {
    // Keep current batch visible (so admin/audience sees all 6 slots with SOLD/UNSOLD tags)
    // and stage stays on processed player until admin clicks Next Player, OR stage is ready.
    return false;
  }

  // All 6 in current batch have been processed -> automatically load next 6!
  const eligible = getEligiblePool(state.selected_category, state.round_mode);
  const nextSix = shuffleUnbiased(eligible).slice(0, 6);
  const nextIds = nextSix.map((p) => p.id);
  const nextBatchNum =
    nextSix.length > 0 ? state.batch_number + 1 : state.batch_number;
  const nextFirst = nextSix[0] || null;
  const basePrice = Number(getSetting('base_price', '50')) || 50;

  db.prepare(`
    UPDATE auction_state
    SET current_batch_json = ?,
        batch_number = ?,
        current_player_id = ?,
        current_bid = ?,
        leading_team_id = NULL,
        bidding_active = 0
    WHERE id = 1
  `).run(
    JSON.stringify(nextIds),
    nextBatchNum,
    nextFirst ? nextFirst.id : null,
    nextFirst ? nextFirst.base_price || basePrice : basePrice
  );

  return true;
}

export function markCurrentPlayerSold() {
  const state = getAuctionStateRow();
  if (!state.current_player_id) {
    throw new Error('No player selected on stage.');
  }
  if (!state.leading_team_id) {
    throw new Error('Cannot mark SOLD without a leading team bid.');
  }

  const player = db
    .prepare('SELECT * FROM players WHERE id = ?')
    .get(state.current_player_id);
  const team = db
    .prepare('SELECT * FROM teams WHERE id = ?')
    .get(state.leading_team_id);

  if (!player || !team) throw new Error('Invalid player or team.');
  if (player.status === 'SOLD') throw new Error('Player is already sold.');
  if (team.remaining_purse < state.current_bid) {
    throw new Error(
      `Insufficient purse for ${team.name}! Remaining: ₹${team.remaining_purse}, Bid: ₹${state.current_bid}`
    );
  }

  pushUndoSnapshot(`SOLD ${player.full_name} to ${team.name} for ₹${state.current_bid}`);

  const nowIso = new Date().toISOString();
  const roundNum = state.round_mode === 'UNSOLD' ? 2 : 1;

  db.exec('BEGIN');
  try {
    db.prepare(
      'UPDATE teams SET remaining_purse = remaining_purse - ? WHERE id = ?'
    ).run(state.current_bid, team.id);

    db.prepare(`
      UPDATE players
      SET status = 'SOLD',
          sold_price = ?,
          sold_team_id = ?,
          auction_round = ?,
          auctioned_at = ?
      WHERE id = ?
    `).run(state.current_bid, team.id, roundNum, nowIso, player.id);

    db.prepare(`
      INSERT INTO bid_transactions (player_id, player_name, category, team_id, team_name, action_type, amount, round_mode)
      VALUES (?, ?, ?, ?, ?, 'SOLD', ?, ?)
    `).run(
      player.id,
      player.full_name,
      player.category,
      team.id,
      team.name,
      state.current_bid,
      state.round_mode
    );

    const outcome = {
      type: 'SOLD',
      player_id: player.id,
      player_name: player.full_name,
      serial_no: player.serial_no,
      category: player.category,
      display_photo_url: getDisplayPhotoUrl(player.photo_url),
      photo_url: player.photo_url,
      team_id: team.id,
      team_name: team.name,
      team_short: team.short_name,
      team_color: team.color,
      team_logo: team.logo_url,
      sold_price: state.current_bid,
      timestamp: nowIso,
    };

    db.prepare(`
      UPDATE auction_state
      SET bidding_active = 0,
          last_outcome_json = ?
      WHERE id = 1
    `).run(JSON.stringify(outcome));

    advanceBatchAfterOutcome(state, player.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getFullSnapshot();
}

export function markCurrentPlayerUnsold() {
  const state = getAuctionStateRow();
  if (!state.current_player_id) {
    throw new Error('No player selected on stage.');
  }

  const player = db
    .prepare('SELECT * FROM players WHERE id = ?')
    .get(state.current_player_id);
  if (!player) throw new Error('Player not found.');
  if (player.status === 'SOLD') throw new Error('Player is already sold.');

  pushUndoSnapshot(`UNSOLD ${player.full_name}`);
  const nowIso = new Date().toISOString();

  db.exec('BEGIN');
  try {
    db.prepare(`
      UPDATE players
      SET status = 'UNSOLD',
          sold_price = NULL,
          sold_team_id = NULL,
          auctioned_at = ?
      WHERE id = ?
    `).run(nowIso, player.id);

    db.prepare(`
      INSERT INTO bid_transactions (player_id, player_name, category, team_id, team_name, action_type, amount, round_mode)
      VALUES (?, ?, ?, NULL, NULL, 'UNSOLD', NULL, ?)
    `).run(player.id, player.full_name, player.category, state.round_mode);

    const outcome = {
      type: 'UNSOLD',
      player_id: player.id,
      player_name: player.full_name,
      serial_no: player.serial_no,
      category: player.category,
      display_photo_url: getDisplayPhotoUrl(player.photo_url),
      photo_url: player.photo_url,
      timestamp: nowIso,
    };

    db.prepare(`
      UPDATE auction_state
      SET bidding_active = 0,
          leading_team_id = NULL,
          last_outcome_json = ?
      WHERE id = 1
    `).run(JSON.stringify(outcome));

    // In UNSOLD round, remove this player from the active 6-card batch so it doesn't loop forever
    if (state.round_mode === 'UNSOLD') {
      const batchIds = JSON.parse(state.current_batch_json || '[]').filter(
        (id) => id !== player.id
      );
      db.prepare('UPDATE auction_state SET current_batch_json = ? WHERE id = 1').run(
        JSON.stringify(batchIds)
      );
      state.current_batch_json = JSON.stringify(batchIds);
    }

    advanceBatchAfterOutcome(state, player.id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return getFullSnapshot();
}

export function nextPlayerInBatch() {
  const state = getAuctionStateRow();
  const batchIds = JSON.parse(state.current_batch_json || '[]');
  const basePrice = Number(getSetting('base_price', '50')) || 50;

  pushUndoSnapshot('Move to next player');

  // Revert current LIVE_BIDDING player if moving away without SOLD/UNSOLD?
  if (state.current_player_id) {
    const cur = db
      .prepare('SELECT id, status FROM players WHERE id = ?')
      .get(state.current_player_id);
    if (cur && cur.status === 'LIVE_BIDDING') {
      const revertStatus = state.round_mode === 'UNSOLD' ? 'UNSOLD' : 'AVAILABLE';
      db.prepare('UPDATE players SET status = ? WHERE id = ?').run(
        revertStatus,
        cur.id
      );
    }
  }

  const targetStatus = state.round_mode === 'UNSOLD' ? 'UNSOLD' : 'AVAILABLE';
  const candidates = batchIds
    .map((id) => db.prepare('SELECT * FROM players WHERE id = ?').get(id))
    .filter((p) => p && p.status === targetStatus && p.id !== state.current_player_id);

  if (candidates.length > 0) {
    const next = candidates[0];
    db.prepare(`
      UPDATE auction_state
      SET current_player_id = ?,
          current_bid = ?,
          leading_team_id = NULL,
          bidding_active = 0,
          last_outcome_json = NULL
      WHERE id = 1
    `).run(next.id, next.base_price || basePrice);
    return getFullSnapshot();
  }

  // Otherwise check if any in current batch are still unprocessed (e.g. current player itself)
  // or auto-draw next 6!
  db.prepare('UPDATE auction_state SET last_outcome_json = NULL WHERE id = 1').run();
  drawSixBatchInternal(
    state.selected_category,
    state.round_mode,
    state.batch_number
  );
  return getFullSnapshot();
}

export function skipAndSwapRandomPlayer() {
  const state = getAuctionStateRow();
  if (!state.current_player_id) {
    return drawNextSixPlayers();
  }

  const current = db
    .prepare('SELECT * FROM players WHERE id = ?')
    .get(state.current_player_id);
  if (!current) return drawNextSixPlayers();

  pushUndoSnapshot(`Skip/swap ${current.full_name}`);

  // Revert current back to pool status
  const revertStatus = state.round_mode === 'UNSOLD' ? 'UNSOLD' : 'AVAILABLE';
  if (current.status === 'LIVE_BIDDING') {
    db.prepare('UPDATE players SET status = ? WHERE id = ?').run(
      revertStatus,
      current.id
    );
  }

  const batchIds = JSON.parse(state.current_batch_json || '[]');
  const poolOthers = getEligiblePool(
    state.selected_category,
    state.round_mode,
    batchIds
  );

  const basePrice = Number(getSetting('base_price', '50')) || 50;

  if (poolOthers.length > 0) {
    // Replace current player in the 6-card batch with a randomly selected player outside the batch
    const replacement = shuffleUnbiased(poolOthers)[0];
    const updatedBatch = batchIds.map((id) =>
      id === current.id ? replacement.id : id
    );
    db.prepare(`
      UPDATE auction_state
      SET current_batch_json = ?,
          current_player_id = ?,
          current_bid = ?,
          leading_team_id = NULL,
          bidding_active = 0,
          last_outcome_json = NULL
      WHERE id = 1
    `).run(
      JSON.stringify(updatedBatch),
      replacement.id,
      replacement.base_price || basePrice
    );
  } else {
    // Cycle to another unprocessed player in the same batch
    const sameBatchOthers = batchIds
      .filter((id) => id !== current.id)
      .map((id) => db.prepare('SELECT * FROM players WHERE id = ?').get(id))
      .filter((p) => p && p.status === revertStatus);

    if (sameBatchOthers.length > 0) {
      const next = shuffleUnbiased(sameBatchOthers)[0];
      db.prepare(`
        UPDATE auction_state
        SET current_player_id = ?,
            current_bid = ?,
            leading_team_id = NULL,
            bidding_active = 0,
            last_outcome_json = NULL
        WHERE id = 1
      `).run(next.id, next.base_price || basePrice);
    }
  }

  db.prepare(`
    INSERT INTO bid_transactions (player_id, player_name, category, team_id, team_name, action_type, amount, round_mode)
    VALUES (?, ?, ?, NULL, NULL, 'SKIP', NULL, ?)
  `).run(current.id, current.full_name, current.category, state.round_mode);

  return getFullSnapshot();
}

export function clearLastOutcome() {
  db.prepare('UPDATE auction_state SET last_outcome_json = NULL WHERE id = 1').run();
  return getFullSnapshot();
}

export function undoLastAction() {
  const restored = popUndoSnapshot();
  if (!restored) {
    throw new Error('Nothing to undo.');
  }
  return {
    undone: restored,
    snapshot: getFullSnapshot(),
  };
}

export function resetAuctionState({ clearPlayers = false } = {}) {
  const basePrice = Number(getSetting('base_price', '50')) || 50;
  db.exec('BEGIN');
  try {
    if (clearPlayers) {
      db.prepare('DELETE FROM players').run();
    } else {
      db.prepare(`
        UPDATE players
        SET status = 'AVAILABLE',
            sold_price = NULL,
            sold_team_id = NULL,
            auction_round = 1,
            auctioned_at = NULL
      `).run();
    }

    db.prepare('UPDATE teams SET remaining_purse = initial_budget').run();
    db.prepare('DELETE FROM bid_transactions').run();
    db.prepare('DELETE FROM undo_snapshots').run();
    db.prepare(`
      UPDATE auction_state
      SET status = 'IDLE',
          selected_category = 'Batsman',
          round_mode = 'MAIN',
          current_batch_json = '[]',
          batch_number = 0,
          current_player_id = NULL,
          current_bid = ?,
          leading_team_id = NULL,
          bidding_active = 0,
          last_outcome_json = NULL
      WHERE id = 1
    `).run(basePrice);

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  // Automatically draw initial batch in the first populated category when players exist
  if (!clearPlayers) {
    const firstPopulated = CATEGORIES.find(
      (cat) => getEligiblePool(cat, 'MAIN').length > 0
    );
    if (firstPopulated) {
      db.prepare('UPDATE auction_state SET selected_category = ? WHERE id = 1').run(
        firstPopulated
      );
      drawSixBatchInternal(firstPopulated, 'MAIN', 0);
    }
  }

  return getFullSnapshot();
}
