/**
 * Game State, Persistence, Economy, Balanced Island Fish RNG,
 * Skins, Pets, Bobbers, Island Tickets, Favorites, Held Fish & Collection Management
 */

import {
  RODS,
  ROD_SKINS,
  ROD_RARITY_RATES,
  COSMIC_CRAFT_RECIPE,
  LAVA_MONOLITH_SEALS,
  DAILY_QUESTS,
  DAILY_ALL_BONUS,
  DAILY_LOGIN_REWARDS,
  COLLECTION_MILESTONES,
  RARITIES,
  ISLANDS,
  CHARACTER_SKINS,
  PETS,
  BOBBERS,
  FISH_SPECIES,
  MOCK_LEADERBOARD,
} from './data.js';

const SAVE_KEY = 'chibi_fishing_save_v1';

function getLocalDateKey(offsetDays = 0) {
  const d = new Date();
  if (offsetDays) d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createFreshDailyState(dateKey) {
  return {
    date: dateKey || getLocalDateKey(),
    progress: {
      catch_any: 0,
      catch_epic_plus: 0,
      catch_mythic_plus: 0,
      catch_heavy_40: 0,
    },
    claimed: [],
    allBonusClaimed: false,
    partyBonusClaimed: false,
  };
}

function createDefaultState() {
  return {
    playerName: 'Kamu',
    characterId: 'boy',
    characterChosen: false,
    ownedSkins: ['boy', 'girl'],
    ownedPets: [],
    equippedPetId: null,
    ownedBobbers: ['classic'],
    equippedBobberId: 'classic',
    ownedRodSkins: ['none'],
    equippedRodSkinId: 'none',
    unlockedIslands: ['chibi'],
    currentIslandId: 'chibi',
    coins: 0,
    goldCrystals: 0,
    blueRunes: 0,
    magmaCores: 0,
    lavaMonolith: { seal1: false, seal2: false, seal3: false, lavaCatches: 0, lavaMythics: 0 },
    points: 0,
    totalCaught: 0,
    equippedRodId: 'bamboo',
    ownedRodIds: ['bamboo'],
    heldFishUid: null,
    friends: [], // { id, name, characterId, addedAt }
    bucket: [], // { uid, speciesId, kg, coins, points, caughtAt, favorite }
    collection: {}, // { [speciesId]: { count, maxKg, firstCaughtAt } }
    dailyQuests: createFreshDailyState(),
    loginStreak: { streak: 0, lastClaimDate: '' },
    claimedMilestones: [],
  };
}

export function createGameState(platform) {
  const saved = platform.loadJSON(SAVE_KEY, null);
  const state = Object.assign(createDefaultState(), saved || {});
  if (!Array.isArray(state.ownedRodIds) || !state.ownedRodIds.includes('bamboo')) {
    state.ownedRodIds = ['bamboo'];
  }
  if (!Array.isArray(state.ownedSkins)) state.ownedSkins = ['boy', 'girl'];
  if (!state.ownedSkins.includes('boy')) state.ownedSkins.push('boy');
  if (!state.ownedSkins.includes('girl')) state.ownedSkins.push('girl');
  if (!state.ownedSkins.includes(state.characterId)) state.characterId = 'boy';

  if (!Array.isArray(state.ownedPets)) state.ownedPets = [];
  if (state.equippedPetId && !state.ownedPets.includes(state.equippedPetId)) {
    state.equippedPetId = null;
  }

  if (!Array.isArray(state.ownedBobbers)) state.ownedBobbers = ['classic'];
  if (!state.ownedBobbers.includes('classic')) state.ownedBobbers.unshift('classic');
  if (!state.ownedBobbers.includes(state.equippedBobberId)) state.equippedBobberId = 'classic';

  if (!Array.isArray(state.ownedRodSkins)) state.ownedRodSkins = ['none'];
  if (!state.ownedRodSkins.includes('none')) state.ownedRodSkins.unshift('none');
  if (!state.ownedRodSkins.includes(state.equippedRodSkinId)) state.equippedRodSkinId = 'none';

  if (!Array.isArray(state.unlockedIslands)) state.unlockedIslands = ['chibi'];
  if (!state.unlockedIslands.includes('chibi')) state.unlockedIslands.unshift('chibi');
  if (!state.unlockedIslands.includes(state.currentIslandId)) state.currentIslandId = 'chibi';

  if (!Array.isArray(state.bucket)) state.bucket = [];
  if (!Array.isArray(state.friends)) state.friends = [];
  state.goldCrystals = Math.max(0, Math.floor(Number(state.goldCrystals) || 0));
  state.blueRunes = Math.max(0, Math.floor(Number(state.blueRunes) || 0));
  state.magmaCores = Math.max(0, Math.floor(Number(state.magmaCores) || 0));
  if (!state.lavaMonolith || typeof state.lavaMonolith !== 'object') {
    state.lavaMonolith = { seal1: false, seal2: false, seal3: false, lavaCatches: 0, lavaMythics: 0 };
  }
  state.lavaMonolith.lavaCatches = Math.max(0, Math.floor(Number(state.lavaMonolith.lavaCatches) || 0));
  state.lavaMonolith.lavaMythics = Math.max(0, Math.floor(Number(state.lavaMonolith.lavaMythics) || 0));
  if (!state.collection || typeof state.collection !== 'object') state.collection = {};
  if (!state.dailyQuests || typeof state.dailyQuests !== 'object') state.dailyQuests = createFreshDailyState();
  if (!state.dailyQuests.progress || typeof state.dailyQuests.progress !== 'object') {
    state.dailyQuests.progress = createFreshDailyState().progress;
  }
  if (!Array.isArray(state.dailyQuests.claimed)) state.dailyQuests.claimed = [];
  if (!state.loginStreak || typeof state.loginStreak !== 'object') state.loginStreak = { streak: 0, lastClaimDate: '' };
  if (!Array.isArray(state.claimedMilestones)) state.claimedMilestones = [];
  if (state.heldFishUid && !state.bucket.some((b) => b.uid === state.heldFishUid)) {
    state.heldFishUid = null;
  }

  function ensureDailyReset(shouldSave = false) {
    const today = getLocalDateKey();
    let changed = false;
    if (!state.dailyQuests || state.dailyQuests.date !== today) {
      state.dailyQuests = createFreshDailyState(today);
      changed = true;
    }
    const last = state.loginStreak?.lastClaimDate || '';
    const yesterday = getLocalDateKey(-1);
    if (last && last !== today && last !== yesterday && state.loginStreak.streak > 0) {
      state.loginStreak.streak = 0;
      changed = true;
    }
    if (changed && shouldSave) save();
    return today;
  }
  ensureDailyReset(false);

  function save() {
    platform.saveJSON(SAVE_KEY, state);
  }

  function getEquippedRod() {
    return RODS.find((r) => r.id === state.equippedRodId) || RODS[0];
  }

  // Home-Turf Rod Mastery:
  // Tier-6 Cosmic Crystal gets full T6 speed/pull in Goa Kristal; elsewhere pulls like T5 (while keeping 2x Luck everywhere!).
  // Tier-7 Lava Magma gets full T7 speed/pull in Goa Lava; elsewhere pulls like T5 (while keeping 2.5x Luck everywhere!).
  function getEffectiveRodStats(islandIdOverride = null) {
    const rod = getEquippedRod();
    const t5 = RODS.find((r) => r.tier === 5) || rod;
    const islId = islandIdOverride || state.currentIslandId || 'chibi';
    if (rod.homeIsland && rod.homeIsland !== islId) {
      return {
        rod,
        isHomeBoosted: false,
        biteSpeed: t5.biteSpeed,
        zoneSize: t5.zoneSize,
        catchPower: t5.catchPower,
        pullTier: 5,
      };
    }
    return {
      rod,
      isHomeBoosted: Boolean(rod.homeIsland && rod.homeIsland === islId),
      biteSpeed: rod.biteSpeed,
      zoneSize: rod.zoneSize,
      catchPower: rod.catchPower,
      pullTier: rod.tier,
    };
  }

  function getCurrentIsland() {
    return ISLANDS.find((i) => i.id === state.currentIslandId) || ISLANDS[0];
  }

  function getEquippedPet() {
    if (!state.equippedPetId) return null;
    return PETS.find((p) => p.id === state.equippedPetId) || null;
  }

  function getEquippedBobber() {
    return BOBBERS.find((b) => b.id === state.equippedBobberId) || BOBBERS[0];
  }

  function getEquippedRodSkin() {
    return ROD_SKINS.find((rs) => rs.id === state.equippedRodSkinId) || ROD_SKINS[0];
  }

  function getSpeciesById(id) {
    return FISH_SPECIES.find((f) => f.id === id) || FISH_SPECIES[0];
  }

  function rollFish({ luckPartyActive = false } = {}) {
    const rod = getEquippedRod();
    const islandId = state.currentIslandId || 'chibi';
    const baseRates = ROD_RARITY_RATES[rod.tier] || ROD_RARITY_RATES[1];

    // Apply 2x Luck Party boost to Epic, Legendary, Mythic & Secret if active in room!
    // Goa Kristal has higher Mythic & Secret; Goa Lava keeps Mythic lively for Inti Magma & Seal 2,
    // while Secret in Goa Lava is slightly rarer & more prestigious!
    const boosted = {};
    for (const [k, pct] of Object.entries(baseRates)) {
      let mult = luckPartyActive && (k === 'epic' || k === 'legendary' || k === 'mythic' || k === 'secret') ? 2.0 : 1.0;
      if (islandId === 'goa') {
        if (k === 'mythic') mult *= 1.4;
        if (k === 'secret') mult *= 1.65;
      } else if (islandId === 'lava') {
        if (k === 'mythic') mult *= 1.35;
        if (k === 'secret') mult *= 0.70;
      }
      boosted[k] = pct * mult;
    }

    const rarityEntries = Object.entries(boosted);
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

    // Pick species matching island + rarity (Kuil Sakura, Goa Kristal & Goa Lava have full ecosystems;
    // global crafting materials like Kristal Emas can be fished in ALL locations!)
    const matchesIsland = (f) => {
      if (f.isMaterial && f.island === 'all') return true;
      if (islandId === 'sakura' || islandId === 'goa' || islandId === 'lava') {
        return chosenRarity === 'trash' ? (!f.island || f.island === 'all') : f.island === islandId;
      }
      return !f.island || f.island === 'all' || f.island === islandId;
    };
    const pool = FISH_SPECIES.filter((f) => f.rarity === chosenRarity && f.minTier <= rod.tier && matchesIsland(f));
    const fallbackMatches = (f) => (islandId === 'sakura' || islandId === 'goa' || islandId === 'lava')
      ? (f.island === islandId || f.rarity === 'trash' || (f.isMaterial && f.island === 'all'))
      : (!f.island || f.island === 'all' || f.island === islandId);
    const candidates = pool.length > 0 ? pool : FISH_SPECIES.filter((f) => f.minTier <= rod.tier && fallbackMatches(f));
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
    const isJumbo = picked.rarity !== 'trash' && Math.random() < (luckPartyActive ? 0.12 : 0.07);
    const sizeRoll = isJumbo ? (0.85 + Math.random() * 0.35) : Math.pow(Math.random(), 1.3);
    const kg = Number((picked.minKg + (picked.maxKg - picked.minKg) * sizeRoll).toFixed(2));
    const sizeMult = 0.88 + sizeRoll * 0.45;
    const coins = picked.isMaterial ? 0 : Math.max(1, Math.round(picked.coins * sizeMult));
    const points = Math.max(1, Math.round(picked.points * sizeMult));

    return {
      species: picked,
      kg,
      coins,
      points,
    };
  }

  function recordCatch(caught) {
    ensureDailyReset(false);
    const { species, kg, coins, points } = caught;
    state.points += points;
    state.totalCaught += 1;

    // Track Daily Quest progress automatically!
    const dp = state.dailyQuests.progress;
    const rarOrder = (RARITIES[species.rarity] && RARITIES[species.rarity].order) || 1;
    dp.catch_any = (dp.catch_any || 0) + 1;
    if (rarOrder >= 4) dp.catch_epic_plus = (dp.catch_epic_plus || 0) + 1;
    if (rarOrder >= 6) dp.catch_mythic_plus = (dp.catch_mythic_plus || 0) + 1;
    if (!species.isMaterial && kg >= 40) dp.catch_heavy_40 = (dp.catch_heavy_40 || 0) + 1;

    // Track Goa Lava 3-Seal Monolith Ritual progress!
    if (state.currentIslandId === 'lava') {
      state.lavaMonolith.lavaCatches = (state.lavaMonolith.lavaCatches || 0) + 1;
      if (!species.isMaterial && rarOrder >= 6) {
        state.lavaMonolith.lavaMythics = (state.lavaMonolith.lavaMythics || 0) + 1;
      }
    }

    const prev = state.collection[species.id];
    const isNew = !prev;
    const isRecordKg = !prev || kg > prev.maxKg;
    state.collection[species.id] = {
      count: (prev ? prev.count : 0) + 1,
      maxKg: prev ? Math.max(prev.maxKg, kg) : kg,
      firstCaughtAt: prev ? prev.firstCaughtAt : Date.now(),
    };

    if (species.isMaterial && species.materialKey) {
      state[species.materialKey] = (state[species.materialKey] || 0) + 1;
      save();
      return {
        entry: null,
        isMaterial: true,
        materialKey: species.materialKey,
        materialTotal: state[species.materialKey],
        isNew,
        isRecordKg,
      };
    }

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
    save();
    return { entry, isMaterial: false, isNew, isRecordKg };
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

  // Returns bucket sorted with Favorited fish pinned cleanly at the VERY TOP!
  function getSortedBucket() {
    return state.bucket.slice().sort((a, b) => {
      const fa = a.favorite ? 1 : 0;
      const fb = b.favorite ? 1 : 0;
      if (fa !== fb) return fb - fa;
      return (b.caughtAt || 0) - (a.caughtAt || 0);
    });
  }

  function sellFish(uid) {
    const idx = state.bucket.findIndex((item) => item.uid === uid);
    if (idx === -1) return 0;
    if (state.bucket[idx].favorite) return -1;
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
    if (rod.craftOnly) {
      return { ok: false, reason: 'craftOnly', rod };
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

  function craftCosmicCrystalRod() {
    const rod = RODS.find((r) => r.id === COSMIC_CRAFT_RECIPE.rodId);
    if (!rod) return { ok: false, reason: 'invalid' };
    if (state.ownedRodIds.includes(rod.id)) {
      state.equippedRodId = rod.id;
      save();
      return { ok: false, reason: 'owned', rod };
    }
    if (state.coins < COSMIC_CRAFT_RECIPE.coins) return { ok: false, reason: 'coins', rod };
    if ((state.goldCrystals || 0) < COSMIC_CRAFT_RECIPE.goldCrystals) return { ok: false, reason: 'goldCrystals', rod };
    if ((state.blueRunes || 0) < COSMIC_CRAFT_RECIPE.blueRunes) return { ok: false, reason: 'blueRunes', rod };

    state.coins -= COSMIC_CRAFT_RECIPE.coins;
    state.goldCrystals -= COSMIC_CRAFT_RECIPE.goldCrystals;
    state.blueRunes -= COSMIC_CRAFT_RECIPE.blueRunes;
    state.ownedRodIds.push(rod.id);
    state.equippedRodId = rod.id;
    save();
    return { ok: true, action: 'crafted', rod };
  }

  function unlockLavaSeal(sealNumber) {
    const rod = RODS.find((r) => r.id === LAVA_MONOLITH_SEALS.rodId);
    const m = state.lavaMonolith;
    if (sealNumber === 1) {
      if (m.seal1) return { ok: false, reason: 'already' };
      if ((m.lavaCatches || 0) < LAVA_MONOLITH_SEALS.seal1.lavaCatches) return { ok: false, reason: 'lavaCatches' };
      if ((state.goldCrystals || 0) < LAVA_MONOLITH_SEALS.seal1.goldCrystals) return { ok: false, reason: 'goldCrystals' };
      state.goldCrystals -= LAVA_MONOLITH_SEALS.seal1.goldCrystals;
      m.seal1 = true;
      save();
      return { ok: true, seal: 1 };
    }
    if (sealNumber === 2) {
      if (!m.seal1) return { ok: false, reason: 'prevSeal' };
      if (m.seal2) return { ok: false, reason: 'already' };
      if ((m.lavaMythics || 0) < LAVA_MONOLITH_SEALS.seal2.lavaMythics) return { ok: false, reason: 'lavaMythics' };
      if ((state.magmaCores || 0) < LAVA_MONOLITH_SEALS.seal2.magmaCores) return { ok: false, reason: 'magmaCores' };
      state.magmaCores -= LAVA_MONOLITH_SEALS.seal2.magmaCores;
      m.seal2 = true;
      save();
      return { ok: true, seal: 2 };
    }
    if (sealNumber === 3) {
      if (!m.seal1 || !m.seal2) return { ok: false, reason: 'prevSeal' };
      if (m.seal3 && state.ownedRodIds.includes(LAVA_MONOLITH_SEALS.rodId)) return { ok: false, reason: 'already', rod };
      if (state.coins < LAVA_MONOLITH_SEALS.seal3.coins) return { ok: false, reason: 'coins' };
      state.coins -= LAVA_MONOLITH_SEALS.seal3.coins;
      m.seal3 = true;
      if (!state.ownedRodIds.includes(LAVA_MONOLITH_SEALS.rodId)) {
        state.ownedRodIds.push(LAVA_MONOLITH_SEALS.rodId);
      }
      state.equippedRodId = LAVA_MONOLITH_SEALS.rodId;
      save();
      return { ok: true, seal: 3, rod };
    }
    return { ok: false, reason: 'invalid' };
  }

  function buyOrEquipSkin(skinId) {
    const skin = CHARACTER_SKINS.find((s) => s.id === skinId);
    if (!skin) return { ok: false, reason: 'invalid' };
    if (state.ownedSkins.includes(skinId)) {
      state.characterId = skinId;
      state.characterChosen = true;
      save();
      return { ok: true, action: 'equipped', skin };
    }
    if (state.coins < skin.price) {
      return { ok: false, reason: 'coins' };
    }
    state.coins -= skin.price;
    state.ownedSkins.push(skinId);
    state.characterId = skinId;
    state.characterChosen = true;
    save();
    return { ok: true, action: 'bought', skin };
  }

  function buyOrEquipPet(petId) {
    const pet = PETS.find((p) => p.id === petId);
    if (!pet) return { ok: false, reason: 'invalid' };
    if (state.ownedPets.includes(petId)) {
      if (state.equippedPetId === petId) {
        state.equippedPetId = null;
        save();
        return { ok: true, action: 'unequipped', pet };
      }
      state.equippedPetId = petId;
      save();
      return { ok: true, action: 'equipped', pet };
    }
    if (state.coins < pet.price) {
      return { ok: false, reason: 'coins' };
    }
    state.coins -= pet.price;
    state.ownedPets.push(petId);
    state.equippedPetId = petId;
    save();
    return { ok: true, action: 'bought', pet };
  }

  function buyOrEquipBobber(bobberId) {
    const bobber = BOBBERS.find((b) => b.id === bobberId);
    if (!bobber) return { ok: false, reason: 'invalid' };
    if (state.ownedBobbers.includes(bobberId)) {
      state.equippedBobberId = bobberId;
      save();
      return { ok: true, action: 'equipped', bobber };
    }
    if (bobber.crystalPrice > 0) {
      if ((state.goldCrystals || 0) < bobber.crystalPrice) {
        return { ok: false, reason: 'goldCrystals' };
      }
      state.goldCrystals -= bobber.crystalPrice;
    } else {
      if (state.coins < bobber.price) {
        return { ok: false, reason: 'coins' };
      }
      state.coins -= bobber.price;
    }
    state.ownedBobbers.push(bobberId);
    state.equippedBobberId = bobberId;
    save();
    return { ok: true, action: 'bought', bobber };
  }

  function buyOrEquipRodSkin(rodSkinId) {
    const rodSkin = ROD_SKINS.find((rs) => rs.id === rodSkinId);
    if (!rodSkin) return { ok: false, reason: 'invalid' };
    if (state.ownedRodSkins.includes(rodSkinId)) {
      state.equippedRodSkinId = rodSkinId;
      save();
      return { ok: true, action: 'equipped', rodSkin };
    }
    if (state.coins < rodSkin.price) {
      return { ok: false, reason: 'coins' };
    }
    state.coins -= rodSkin.price;
    state.ownedRodSkins.push(rodSkinId);
    state.equippedRodSkinId = rodSkinId;
    save();
    return { ok: true, action: 'bought', rodSkin };
  }

  function unlockOrTravelIsland(islandId) {
    const island = ISLANDS.find((i) => i.id === islandId);
    if (!island) return { ok: false, reason: 'invalid' };
    if (state.unlockedIslands.includes(islandId)) {
      const changed = state.currentIslandId !== islandId;
      state.currentIslandId = islandId;
      save();
      return { ok: true, action: changed ? 'traveled' : 'already', island };
    }
    if (state.coins < island.ticketPrice) {
      return { ok: false, reason: 'coins', island };
    }
    state.coins -= island.ticketPrice;
    state.unlockedIslands.push(islandId);
    state.currentIslandId = islandId;
    save();
    return { ok: true, action: 'unlocked', island };
  }

  function spendCoinsForParty(cost) {
    if (state.coins < cost) return false;
    state.coins -= cost;
    save();
    return true;
  }

  function getCollectionProgress() {
    const discovered = Object.keys(state.collection).length;
    return { discovered, total: FISH_SPECIES.length };
  }

  function getDailyQuestSnapshot() {
    const today = ensureDailyReset(false);
    const prog = state.dailyQuests.progress || {};
    const claimed = state.dailyQuests.claimed || [];
    const quests = DAILY_QUESTS.map((q) => {
      const val = Math.min(q.target, Number(prog[q.statKey]) || 0);
      const isClaimed = claimed.includes(q.id);
      const canClaim = !isClaimed && val >= q.target;
      return { ...q, current: val, isClaimed, canClaim };
    });
    const claimedCount = quests.filter((q) => q.isClaimed).length;
    const allBonusClaimed = Boolean(state.dailyQuests.allBonusClaimed);
    const canClaimAllBonus = !allBonusClaimed && claimedCount >= DAILY_QUESTS.length;

    const loginClaimedToday = state.loginStreak.lastClaimDate === today;
    const nextDayIdx = loginClaimedToday
      ? Math.max(1, state.loginStreak.streak)
      : ((state.loginStreak.streak % 7) + 1);

    const discovered = Object.keys(state.collection).length;
    const milestones = COLLECTION_MILESTONES.map((m) => {
      const isClaimed = state.claimedMilestones.includes(m.id);
      const current = Math.min(m.target, discovered);
      const canClaim = !isClaimed && discovered >= m.target;
      return { ...m, current, isClaimed, canClaim };
    });

    return {
      today,
      quests,
      claimedCount,
      allBonusClaimed,
      canClaimAllBonus,
      partyBonusClaimed: Boolean(state.dailyQuests.partyBonusClaimed),
      loginStreak: state.loginStreak.streak || 0,
      loginClaimedToday,
      nextLoginDay: nextDayIdx,
      milestones,
    };
  }

  function getClaimableMissionCount() {
    const snap = getDailyQuestSnapshot();
    let count = 0;
    for (const q of snap.quests) if (q.canClaim) count++;
    if (snap.canClaimAllBonus) count++;
    if (!snap.loginClaimedToday) count++;
    for (const m of snap.milestones) if (m.canClaim) count++;
    return count;
  }

  function claimDailyQuest(questId) {
    ensureDailyReset(false);
    const q = DAILY_QUESTS.find((item) => item.id === questId);
    if (!q) return { ok: false, reason: 'invalid' };
    if (state.dailyQuests.claimed.includes(questId)) return { ok: false, reason: 'claimed' };
    const val = Number(state.dailyQuests.progress[q.statKey]) || 0;
    if (val < q.target) return { ok: false, reason: 'incomplete' };

    state.dailyQuests.claimed.push(questId);
    state.coins += q.coins || 0;
    state.goldCrystals += q.goldCrystals || 0;
    save();
    return { ok: true, quest: q };
  }

  function claimDailyAllBonus() {
    ensureDailyReset(false);
    if (state.dailyQuests.allBonusClaimed) return { ok: false, reason: 'claimed' };
    if (state.dailyQuests.claimed.length < DAILY_QUESTS.length) return { ok: false, reason: 'incomplete' };

    state.dailyQuests.allBonusClaimed = true;
    state.coins += DAILY_ALL_BONUS.coins;
    state.goldCrystals += DAILY_ALL_BONUS.goldCrystals;
    save();
    return { ok: true, bonus: DAILY_ALL_BONUS };
  }

  function claimDailyLogin() {
    const today = ensureDailyReset(false);
    if (state.loginStreak.lastClaimDate === today) return { ok: false, reason: 'claimed' };
    const nextDay = (state.loginStreak.streak % 7) + 1;
    const reward = DAILY_LOGIN_REWARDS[nextDay - 1] || DAILY_LOGIN_REWARDS[0];
    state.loginStreak.streak = nextDay;
    state.loginStreak.lastClaimDate = today;
    state.coins += reward.coins || 0;
    state.goldCrystals += reward.goldCrystals || 0;
    save();
    return { ok: true, day: nextDay, reward };
  }

  function claimCollectionMilestone(milestoneId) {
    const m = COLLECTION_MILESTONES.find((item) => item.id === milestoneId);
    if (!m) return { ok: false, reason: 'invalid' };
    if (state.claimedMilestones.includes(milestoneId)) return { ok: false, reason: 'claimed' };
    const discovered = Object.keys(state.collection).length;
    if (discovered < m.target) return { ok: false, reason: 'incomplete' };

    state.claimedMilestones.push(milestoneId);
    state.coins += m.coins || 0;
    state.goldCrystals += m.goldCrystals || 0;
    save();
    return { ok: true, milestone: m };
  }

  function grantPartyDailyCrystalBonus() {
    ensureDailyReset(false);
    if (state.dailyQuests.partyBonusClaimed) return false;
    state.dailyQuests.partyBonusClaimed = true;
    state.goldCrystals += 1;
    save();
    return true;
  }

  function getFriends() {
    return state.friends;
  }

  function isFriend(playerId) {
    if (!playerId) return false;
    return state.friends.some((f) => f.id === playerId);
  }

  function toggleFriend(profile) {
    if (!profile || !profile.id) return { ok: false, added: false };
    const idx = state.friends.findIndex((f) => f.id === profile.id);
    if (idx !== -1) {
      state.friends.splice(idx, 1);
      save();
      return { ok: true, added: false };
    }
    if (state.friends.length >= 35) {
      return { ok: false, reason: 'limit' };
    }
    state.friends.push({
      id: profile.id,
      name: String(profile.name || 'Pemancing').slice(0, 18),
      characterId: profile.characterId || 'boy',
      addedAt: Date.now(),
    });
    save();
    return { ok: true, added: true };
  }

  function setCharacter(charId) {
    const skin = CHARACTER_SKINS.find((s) => s.id === charId);
    if (!skin || !state.ownedSkins.includes(charId)) return;
    state.characterId = charId;
    state.characterChosen = true;
    save();
  }

  function getLeaderboard(tab = 'friends') {
    const base = tab === 'global' ? MOCK_LEADERBOARD.global : MOCK_LEADERBOARD.friends;
    const rod = getEquippedRod();
    const skin = CHARACTER_SKINS.find((s) => s.id === state.characterId) || CHARACTER_SKINS[0];
    const list = [
      ...base.map((row) => ({ ...row, isMe: false })),
      {
        id: 'me',
        name: `${state.playerName} (Kamu)`,
        points: state.points,
        rod: rod.name,
        avatarColor: skin.accent,
        characterId: state.characterId,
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
    getEffectiveRodStats,
    getCurrentIsland,
    getEquippedPet,
    getEquippedBobber,
    getEquippedRodSkin,
    getSpeciesById,
    rollFish,
    recordCatch,
    toggleFavorite,
    toggleHoldFish,
    clearHeldFish,
    getHeldFish,
    getSortedBucket,
    sellFish,
    sellAllFish,
    getBucketValue,
    getSellableSummary,
    buyOrEquipRod,
    craftCosmicCrystalRod,
    unlockLavaSeal,
    buyOrEquipSkin,
    buyOrEquipPet,
    buyOrEquipBobber,
    buyOrEquipRodSkin,
    unlockOrTravelIsland,
    spendCoinsForParty,
    getCollectionProgress,
    getDailyQuestSnapshot,
    getClaimableMissionCount,
    claimDailyQuest,
    claimDailyAllBonus,
    claimDailyLogin,
    claimCollectionMilestone,
    grantPartyDailyCrystalBonus,
    getFriends,
    isFriend,
    toggleFriend,
    getLeaderboard,
  };
}
