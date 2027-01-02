/**
 * Real Pixel-Art PNG Sprite Sheet Bank + Fallback Pixel Icons
 * Supports 6 character skins, 4 companion pets, 32 fish/trash/secret species across 3 sheets,
 * 2 distinct island terrains & skies, buildings, rods, and dock props.
 */

import { FISH_SPECIES, RODS, ROD_SKINS, PETS } from './data.js';

const ICON_GRIDS = {
  coin: [
    '..yyyy..',
    '.yYYYYy.',
    'yYYooYYy',
    'yYYooYYy',
    'yYYooYYy',
    'yYYooYYy',
    '.yYYYYy.',
    '..yyyy..',
  ],
  star: [
    '...yy...',
    '...yy...',
    'yyyyyyyy',
    '.yyyyyy.',
    '..yyyy..',
    '.yyy.yy.',
    'yy....yy',
    '........',
  ],
  bag: [
    '..bbbb..',
    '.b....b.',
    '.bbbbbb.',
    'bbYYYYbb',
    'bbbbbbbb',
    'bbbbbbbb',
    '.bbbbbb.',
    '........',
  ],
  book: [
    '.cccccc.',
    'cwwwwwwc',
    'cwccccwc',
    'cwwwwwwc',
    'cwccccwc',
    'cwwwwwwc',
    '.cccccc.',
    '........',
  ],
  trophy: [
    'yyyyyyyy',
    'yYYYYYYy',
    '.yYYYYy.',
    '..yyyy..',
    '...yy...',
    '..yyyy..',
    '.yyyyyy.',
    '........',
  ],
  rod: [
    '......yy',
    '.....y..',
    '....y...',
    '...y....',
    '..y...ww',
    '.y....w.',
    'y.....w.',
    '........',
  ],
  profile: [
    '..yyyy..',
    '.yyyyyy.',
    '.yyyyyy.',
    '..yyyy..',
    '.cccccc.',
    'cccccccc',
    'cccccccc',
    '........',
  ],
  chat: [
    '.cccccc.',
    'cwwwwwwc',
    'cwccccwc',
    'cwwwwwwc',
    'cwwccwwc',
    '.cccccc.',
    '..cc....',
    '.c......',
  ],
};

// Map species id -> { sheet: 'fish' | 'fishExtra' | 'fishIsland2', index }
const FISH_ATLAS_MAP = {};
FISH_SPECIES.forEach((sp, idx) => {
  FISH_ATLAS_MAP[sp.id] = {
    sheet: sp.sheet || 'fish',
    index: Number.isInteger(sp.sheetIndex) ? sp.sheetIndex : idx,
  };
});

// Map rod id -> index (0..4) in assets/rods_sheet.png
const ROD_INDEX_MAP = {};
RODS.forEach((r, idx) => {
  ROD_INDEX_MAP[r.id] = idx;
});

// Map rod skin id -> index (0..3) in assets/rod_skins_sheet.png
const ROD_SKIN_INDEX_MAP = {};
ROD_SKINS.forEach((rs) => {
  if (rs.index >= 0) ROD_SKIN_INDEX_MAP[rs.id] = rs.index;
});

// Map pet id -> index (0..3) in assets/pets_sheet.png
const PET_INDEX_MAP = {};
PETS.forEach((p, idx) => {
  PET_INDEX_MAP[p.id] = Number.isInteger(p.index) ? p.index : idx;
});

// Map character skin id -> image sheet key
const SKIN_SHEET_MAP = {
  boy: 'playerBoy',
  girl: 'playerGirl',
  sakura_girl: 'playerSakuraGirl',
  pirate: 'playerPirate',
  dino_pink: 'playerDinoPink',
  dino: 'playerDino',
  queen: 'playerQueen',
  mermaid_girl: 'playerMermaid',
  sultan: 'playerSultan',
  miko_girl: 'playerMiko',
  samurai: 'playerSamurai',
};

// Visual scale compensation so tall hats/crowns/topknots never make skins look smaller than base boy/girl!
const SKIN_VISUAL_SCALE = {
  boy:          1.00,
  girl:         1.00,
  sakura_girl:  1.00,
  queen:        1.00,
  dino:         1.10,
  dino_pink:    1.10,
  miko_girl:    1.11,
  pirate:       1.12,
  mermaid_girl: 1.12,
  samurai:      1.14,
  sultan:       1.15,
};

const NPC_CELLS = {
  pak_tono:     { sheet: 'npcs',       col: 0, row: 0 },
  bu_sari:      { sheet: 'npcs',       col: 1, row: 0 },
  mika:         { sheet: 'npcs',       col: 0, row: 1 },
  raka:         { sheet: 'npcs',       col: 1, row: 1 },
  mbah_kris:    { sheet: 'npcsRawa',   col: 0, row: 0 },
  mbok_teratai: { sheet: 'npcsRawa',   col: 1, row: 0 },
  luna:         { sheet: 'npcsRawa',   col: 0, row: 1 },
  kiko:         { sheet: 'npcsRawa',   col: 1, row: 1 },
  master_kenji: { sheet: 'npcsSakura', col: 0, row: 0 },
  chef_hana:    { sheet: 'npcsSakura', col: 1, row: 0 },
  miko_yumi:    { sheet: 'npcsSakura', col: 0, row: 1 },
  taro_teh:     { sheet: 'npcsSakura', col: 1, row: 1 },
};

const BUILDING_CELLS = {
  rod_shop:         { sheet: 'buildings',       col: 0, row: 0 },
  fish_shop:        { sheet: 'buildings',       col: 1, row: 0 },
  lighthouse:       { sheet: 'buildings',       col: 0, row: 1 },
  palm:             { sheet: 'buildings',       col: 1, row: 1 },
  rawa_rod_shop:    { sheet: 'buildingsRawa',   col: 0, row: 0 },
  rawa_fish_shop:   { sheet: 'buildingsRawa',   col: 1, row: 0 },
  rawa_tower:       { sheet: 'buildingsRawa',   col: 0, row: 1 },
  rawa_tree:        { sheet: 'buildingsRawa',   col: 1, row: 1 },
  sakura_rod_shop:  { sheet: 'buildingsSakura', col: 0, row: 0 },
  sakura_fish_shop: { sheet: 'buildingsSakura', col: 1, row: 0 },
  sakura_pagoda:    { sheet: 'buildingsSakura', col: 0, row: 1 },
  sakura_tree:      { sheet: 'buildingsSakura', col: 1, row: 1 },
};

const DOCK_PROP_INDEX = {
  boat:     0,
  barrel:   1,
  signpost: 2,
};

const RAWA_PROP_INDEX = {
  crystal_teal:   0,
  crystal_violet: 1,
  lotus_pad:      2,
};

const SAKURA_PROP_INDEX = {
  torii:    0,
  lantern:  1,
  fountain: 2,
};

const GOA_STRUCTURE_INDEX = {
  altar:  0,
  portal: 1,
};

const GOA_PROP_INDEX = {
  crystal:  0,
  mushroom: 1,
  lantern:  2,
};

const LAVA_STRUCTURE_INDEX = {
  monolith: 0,
  portal:   1,
};

const LAVA_PROP_INDEX = {
  spire:   0,
  vent:    1,
  brazier: 2,
};

export const PLAYER_FRAMES = {
  IDLE_1: 0,
  IDLE_2: 1,
  WALK_1: 2,
  WALK_2: 3,
  WALK_3: 4,
  CAST:   5,
  REEL:   6,
  HAPPY:  7,
};

export function createSpriteBank(platform) {
  const iconCache = new Map();
  const fishSilCache = new Map();

  const images = {
    playerBoy:        { img: null, ready: false, cols: 4, rows: 2, cellW: 96, cellH: 96 },
    playerGirl:       { img: null, ready: false, cols: 4, rows: 2, cellW: 96, cellH: 96 },
    playerSakuraGirl: { img: null, ready: false, cols: 4, rows: 2, cellW: 96, cellH: 96 },
    playerPirate:     { img: null, ready: false, cols: 4, rows: 2, cellW: 96, cellH: 96 },
    playerDinoPink:   { img: null, ready: false, cols: 4, rows: 2, cellW: 96, cellH: 96 },
    playerDino:       { img: null, ready: false, cols: 4, rows: 2, cellW: 96, cellH: 96 },
    playerQueen:      { img: null, ready: false, cols: 4, rows: 2, cellW: 96, cellH: 96 },
    playerMermaid:    { img: null, ready: false, cols: 4, rows: 2, cellW: 96, cellH: 96 },
    playerSultan:     { img: null, ready: false, cols: 4, rows: 2, cellW: 96, cellH: 96 },
    playerMiko:       { img: null, ready: false, cols: 4, rows: 2, cellW: 96, cellH: 96 },
    playerSamurai:    { img: null, ready: false, cols: 4, rows: 2, cellW: 96, cellH: 96 },
    pets:            { img: null, ready: false, cols: 4, rows: 1, cellW: 64, cellH: 64 },
    npcs:            { img: null, ready: false, cols: 2, rows: 2, cellW: 96, cellH: 96 },
    npcsRawa:        { img: null, ready: false, cols: 2, rows: 2, cellW: 96, cellH: 96 },
    npcsSakura:      { img: null, ready: false, cols: 2, rows: 2, cellW: 128, cellH: 128 },
    buildings:       { img: null, ready: false, cols: 2, rows: 2, cellW: 256, cellH: 256 },
    buildingsRawa:   { img: null, ready: false, cols: 2, rows: 2, cellW: 224, cellH: 224 },
    buildingsSakura: { img: null, ready: false, cols: 2, rows: 2, cellW: 256, cellH: 256 },
    fish:            { img: null, ready: false, cols: 4, rows: 3, cellW: 96, cellH: 72 },
    fishExtra:       { img: null, ready: false, cols: 4, rows: 3, cellW: 96, cellH: 72 },
    fishIsland2:     { img: null, ready: false, cols: 4, rows: 2, cellW: 96, cellH: 72 },
    fishSakura:      { img: null, ready: false, cols: 4, rows: 3, cellW: 128, cellH: 96 },
    fishGoa:         { img: null, ready: false, cols: 4, rows: 3, cellW: 128, cellH: 96 },
    fishGoaEndgame:  { img: null, ready: false, cols: 4, rows: 2, cellW: 128, cellH: 96 },
    fishLava:        { img: null, ready: false, cols: 4, rows: 3, cellW: 128, cellH: 96 },
    fishLavaEndgame: { img: null, ready: false, cols: 4, rows: 2, cellW: 128, cellH: 96 },
    rods:            { img: null, ready: false, cols: 5, rows: 1, cellW: 96, cellH: 96 },
    rodSkins:        { img: null, ready: false, cols: 4, rows: 1, cellW: 96, cellH: 96 },
    rodCosmicCrystal:{ img: null, ready: false, cols: 1, rows: 1, cellW: 96, cellH: 96 },
    rodLavaMagma:    { img: null, ready: false, cols: 1, rows: 1, cellW: 96, cellH: 96 },
    dockProps:       { img: null, ready: false, cols: 3, rows: 1, cellW: 128, cellH: 128 },
    rawaProps:       { img: null, ready: false, cols: 3, rows: 1, cellW: 128, cellH: 128 },
    sakuraProps:     { img: null, ready: false, cols: 3, rows: 1, cellW: 160, cellH: 160 },
    goaStructures:   { img: null, ready: false, cols: 2, rows: 1, cellW: 256, cellH: 256 },
    goaProps:        { img: null, ready: false, cols: 3, rows: 1, cellW: 160, cellH: 160 },
    lavaStructures:  { img: null, ready: false, cols: 2, rows: 1, cellW: 256, cellH: 256 },
    lavaProps:       { img: null, ready: false, cols: 3, rows: 1, cellW: 160, cellH: 160 },
    island:          { img: null, ready: false },
    island2:         { img: null, ready: false },
    islandSakura:    { img: null, ready: false },
    islandGoa:       { img: null, ready: false },
    islandLava:      { img: null, ready: false },
    pier:            { img: null, ready: false },
    pierSakura:      { img: null, ready: false },
    pierGoa:         { img: null, ready: false },
    pierLava:        { img: null, ready: false },
    sky:             { img: null, ready: false },
    sky2:            { img: null, ready: false },
    skySakura:       { img: null, ready: false },
    skyGoa:          { img: null, ready: false },
    skyLava:         { img: null, ready: false },
  };

  function loadSheet(key, src) {
    const img = platform.createImage();
    img.onload = () => {
      images[key].img = img;
      images[key].ready = true;
    };
    img.onerror = () => {
      images[key].ready = false;
    };
    img.src = src;
  }

  loadSheet('playerBoy',        './assets/player_sheet.png');
  loadSheet('playerGirl',       './assets/player_female_sheet.png');
  loadSheet('playerSakuraGirl', './assets/player_sakura_girl_sheet.png');
  loadSheet('playerPirate',     './assets/player_pirate_sheet.png');
  loadSheet('playerDinoPink',   './assets/player_dino_pink_sheet.png');
  loadSheet('playerDino',       './assets/player_dino_sheet.png');
  loadSheet('playerQueen',      './assets/player_queen_sheet.png?v=4');
  loadSheet('playerMermaid',    './assets/player_mermaid_sheet.png?v=17');
  loadSheet('playerSultan',     './assets/player_sultan_sheet.png?v=4');
  loadSheet('playerMiko',       './assets/player_miko_sheet.png?v=11');
  loadSheet('playerSamurai',    './assets/player_samurai_sheet.png?v=11');
  loadSheet('pets',             './assets/pets_sheet.png');
  loadSheet('npcs',             './assets/npcs_sheet.png');
  loadSheet('npcsRawa',         './assets/npcs_rawa_sheet.png?v=5');
  loadSheet('npcsSakura',       './assets/npcs_sakura_sheet.png?v=9');
  loadSheet('buildings',        './assets/buildings_sheet.png');
  loadSheet('buildingsRawa',    './assets/buildings_rawa_sheet.png?v=7');
  loadSheet('buildingsSakura',  './assets/buildings_sakura_sheet.png?v=9');
  loadSheet('fish',             './assets/fish_sheet.png');
  loadSheet('fishExtra',        './assets/fish_extra_sheet.png');
  loadSheet('fishIsland2',      './assets/fish_island2_sheet.png');
  loadSheet('fishSakura',       './assets/fish_sakura_sheet.png?v=9');
  loadSheet('fishGoa',          './assets/fish_goa_sheet.png?v=19');
  loadSheet('fishGoaEndgame',   './assets/fish_goa_endgame_sheet.png?v=19');
  loadSheet('fishLava',         './assets/fish_lava_sheet.png?v=24');
  loadSheet('fishLavaEndgame',  './assets/fish_lava_endgame_sheet.png?v=24');
  loadSheet('rods',             './assets/rods_sheet.png');
  loadSheet('rodSkins',         './assets/rod_skins_sheet.png?v=13');
  loadSheet('rodCosmicCrystal', './assets/rod_cosmic_crystal.png?v=19');
  loadSheet('rodLavaMagma',     './assets/rod_lava_magma.png?v=24');
  loadSheet('dockProps',        './assets/dock_props.png');
  loadSheet('rawaProps',        './assets/rawa_props.png?v=7');
  loadSheet('sakuraProps',      './assets/sakura_props.png?v=9');
  loadSheet('goaStructures',    './assets/goa_structures_sheet.png?v=19');
  loadSheet('goaProps',         './assets/goa_props.png?v=19');
  loadSheet('lavaStructures',   './assets/lava_structures_sheet.png?v=24');
  loadSheet('lavaProps',        './assets/lava_props.png?v=24');
  loadSheet('island',           './assets/island_terrain.png');
  loadSheet('island2',          './assets/island2_terrain.png?v=4');
  loadSheet('islandSakura',     './assets/sakura_terrain.png?v=9');
  loadSheet('islandGoa',        './assets/goa_terrain.png?v=19');
  loadSheet('islandLava',       './assets/lava_terrain.png?v=24');
  loadSheet('pier',             './assets/pier_deck.png');
  loadSheet('pierSakura',       './assets/sakura_deck.png?v=9');
  loadSheet('pierGoa',          './assets/goa_deck.png?v=19');
  loadSheet('pierLava',         './assets/lava_deck.png?v=24');
  loadSheet('sky',              './assets/sky_bg.png');
  loadSheet('sky2',             './assets/sky_bg_2.png?v=4');
  loadSheet('skySakura',        './assets/sky_bg_sakura.png?v=9');
  loadSheet('skyGoa',           './assets/sky_bg_goa.png?v=19');
  loadSheet('skyLava',          './assets/sky_bg_lava.png?v=24');

  function getIconSprite(name, primary = '#fbbf24') {
    const key = `icon:${name}:${primary}`;
    if (iconCache.has(key)) return iconCache.get(key);
    const grid = ICON_GRIDS[name];
    if (!grid) return null;
    const h = grid.length;
    const w = grid[0].length;
    const c = platform.createOffscreenCanvas(w, h);
    const ctx = c.getContext('2d');
    const map = { y: primary, Y: '#fef08a', o: '#b45309', b: primary, c: primary, w: '#f8fafc' };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const ch = grid[y][x];
        if (ch === '.' || !map[ch]) continue;
        ctx.fillStyle = map[ch];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    iconCache.set(key, c);
    return c;
  }

  function drawPixelSprite(ctx, sprite, x, y, scale, flipX = false) {
    if (!sprite) return;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const w = sprite.width * scale;
    const h = sprite.height * scale;
    if (flipX) {
      ctx.translate(Math.round(x + w / 2), Math.round(y));
      ctx.scale(-1, 1);
      ctx.drawImage(sprite, Math.round(-w / 2), 0, Math.round(w), Math.round(h));
    } else {
      ctx.drawImage(sprite, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    }
    ctx.restore();
  }

  function drawAtlasCell(ctx, sheet, col, row, dx, dy, dw, dh, flipX = false) {
    if (!sheet.ready || !sheet.img) return false;
    const sx = col * sheet.cellW;
    const sy = row * sheet.cellH;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (flipX) {
      ctx.translate(Math.round(dx + dw / 2), Math.round(dy));
      ctx.scale(-1, 1);
      ctx.drawImage(sheet.img, sx, sy, sheet.cellW, sheet.cellH, Math.round(-dw / 2), 0, Math.round(dw), Math.round(dh));
    } else {
      ctx.drawImage(sheet.img, sx, sy, sheet.cellW, sheet.cellH, Math.round(dx), Math.round(dy), Math.round(dw), Math.round(dh));
    }
    ctx.restore();
    return true;
  }

  function drawPlayer(ctx, frameIndex, centerX, footY, size = 76, flipX = false, charId = 'boy') {
    const sheetKey = SKIN_SHEET_MAP[charId] || 'playerBoy';
    const sheet = images[sheetKey] && images[sheetKey].ready ? images[sheetKey] : images.playerBoy;
    const rawScale = SKIN_VISUAL_SCALE[charId] || 1.0;
    const effScale = size <= 56 ? Math.min(rawScale, 1.07) : rawScale;
    const effSize = Math.round(size * effScale);
    const col = frameIndex % sheet.cols;
    const row = Math.floor(frameIndex / sheet.cols);
    const dx = centerX - effSize / 2;
    const dy = footY - effSize;
    const ok = drawAtlasCell(ctx, sheet, col, row, dx, dy, effSize, effSize, flipX);
    if (!ok) {
      ctx.fillStyle = charId === 'girl' ? '#f43f5e' : '#2563eb';
      ctx.fillRect(Math.round(centerX - 16), Math.round(footY - 42), 32, 42);
    }
  }

  function drawPlayerHeadshot(ctx, charId = 'boy', x, y, size = 32) {
    const sheetKey = SKIN_SHEET_MAP[charId] || 'playerBoy';
    const sheet = images[sheetKey] && images[sheetKey].ready ? images[sheetKey] : images.playerBoy;
    if (!sheet.ready || !sheet.img) return false;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // Crop the upper head/face area cleanly from IDLE_1 (col 0, row 0) of the 96x96 frame
    ctx.drawImage(
      sheet.img,
      14, 2, 68, 60,
      Math.round(x), Math.round(y), Math.round(size), Math.round(size)
    );
    ctx.restore();
    return true;
  }

  function drawPet(ctx, petId, centerX, footY, size = 44, flipX = false) {
    const col = PET_INDEX_MAP[petId];
    if (col === undefined) return false;
    const dx = centerX - size / 2;
    const dy = footY - size;
    return drawAtlasCell(ctx, images.pets, col, 0, dx, dy, size, size, flipX);
  }

  function drawNPC(ctx, npcKey, centerX, footY, size = 84, flipX = false) {
    const cell = NPC_CELLS[npcKey];
    if (!cell) return;
    const sheet = images[cell.sheet] && images[cell.sheet].ready ? images[cell.sheet] : images.npcs;
    const dx = centerX - size / 2;
    const dy = footY - size;
    const ok = drawAtlasCell(ctx, sheet, cell.col, cell.row, dx, dy, size, size, flipX);
    if (!ok) {
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(Math.round(centerX - 16), Math.round(footY - 42), 32, 42);
    }
  }

  function drawBuilding(ctx, buildingKey, centerX, bottomY, size = 248, flipX = false, swayRad = 0) {
    const cell = BUILDING_CELLS[buildingKey];
    if (!cell) return false;
    const sheet = images[cell.sheet] && images[cell.sheet].ready ? images[cell.sheet] : images.buildings;
    if (!sheet.ready || !sheet.img) return false;
    const sx = cell.col * sheet.cellW;
    const sy = cell.row * sheet.cellH;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(centerX), Math.round(bottomY));
    if (swayRad !== 0) ctx.rotate(swayRad);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(sheet.img, sx, sy, sheet.cellW, sheet.cellH, Math.round(-size / 2), Math.round(-size), Math.round(size), Math.round(size));
    ctx.restore();
    return true;
  }

  function drawDockProp(ctx, propKey, centerX, bottomY, size = 96, flipX = false) {
    const col = DOCK_PROP_INDEX[propKey];
    if (col === undefined) return false;
    return drawAtlasCell(ctx, images.dockProps, col, 0, centerX - size / 2, bottomY - size, size, size, flipX);
  }

  function drawRawaProp(ctx, propKey, centerX, bottomY, size = 64, flipX = false) {
    const col = RAWA_PROP_INDEX[propKey];
    if (col === undefined) return false;
    return drawAtlasCell(ctx, images.rawaProps, col, 0, centerX - size / 2, bottomY - size, size, size, flipX);
  }

  function drawSakuraProp(ctx, propKey, centerX, bottomY, size = 96, flipX = false) {
    const col = SAKURA_PROP_INDEX[propKey];
    if (col === undefined) return false;
    return drawAtlasCell(ctx, images.sakuraProps, col, 0, centerX - size / 2, bottomY - size, size, size, flipX);
  }

  function drawGoaStructure(ctx, key, centerX, bottomY, size = 190, flipX = false) {
    const col = GOA_STRUCTURE_INDEX[key];
    if (col === undefined) return false;
    return drawAtlasCell(ctx, images.goaStructures, col, 0, centerX - size / 2, bottomY - size, size, size, flipX);
  }

  function drawGoaProp(ctx, propKey, centerX, bottomY, size = 96, flipX = false) {
    const col = GOA_PROP_INDEX[propKey];
    if (col === undefined) return false;
    return drawAtlasCell(ctx, images.goaProps, col, 0, centerX - size / 2, bottomY - size, size, size, flipX);
  }

  function drawLavaStructure(ctx, key, centerX, bottomY, size = 190, flipX = false) {
    const col = LAVA_STRUCTURE_INDEX[key];
    if (col === undefined) return false;
    return drawAtlasCell(ctx, images.lavaStructures, col, 0, centerX - size / 2, bottomY - size, size, size, flipX);
  }

  function drawLavaProp(ctx, propKey, centerX, bottomY, size = 96, flipX = false) {
    const col = LAVA_PROP_INDEX[propKey];
    if (col === undefined) return false;
    return drawAtlasCell(ctx, images.lavaProps, col, 0, centerX - size / 2, bottomY - size, size, size, flipX);
  }

  function drawHeldRod(ctx, rodId, handX, handY, size = 66, facing = 1, rotRad = 0, rodSkinId = 'none') {
    const skinCol = rodSkinId && rodSkinId !== 'none' ? ROD_SKIN_INDEX_MAP[rodSkinId] : undefined;
    const useSkin = skinCol !== undefined && images.rodSkins.ready && images.rodSkins.img;
    const useLavaMagma = !useSkin && rodId === 'lava_magma' && images.rodLavaMagma.ready && images.rodLavaMagma.img;
    const useCosmicCrystal = !useSkin && rodId === 'crystal_cosmic' && images.rodCosmicCrystal.ready && images.rodCosmicCrystal.img;
    const col = useSkin ? skinCol : (useLavaMagma || useCosmicCrystal) ? 0 : Math.min(4, ROD_INDEX_MAP[rodId] ?? 0);
    const pivotU = 0.16 * size;
    const pivotV = 0.84 * size;
    const tipDxLocal = (0.88 - 0.16) * size;
    const tipDyLocal = (0.12 - 0.84) * size;

    const cos = Math.cos(rotRad);
    const sin = Math.sin(rotRad);
    const rdx = tipDxLocal * cos - tipDyLocal * sin;
    const rdy = tipDxLocal * sin + tipDyLocal * cos;
    const tipX = handX + facing * rdx;
    const tipY = handY + rdy;

    const sheet = useSkin
      ? images.rodSkins
      : useLavaMagma
        ? images.rodLavaMagma
        : useCosmicCrystal
          ? images.rodCosmicCrystal
          : images.rods;
    if (sheet.ready && sheet.img) {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.translate(Math.round(handX), Math.round(handY));
      if (facing < 0) ctx.scale(-1, 1);
      if (rotRad !== 0) ctx.rotate(rotRad);
      ctx.drawImage(
        sheet.img,
        col * sheet.cellW,
        0,
        sheet.cellW,
        sheet.cellH,
        Math.round(-pivotU),
        Math.round(-pivotV),
        Math.round(size),
        Math.round(size)
      );
      ctx.restore();
    } else {
      ctx.strokeStyle = '#a16207';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }

    return { tipX, tipY };
  }

  function drawRodIcon(ctx, rodId, centerX, centerY, size = 50, rodSkinId = 'none') {
    const skinCol = rodSkinId && rodSkinId !== 'none' ? ROD_SKIN_INDEX_MAP[rodSkinId] : undefined;
    if (skinCol !== undefined && images.rodSkins.ready && images.rodSkins.img) {
      return drawAtlasCell(ctx, images.rodSkins, skinCol, 0, centerX - size / 2, centerY - size / 2, size, size, false);
    }
    if (rodId === 'lava_magma' && images.rodLavaMagma.ready && images.rodLavaMagma.img) {
      return drawAtlasCell(ctx, images.rodLavaMagma, 0, 0, centerX - size / 2, centerY - size / 2, size, size, false);
    }
    if (rodId === 'crystal_cosmic' && images.rodCosmicCrystal.ready && images.rodCosmicCrystal.img) {
      return drawAtlasCell(ctx, images.rodCosmicCrystal, 0, 0, centerX - size / 2, centerY - size / 2, size, size, false);
    }
    const col = Math.min(4, ROD_INDEX_MAP[rodId] ?? 0);
    return drawAtlasCell(ctx, images.rods, col, 0, centerX - size / 2, centerY - size / 2, size, size, false);
  }

  function drawIslandTerrain(ctx, leftX, topY, drawW, drawH, islandId = 'chibi') {
    const target = islandId === 'lava' && images.islandLava.ready
      ? images.islandLava
      : islandId === 'goa' && images.islandGoa.ready
        ? images.islandGoa
        : islandId === 'sakura' && images.islandSakura.ready
          ? images.islandSakura
          : islandId === 'rawa' && images.island2.ready
            ? images.island2
            : images.island;
    if (!target.ready || !target.img) return false;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(target.img, Math.round(leftX), Math.round(topY), Math.round(drawW), Math.round(drawH));
    ctx.restore();
    return true;
  }

  function drawPierDeck(ctx, leftX, topY, drawW, drawH, islandId = 'chibi') {
    const target = islandId === 'lava' && images.pierLava.ready
      ? images.pierLava
      : islandId === 'goa' && images.pierGoa.ready
        ? images.pierGoa
        : islandId === 'sakura' && images.pierSakura.ready
          ? images.pierSakura
          : images.pier;
    if (!target.ready || !target.img) return false;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(target.img, Math.round(leftX), Math.round(topY), Math.round(drawW), Math.round(drawH));
    ctx.restore();
    return true;
  }

  function getFishSilhouetteCanvas(speciesId) {
    if (fishSilCache.has(speciesId)) return fishSilCache.get(speciesId);
    const meta = FISH_ATLAS_MAP[speciesId] || { sheet: 'fish', index: 0 };
    const sheet = images[meta.sheet] || images.fish;
    if (!sheet.ready || !sheet.img) return null;
    const col = meta.index % sheet.cols;
    const row = Math.floor(meta.index / sheet.cols);
    const c = platform.createOffscreenCanvas(sheet.cellW, sheet.cellH);
    const sctx = c.getContext('2d');
    sctx.imageSmoothingEnabled = false;
    sctx.drawImage(
      sheet.img,
      col * sheet.cellW,
      row * sheet.cellH,
      sheet.cellW,
      sheet.cellH,
      0,
      0,
      sheet.cellW,
      sheet.cellH
    );
    sctx.globalCompositeOperation = 'source-in';
    sctx.fillStyle = '#1e293b';
    sctx.fillRect(0, 0, c.width, c.height);
    sctx.globalCompositeOperation = 'source-over';
    fishSilCache.set(speciesId, c);
    return c;
  }

  function drawFish(ctx, species, centerX, centerY, drawW = 54, drawH = 40, silhouette = false, flipX = false) {
    const meta = FISH_ATLAS_MAP[species.id] || { sheet: 'fish', index: 0 };
    const sheet = images[meta.sheet] || images.fish;
    const dx = centerX - drawW / 2;
    const dy = centerY - drawH / 2;

    if (silhouette) {
      const sil = getFishSilhouetteCanvas(species.id);
      if (sil) {
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(sil, Math.round(dx), Math.round(dy), Math.round(drawW), Math.round(drawH));
        ctx.restore();
        return;
      }
    }

    const col = meta.index % sheet.cols;
    const row = Math.floor(meta.index / sheet.cols);
    const ok = drawAtlasCell(ctx, sheet, col, row, dx, dy, drawW, drawH, flipX);
    if (!ok) {
      ctx.fillStyle = silhouette ? '#1e293b' : species.palette.body;
      ctx.fillRect(Math.round(dx + 6), Math.round(dy + 8), Math.round(drawW - 12), Math.round(drawH - 16));
    }
  }

  function drawSkyBackdrop(ctx, width, horizonY, camX, worldWidth, islandId = 'chibi') {
    const target = islandId === 'lava' && images.skyLava.ready
      ? images.skyLava
      : islandId === 'goa' && images.skyGoa.ready
        ? images.skyGoa
        : islandId === 'sakura' && images.skySakura.ready
          ? images.skySakura
          : islandId === 'rawa' && images.sky2.ready
            ? images.sky2
            : images.sky;
    if (!target.ready || !target.img) return false;
    const img = target.img;
    const destH = Math.ceil(horizonY / 0.79);
    const aspect = img.width / img.height;
    const destW = Math.max(width + 120, Math.round(destH * aspect));
    const maxScroll = Math.max(0, destW - width);
    const camRatio = worldWidth > width ? camX / (worldWidth - width) : 0;
    const dx = -Math.round(camRatio * maxScroll);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, dx, 0, destW, destH);
    ctx.restore();
    return true;
  }

  return {
    images,
    getIconSprite,
    drawPixelSprite,
    drawPlayer,
    drawPlayerHeadshot,
    drawPet,
    drawNPC,
    drawBuilding,
    drawDockProp,
    drawRawaProp,
    drawSakuraProp,
    drawGoaStructure,
    drawGoaProp,
    drawLavaStructure,
    drawLavaProp,
    drawHeldRod,
    drawRodIcon,
    drawIslandTerrain,
    drawPierDeck,
    drawFish,
    drawSkyBackdrop,
  };
}
