/**
 * Game State, Persistence, Economy, Balanced Fish RNG, Favorites, Held Fish, and Collection Management
 */

import { RODS, ROD_RARITY_RATES, FISH_SPECIES, MOCK_LEADERBOARD } from './data.js';

const SAVE_KEY = 'chibi_fishing_save_v1';

function createDefaultState() {
  return {
    playerName: 'Kamu',
    characterId: 'boy', // 'boy' | 'girl'
    characterChosen: false,
    coins: 0,
    points: 0,
    totalCaught: 0,
    equippedRodId: 'bamboo',
    ownedRodIds: ['bamboo'],
    heldFishUid: null, // uid of bucket fish currently held/shown off
    bucket: [], // { uid, speciesId, kg, coins, points, caughtAt, favorite }
    collection: {}, // { [speciesId]: { count, maxKg, firstCaughtAt } }
  };
}

export function createGameState(platform) {
  const saved = platform.loadJSON(SAVE_KEY, null);
  const state = Object.assign(createDefaultState(), saved || {});
  if (!Array.isArray(state.ownedRodIds) || !state.ownedRodIds.includes('bamboo')) {
    state.ownedRodIds = ['bamboo'];
  }
  if (!Array.isArray(state.bucket)) state.bucket = [];
  if (!state.collection || typeof state.collection !== 'object') state.collection = {};
  if (state.heldFishUid && !state.bucket.some((b) => b.uid === state.heldFishUid)) {
    state.heldFishUid = null;
  }

  function save() {
    platform.saveJSON(SAVE_KEY, state);
  }

  function getEquippedRod() {
    return RODS.find((r) => r.id === state.equippedRodId) || RODS[0];
  }

  function getSpeciesById(id) {
    return FISH_SPECIES.find((f) => f.id === id) || FISH_SPECIES[0];
  }

  function rollFish() {
    const rod = getEquippedRod();
    const rateTable = ROD_RARITY_RATES[rod.tier] || ROD_RARITY_RATES[1];

    // Step 1: Roll rarity tier strictly from balanced percentage table
    const rarityEntries = Object.entries(rateTable);
    const totalRate = rarityEntries.reduce((sum, [, pct]) => sum + pct, 0);
    let rr = Math.random() * totalRate;
    let chosenRarity = rarityEntries[0][0];
    for (const [rarityKey, pct] of rarityEntries) {
      rr -= pct;
      if (rr <= 0) {
        chosenRarity = rarityKey;
        break;
      }
    }

    // Step 2: Pick a species within the rolled rarity tier
    const pool = FISH_SPECIES.filter((f) => f.rarity === chosenRarity && f.minTier <= rod.tier);
    const candidates = pool.length > 0 ? pool : FISH_SPECIES.filter((f) => f.minTier <= rod.tier);
    const totalWeight = candidates.reduce((sum, f) => sum + (f.weight || 10), 0);
    let r = Math.random() * totalWeight;
    let picked = candidates[0];
    for (const sp of candidates) {
      r -= (sp.weight || 10);
      if (r <= 0) {
        picked = sp;
        break;
      }
    }

    // Weight variation scales coins, points, and held-fish visual size!
    // Small chance (7%) for a jumbo specimen!
    const isJumbo = picked.rarity !== 'trash' && Math.random() < 0.07;
    const sizeRoll = isJumbo ? (0.85 + Math.random() * 0.35) : Math.pow(Math.random(), 1.3);
    const kg = Number((picked.minKg + (picked.maxKg - picked.minKg) * sizeRoll).toFixed(2));
    const sizeMult = 0.88 + sizeRoll * 0.45;
    const coins = Math.max(1, Math.round(picked.coins * sizeMult));
    const points = Math.max(1, Math.round(picked.points * sizeMult));

    return {
      species: picked,
      kg,
      coins,
      points,
    };
  }

  function recordCatch(caught) {
    const { species, kg, coins, points } = caught;
    const entry = {
      uid: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      speciesId: species.id,
      kg,
      coins,
      points,
      caughtAt: Date.now(),
      favorite: false,
    };

    state.bucket.unshift(entry);
    state.points += points;
    state.totalCaught += 1;

    const prev = state.collection[species.id];
    const isNew = !prev;
    const isRecordKg = !prev || kg > prev.maxKg;
    state.collection[species.id] = {
      count: (prev ? prev.count : 0) + 1,
      maxKg: prev ? Math.max(prev.maxKg, kg) : kg,
      firstCaughtAt: prev ? prev.firstCaughtAt : Date.now(),
    };

    save();
    return { entry, isNew, isRecordKg };
  }

  function toggleFavorite(uid) {
    const item = state.bucket.find((b) => b.uid === uid);
    if (!item) return null;
    item.favorite = !item.favorite;
    save();
    return item.favorite;
  }

  function toggleHoldFish(uid) {
    if (!uid || state.heldFishUid === uid) {
      state.heldFishUid = null;
      save();
      return null;
    }
    const item = state.bucket.find((b) => b.uid === uid);
    if (!item) return null;
    state.heldFishUid = item.uid;
    save();
    return getHeldFish();
  }

  function clearHeldFish() {
    if (!state.heldFishUid) return false;
    state.heldFishUid = null;
    save();
    return true;
  }

  function getHeldFish() {
    if (!state.heldFishUid) return null;
    const item = state.bucket.find((b) => b.uid === state.heldFishUid);
    if (!item) {
      state.heldFishUid = null;
      return null;
    }
    return {
      uid: item.uid,
      speciesId: item.speciesId,
      kg: item.kg,
      favorite: Boolean(item.favorite),
      species: getSpeciesById(item.speciesId),
    };
  }

  function sellFish(uid) {
    const idx = state.bucket.findIndex((item) => item.uid === uid);
    if (idx === -1) return 0;
    if (state.bucket[idx].favorite) return -1; // protected by favorite lock!
    const [removed] = state.bucket.splice(idx, 1);
    if (state.heldFishUid === removed.uid) {
      state.heldFishUid = null;
    }
    state.coins += removed.coins;
    save();
    return removed.coins;
  }

  function sellAllFish() {
    if (state.bucket.length === 0) return { count: 0, totalCoins: 0, skippedFavorites: 0 };
    let totalCoins = 0;
    let count = 0;
    let skippedFavorites = 0;
    const kept = [];
    for (const item of state.bucket) {
      if (item.favorite) {
        kept.push(item);
        skippedFavorites += 1;
      } else {
        totalCoins += item.coins;
        count += 1;
        if (state.heldFishUid === item.uid) {
          state.heldFishUid = null;
        }
      }
    }
    state.bucket = kept;
    state.coins += totalCoins;
    save();
    return { count, totalCoins, skippedFavorites };
  }

  function getBucketValue() {
    return state.bucket.reduce((sum, item) => sum + (item.favorite ? 0 : item.coins), 0);
  }

  function getSellableSummary() {
    let count = 0;
    let totalCoins = 0;
    let favCount = 0;
    for (const item of state.bucket) {
      if (item.favorite) {
        favCount += 1;
      } else {
        count += 1;
        totalCoins += item.coins;
      }
    }
    return { count, totalCoins, favCount };
  }

  function buyOrEquipRod(rodId) {
    const rod = RODS.find((r) => r.id === rodId);
    if (!rod) return { ok: false, reason: 'invalid' };
    if (state.ownedRodIds.includes(rodId)) {
      state.equippedRodId = rodId;
      save();
      return { ok: true, action: 'equipped', rod };
    }
    if (state.coins < rod.price) {
      return { ok: false, reason: 'coins' };
    }
    state.coins -= rod.price;
    state.ownedRodIds.push(rodId);
    state.equippedRodId = rodId;
    save();
    return { ok: true, action: 'bought', rod };
  }

  function getCollectionProgress() {
    const discovered = Object.keys(state.collection).length;
    return { discovered, total: FISH_SPECIES.length };
  }

  function setCharacter(charId) {
    if (charId !== 'boy' && charId !== 'girl') return;
    state.characterId = charId;
    state.characterChosen = true;
    save();
  }

  function getLeaderboard(tab = 'friends') {
    const base = tab === 'global' ? MOCK_LEADERBOARD.global : MOCK_LEADERBOARD.friends;
    const rod = getEquippedRod();
    const list = [
      ...base.map((row) => ({ ...row, isMe: false })),
      {
        id: 'me',
        name: `${state.playerName} (Kamu)`,
        points: state.points,
        rod: rod.name,
        avatarColor: state.characterId === 'girl' ? '#f43f5e' : '#f59e0b',
        isMe: true,
      },
    ];
    list.sort((a, b) => b.points - a.points);
    return list;
  }

  return {
    state,
    save,
    setCharacter,
    getEquippedRod,
    getSpeciesById,
    rollFish,
    recordCatch,
    toggleFavorite,
    toggleHoldFish,
    clearHeldFish,
    getHeldFish,
    sellFish,
    sellAllFish,
    getBucketValue,
    getSellableSummary,
    buyOrEquipRod,
    getCollectionProgress,
    getLeaderboard,
  };
}
