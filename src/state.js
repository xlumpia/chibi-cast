/**
 * Game State, Persistence, Economy, Fish RNG, and Collection Management
 */

import { RODS, FISH_SPECIES, RARITIES, MOCK_LEADERBOARD } from './data.js';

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
    bucket: [], // { uid, speciesId, kg, coins, points, caughtAt }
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
    const eligible = FISH_SPECIES.filter((f) => f.minTier <= rod.tier);

    // Higher rod luck boosts rarer species proportionally
    const weighted = eligible.map((f) => {
      const rarityOrder = RARITIES[f.rarity].order;
      const luckBoost = rarityOrder >= 2 ? Math.pow(rod.luck, (rarityOrder - 1) * 0.55) : 1;
      return { species: f, weight: f.weight * luckBoost };
    });

    const totalWeight = weighted.reduce((sum, item) => sum + item.weight, 0);
    let r = Math.random() * totalWeight;
    let picked = weighted[0].species;
    for (const item of weighted) {
      r -= item.weight;
      if (r <= 0) {
        picked = item.species;
        break;
      }
    }

    // Weight variation scales coins & points slightly (big catch bonus!)
    const sizeRoll = Math.pow(Math.random(), 1.35);
    const kg = Number((picked.minKg + (picked.maxKg - picked.minKg) * sizeRoll).toFixed(2));
    const sizeMult = 0.9 + sizeRoll * 0.45;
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

  function sellFish(uid) {
    const idx = state.bucket.findIndex((item) => item.uid === uid);
    if (idx === -1) return 0;
    const [removed] = state.bucket.splice(idx, 1);
    state.coins += removed.coins;
    save();
    return removed.coins;
  }

  function sellAllFish() {
    if (state.bucket.length === 0) return { count: 0, totalCoins: 0 };
    let totalCoins = 0;
    const count = state.bucket.length;
    for (const item of state.bucket) {
      totalCoins += item.coins;
    }
    state.bucket = [];
    state.coins += totalCoins;
    save();
    return { count, totalCoins };
  }

  function getBucketValue() {
    return state.bucket.reduce((sum, item) => sum + item.coins, 0);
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
    sellFish,
    sellAllFish,
    getBucketValue,
    buyOrEquipRod,
    getCollectionProgress,
    getLeaderboard,
  };
}
