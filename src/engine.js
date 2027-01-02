/**
 * Core 2D Pixel Chibi Fishing Engine & Canvas 2D UI
 * Powered by authentic 16-bit Pixel-Art PNG Sprite Sheets (animated player, NPCs, island buildings, 12 fish, coastal sky).
 * Pure Canvas 2D rendering (zero DOM/HTML UI) for seamless TikTok Mini Games compatibility.
 */

import {
  WORLD,
  RODS,
  ROD_SKINS,
  COSMIC_CRAFT_RECIPE,
  LAVA_MONOLITH_SEALS,
  DAILY_ALL_BONUS,
  DAILY_LOGIN_REWARDS,
  ISLANDS,
  CHARACTER_SKINS,
  PETS,
  BOBBERS,
  PARTY_EVENT,
  FISH_SPECIES,
  RARITIES,
  HANGOUT_PEERS,
  QUICK_CHATS,
} from './data.js';
import { createSpriteBank, PLAYER_FRAMES } from './sprites.js';
import { createGameState } from './state.js';
import { createNetworkManager } from './network.js';

const FONT_FAMILY = 'monospace';
const WALK_CYCLE = [PLAYER_FRAMES.WALK_1, PLAYER_FRAMES.WALK_2, PLAYER_FRAMES.WALK_3, PLAYER_FRAMES.WALK_2];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hitRect(px, py, r) {
  return r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

function formatNum(n) {
  return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function createGameEngine(platform) {
  const ctx = platform.canvas.getContext('2d');
  const sprites = createSpriteBank(platform);
  const store = createGameState(platform);

  // Runtime scene state
  let time = 0;
  let lastTs = 0;
  const shouldShowInstallOnStart = !platform.isTikTok && !platform.isStandaloneMode?.();
  let activeModal = !store.state.characterChosen
    ? 'charSelect'
    : shouldShowInstallOnStart
      ? 'installPrompt'
      : null; // null | 'charSelect' | 'installPrompt' | 'profile' | 'playerInfo' | 'bucket' | 'shop' | 'collection' | 'leaderboard'
  let onboardingStep = platform.isTikTok ? 'char' : 'name'; // 'name' | 'char'
  let onboardingNameError = '';
  let installHintText = '';
  let pendingCharId = store.state.characterId || 'boy';
  let pendingName = '';
  let leaderboardTab = 'global';
  let shopTab = 'rods'; // 'rods' | 'skins' | 'pets' | 'event'
  let collectionTab = store.state.currentIslandId || 'chibi'; // 'chibi' | 'rawa' | 'sakura' | 'goa'
  let missionTab = 'daily'; // 'daily' | 'login' | 'milestone'
  let inspectedPlayer = null;
  let remotePlayerHotspots = [];
  let modalScroll = 0;
  let modalMaxScroll = 0;
  let chatPanelOpen = false;
  let chatPanelRect = null;
  let localPetX = WORLD.defaultPlayerX - 44;

  // Daytime Lighting & Shadow Configuration (permanent sunny coastal daytime)
  const lightState = {
    lamp: 0.24,
    shadowOffsetX: -12,
    shadowAlpha: 0.31,
  };
  let stringLightBulbs = [];

  // Player world & animation state
  const player = {
    x: WORLD.defaultPlayerX,
    facing: 1, // 1 = right, -1 = left
    speed: 162,
    walkTargetX: null,
    arrivalModal: null,
    isWalking: false,
    walkAnim: 0,
    dustTimer: 0,
    happyTimer: 0, // plays starry-eyed victory jump pose after catching a fish!
  };

  let camX = 0;
  let camInitialized = false;

  // Touch/Pointer & Walk Hold Controls
  let isHolding = false;
  let holdMoveDir = 0;
  let dragStartY = 0;
  let dragStartScroll = 0;
  let wasDragging = false;

  let buttons = [];
  let moveRects = { left: null, right: null };
  let worldHotspots = { rodShop: null, fishShop: null, boat: null, altar: null };

  // Fishing state machine: 'idle' | 'casting' | 'waiting' | 'bite' | 'reeling'
  const fishing = {
    phase: 'idle',
    timer: 0,
    waitDuration: 2.0,
    biteWindow: 1.9,
    castProgress: 0,
    bobberStartX: 0,
    bobberStartY: 0,
    bobberX: 0,
    bobberY: 0,
    targetX: 0,
    targetY: 0,
    splashGlow: 0,
    hooked: null,
    lastCatchResult: null,
    zonePos: 0.5,
    zoneVel: 0,
    zoneSize: 0.34,
    fishPos: 0.5,
    fishVel: 0,
    fishTarget: 0.5,
    fishRetargetTimer: 1.25,
    progress: 0.36,
    catchCooldown: 0,
    bossBurstTimer: 0,
    lineSnapChecked50: false,
    lineSnapChecked80: false,
    lineSnapWarning: false,
    lineSnapIsBurn: false,
    crystalZapTimer: 1.2,
    crystalStunTimer: 0,
  };

  // Normalized reference pier height so bobber water depth matches across all screen heights
  const REF_PIER_Y = 432;

  function getSyncedBobberCoords() {
    if (fishing.phase === 'idle') return { bobberX: 0, bobberY: 0 };
    const { height } = platform.getSize();
    const { pierY } = getLayoutMetrics(height);
    const bx = Math.round(fishing.targetX || fishing.bobberX || (player.x + player.facing * 24));
    const waterDy = clamp((fishing.targetY || (pierY + 112)) - pierY, 78, 168);
    return {
      bobberX: bx,
      bobberY: Math.round(REF_PIER_Y + waterDy),
    };
  }

  function resolveRemoteBobberWaterY(rawBobberY, pierY, height, phaseOffset = 0) {
    const minWaterY = pierY + 78;
    const maxWaterY = Math.max(minWaterY + 34, height - 185);
    if (!Number.isFinite(rawBobberY) || rawBobberY <= 0) {
      return Math.round(minWaterY + 26 + ((phaseOffset * 17) % 36));
    }
    // Map REF_PIER_Y-normalized coordinate into this device's water band (never in the sky!)
    const mapped = pierY + (rawBobberY - REF_PIER_Y);
    return Math.round(clamp(mapped, minWaterY, maxWaterY));
  }

  function getSyncedFishingPhase() {
    if (fishing.phase === 'reeling' && fishing.hooked) {
      const ord = RARITIES[fishing.hooked.species.rarity]?.order || 1;
      if (ord >= 7) return 'reeling_secret';
      if (ord >= 6) return 'reeling_mythic';
    }
    return fishing.phase;
  }

  function isReelingPhase(ph) {
    return ph === 'reeling' || ph === 'reeling_mythic' || ph === 'reeling_secret';
  }

  function getBossRarityFromPhase(ph) {
    if (ph === 'reeling_secret') return 'secret';
    if (ph === 'reeling_mythic') return 'mythic';
    return null;
  }

  // Real-time Multiplayer & Live Leaderboard Manager (auto-falls back offline if no server running)
  const net = createNetworkManager(platform, store, {
    getLocalState: () => {
      const syncedBob = getSyncedBobberCoords();
      return {
        x: player.x,
        facing: player.facing,
        isWalking: player.isWalking,
        fishingPhase: getSyncedFishingPhase(),
        bobberX: syncedBob.bobberX,
        bobberY: syncedBob.bobberY,
      };
    },
    onToast: (text, color) => {
      const { width } = platform.getSize();
      addFloatText(width * 0.5, 118, text, color || '#fef08a');
    },
  });

  // Visual effects & ambient wildlife
  const ripples = [];
  const particles = [];
  const floatTexts = [];
  const splashEffects = [];
  let catchShowcase = null;
  let screenShake = 0;
  const seagulls = [
    { x: 160, yRatio: 0.16, speed: 20, phase: 0.2 },
    { x: 640, yRatio: 0.13, speed: 17, phase: 2.1 },
    { x: 920, yRatio: 0.21, speed: 23, phase: 4.0 },
  ];
  const seaShadows = [
    { x: 590, yRatio: 0.69, dir: 1, speed: 22, size: 18 },
    { x: 840, yRatio: 0.76, dir: -1, speed: 18, size: 24 },
    { x: 700, yRatio: 0.83, dir: 1, speed: 15, size: 16 },
    { x: 930, yRatio: 0.72, dir: -1, speed: 20, size: 14 },
    { x: 380, yRatio: 0.80, dir: 1, speed: 14, size: 15 },
  ];
  const partyStars = Array.from({ length: 24 }, (_, i) => ({
    x: (i * 53) % 420,
    y: (i * 37) % 340,
    speed: 22 + (i % 5) * 9,
    phase: i * 0.7,
    color: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#38bdf8' : '#f472b6',
  }));
  const seaBubbles = Array.from({ length: 12 }, (_, i) => ({
    x: 80 + i * 86,
    yOff: Math.random(),
    speed: 0.08 + Math.random() * 0.08,
    size: i % 3 === 0 ? 4 : 3,
  }));
  const peers = HANGOUT_PEERS.map((p) => ({
    ...p,
    island: p.island || 'chibi',
    npcKey: p.npcKey || (p.id === 'peer_mika' ? 'mika' : 'raka'),
    bubbleTimer: 2.5 + Math.random() * 5,
    bubbleDuration: 0,
    bubbleSpecies: null,
  }));
  const rawaLotusPads = [
    { x: 678, yOff: 44, pink: true,  phase: 0.3 },
    { x: 862, yOff: 62, pink: false, phase: 1.7 },
    { x: 966, yOff: 38, pink: true,  phase: 2.8 },
    { x: 1122, yOff: 56, pink: true, phase: 4.1 },
    { x: 560, yOff: 72, pink: false, phase: 5.2 },
    { x: 1020, yOff: 92, pink: true, phase: 0.9 },
  ];
  const rawaFireflies = Array.from({ length: 16 }, (_, i) => ({
    x: 60 + i * 74,
    yBase: 0.34 + (i % 4) * 0.05,
    phase: i * 1.1,
    color: i % 2 === 0 ? '#5eead4' : '#f0abfc',
  }));
  const sakuraPetals = Array.from({ length: 24 }, (_, i) => ({
    x: (i * 57) % WORLD.width,
    yRatio: (i * 0.07) % 0.62,
    speedX: 16 + (i % 4) * 7,
    speedY: 14 + (i % 3) * 6,
    phase: i * 0.85,
    size: i % 3 === 0 ? 4 : 3,
    color: i % 3 === 0 ? '#fbcfe8' : i % 3 === 1 ? '#f9a8d4' : '#f472b6',
  }));

  function getLayoutMetrics(height) {
    const horizonY = Math.round(height * 0.50);
    const pierY = Math.round(height * 0.54);
    return { horizonY, pierY };
  }

  function isAtFishShop() {
    const id = store.getCurrentIsland().id;
    if (id === 'goa' || id === 'lava') return false;
    return Math.abs(player.x - WORLD.fishShopX) <= WORLD.interactRadius;
  }

  function isAtRodShop() {
    const id = store.getCurrentIsland().id;
    if (id === 'goa' || id === 'lava') return false;
    return Math.abs(player.x - WORLD.rodShopX) <= WORLD.interactRadius;
  }

  function isAtAltar() {
    if (store.getCurrentIsland().id !== 'goa') return false;
    return Math.abs(player.x - WORLD.altarX) <= WORLD.interactRadius + 24;
  }

  function isAtMonolith() {
    if (store.getCurrentIsland().id !== 'lava') return false;
    return Math.abs(player.x - WORLD.altarX) <= WORLD.interactRadius + 24;
  }

  function isOnPier() {
    return player.x >= WORLD.pierStartX + 16;
  }

  function walkTo(targetX, openModalOnArrival = null) {
    if (fishing.phase !== 'idle') return;
    player.walkTargetX = clamp(targetX, WORLD.minX, WORLD.maxX);
    player.arrivalModal = openModalOnArrival;
  }

  function spawnRipple(worldX, y, maxR = 26) {
    ripples.push({ x: worldX, y, r: 4, maxR, alpha: 0.9 });
  }

  function spawnSplash(worldX, y, count = 10, color = '#e0f2fe') {
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * (0.15 + Math.random() * 0.7);
      const spd = 40 + Math.random() * 75;
      particles.push({
        x: worldX,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 18,
        size: 3 + Math.floor(Math.random() * 3),
        color,
        life: 0.5 + Math.random() * 0.35,
        maxLife: 0.85,
        gravity: 210,
      });
    }
  }

  function getBobberPalette(bobberId) {
    if (bobberId === 'duck') return ['#facc15', '#fef08a', '#ffffff', '#fb923c'];
    if (bobberId === 'sakura') return ['#f472b6', '#f9a8d4', '#fbcfe8', '#ffffff'];
    if (bobberId === 'star') return ['#38bdf8', '#fde047', '#ffffff', '#7dd3fc'];
    if (bobberId === 'crystal') return ['#22d3ee', '#c084fc', '#ffffff', '#38bdf8'];
    if (bobberId === 'rainbow') return ['#f43f5e', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#c084fc'];
    return ['#e0f2fe', '#bae6fd', '#ffffff'];
  }

  function getBobberGlowColors(bobberId, alphaScale = 1) {
    const a1 = clamp(0.46 * alphaScale, 0.06, 0.72).toFixed(2);
    const a2 = clamp(0.16 * alphaScale, 0.03, 0.34).toFixed(2);
    if (bobberId === 'duck') return [`rgba(250, 204, 21, ${a1})`, `rgba(251, 146, 60, ${a2})`];
    if (bobberId === 'sakura') return [`rgba(244, 114, 182, ${a1})`, `rgba(251, 207, 232, ${a2})`];
    if (bobberId === 'star') return [`rgba(56, 189, 248, ${a1})`, `rgba(253, 224, 71, ${a2})`];
    if (bobberId === 'crystal') return [`rgba(34, 211, 238, ${a1})`, `rgba(192, 132, 252, ${a2})`];
    if (bobberId === 'rainbow') {
      const cycle = [
        ['244, 63, 94', '250, 204, 21'],
        ['251, 146, 60', '74, 222, 128'],
        ['56, 189, 248', '192, 132, 252'],
        ['192, 132, 252', '244, 114, 182'],
      ];
      const pair = cycle[Math.floor(time * 4) % cycle.length];
      return [`rgba(${pair[0]}, ${a1})`, `rgba(${pair[1]}, ${a2})`];
    }
    return [`rgba(186, 230, 253, ${a1})`, `rgba(56, 189, 248, ${a2})`];
  }

  function spawnBobberCastTrail(worldX, y, bobberId) {
    const pal = getBobberPalette(bobberId);
    const count = bobberId === 'rainbow' ? 3 : bobberId === 'classic' ? 1 : 2;
    const isPetal = bobberId === 'sakura';
    for (let i = 0; i < count; i++) {
      particles.push({
        x: worldX + (Math.random() * 8 - 4),
        y: y + (Math.random() * 8 - 4),
        vx: (Math.random() * 2 - 1) * (isPetal ? 28 : 18),
        vy: isPetal ? (-8 - Math.random() * 14) : (-10 - Math.random() * 22),
        size: bobberId === 'rainbow' || bobberId === 'star' ? (3 + Math.floor(Math.random() * 3)) : (3 + Math.floor(Math.random() * 2)),
        color: pal[Math.floor(Math.random() * pal.length)],
        life: isPetal ? 0.65 : 0.42,
        maxLife: isPetal ? 0.65 : 0.42,
        gravity: isPetal ? 38 : 95,
      });
    }
  }

  function spawnBobberSplash(worldX, y, bobberId) {
    const pal = getBobberPalette(bobberId);
    const isPetal = bobberId === 'sakura';
    const count = bobberId === 'rainbow' || bobberId === 'crystal' ? 22 : bobberId === 'star' ? 18 : bobberId === 'sakura' ? 16 : bobberId === 'duck' ? 14 : 10;
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * (0.10 + Math.random() * 0.80);
      const spd = (bobberId === 'rainbow' || bobberId === 'star' ? 52 : 40) + Math.random() * 82;
      particles.push({
        x: worldX,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (isPetal ? 26 : 18),
        size: 3 + Math.floor(Math.random() * 3),
        color: pal[i % pal.length],
        life: isPetal ? (0.75 + Math.random() * 0.45) : (0.50 + Math.random() * 0.38),
        maxLife: isPetal ? 1.2 : 0.88,
        gravity: isPetal ? 55 : 200,
      });
    }
  }

  function spawnBobberAmbient(worldX, y, bobberId) {
    if (!bobberId || bobberId === 'classic') return;
    const pal = getBobberPalette(bobberId);
    const isPetal = bobberId === 'sakura';
    particles.push({
      x: worldX + (Math.random() * 16 - 8),
      y: y - 4 + (Math.random() * 6 - 3),
      vx: (Math.random() * 2 - 1) * (isPetal ? 18 : 10),
      vy: -14 - Math.random() * 18,
      size: 3 + (Math.random() < 0.35 ? 1 : 0),
      color: pal[Math.floor(Math.random() * pal.length)],
      life: 0.55 + Math.random() * 0.3,
      maxLife: 0.85,
      gravity: isPetal ? 20 : 12,
    });
  }

  function spawnDust(worldX, y, dir) {
    particles.push({
      x: worldX,
      y,
      vx: -dir * (14 + Math.random() * 18),
      vy: -14 - Math.random() * 14,
      size: 3,
      color: player.x < WORLD.islandEndX ? '#fde68a' : '#d6d3d1',
      life: 0.32,
      maxLife: 0.32,
      gravity: 40,
    });
  }

  function spawnCelebration(worldX, y, rarityColor) {
    const colors = [rarityColor, '#fef08a', '#ffffff', '#38bdf8'];
    for (let i = 0; i < 28; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 135;
      particles.push({
        x: worldX,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        size: 4 + Math.floor(Math.random() * 3),
        color: colors[i % colors.length],
        life: 0.8 + Math.random() * 0.5,
        maxLife: 1.3,
        gravity: 160,
      });
    }
  }

  function spawnRodSplashVFX(worldX, waterY, rodSkinId, rodId = null) {
    let type = null;
    if (rodSkinId && rodSkinId !== 'none') {
      const fxMap = { thunder: 'lightning', arcane: 'magic', beam: 'beam', dragon: 'dragon' };
      type = fxMap[rodSkinId] || null;
    } else if (rodId === 'lava_magma') {
      type = 'lava_magma';
    } else if (rodId === 'crystal_cosmic') {
      type = 'cosmic_crystal';
    }
    if (!type) return;

    const maxLife = type === 'lightning'
      ? 0.95
      : type === 'magic'
        ? 1.55
        : type === 'beam'
          ? 1.35
          : type === 'cosmic_crystal' || type === 'lava_magma'
            ? 2.35
            : 1.90;
    // Pre-generate jagged lightning segments & branches for thunder strike
    let bolt = null;
    let branches = null;
    if (type === 'lightning') {
      bolt = [];
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const frac = i / steps;
        const jitter = (i === 0 || i === steps) ? 0 : (Math.random() * 44 - 22);
        bolt.push({ dx: jitter, frac });
      }
      branches = [
        { startIdx: 3, dx1: -28 - Math.random() * 24, dy1: 42, dx2: -52 - Math.random() * 24, dy2: 96 },
        { startIdx: 6, dx1: 24 + Math.random() * 22, dy1: 38, dx2: 46 + Math.random() * 22, dy2: 84 },
      ];
    }

    splashEffects.push({
      type,
      worldX,
      waterY,
      life: maxLife,
      maxLife,
      bolt,
      branches,
    });

    if (type === 'lava_magma') {
      screenShake = Math.max(screenShake, 11.5);
    } else if (type === 'cosmic_crystal') {
      screenShake = Math.max(screenShake, 11.0);
    } else if (type === 'dragon') {
      screenShake = Math.max(screenShake, 7.5);
    } else if (type === 'beam') {
      screenShake = Math.max(screenShake, 5.5);
    } else if (type === 'lightning') {
      screenShake = Math.max(screenShake, 4.5);
    } else if (type === 'magic') {
      screenShake = Math.max(screenShake, 3.5);
    }
    platform.sfx.playRodSplashFX?.(type);

    if (type === 'cosmic_crystal') {
      // Massive spherical storm of 4-point cosmic stars & shimmering nebula stardust!
      const starPal = ['#ffffff', '#22d3ee', '#c084fc', '#fde047', '#e879f9', '#7dd3fc', '#a855f7'];
      for (let i = 0; i < 92; i++) {
        const isStar = i < 42;
        const ang = Math.random() * Math.PI * 2;
        const spd = isStar ? (65 + Math.random() * 195) : (28 + Math.random() * 145);
        particles.push({
          x: worldX + (Math.random() * 24 - 12),
          y: waterY + (Math.random() * 16 - 8),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.88 - (isStar ? 24 : 14),
          size: isStar ? (4 + Math.floor(Math.random() * 5)) : (2 + Math.floor(Math.random() * 3)),
          shape: isStar ? 'star' : 'square',
          color: starPal[i % starPal.length],
          life: (isStar ? 1.15 : 1.35) + Math.random() * 0.75,
          maxLife: 2.1,
          gravity: isStar ? 16 : -22,
        });
      }
      // Bonus arcane sparkles erupting right out of the Left & Right tilted magic circles!
      for (const side of [-1, 1]) {
        for (let j = 0; j < 10; j++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 25 + Math.random() * 68;
          particles.push({
            x: worldX + side * 116 + (Math.random() * 16 - 8),
            y: waterY - 102 + (Math.random() * 16 - 8),
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: j < 5 ? 4 : 3,
            shape: j < 5 ? 'star' : 'square',
            color: starPal[(j + (side > 0 ? 2 : 0)) % starPal.length],
            life: 0.75 + Math.random() * 0.55,
            maxLife: 1.3,
            gravity: -10,
          });
        }
      }
      spawnRipple(worldX, waterY, 96);
      spawnRipple(worldX, waterY, 64);
      spawnRipple(worldX, waterY, 132);
      return;
    }

    if (type === 'lava_magma') {
      // Tier-7 Joran Magma Purba: Volcanic magma eruption & blazing ember/star shower!
      const magmaPal = ['#ffffff', '#fef08a', '#facc15', '#fb923c', '#ef4444', '#dc2626'];
      for (let i = 0; i < 88; i++) {
        const isStar = i < 30;
        const ang = -Math.PI * (0.04 + Math.random() * 0.92);
        const spd = (isStar ? 75 : 55) + Math.random() * 195;
        particles.push({
          x: worldX + (Math.random() * 26 - 13),
          y: waterY + (Math.random() * 12 - 6),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          size: isStar ? (4 + Math.floor(Math.random() * 4)) : (3 + Math.floor(Math.random() * 4)),
          shape: isStar ? 'star' : 'square',
          color: magmaPal[i % magmaPal.length],
          life: 1.05 + Math.random() * 0.85,
          maxLife: 1.95,
          gravity: isStar ? 55 : 155,
        });
      }
      spawnRipple(worldX, waterY, 102);
      spawnRipple(worldX, waterY, 68);
      spawnRipple(worldX, waterY, 138);
      return;
    }

    const pal = type === 'lightning'
      ? ['#ffffff', '#38bdf8', '#fde047', '#7dd3fc']
      : type === 'magic'
        ? ['#fbcfe8', '#f472b6', '#fde047', '#ffffff']
        : type === 'beam'
          ? ['#ffffff', '#fde047', '#38bdf8', '#c084fc']
          : ['#ffffff', '#fef08a', '#facc15', '#fb923c', '#ef4444'];
    const count = type === 'dragon' ? 48 : type === 'beam' ? 38 : type === 'magic' ? 34 : 26;
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * (0.06 + Math.random() * 0.88);
      const spd = (type === 'dragon' ? 88 : type === 'beam' ? 70 : 58) + Math.random() * (type === 'dragon' ? 155 : 125);
      particles.push({
        x: worldX + (Math.random() * 22 - 11),
        y: waterY,
        vx: Math.cos(ang) * spd * (type === 'beam' ? 0.45 : 1),
        vy: Math.sin(ang) * spd - (type === 'beam' || type === 'dragon' ? 95 : 35),
        size: (type === 'dragon' ? 4 : 3) + Math.floor(Math.random() * 4),
        color: pal[i % pal.length],
        life: (type === 'dragon' ? 0.85 : 0.65) + Math.random() * 0.60,
        maxLife: 1.45,
        gravity: type === 'magic' || type === 'beam' ? 55 : type === 'dragon' ? 115 : 165,
      });
    }
    spawnRipple(worldX, waterY, type === 'dragon' ? 74 : 54);
    spawnRipple(worldX, waterY, type === 'dragon' ? 48 : 34);
    if (type === 'dragon') spawnRipple(worldX, waterY, 96);
  }

  // Pelampung Kristal Skill: Diagonal Crystal Lightning Strike (left or right angle) into the bobber!
  function spawnCrystalDiagonalZap(worldX, waterY) {
    const side = Math.random() < 0.5 ? -1 : 1;
    const startWorldX = worldX + side * (115 + Math.random() * 48);
    const startY = waterY - (175 + Math.random() * 48);
    const bolt = [];
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const jitter = (i === 0 || i === steps) ? 0 : (Math.random() * 26 - 13);
      bolt.push({
        wx: lerp(startWorldX, worldX, frac) + jitter,
        wy: lerp(startY, waterY, frac) + jitter * 0.4,
      });
    }
    const mid = bolt[4];
    const branches = [
      {
        x0: mid.wx,
        y0: mid.wy,
        x1: mid.wx - side * 24,
        y1: mid.wy + 26,
        x2: mid.wx - side * 42,
        y2: mid.wy + 52,
      },
    ];
    splashEffects.push({
      type: 'crystal_zap',
      worldX,
      waterY,
      life: 0.56,
      maxLife: 0.56,
      bolt,
      branches,
    });

    const pal = ['#ffffff', '#22d3ee', '#c084fc', '#38bdf8'];
    for (let i = 0; i < 18; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 48 + Math.random() * 96;
      particles.push({
        x: worldX + (Math.random() * 12 - 6),
        y: waterY + (Math.random() * 8 - 4),
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 24,
        size: i < 8 ? 4 : 3,
        shape: i < 8 ? 'star' : 'square',
        color: pal[i % pal.length],
        life: 0.42 + Math.random() * 0.28,
        maxLife: 0.70,
        gravity: 90,
      });
    }
    spawnRipple(worldX, waterY, 54);
    spawnRipple(worldX, waterY, 34);
    screenShake = Math.max(screenShake, 3.8);
    platform.sfx.playCrystalZap?.();
    platform.vibrate('light');
  }

  // Dramatic Mythic & Secret Boss Fish Burst (on hook, mid-reel surges, and grand catch finisher!)
  function spawnBossFishBurst(worldX, waterY, rarityId, isFinisher = false) {
    const isSecret = rarityId === 'secret';
    const maxLife = isFinisher ? 1.85 : 1.15;

    // Secret fish trigger cosmic teal-gold anomaly lightning bolts from the sky!
    let bolt = null;
    let branches = null;
    if (isSecret) {
      bolt = [];
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const frac = i / steps;
        const jitter = (i === 0 || i === steps) ? 0 : (Math.random() * 52 - 26);
        bolt.push({ dx: jitter, frac });
      }
      branches = [
        { startIdx: 3, dx1: -34 - Math.random() * 24, dy1: 44, dx2: -62 - Math.random() * 26, dy2: 96 },
        { startIdx: 6, dx1: 30 + Math.random() * 24, dy1: 40, dx2: 58 + Math.random() * 26, dy2: 90 },
      ];
    }

    splashEffects.push({
      type: isSecret ? 'boss_secret' : 'boss_mythic',
      worldX,
      waterY,
      life: maxLife,
      maxLife,
      isFinisher,
      bolt,
      branches,
    });

    screenShake = Math.max(screenShake, isFinisher ? (isSecret ? 13 : 9.5) : (isSecret ? 10 : 7));

    const pal = isSecret
      ? ['#ffffff', '#2dd4bf', '#22d3ee', '#fde047', '#c084fc']
      : ['#ffffff', '#fb7185', '#f43f5e', '#fde047', '#f472b6'];
    const count = isFinisher ? (isSecret ? 54 : 44) : (isSecret ? 36 : 28);
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * (0.04 + Math.random() * 0.92);
      const spd = (isFinisher ? 95 : 70) + Math.random() * 150;
      particles.push({
        x: worldX + (Math.random() * 24 - 12),
        y: waterY,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (isFinisher ? 95 : 55),
        size: 3 + Math.floor(Math.random() * 4),
        color: pal[i % pal.length],
        life: 0.75 + Math.random() * 0.65,
        maxLife: 1.4,
        gravity: 120,
      });
    }
    spawnRipple(worldX, waterY, isFinisher ? 96 : 64);
    spawnRipple(worldX, waterY, isFinisher ? 62 : 42);
  }

  function addFloatText(screenX, screenY, text, color = '#fef08a') {
    floatTexts.push({ x: screenX, y: screenY, text, color, life: 1.45, maxLife: 1.45 });
  }

  function startCast() {
    if (activeModal || fishing.phase !== 'idle' || fishing.catchCooldown > 0) return;
    if (!isOnPier()) {
      walkTo(WORLD.defaultPlayerX);
      return;
    }
    if (store.clearHeldFish()) {
      net.notifyHeldFishChanged();
    }
    if (chatPanelOpen) {
      chatPanelOpen = false;
      net.setChatOpen(false);
    }
    const { height } = platform.getSize();
    const { pierY } = getLayoutMetrics(height);
    const rod = store.getEquippedRod();

    player.walkTargetX = null;
    player.arrivalModal = null;
    player.isWalking = false;
    player.happyTimer = 0;

    fishing.phase = 'casting';
    fishing.castProgress = 0;
    fishing.bobberStartX = player.x + player.facing * 32;
    fishing.bobberStartY = pierY - 36;
    const eff = store.getEffectiveRodStats();
    fishing.targetX = clamp(player.x + (Math.random() * 76 - 38), WORLD.pierStartX + 42, WORLD.pierEndX - 18);
    fishing.targetY = clamp(pierY + 95 + Math.random() * 58, pierY + 75, height - 185);
    fishing.bobberX = fishing.bobberStartX;
    fishing.bobberY = fishing.bobberStartY;
    fishing.waitDuration = (1.2 + Math.random() * 1.7) / eff.biteSpeed;
    fishing.timer = 0;
    fishing.hooked = null;
    fishing.splashGlow = 0;

    net.notifyFishingPhaseChanged();
    platform.sfx.playCast();
    platform.vibrate('light');
  }

  function cancelFishing() {
    fishing.phase = 'idle';
    fishing.hooked = null;
    fishing.splashGlow = 0;
    net.notifyFishingPhaseChanged();
    platform.sfx.playClick();
  }

  function triggerHook() {
    if (fishing.phase !== 'bite') return;
    const eff = store.getEffectiveRodStats();
    const party = net.getRoomParty();
    const caught = store.rollFish({ luckPartyActive: party.active });
    const rarity = RARITIES[caught.species.rarity];

    fishing.hooked = caught;
    fishing.phase = 'reeling';
    const curIsl = store.getCurrentIsland().id;
    const isGoaHard = curIsl === 'goa' && eff.pullTier < 6;
    const isLavaHard = curIsl === 'lava' && eff.pullTier < 7;
    const isHardZone = isGoaHard || isLavaHard;
    fishing.zoneSize = clamp(eff.zoneSize - caught.species.difficulty * 0.06 - (isLavaHard ? 0.04 : isGoaHard ? 0.03 : 0), 0.19, 0.50);
    fishing.zonePos = 0.5;
    fishing.zoneVel = 0;
    fishing.fishPos = 0.5;
    fishing.fishVel = 0;
    fishing.fishTarget = 0.34 + Math.random() * 0.32;
    fishing.fishRetargetTimer = isLavaHard ? 0.72 : isGoaHard ? 0.82 : 1.25;
    fishing.progress = clamp(0.38 - (rarity.order - 1) * 0.035, 0.20, 0.38);
    fishing.splashGlow = 1.0;
    fishing.lineSnapChecked50 = false;
    fishing.lineSnapChecked80 = false;
    fishing.lineSnapWarning = Boolean(isHardZone && rarity.order >= 7);
    fishing.lineSnapIsBurn = Boolean(isLavaHard && rarity.order >= 7);
    fishing.crystalZapTimer = 1.1;
    fishing.crystalStunTimer = 0;

    net.notifyFishingPhaseChanged();
    spawnSplash(fishing.bobberX, fishing.bobberY, 14, rarity.color);
    spawnRipple(fishing.bobberX, fishing.bobberY, 38);
    if (rarity.order >= 6) {
      fishing.bossBurstTimer = rarity.order >= 7 ? 0.85 : 1.05;
      spawnBossFishBurst(fishing.bobberX, fishing.bobberY, rarity.id, false);
      platform.sfx.playBossHook?.(rarity.order >= 7);
    } else if (rarity.order === 5) {
      screenShake = Math.max(screenShake, 4.5);
      platform.sfx.playClick();
    } else {
      platform.sfx.playClick();
    }
    platform.vibrate(rarity.order >= 4 ? 'heavy' : 'medium');
  }

  function completeCatch() {
    const caught = fishing.hooked;
    const { width, height } = platform.getSize();
    const { pierY } = getLayoutMetrics(height);
    const launchWorldX = fishing.bobberX || (player.x + player.facing * 32);
    const launchY = fishing.bobberY || (pierY + 108);
    const result = store.recordCatch(caught);
    fishing.lastCatchResult = { caught, ...result };
    fishing.phase = 'idle';
    fishing.hooked = null;
    fishing.splashGlow = 0;
    fishing.catchCooldown = 2.0;
    player.happyTimer = 2.2;

    // Launch spinning fish/material upward into the frameless upper-screen showcase!
    catchShowcase = {
      species: caught.species,
      kg: caught.kg,
      points: caught.points,
      isNew: result.isNew,
      isRecordKg: result.isRecordKg,
      isMaterial: Boolean(result.isMaterial),
      materialKey: result.materialKey || null,
      materialTotal: result.materialTotal || 0,
      startWorldX: launchWorldX,
      startY: launchY,
      elapsed: 0,
      flyDur: 0.78,
      totalDur: 3.55,
    };

    const rarity = RARITIES[caught.species.rarity];
    net.sendCatch(caught);
    spawnSplash(launchWorldX, launchY, 18, rarity.color);
    spawnRipple(launchWorldX, launchY, 44);
    if (rarity.order >= 6) {
      spawnBossFishBurst(launchWorldX, launchY, rarity.id, true);
    } else if (rarity.order === 5) {
      screenShake = Math.max(screenShake, 5.5);
    }
    spawnCelebration(player.x, height * 0.44, rarity.color);
    if (result.isMaterial) {
      addFloatText(
        width * 0.5,
        height * 0.40,
        `+1 ${caught.species.name.toUpperCase()} (Total: ${result.materialTotal}) • INVENTORY!`,
        result.materialKey === 'magmaCores' ? '#fb923c' : result.materialKey === 'blueRunes' ? '#38bdf8' : '#fde047'
      );
    } else {
      addFloatText(width * 0.5, height * 0.40, `+${caught.points} POIN • MASUK TAS!`, '#fef08a');
    }
    if (rarity.order >= 6) {
      platform.sfx.playBossFinisher?.(rarity.order >= 7);
    } else {
      platform.sfx.playCatch(rarity.order >= 3);
    }
    platform.vibrate('heavy');
  }

  function failCatch(reasonText = 'Ikan lepas!', isLineSnap = false) {
    const { width, height } = platform.getSize();
    const sx = clamp((fishing.bobberX || player.x) - camX, 60, width - 60);
    addFloatText(isLineSnap ? width * 0.5 : sx, (fishing.bobberY || height * 0.68) - 22, reasonText, isLineSnap ? '#f87171' : '#fb7185');
    spawnSplash(fishing.bobberX || player.x, fishing.bobberY || height * 0.68, isLineSnap ? 18 : 8, isLineSnap ? '#f87171' : '#94a3b8');
    if (isLineSnap) {
      screenShake = Math.max(screenShake, 11);
      platform.sfx.playLineSnap?.();
      platform.vibrate('heavy');
    } else {
      platform.sfx.playFail();
      platform.vibrate('light');
    }
    fishing.phase = 'idle';
    fishing.hooked = null;
    fishing.splashGlow = 0;
    fishing.lineSnapWarning = false;
    net.notifyFishingPhaseChanged();
  }

  function update(dt) {
    time += dt;
    const { width, height } = platform.getSize();
    const { pierY } = getLayoutMetrics(height);

    if (player.happyTimer > 0 && activeModal !== 'catch') {
      player.happyTimer = Math.max(0, player.happyTimer - dt);
    }

    // 1. Player Walking
    if (!activeModal && fishing.phase === 'idle') {
      let manualDir = holdMoveDir;
      if (platform.isKeyDown('ArrowLeft') || platform.isKeyDown('KeyA')) manualDir = -1;
      if (platform.isKeyDown('ArrowRight') || platform.isKeyDown('KeyD')) manualDir = 1;

      if (manualDir !== 0) {
        player.walkTargetX = null;
        player.arrivalModal = null;
        player.happyTimer = 0;
        player.facing = manualDir;
        player.x = clamp(player.x + manualDir * player.speed * dt, WORLD.minX, WORLD.maxX);
        player.isWalking = true;
      } else if (player.walkTargetX !== null) {
        player.happyTimer = 0;
        const diff = player.walkTargetX - player.x;
        if (Math.abs(diff) <= 4) {
          player.x = player.walkTargetX;
          player.walkTargetX = null;
          player.isWalking = false;
          if (player.arrivalModal) {
            activeModal = player.arrivalModal;
            modalScroll = 0;
            player.arrivalModal = null;
            platform.sfx.playClick();
          }
        } else {
          const dir = Math.sign(diff);
          player.facing = dir;
          player.x = clamp(player.x + dir * Math.min(Math.abs(diff), player.speed * dt), WORLD.minX, WORLD.maxX);
          player.isWalking = true;
        }
      } else {
        player.isWalking = false;
      }

      if (player.isWalking) {
        player.walkAnim += dt * 8.5;
        player.dustTimer -= dt;
        if (player.dustTimer <= 0) {
          spawnDust(player.x, pierY + 2, player.facing);
          player.dustTimer = 0.21;
        }
      } else {
        player.walkAnim = 0;
      }
    } else {
      player.isWalking = false;
    }

    // 1b. Companion Pet Smooth Follow
    const desiredPetX = clamp(player.x - player.facing * 44, WORLD.minX - 24, WORLD.maxX + 24);
    localPetX = lerp(localPetX, desiredPetX, Math.min(1, dt * 5.2));

    // 2. Smooth Horizontal Camera
    const maxCamX = Math.max(0, WORLD.width - width);
    const desiredCamX = clamp(player.x - width * 0.5, 0, maxCamX);
    if (!camInitialized) {
      camX = desiredCamX;
      camInitialized = true;
    } else {
      camX = lerp(camX, desiredCamX, Math.min(1, dt * 7.5));
    }

    // 3. Seagulls, Sea Shadows, Bubbles
    for (const g of seagulls) {
      g.x += g.speed * dt;
      if (g.x > WORLD.width + 60) g.x = -60;
    }
    for (const s of seaShadows) {
      s.x += s.dir * s.speed * dt;
      if (s.x > WORLD.width - 20) { s.x = WORLD.width - 20; s.dir = -1; }
      if (s.x < 120) { s.x = 120; s.dir = 1; }
    }
    for (const b of seaBubbles) {
      b.yOff -= b.speed * dt;
      if (b.yOff < 0) b.yOff = 1;
    }
    if (net.getRoomParty().active) {
      for (const st of partyStars) {
        st.y += st.speed * dt;
        if (st.y > height * 0.56) {
          st.y = -8;
          st.x = Math.random() * Math.max(360, width);
        }
      }
    }

    // 4. Hangout Peers catching fish & Live Multiplayer Sync
    net.update(dt);
    const syncedBob = getSyncedBobberCoords();
    net.sendLocalState({
      x: player.x,
      facing: player.facing,
      isWalking: player.isWalking,
      fishingPhase: getSyncedFishingPhase(),
      bobberX: syncedBob.bobberX,
      bobberY: syncedBob.bobberY,
    });

    const curIslandId = store.getCurrentIsland().id;

    // 4b. Remote Players' Bobber Cast Arc, Splashdown Particles, Glow & Reeling Splash FX
    const livePeers = net.getRemotePlayers();
    for (const rp of livePeers) {
      if ((rp.islandId || 'chibi') !== curIslandId) {
        rp._prevPhase = rp.fishingPhase || 'idle';
        rp._castAnim = 1;
        rp._splashGlow = 0;
        continue;
      }
      const phase = rp.fishingPhase || 'idle';
      const prevPhase = rp._prevPhase || 'idle';
      const rpBobberId = rp.bobberId || 'classic';
      const waterX = clamp(
        rp.bobberX > 0 ? rp.bobberX : (rp.displayX + rp.facing * 26),
        WORLD.pierStartX + 34,
        WORLD.pierEndX - 14
      );
      const waterY = resolveRemoteBobberWaterY(rp.bobberY, pierY, height, rp.phaseOffset || 0);
      const onScreen = (waterX - camX > -120 && waterX - camX < width + 120);

      if (rp._splashGlow > 0) {
        rp._splashGlow = Math.max(0, rp._splashGlow - dt * 1.45);
      }

      if (phase === 'idle') {
        rp._castAnim = 1;
        rp._visBobberX = waterX;
        rp._visBobberY = waterY;
        rp._prevPhase = 'idle';
        rp._lastWaterX = 0;
        continue;
      }

      if (rp.happyTimer > 0 && phase !== 'idle') {
        rp.happyTimer = 0;
      }

      // Detect fresh cast: idle -> casting/waiting OR new bobberX target while casting/waiting
      // (If remote jumped straight into reeling/reeling_mythic/reeling_secret between polls, show boss reeling IMMEDIATELY!)
      const isRpReelingNow = isReelingPhase(phase);
      const wasRpReeling = isReelingPhase(prevPhase);
      const rpBossRarity = getBossRarityFromPhase(phase);
      const prevBossRarity = getBossRarityFromPhase(prevPhase);
      const startedFreshCast =
        (!isRpReelingNow && prevPhase === 'idle' && phase !== 'idle') ||
        (phase === 'casting' && prevPhase !== 'casting') ||
        (rp._lastWaterX > 0 && Math.abs(waterX - rp._lastWaterX) > 28 && !isRpReelingNow);

      if (startedFreshCast) {
        rp._castStartX = rp.displayX + rp.facing * 32;
        rp._castStartY = pierY - 36;
        rp._castAnim = 0;
        rp._landedSplash = false;
      } else if (rp._castAnim === undefined || (isRpReelingNow && !wasRpReeling)) {
        // Already fishing or jumped directly to reeling -> place straight into water!
        rp._castAnim = 1;
        rp._landedSplash = true;
      }
      rp._lastWaterX = waterX;

      if (rp._castAnim < 1) {
        rp._castAnim = Math.min(1, rp._castAnim + dt * 2.3);
        const t = rp._castAnim;
        const arc = Math.sin(t * Math.PI) * 72;
        rp._visBobberX = lerp(rp._castStartX ?? (rp.displayX + rp.facing * 32), waterX, t);
        rp._visBobberY = lerp(rp._castStartY ?? (pierY - 36), waterY, t) - arc;
        if (onScreen && Math.random() < dt * (rpBobberId === 'classic' ? 14 : 34)) {
          spawnBobberCastTrail(rp._visBobberX, rp._visBobberY, rpBobberId);
        }
        if (t >= 1 && !rp._landedSplash) {
          rp._landedSplash = true;
          rp._splashGlow = 1.0;
          if (onScreen) {
            spawnBobberSplash(waterX, waterY, rpBobberId);
            spawnRipple(waterX, waterY, 34);
            if ((rp.rodSkinId && rp.rodSkinId !== 'none') || rp.rodId === 'crystal_cosmic' || rp.rodId === 'lava_magma') {
              spawnRodSplashVFX(waterX, waterY, rp.rodSkinId, rp.rodId);
            }
          }
        }
      } else {
        // Safely floating / biting / reeling in the water (NEVER in the sky!)
        if (phase === 'bite' && prevPhase !== 'bite') {
          rp._splashGlow = 1.0;
          if (onScreen) {
            spawnBobberSplash(waterX, waterY, rpBobberId);
            spawnRipple(waterX, waterY, 36);
          }
        } else if (isRpReelingNow && (!wasRpReeling || (rpBossRarity && rpBossRarity !== prevBossRarity))) {
          rp._splashGlow = 1.0;
          if (onScreen) {
            spawnBobberSplash(waterX, waterY, rpBobberId);
            spawnRipple(waterX, waterY, 38);
            if (rpBossRarity) {
              const isSec = rpBossRarity === 'secret';
              rp._bossBurstTimer = isSec ? 0.90 : 1.15;
              spawnBossFishBurst(waterX, waterY, rpBossRarity, false);
              platform.sfx.playBossHook?.(isSec);
            }
          }
        }

        if (isRpReelingNow) {
          const pOff = rp.phaseOffset || 0;
          const bossShakeMult = rpBossRarity === 'secret' ? 1.55 : rpBossRarity === 'mythic' ? 1.32 : 1.0;
          rp._visBobberX = waterX + Math.sin(time * (8.5 * bossShakeMult) + pOff) * (14 * bossShakeMult);
          rp._visBobberY = waterY + Math.sin(time * (19 * bossShakeMult) + pOff) * (3.8 * bossShakeMult);
          if (onScreen) {
            if (Math.random() < dt * 7.5) {
              const pal = getBobberPalette(rpBobberId);
              spawnSplash(rp._visBobberX, rp._visBobberY, 3, pal[Math.floor(Math.random() * pal.length)]);
            }
            if (Math.random() < dt * 4.5) {
              spawnRipple(rp._visBobberX, rp._visBobberY, 30);
            }
            if (rpBobberId !== 'classic' && Math.random() < dt * 7) {
              spawnBobberAmbient(rp._visBobberX, rp._visBobberY, rpBobberId);
            }
            if (rpBobberId === 'crystal') {
              rp._crystalZapTimer = (rp._crystalZapTimer ?? 1.2) - dt;
              if (rp._crystalZapTimer <= 0) {
                rp._crystalZapTimer = 2.0;
                spawnCrystalDiagonalZap(rp._visBobberX, rp._visBobberY);
              }
            }
            // Remote player Mythic / Secret continuous energy particles & rhythmic boss explosions!
            if (rpBossRarity) {
              const isSec = rpBossRarity === 'secret';
              if (Math.random() < dt * (isSec ? 20 : 14)) {
                const bossPal = isSec
                  ? ['#2dd4bf', '#22d3ee', '#fde047', '#ffffff']
                  : ['#fb7185', '#f43f5e', '#fde047', '#ffffff'];
                particles.push({
                  x: rp._visBobberX + (Math.random() * 32 - 16),
                  y: rp._visBobberY,
                  vx: (Math.random() * 2 - 1) * 92,
                  vy: -60 - Math.random() * 110,
                  size: 3 + Math.floor(Math.random() * 4),
                  color: bossPal[Math.floor(Math.random() * bossPal.length)],
                  life: 0.58 + Math.random() * 0.38,
                  maxLife: 0.96,
                  gravity: 130,
                });
              }
              rp._bossBurstTimer = (rp._bossBurstTimer ?? (isSec ? 0.90 : 1.15)) - dt;
              if (rp._bossBurstTimer <= 0) {
                rp._bossBurstTimer = isSec ? 0.95 : 1.18;
                spawnBossFishBurst(rp._visBobberX, rp._visBobberY, rpBossRarity, false);
                platform.sfx.playBossPulse?.(isSec);
              }
            }
          }
        } else if (phase === 'bite') {
          rp._visBobberX = waterX;
          rp._visBobberY = waterY + 6 + Math.sin(time * 28 + (rp.phaseOffset || 0)) * 3;
          if (onScreen) {
            if (Math.random() < dt * 5.5) spawnRipple(waterX, waterY, 28);
            if (rpBobberId !== 'classic' && Math.random() < dt * 10) {
              spawnBobberAmbient(waterX, waterY, rpBobberId);
            }
          }
        } else {
          // 'waiting' (or lingering 'casting' packet after local arc already landed in water)
          rp._visBobberX = waterX;
          rp._visBobberY = waterY + Math.sin(time * 4.2 + (rp.phaseOffset || 0)) * 3;
          if (onScreen) {
            if (Math.random() < dt * 1.3) spawnRipple(waterX, waterY, 22);
            if (rpBobberId !== 'classic' && Math.random() < dt * (rpBobberId === 'rainbow' ? 7.0 : 4.2)) {
              spawnBobberAmbient(waterX, waterY, rpBobberId);
            }
          }
        }
      }

      rp._prevPhase = phase;

      // Trigger remote player's upward-spinning fish launch & water splash on fresh catch!
      if (rp.catchBurstPending && rp.bubbleSpecies) {
        rp.catchBurstPending = false;
        rp._catchStartX = rp._visBobberX || waterX;
        rp._catchStartY = rp._visBobberY || waterY;
        rp._catchElapsed = 0;
        rp._catchTotal = rp.bubbleDuration || 3.8;
        const caughtRar = RARITIES[rp.bubbleSpecies.rarity] || RARITIES.common;
        if (onScreen) {
          spawnSplash(rp._catchStartX, rp._catchStartY, 14, caughtRar.color);
          spawnRipple(rp._catchStartX, rp._catchStartY, 38);
          if (caughtRar.order >= 6) {
            spawnBossFishBurst(rp._catchStartX, rp._catchStartY, caughtRar.id, true);
          }
        }
      }
      if (rp.bubbleDuration > 0 && rp.bubbleSpecies) {
        rp._catchElapsed = (rp._catchElapsed || 0) + dt;
        if (onScreen && rp._catchElapsed < 0.72 && Math.random() < dt * 28) {
          const fT = clamp(rp._catchElapsed / 0.72, 0, 1);
          const ease = 1 - Math.pow(1 - fT, 3);
          const fx = lerp(rp._catchStartX ?? waterX, rp.displayX, ease);
          const fy = lerp(rp._catchStartY ?? waterY, pierY - 120, ease) - Math.sin(fT * Math.PI) * 42;
          const rar = RARITIES[rp.bubbleSpecies.rarity] || RARITIES.common;
          particles.push({
            x: fx + (Math.random() * 10 - 5),
            y: fy + (Math.random() * 10 - 5),
            vx: (Math.random() * 2 - 1) * 22,
            vy: 12 + Math.random() * 18,
            size: 3,
            color: Math.random() < 0.4 ? '#ffffff' : rar.color,
            life: 0.38,
            maxLife: 0.38,
            gravity: 45,
          });
        }
      }
    }
    for (const peer of peers) {
      if (peer.island !== curIslandId) continue;
      if (peer.bubbleDuration > 0) {
        peer.bubbleDuration -= dt;
        peer._catchElapsed = (peer._catchElapsed || 0) + dt;
        if (peer._catchElapsed < 0.72 && peer.bubbleSpecies && Math.random() < dt * 22) {
          const fT = clamp(peer._catchElapsed / 0.72, 0, 1);
          const ease = 1 - Math.pow(1 - fT, 3);
          const fx = lerp(peer.worldX + 26, peer.worldX, ease);
          const fy = lerp(pierY + 102, pierY - 118, ease) - Math.sin(fT * Math.PI) * 38;
          const rar = RARITIES[peer.bubbleSpecies.rarity] || RARITIES.common;
          particles.push({
            x: fx + (Math.random() * 8 - 4),
            y: fy + (Math.random() * 8 - 4),
            vx: (Math.random() * 2 - 1) * 18,
            vy: 10 + Math.random() * 16,
            size: 3,
            color: Math.random() < 0.4 ? '#ffffff' : rar.color,
            life: 0.35,
            maxLife: 0.35,
            gravity: 45,
          });
        }
      } else {
        peer.bubbleTimer -= dt;
        if (peer.bubbleTimer <= 0) {
          const pool = FISH_SPECIES.filter((f) => curIslandId === 'sakura'
            ? f.island === 'sakura'
            : (!f.island || f.island === 'all' || f.island === curIslandId));
          const sp = pool[Math.floor(Math.random() * pool.length)] || FISH_SPECIES[0];
          peer.bubbleSpecies = sp;
          peer.bubbleKg = Number((sp.minKg + (sp.maxKg - sp.minKg) * Math.random() * 0.75).toFixed(2));
          peer.bubbleDuration = 3.5;
          peer._catchElapsed = 0;
          peer._catchTotal = 3.5;
          peer.bubbleTimer = 5.5 + Math.random() * 7.0;
          const rar = RARITIES[sp.rarity] || RARITIES.common;
          spawnSplash(peer.worldX + 26, pierY + 102, 10, rar.color);
          spawnRipple(peer.worldX + 26, pierY + 102, 28);
        }
      }
    }

    // 5. Fishing State Machine
    if (fishing.catchCooldown > 0) {
      fishing.catchCooldown = Math.max(0, fishing.catchCooldown - dt);
    }
    if (fishing.splashGlow > 0) {
      fishing.splashGlow = Math.max(0, fishing.splashGlow - dt * 1.45);
    }
    const equippedBobberId = store.state.equippedBobberId || 'classic';
    if (fishing.phase === 'casting') {
      fishing.castProgress += dt * 2.3;
      const t = clamp(fishing.castProgress, 0, 1);
      fishing.bobberX = lerp(fishing.bobberStartX, fishing.targetX, t);
      const arc = Math.sin(t * Math.PI) * 72;
      fishing.bobberY = lerp(fishing.bobberStartY, fishing.targetY, t) - arc;
      // Custom skin particle trail while the bobber arcs through the air!
      if (Math.random() < dt * (equippedBobberId === 'classic' ? 14 : 34)) {
        spawnBobberCastTrail(fishing.bobberX, fishing.bobberY, equippedBobberId);
      }
      if (t >= 1) {
        fishing.phase = 'waiting';
        fishing.timer = 0;
        fishing.splashGlow = 1.0;
        spawnBobberSplash(fishing.targetX, fishing.targetY, equippedBobberId);
        spawnRipple(fishing.targetX, fishing.targetY, 34);
        const myRodSkin = store.state.equippedRodSkinId || 'none';
        const myRodId = store.state.equippedRodId || 'bamboo';
        if (myRodSkin !== 'none' || myRodId === 'crystal_cosmic' || myRodId === 'lava_magma') {
          spawnRodSplashVFX(fishing.targetX, fishing.targetY, myRodSkin, myRodId);
          platform.vibrate('medium');
        }
      }
    } else if (fishing.phase === 'waiting') {
      fishing.timer += dt;
      if (Math.random() < dt * 1.4) {
        spawnRipple(fishing.targetX, fishing.targetY, 22);
      }
      if (equippedBobberId !== 'classic' && Math.random() < dt * (equippedBobberId === 'rainbow' ? 7.5 : 4.5)) {
        spawnBobberAmbient(fishing.targetX, fishing.targetY, equippedBobberId);
      }
      if (fishing.timer >= fishing.waitDuration) {
        fishing.phase = 'bite';
        fishing.timer = 0;
        fishing.splashGlow = 1.0;
        net.notifyFishingPhaseChanged();
        spawnBobberSplash(fishing.targetX, fishing.targetY, equippedBobberId);
        spawnRipple(fishing.targetX, fishing.targetY, 36);
        platform.sfx.playBite();
        platform.vibrate('medium');
      }
    } else if (fishing.phase === 'bite') {
      fishing.timer += dt;
      if (Math.random() < dt * 6) {
        spawnRipple(fishing.targetX, fishing.targetY, 28);
      }
      if (equippedBobberId !== 'classic' && Math.random() < dt * 12) {
        spawnBobberAmbient(fishing.targetX, fishing.targetY, equippedBobberId);
      }
      if (fishing.timer >= fishing.biteWindow) {
        failCatch('Terlambat tarik!');
      }
    } else if (fishing.phase === 'reeling' && fishing.hooked) {
      const eff = store.getEffectiveRodStats();
      const diff = fishing.hooked.species.difficulty;
      const rarity = RARITIES[fishing.hooked.species.rarity];
      const curIsl = store.getCurrentIsland().id;
      const isGoaHard = curIsl === 'goa' && eff.pullTier < 6;
      const isLavaHard = curIsl === 'lava' && eff.pullTier < 7;
      const isHardZone = isGoaHard || isLavaHard;

      const holdActive = isHolding || platform.isKeyDown('Space');
      const heavyDrag = (1 - rarity.weightPull * 0.45) * (isLavaHard ? 0.84 : isGoaHard ? 0.88 : 1.0);
      const accel = holdActive ? (1.42 * heavyDrag) : (-1.26 - rarity.weightPull * 0.25);
      const maxZoneVel = 0.72 * (1 - rarity.weightPull * 0.22);

      fishing.zoneVel = clamp(fishing.zoneVel + accel * dt, -maxZoneVel, maxZoneVel);
      if ((holdActive && fishing.zoneVel < 0) || (!holdActive && fishing.zoneVel > 0)) {
        fishing.zoneVel *= Math.max(0, 1 - dt * 5.0);
      }
      fishing.zonePos += fishing.zoneVel * dt;

      const halfZone = fishing.zoneSize * 0.5;
      if (fishing.zonePos < halfZone) {
        fishing.zonePos = halfZone;
        fishing.zoneVel = 0;
      } else if (fishing.zonePos > 1 - halfZone) {
        fishing.zonePos = 1 - halfZone;
        fishing.zoneVel = 0;
      }

      // Pelampung Kristal Active Skill: Diagonal Lightning Strike every 2.0s -> stuns & slows fish for 1.0s!
      if (equippedBobberId === 'crystal') {
        fishing.crystalZapTimer -= dt;
        if (fishing.crystalZapTimer <= 0) {
          fishing.crystalZapTimer = 2.0;
          fishing.crystalStunTimer = 1.0;
          spawnCrystalDiagonalZap(fishing.bobberX, fishing.bobberY);
        }
      }
      if (fishing.crystalStunTimer > 0) {
        fishing.crystalStunTimer = Math.max(0, fishing.crystalStunTimer - dt);
      }
      const isStunned = fishing.crystalStunTimer > 0;

      if (!isStunned) {
        fishing.fishRetargetTimer -= dt;
      }
      if (fishing.fishRetargetTimer <= 0) {
        const span = (0.22 + diff * 0.34) * (isLavaHard ? 1.30 : isGoaHard ? 1.24 : 1.0);
        const step = (Math.random() * 2 - 1) * span;
        fishing.fishTarget = clamp(fishing.fishPos + step, 0.09, 0.91);
        if (Math.abs(fishing.fishTarget - fishing.fishPos) < (isHardZone ? 0.16 : 0.10)) {
          fishing.fishTarget = fishing.fishPos > 0.5 ? 0.20 : 0.80;
        }
        const baseRetarget = clamp(1.55 - diff * 0.60 + Math.random() * 0.55, 0.80, 2.0);
        fishing.fishRetargetTimer = isLavaHard
          ? clamp(baseRetarget * 0.56, 0.42, 1.15)
          : isGoaHard
            ? clamp(baseRetarget * 0.62, 0.45, 1.25)
            : baseRetarget;
      }

      const stunSlowMult = isStunned ? 0.24 : 1.0;
      const maxFishSpeed = (0.15 + diff * 0.27) * (isLavaHard ? 1.44 : isGoaHard ? 1.36 : 1.0) * stunSlowMult;
      const desiredVel = clamp((fishing.fishTarget - fishing.fishPos) * (isHardZone ? 2.65 : 2.0), -maxFishSpeed, maxFishSpeed);
      fishing.fishVel = lerp(fishing.fishVel, desiredVel, Math.min(1, dt * (isStunned ? 7.5 : isHardZone ? 5.0 : 3.6)));
      fishing.fishPos = clamp(fishing.fishPos + fishing.fishVel * dt, 0.08, 0.92);

      const inZone = Math.abs(fishing.fishPos - fishing.zonePos) <= halfZone + 0.03;
      const fillRate = (eff.catchPower + 0.04) * rarity.fillMult * (isLavaHard ? 0.62 : isGoaHard ? 0.68 : 1.0);
      const drainRate = (0.075 + diff * 0.05) * rarity.drainMult * (isLavaHard ? 1.24 : isGoaHard ? 1.18 : 1.0);

      if (inZone) {
        fishing.progress += fillRate * dt;
      } else {
        fishing.progress -= drainRate * dt;
      }

      // Goa Kristal (<T6) & Goa Lava (<T7) Secret Line-Snap / Magma-Burn Hazard!
      if (isHardZone && rarity.order >= 7) {
        if (!fishing.lineSnapChecked50 && fishing.progress >= 0.52) {
          fishing.lineSnapChecked50 = true;
          if (Math.random() < (isLavaHard ? 0.30 : 0.28)) {
            failCatch(isLavaHard ? '🔥 TALI TERBAKAR PUTUS! BUTUH TIER 7!' : '⚡ TALI PUTUS! BUTUH JORAN TIER 6!', true);
            return;
          }
        }
        if (!fishing.lineSnapChecked80 && fishing.progress >= 0.80) {
          fishing.lineSnapChecked80 = true;
          if (Math.random() < (isLavaHard ? 0.32 : 0.30)) {
            failCatch(isLavaHard ? '🔥 TALI MELELEH! BUKA MONOLITH TIER 7!' : '⚡ TALI PUTUS! CRAFT KRISTAL KOSMIK!', true);
            return;
          }
        }
      }

      const struggleAmp = 2.5 + rarity.order * 1.1;
      fishing.bobberX = fishing.targetX + (fishing.fishPos - 0.5) * 40;
      fishing.bobberY = fishing.targetY + Math.sin(time * (15 + rarity.order * 2)) * struggleAmp;
      if (Math.random() < dt * (4 + rarity.order * 1.5)) {
        spawnSplash(fishing.bobberX, fishing.bobberY, 2, rarity.order >= 4 ? rarity.color : '#e0f2fe');
      }

      // Dramatic continuous tremor & guaranteed rhythmic explosions when fighting MYTHIC (6) or SECRET (7) fish!
      if (rarity.order >= 6) {
        const isSecret = rarity.order >= 7;
        const tensionTremor = (isSecret ? 4.8 : 3.2) + fishing.progress * (isSecret ? 4.6 : 3.2);
        screenShake = Math.max(screenShake, tensionTremor);
        if (Math.random() < dt * (isSecret ? 22 : 16)) {
          const bossPal = isSecret
            ? ['#2dd4bf', '#22d3ee', '#fde047', '#ffffff']
            : ['#fb7185', '#f43f5e', '#fde047', '#ffffff'];
          particles.push({
            x: fishing.bobberX + (Math.random() * 32 - 16),
            y: fishing.bobberY,
            vx: (Math.random() * 2 - 1) * 98,
            vy: -65 - Math.random() * 115,
            size: 3 + Math.floor(Math.random() * 4),
            color: bossPal[Math.floor(Math.random() * bossPal.length)],
            life: 0.60 + Math.random() * 0.40,
            maxLife: 1.0,
            gravity: 130,
          });
        }
        fishing.bossBurstTimer -= dt;
        if (fishing.bossBurstTimer <= 0) {
          fishing.bossBurstTimer = isSecret ? 0.90 : 1.15;
          spawnBossFishBurst(fishing.bobberX, fishing.bobberY, rarity.id, false);
          platform.sfx.playBossPulse?.(isSecret);
          platform.vibrate('heavy');
        }
      }

      if (fishing.progress >= 1) {
        completeCatch();
      } else if (fishing.progress <= 0) {
        failCatch('Ikan terlalu berat! Lepas!');
      }
    }

    // 6. Ripples, Particles, Float Texts
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += dt * 30;
      rp.alpha = Math.max(0, 1 - rp.r / rp.maxR);
      if (rp.r >= rp.maxR) ripples.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = floatTexts.length - 1; i >= 0; i--) {
      const ft = floatTexts[i];
      ft.life -= dt;
      ft.y -= dt * 32;
      if (ft.life <= 0) floatTexts.splice(i, 1);
    }
    for (let i = splashEffects.length - 1; i >= 0; i--) {
      splashEffects[i].life -= dt;
      if (splashEffects[i].life <= 0) splashEffects.splice(i, 1);
    }
    if (screenShake > 0) {
      screenShake = Math.max(0, screenShake - dt * 16);
    }
    if (catchShowcase) {
      catchShowcase.elapsed += dt;
      if (catchShowcase.elapsed < catchShowcase.flyDur && Math.random() < dt * 36) {
        const fT = clamp(catchShowcase.elapsed / catchShowcase.flyDur, 0, 1);
        const ease = 1 - Math.pow(1 - fT, 3);
        const targetScreenX = width * 0.5;
        const targetScreenY = Math.max(114, height * 0.21);
        const sx = lerp(catchShowcase.startWorldX - camX, targetScreenX, ease);
        const sy = lerp(catchShowcase.startY, targetScreenY, ease) - Math.sin(fT * Math.PI) * 58;
        const rar = RARITIES[catchShowcase.species.rarity] || RARITIES.common;
        particles.push({
          x: sx + camX + (Math.random() * 14 - 7),
          y: sy + (Math.random() * 14 - 7),
          vx: (Math.random() * 2 - 1) * 28,
          vy: 14 + Math.random() * 22,
          size: 3 + Math.floor(Math.random() * 3),
          color: Math.random() < 0.45 ? '#ffffff' : rar.color,
          life: 0.45,
          maxLife: 0.45,
          gravity: 50,
        });
      }
      if (catchShowcase.elapsed >= catchShowcase.totalDur) {
        catchShowcase = null;
      }
    }
  }

  // Drawing Helpers
  function drawPixelBox(x, y, w, h, fill, border = '#0f172a', innerHighlight = null) {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);

    ctx.fillStyle = border;
    ctx.fillRect(rx - 2, ry, rw + 4, rh);
    ctx.fillRect(rx, ry - 2, rw, rh + 4);

    ctx.fillStyle = fill;
    ctx.fillRect(rx, ry, rw, rh);

    if (innerHighlight) {
      ctx.fillStyle = innerHighlight;
      ctx.fillRect(rx + 2, ry + 2, rw - 4, 3);
    }
  }

  function registerButton(id, x, y, w, h, onClick) {
    buttons.push({ id, x, y, w, h, onClick });
  }

  function drawPixelButton(id, x, y, w, h, label, {
    fill = '#2563eb',
    border = '#0f172a',
    highlight = '#60a5fa',
    textColor = '#ffffff',
    fontSize = 14,
    subLabel = null,
    onClick = null,
  } = {}) {
    drawPixelBox(x, y, w, h, fill, border, highlight);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(Math.round(x), Math.round(y + h - 4), Math.round(w), 4);

    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `bold ${fontSize}px ${FONT_FAMILY}`;
    if (subLabel) {
      ctx.fillText(label, x + w / 2, y + h / 2 - 7);
      ctx.font = `bold ${Math.max(10, fontSize - 3)}px ${FONT_FAMILY}`;
      ctx.fillStyle = '#fef08a';
      ctx.fillText(subLabel, x + w / 2, y + h / 2 + 10);
    } else {
      ctx.fillText(label, x + w / 2, y + h / 2);
    }

    if (onClick) {
      registerButton(id, x, y, w, h, onClick);
    }
  }

  // Soft Feathered Elliptical Ground Shadow (Core + Penumbra + Directional Cast)
  function drawSoftShadow(cx, cy, rx, ry, alphaMult = 1.0, castScale = 1.0) {
    const a = lightState.shadowAlpha * alphaMult;
    const skewX = lightState.shadowOffsetX * castScale;
    ctx.save();
    // Outer soft directional cast shadow
    ctx.fillStyle = `rgba(12, 20, 38, ${(a * 0.48).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(Math.round(cx + skewX * 0.55), Math.round(cy + 1), Math.max(4, rx * 1.18), Math.max(2, ry * 1.15), 0, 0, Math.PI * 2);
    ctx.fill();
    // Tight dark contact occlusion shadow right under feet/base
    ctx.fillStyle = `rgba(8, 14, 28, ${(a * 0.92).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(Math.round(cx), Math.round(cy), Math.max(3, rx * 0.84), Math.max(2, ry * 0.78), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Additive Warm/Colored Radial Glow Helper
  function drawRadialGlow(x, y, radius, innerRgba, midRgba) {
    if (radius <= 2) return;
    const g = ctx.createRadialGradient(x, y, 1, x, y, radius);
    g.addColorStop(0, innerRgba);
    g.addColorStop(0.45, midRgba);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRawaCrystalCluster(worldX, baseY, scale = 1.0, isViolet = false) {
    const sx = Math.round(worldX - camX);
    const { width } = platform.getSize();
    if (sx < -90 || sx > width + 90) return;

    const size = Math.round(58 * scale);
    drawSoftShadow(sx, baseY + 2, 18 * scale, 5 * scale, 0.85, 0.7);
    const drew = sprites.drawRawaProp(ctx, isViolet ? 'crystal_violet' : 'crystal_teal', sx, baseY + 4, size, false);
    if (!drew) {
      ctx.fillStyle = isViolet ? '#c084fc' : '#2dd4bf';
      ctx.fillRect(sx - 8, baseY - 28, 16, 28);
    }
  }

  function drawRawaLotusPad(worldX, waterY, hasPinkFlower, phase) {
    const sx = Math.round(worldX - camX);
    const { width } = platform.getSize();
    if (sx < -60 || sx > width + 60) return;
    const bob = Math.round(Math.sin(time * 2.2 + phase) * 2.5);
    const y = Math.round(waterY + bob);
    const size = hasPinkFlower ? 56 : 44;
    const drew = sprites.drawRawaProp(ctx, 'lotus_pad', sx, y + Math.round(size * 0.42), size, !hasPinkFlower);
    if (!drew) {
      ctx.fillStyle = '#10b981';
      ctx.fillRect(sx - 14, y - 4, 28, 6);
    }
  }

  function drawStringLights(x1World, y1, x2World, y2, bulbCount = 6, theme = 'chibi') {
    const x1 = x1World - camX;
    const x2 = x2World - camX;
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    const midX = (x1 + x2) / 2;
    const midY = (y1 + y2) / 2 + 16;
    ctx.quadraticCurveTo(midX, midY, x2, y2);
    ctx.stroke();

    const colors = theme === 'sakura'
      ? [
          { hex: '#fde047', rgb: '253, 224, 71' },
          { hex: '#f472b6', rgb: '244, 114, 182' },
          { hex: '#fb7185', rgb: '251, 113, 133' },
          { hex: '#fef08a', rgb: '254, 240, 138' },
        ]
      : theme === 'rawa'
        ? [
            { hex: '#2dd4bf', rgb: '45, 212, 191' },
            { hex: '#c084fc', rgb: '192, 132, 252' },
            { hex: '#f472b6', rgb: '244, 114, 182' },
            { hex: '#5eead4', rgb: '94, 234, 212' },
          ]
        : [
            { hex: '#fde047', rgb: '253, 224, 71' },
            { hex: '#fb923c', rgb: '251, 146, 60' },
            { hex: '#38bdf8', rgb: '56, 189, 248' },
            { hex: '#f472b6', rgb: '244, 114, 182' },
          ];
    for (let i = 1; i < bulbCount; i++) {
      const t = i / bulbCount;
      const omt = 1 - t;
      const bx = omt * omt * x1 + 2 * omt * t * midX + t * t * x2;
      const by = omt * omt * y1 + 2 * omt * t * midY + t * t * y2;
      const col = colors[i % colors.length];
      ctx.fillStyle = col.hex;
      ctx.fillRect(Math.round(bx - 2), Math.round(by), 5, 5);
      stringLightBulbs.push({ x: bx, y: by + 2, rgb: col.rgb, phase: i * 0.9 });
    }
  }

  function drawDockedBoat(worldX, waterY) {
    const sx = Math.round(worldX - camX);
    if (sx < -90 || sx > platform.getSize().width + 90) return;
    const bob = Math.round(Math.sin(time * 2.2) * 3);
    const by = waterY + bob;

    ctx.fillStyle = '#451a03';
    ctx.fillRect(sx - 34, by, 68, 12);
    ctx.fillRect(sx - 26, by + 10, 52, 8);
    ctx.fillStyle = '#b45309';
    ctx.fillRect(sx - 30, by + 2, 60, 8);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(sx - 22, by + 10, 44, 5);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(sx - 32, by, 64, 3);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(sx - 10, by - 2, 20, 4);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.fillRect(sx - 32, by + 17, 64, 3);
  }

  function drawPNGShop({ worldX, groundY, buildingKey, npcKey, title, keeperName, accent, isRodShop, isNear }) {
    const sx = Math.round(worldX - camX);
    const bSize = isRodShop ? 256 : 264;

    const box = { x: sx - bSize / 2 + 12, y: groundY - bSize + 20, w: bSize - 24, h: bSize - 10 };
    if (isRodShop) worldHotspots.rodShop = box;
    else worldHotspots.fishShop = box;

    if (sx < -280 || sx > platform.getSize().width + 280) return;

    // Grounded soft directional cast shadow under building
    drawSoftShadow(sx, groundY + 4, bSize * 0.44, 13, 1.15, 1.5);

    // Draw scaled-up crisp PNG pixel-art building!
    sprites.drawBuilding(ctx, buildingKey, sx, groundY + 8, bSize);

    // Draw scaled-up PNG chibi shopkeeper (proportional to player!)
    const keeperX = isRodShop ? sx + 66 : sx - 62;
    const kBob = Math.round(Math.sin(time * 2.5 + worldX) * 1.5);
    const kSize = 84;
    drawSoftShadow(keeperX, groundY + 7, 22, 6, 1.0, 0.65);
    sprites.drawNPC(ctx, npcKey, keeperX, groundY + 10 + kBob, kSize, !isRodShop);

    // Wooden Name Sign above building
    const signY = groundY - bSize + 26;
    drawPixelBox(sx - 60, signY, 120, 23, 'rgba(15, 23, 42, 0.88)', accent);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 11px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, sx, signY + 12);

    // Keeper Tag
    ctx.font = `bold 10px ${FONT_FAMILY}`;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.80)';
    ctx.fillRect(keeperX - 30, groundY - kSize - 4 + kBob, 60, 14);
    ctx.fillStyle = '#fef3c7';
    ctx.fillText(keeperName, keeperX, groundY - kSize + 4 + kBob);

    // Interactive bounce prompt when player stands nearby
    if (isNear && fishing.phase === 'idle') {
      const bounce = Math.round(Math.sin(time * 7) * 4);
      drawPixelBox(sx - 54, signY - 30 + bounce, 108, 22, accent, '#0f172a');
      ctx.fillStyle = '#0f172a';
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      ctx.fillText(isRodShop ? '▼ BUKA TOKO' : '▼ JUAL IKAN', sx, signY - 19 + bounce);
    }
  }

  function drawHeldFishOnPlayer(screenX, footY, charSize, bobY, facing, heldFish) {
    if (!heldFish || !heldFish.species) return { topY: footY - charSize + bobY, isOverhead: false };
    const sp = heldFish.species;
    const rarity = RARITIES[sp.rarity] || RARITIES.common;
    const kg = Math.max(0.05, Number(heldFish.kg) || 0.5);

    let drawW;
    let drawH;
    let fx;
    let fy;
    let isOverhead = false;

    if (kg >= 12) {
      // Big / Giant trophy fish -> HELD ABOVE THE HEAD!! (Goa 2x Mythic/Secret Giants scale up to 158px!)
      isOverhead = true;
      const t = clamp((kg - 12) / 260, 0, 1);
      const maxGiantW = sp.caveGiant ? 162 : 122;
      drawW = Math.round(lerp(74, maxGiantW, Math.sqrt(t)));
      drawH = Math.round(drawW * 0.75);
      fx = screenX;
      fy = Math.round(footY - charSize - drawH * 0.36 + bobY + Math.sin(time * 4.0) * 2);
    } else if (kg >= 3) {
      // Medium fish -> held prominently in front with both hands
      const t = clamp((kg - 3) / 9, 0, 1);
      drawW = Math.round(lerp(48, 66, t));
      drawH = Math.round(drawW * 0.75);
      fx = Math.round(screenX + facing * 14);
      fy = Math.round(footY - 40 + bobY + Math.sin(time * 4.5) * 1.5);
    } else {
      // Small fish / trash -> held neatly beside hand
      const t = clamp(kg / 3, 0, 1);
      drawW = Math.round(lerp(30, 44, t));
      drawH = Math.round(drawW * 0.75);
      fx = Math.round(screenX + facing * 22);
      fy = Math.round(footY - 26 + bobY + Math.sin(time * 5.0) * 1.2);
    }

    // Prestige glow aura behind Legendary / Mythic / Secret held fish!
    if (rarity.order >= 5) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pulse = 0.88 + 0.12 * Math.sin(time * 6);
      const glowR = Math.round(drawW * 0.62 * pulse);
      const inner = rarity.order === 7
        ? 'rgba(45, 212, 191, 0.45)'
        : rarity.order === 6
          ? 'rgba(251, 113, 133, 0.42)'
          : 'rgba(251, 191, 36, 0.38)';
      drawRadialGlow(fx, fy, glowR, inner, 'rgba(255, 255, 255, 0.08)');
      ctx.restore();
    }

    // Cute raised pixel arms holding big overhead fish
    if (isOverhead) {
      const armColor = '#fde68a';
      const armOutline = '#0f172a';
      const armY = Math.round(footY - charSize + 10 + bobY);
      const armTopY = Math.round(fy + drawH * 0.24);
      const armH = Math.max(8, armY - armTopY);
      for (const side of [-1, 1]) {
        const ax = Math.round(screenX + side * 16);
        ctx.fillStyle = armOutline;
        ctx.fillRect(ax - 4, armTopY - 1, 8, armH + 2);
        ctx.fillStyle = armColor;
        ctx.fillRect(ax - 2, armTopY, 4, armH);
      }
    }

    sprites.drawFish(ctx, sp, fx, fy, drawW, drawH, false, facing < 0);

    // Compact kg + rarity pill directly under giant overhead fish
    if (isOverhead) {
      const badgeText = `${kg} kg`;
      const bw = Math.max(46, badgeText.length * 6 + 12);
      const bx = Math.round(fx - bw / 2);
      const by = Math.round(fy + drawH * 0.34);
      drawPixelBox(bx, by, bw, 13, 'rgba(15, 23, 42, 0.88)', rarity.border);
      ctx.font = `bold 8px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = rarity.color;
      ctx.fillText(badgeText, fx, by + 7);
    }

    const topY = isOverhead ? Math.round(fy - drawH * 0.52) : Math.round(footY - charSize + bobY);
    return { topY, isOverhead };
  }

  function wrapChatLines(text, maxChars = 20) {
    const clean = String(text || '').trim();
    if (!clean) return [];
    if (clean.length <= maxChars) return [clean];
    const words = clean.split(' ');
    const lines = [];
    let cur = '';
    for (const w of words) {
      if (!cur) {
        cur = w.slice(0, maxChars);
      } else if ((cur + ' ' + w).length <= maxChars) {
        cur += ' ' + w;
      } else {
        lines.push(cur);
        cur = w.slice(0, maxChars);
        if (lines.length === 1) break;
      }
    }
    if (cur && lines.length < 2) lines.push(cur);
    if (lines.length === 2 && clean.length > lines.join(' ').length) {
      lines[1] = lines[1].slice(0, maxChars - 1) + '…';
    }
    return lines;
  }

  function drawChatBubble(screenX, anchorBottomY, text, timer, canvasWidth) {
    if (!text || timer <= 0) return;
    const lines = wrapChatLines(text, 20);
    if (lines.length === 0) return;

    const alpha = clamp(timer / 0.8, 0, 1);
    const maxLen = Math.max(...lines.map((l) => l.length));
    const bw = Math.max(54, maxLen * 6.6 + 18);
    const bh = lines.length === 1 ? 22 : 34;
    const bx = clamp(Math.round(screenX - bw / 2), 8, Math.max(8, canvasWidth - bw - 8));
    const by = Math.max(76, Math.round(anchorBottomY - bh - 8));

    ctx.save();
    ctx.globalAlpha = alpha;
    drawPixelBox(bx, by, bw, bh, '#f8fafc', '#0f172a');

    // Speech bubble downward pixel pointer
    const tailX = clamp(Math.round(screenX), bx + 10, bx + bw - 10);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(tailX - 4, by + bh, 8, 3);
    ctx.fillRect(tailX - 2, by + bh + 3, 4, 3);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(tailX - 2, by + bh - 1, 4, 4);

    ctx.font = `bold 10px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#0f172a';
    if (lines.length === 1) {
      ctx.fillText(lines[0], bx + bw / 2, by + bh / 2);
    } else {
      ctx.fillText(lines[0], bx + bw / 2, by + 11);
      ctx.fillText(lines[1], bx + bw / 2, by + 23);
    }
    ctx.restore();
  }

  function drawBobberSprite(bx, by, bobberId = 'classic') {
    const id = bobberId || 'classic';
    if (id === 'duck') {
      // Cute floating yellow pixel duck bobber!
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx - 7, by - 7, 14, 12);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(bx - 5, by - 5, 10, 8);
      ctx.fillRect(bx - 3, by - 8, 6, 4);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(bx + 3, by - 6, 4, 3);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx + 1, by - 7, 2, 2);
      return;
    }
    if (id === 'sakura') {
      // Floating pink sakura blossom bobber!
      ctx.fillStyle = '#9d174d';
      ctx.fillRect(bx - 7, by - 7, 14, 14);
      ctx.fillStyle = '#f9a8d4';
      ctx.fillRect(bx - 5, by - 5, 10, 10);
      ctx.fillStyle = '#f472b6';
      ctx.fillRect(bx - 6, by - 2, 12, 4);
      ctx.fillRect(bx - 2, by - 6, 4, 12);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(bx - 2, by - 2, 4, 4);
      return;
    }
    if (id === 'star') {
      // Glowing neon star bobber!
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(bx - 7, by - 7, 14, 14);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(bx - 6, by - 2, 12, 4);
      ctx.fillRect(bx - 2, by - 6, 4, 12);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(bx - 3, by - 3, 6, 6);
      return;
    }
    if (id === 'crystal') {
      // Faceted glowing cyan-violet Crystal Bobber!
      const pulse = Math.sin(time * 8) > 0;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx - 6, by - 9, 12, 18);
      ctx.fillRect(bx - 8, by - 5, 16, 10);
      ctx.fillStyle = '#7c3aed';
      ctx.fillRect(bx - 6, by - 3, 12, 7);
      ctx.fillRect(bx - 4, by + 3, 8, 4);
      ctx.fillStyle = '#22d3ee';
      ctx.fillRect(bx - 6, by - 5, 12, 5);
      ctx.fillRect(bx - 4, by - 7, 8, 3);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(bx - 2, by - 5, 4, 4);
      if (pulse) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(bx + 7, by - 8, 2, 2);
        ctx.fillRect(bx - 9, by + 4, 2, 2);
      }
      return;
    }
    if (id === 'rainbow') {
      // Cycling prismatic rainbow bobber!
      const colors = ['#f43f5e', '#fb923c', '#facc15', '#4ade80', '#38bdf8', '#c084fc'];
      const idx = Math.floor(time * 7) % colors.length;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx - 7, by - 8, 14, 15);
      ctx.fillStyle = colors[idx];
      ctx.fillRect(bx - 5, by - 6, 10, 4);
      ctx.fillStyle = colors[(idx + 2) % colors.length];
      ctx.fillRect(bx - 5, by - 2, 10, 4);
      ctx.fillStyle = colors[(idx + 4) % colors.length];
      ctx.fillRect(bx - 5, by + 2, 10, 3);
      return;
    }
    // Classic red/white bobber
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(bx - 6, by - 7, 12, 13);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(bx - 4, by - 5, 8, 5);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(bx - 4, by, 8, 4);
  }

  function drawCompanionPet(petId, worldX, pierY, ownerMoving, facing, phaseOffset = 0) {
    if (!petId) return;
    const pet = PETS.find((p) => p.id === petId);
    if (!pet) return;
    const px = Math.round(worldX - camX);
    const { width } = platform.getSize();
    if (px < -60 || px > width + 60) return;

    const floatY = pet.floaty
      ? Math.round(-12 + Math.sin(time * 3.8 + phaseOffset) * 5)
      : ownerMoving
        ? -Math.abs(Math.round(Math.sin(time * 12 + phaseOffset) * 4))
        : Math.round(Math.sin(time * 3.0 + phaseOffset) * 1.2);
    const footY = pierY + 11;
    drawSoftShadow(px, pierY + 9, pet.floaty ? 12 : 14, 4, pet.floaty ? 0.65 : 0.9, 0.6);
    sprites.drawPet(ctx, pet.id, px, footY + floatY, 44, facing < 0);
  }

  function getPlayerFrame() {
    if (activeModal === 'catch' || player.happyTimer > 0) {
      return PLAYER_FRAMES.HAPPY;
    }
    if (fishing.phase === 'casting') {
      return PLAYER_FRAMES.CAST;
    }
    if (fishing.phase === 'reeling') {
      return PLAYER_FRAMES.REEL;
    }
    if (fishing.phase === 'bite') {
      return PLAYER_FRAMES.CAST;
    }
    if (player.isWalking) {
      return WALK_CYCLE[Math.floor(player.walkAnim) % WALK_CYCLE.length];
    }
    // Gentle idle breathing + occasional cute blink smile
    const blinkCycle = time % 3.6;
    return blinkCycle > 3.25 ? PLAYER_FRAMES.IDLE_2 : PLAYER_FRAMES.IDLE_1;
  }

  function drawAtmosphericLighting(width, height, horizonY, pierY) {
    const { lamp } = lightState;

    // 1. Subtle Daytime Warm Glow Pools (Lanterns, Windows, String Lights & Ocean Glints — no diagonal sunbeam lines)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Lighthouse soft warm dome glow
    const lhX = 70 - camX;
    const lhY = pierY - 210;
    drawRadialGlow(lhX, lhY, 44, 'rgba(254, 240, 138, 0.28)', 'rgba(251, 191, 36, 0.09)');

    // Toko Joran warm window & cozy counter glow
    const rodShopSX = WORLD.rodShopX - camX;
    if (rodShopSX > -180 && rodShopSX < width + 180) {
      drawRadialGlow(rodShopSX + 12, pierY - 126, 36, 'rgba(253, 224, 71, 0.24)', 'rgba(251, 146, 60, 0.07)');
      drawRadialGlow(rodShopSX + 14, pierY - 48, 52, 'rgba(253, 186, 116, 0.15)', 'rgba(234, 88, 12, 0.04)');
    }

    // Pasar Ikan subtle warm lantern highlight
    const fishShopSX = WORLD.fishShopX - camX;
    if (fishShopSX > -180 && fishShopSX < width + 180) {
      drawRadialGlow(fishShopSX - 10, pierY - 56, 52, 'rgba(254, 240, 138, 0.14)', 'rgba(56, 189, 248, 0.04)');
    }

    // Hanging String-Light Bulbs gentle halos
    for (const bulb of stringLightBulbs) {
      if (bulb.x < -40 || bulb.x > width + 40) continue;
      const flicker = 0.90 + 0.10 * Math.sin(time * 5 + bulb.phase);
      drawRadialGlow(bulb.x, bulb.y, 16 * flicker, `rgba(${bulb.rgb}, 0.24)`, `rgba(${bulb.rgb}, 0.07)`);
    }

    // Pier Harbor Lantern subtle warm glow (or Sakura Stone Toro Lantern glows!)
    const curIslForLight = store.getCurrentIsland().id;
    if (curIslForLight === 'sakura') {
      const sakuraLanternXs = [142, 372, WORLD.pierStartX + 44, WORLD.pierEndX - 38];
      for (let li = 0; li < sakuraLanternXs.length; li++) {
        const lx = sakuraLanternXs[li] - camX;
        if (lx < -120 || lx > width + 120) continue;
        const lFlicker = 0.93 + 0.07 * Math.sin(time * 6.5 + li * 1.4);
        drawRadialGlow(lx, pierY - 36, 38 * lFlicker, 'rgba(254, 240, 138, 0.34)', 'rgba(251, 146, 60, 0.11)');
      }
    } else {
      const pierLanternX = WORLD.pierStartX + 54 - camX;
      const pierLanternY = pierY - 64;
      if (pierLanternX > -160 && pierLanternX < width + 160) {
        const lFlicker = 0.94 + 0.06 * Math.sin(time * 7.5);
        drawRadialGlow(pierLanternX, pierLanternY, 46 * lFlicker, 'rgba(254, 240, 138, 0.28)', 'rgba(245, 158, 11, 0.08)');
      }
    }

    // Bobber Skin Glow, Splashdown Burst & Bite/Reel Light in Water (Local + Remote Players!)
    if (fishing.phase !== 'idle') {
      const bx = fishing.bobberX - camX;
      const by = fishing.bobberY;
      const myBobberId = store.state.equippedBobberId || 'classic';
      const isRareReel = fishing.phase === 'reeling' && fishing.hooked && RARITIES[fishing.hooked.species.rarity].order >= 3;
      const pulse = 0.90 + 0.12 * Math.sin(time * 8);
      if (fishing.splashGlow > 0.02) {
        const [cIn, cOut] = getBobberGlowColors(myBobberId, 1.35 * fishing.splashGlow);
        drawRadialGlow(bx, by, 26 + 34 * (1 - fishing.splashGlow * 0.4), cIn, cOut);
      }
      if (fishing.phase === 'bite' || isRareReel) {
        drawRadialGlow(bx, by, (isRareReel ? 48 : 36) * pulse, 'rgba(253, 224, 71, 0.46)', 'rgba(56, 189, 248, 0.16)');
      } else if (myBobberId !== 'classic') {
        const [cIn, cOut] = getBobberGlowColors(myBobberId, fishing.phase === 'reeling' ? 1.15 : 0.78);
        drawRadialGlow(bx, by, (myBobberId === 'rainbow' ? 36 : 28) * pulse, cIn, cOut);
      }
    }

    const activeIslandId = store.getCurrentIsland().id;
    for (const rp of net.getRemotePlayers()) {
      if ((rp.islandId || 'chibi') !== activeIslandId) continue;
      if (!rp.fishingPhase || rp.fishingPhase === 'idle') continue;
      const rbx = (rp._visBobberX || rp.bobberX) - camX;
      if (rbx < -60 || rbx > width + 60) continue;
      const rby = rp._visBobberY || resolveRemoteBobberWaterY(rp.bobberY, pierY, height, rp.phaseOffset || 0);
      const rpBobberId = rp.bobberId || 'classic';
      const pulse = 0.90 + 0.12 * Math.sin(time * 8 + (rp.phaseOffset || 0));
      if (rp._splashGlow > 0.02) {
        const [cIn, cOut] = getBobberGlowColors(rpBobberId, 1.35 * rp._splashGlow);
        drawRadialGlow(rbx, rby, 26 + 34 * (1 - rp._splashGlow * 0.4), cIn, cOut);
      }
      const isRpReeling = isReelingPhase(rp.fishingPhase);
      const rpBossRarity = getBossRarityFromPhase(rp.fishingPhase);
      if (rpBossRarity) {
        const isSec = rpBossRarity === 'secret';
        const pilW = (isSec ? 44 : 36) + Math.sin(time * 14 + (rp.phaseOffset || 0)) * 7;
        const pGrad = ctx.createLinearGradient(rbx - pilW, 0, rbx + pilW, 0);
        pGrad.addColorStop(0, isSec ? 'rgba(45, 212, 191, 0)' : 'rgba(244, 63, 94, 0)');
        pGrad.addColorStop(0.5, isSec ? 'rgba(45, 212, 191, 0.42)' : 'rgba(251, 113, 133, 0.42)');
        pGrad.addColorStop(1, isSec ? 'rgba(45, 212, 191, 0)' : 'rgba(244, 63, 94, 0)');
        ctx.fillStyle = pGrad;
        ctx.fillRect(rbx - pilW, 0, pilW * 2, rby);
        drawRadialGlow(
          rbx,
          rby,
          (isSec ? 72 : 60) * pulse,
          isSec ? 'rgba(45, 212, 191, 0.72)' : 'rgba(251, 113, 133, 0.72)',
          'rgba(253, 224, 71, 0.25)'
        );
      } else if (rp.fishingPhase === 'bite' || isRpReeling) {
        const [cIn, cOut] = rpBobberId === 'classic'
          ? ['rgba(253, 224, 71, 0.44)', 'rgba(56, 189, 248, 0.15)']
          : getBobberGlowColors(rpBobberId, 1.25);
        drawRadialGlow(rbx, rby, (isRpReeling ? 42 : 34) * pulse, cIn, cOut);
      } else if (rpBobberId !== 'classic') {
        const [cIn, cOut] = getBobberGlowColors(rpBobberId, 0.78);
        drawRadialGlow(rbx, rby, (rpBobberId === 'rainbow' ? 34 : 26) * pulse, cIn, cOut);
      }
    }

    ctx.restore();

    // 2. Subtle Soft Edge Vignette (plus dramatic pulsing boss-fight edge aura on Mythic / Secret reeling!)
    const vig = ctx.createRadialGradient(width * 0.5, height * 0.48, width * 0.38, width * 0.5, height * 0.5, Math.max(width, height) * 0.78);
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    if (fishing.phase === 'reeling' && fishing.hooked && RARITIES[fishing.hooked.species.rarity].order >= 6) {
      const isSecret = RARITIES[fishing.hooked.species.rarity].order >= 7;
      const bossPulse = 0.26 + 0.16 * Math.abs(Math.sin(time * (isSecret ? 10 : 7)));
      vig.addColorStop(0.75, isSecret ? `rgba(13, 148, 136, ${(bossPulse * 0.45).toFixed(2)})` : `rgba(190, 18, 60, ${(bossPulse * 0.45).toFixed(2)})`);
      vig.addColorStop(1, isSecret ? `rgba(45, 212, 191, ${bossPulse.toFixed(2)})` : `rgba(251, 113, 133, ${bossPulse.toFixed(2)})`);
    } else {
      vig.addColorStop(1, 'rgba(6, 12, 28, 0.15)');
    }
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  function drawScene(width, height) {
    stringLightBulbs = [];
    const { horizonY, pierY } = getLayoutMetrics(height);
    const islandGroundY = pierY;
    const island = store.getCurrentIsland();
    const party = net.getRoomParty();

    ctx.save();
    if (screenShake > 0.15) {
      const sx = (Math.random() * 2 - 1) * screenShake;
      const sy = (Math.random() * 2 - 1) * screenShake * 0.75;
      ctx.translate(Math.round(sx), Math.round(sy));
    }

    // 1. REAL PIXEL-ART SKY & DISTANT LANDSCAPE PNG (Per-Island Backdrop!)
    const isGoa = island.id === 'goa';
    const isLava = island.id === 'lava';
    const isCave = isGoa || isLava;
    const drewSky = sprites.drawSkyBackdrop(ctx, width, horizonY, camX, WORLD.width, island.id);
    if (!drewSky) {
      const skyBands = isLava
        ? ['#1c0a0a', '#2e100a', '#450a0a', '#7c2d12', '#9a3412', '#c2410c']
        : isGoa
          ? ['#090d24', '#0f172a', '#1e1b4b', '#312e81', '#1e3a8a', '#172554']
          : island.id === 'sakura'
            ? ['#38bdf8', '#7dd3fc', '#bae6fd', '#fce7f3', '#fbcfe8', '#fed7aa']
            : island.id === 'rawa'
              ? ['#0d9488', '#14b8a6', '#2dd4bf', '#5eead4', '#99f6e4', '#ccfbf1']
              : ['#0284c7', '#38bdf8', '#60a5fa', '#7dd3fc', '#bae6fd', '#fde68a'];
      const bandH = Math.ceil(horizonY / skyBands.length);
      skyBands.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.fillRect(0, i * bandH, width, bandH + 1);
      });
    }

    // Room Luck Party Twinkling Falling Stars across the sky!
    if (party.active) {
      for (const st of partyStars) {
        const twinkle = 0.55 + 0.45 * Math.sin(time * 8 + st.phase);
        ctx.save();
        ctx.globalAlpha = twinkle;
        ctx.fillStyle = st.color;
        const sx = Math.round(st.x % width);
        const sy = Math.round(st.y);
        ctx.fillRect(sx, sy - 3, 2, 6);
        ctx.fillRect(sx - 3, sy, 6, 2);
        ctx.restore();
      }
    }

    // Animated Gliding Pixel Seagulls over outdoor skies (skipped inside underground Goa Kristal & Goa Lava!)
    if (!isCave) {
      for (const g of seagulls) {
        const gx = Math.round(g.x - camX * 0.45);
        if (gx < -20 || gx > width + 20) continue;
        const gy = Math.round(g.yRatio * height + Math.sin(time * 2 + g.phase) * 4);
        const wingUp = Math.sin(time * 7 + g.phase) > 0;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx, gy, 4, 3);
        ctx.fillRect(gx - 5, wingUp ? gy - 3 : gy + 1, 5, 2);
        ctx.fillRect(gx + 4, wingUp ? gy - 3 : gy + 1, 5, 2);
      }
    }

    // 2. DEEP RICH PIXEL OCEAN / CRYSTAL LAGOON (Per-Island Palette!)
    const waterH = height - horizonY;
    const waterBands = island.waterBands || ['rgba(2, 132, 199, 0.72)', '#0369a1', '#075985', '#0c4a6e', '#082f49'];
    const wBandH = Math.ceil(waterH / waterBands.length);
    waterBands.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, horizonY + i * wBandH, width, wBandH + 1);
    });

    // Shimmering ocean waves
    ctx.fillStyle = island.waveColor || 'rgba(186, 230, 253, 0.34)';
    for (let row = 0; row < 9; row++) {
      const wy = horizonY + 12 + row * Math.floor(waterH / 9);
      const drift = Math.sin(time * 2 + row * 1.1) * 12;
      for (let wx = 0; wx < WORLD.width; wx += 92) {
        const sx = Math.round(wx + (row % 2) * 44 + drift - camX);
        if (sx > -30 && sx < width + 30) {
          ctx.fillRect(sx, wy, 24, 3);
        }
      }
    }

    // Swaying underwater seaweed silhouettes (skipped inside molten Goa Lava!)
    if (!isLava) {
      const seaFloorY = height - 66;
      for (let wx = 20; wx < WORLD.width; wx += 58) {
        const sx = Math.round(wx - camX);
        if (sx < -40 || sx > width + 40) continue;
        const sway = Math.round(Math.sin(time * 2.2 + wx * 0.04) * 3);
        const h = 22 + ((wx * 13) % 28);
        ctx.fillStyle = '#064e3b';
        ctx.fillRect(sx + sway, seaFloorY - h, 6, h);
        ctx.fillRect(sx + 9 - sway, seaFloorY - Math.round(h * 0.7), 5, Math.round(h * 0.7));
      }
    }

    // Rising bubbles (molten golden lava bubbles in Goa Lava!) & underwater fish shadows
    ctx.fillStyle = isLava ? 'rgba(254, 240, 138, 0.55)' : 'rgba(186, 230, 253, 0.42)';
    for (const b of seaBubbles) {
      const bx = Math.round(b.x - camX + Math.sin(time * 3 + b.x) * 3);
      const by = Math.round(pierY + 55 + b.yOff * (height - pierY - 125));
      if (bx > -10 && bx < width + 10) ctx.fillRect(bx, by, b.size, b.size);
    }

    for (const s of seaShadows) {
      const sx = Math.round(s.x - camX);
      if (sx < -40 || sx > width + 40) continue;
      const sy = Math.round(s.yRatio * height);
      ctx.fillStyle = isLava ? 'rgba(69, 10, 10, 0.36)' : 'rgba(15, 23, 42, 0.28)';
      ctx.fillRect(sx - s.size / 2, sy - 4, s.size, 8);
      const tailX = s.dir > 0 ? sx - s.size / 2 - 5 : sx + s.size / 2;
      ctx.fillRect(tailX, sy - 6, 5, 12);
    }

    // 3. GRAND PIXEL TERRAIN — BEACH | RAWA | SAKURA | GOA KRISTAL | GOA LAVA!
    const isRawa = island.id === 'rawa';
    const isSakura = island.id === 'sakura';
    const islandDrawX = -24 - camX;
    const islandDrawW = 735;
    const islandDrawH = isLava ? 132 : isGoa ? 148 : isSakura ? 170 : 200;
    const islandTopY = isLava ? (islandGroundY - 16) : isGoa ? (islandGroundY - 22) : isSakura ? (islandGroundY - 26) : (islandGroundY - 96);

    // Gentle animated sea foam along beach/lagoon shoreline (skipped on Sakura terrace & Caves!)
    if (!isSakura && !isCave) {
      const foamShift = Math.round(Math.sin(time * 2.4) * 3);
      ctx.fillStyle = 'rgba(224, 242, 254, 0.55)';
      ctx.fillRect(Math.round(islandDrawX + 10), Math.round(islandTopY + islandDrawH - 12 + foamShift), islandDrawW - 30, 6);
    }

    const drewIsland = sprites.drawIslandTerrain(ctx, islandDrawX, islandTopY, islandDrawW, islandDrawH, island.id);
    if (!drewIsland) {
      ctx.fillStyle = isLava ? '#292524' : isGoa ? '#1e1b4b' : isSakura ? '#57534e' : isRawa ? '#0f766e' : '#15803d';
      ctx.fillRect(Math.round(-camX), islandGroundY - 82, WORLD.islandEndX, 82);
      ctx.fillStyle = isLava ? '#44403c' : isGoa ? '#312e81' : isSakura ? '#a8a29e' : isRawa ? '#99f6e4' : '#fde68a';
      ctx.fillRect(Math.round(-camX), islandGroundY, WORLD.islandEndX, 46);
    }

    if (isLava) {
      // === GOA LAVA PURBA: NO SHOPS, NO NPCs — VOLCANIC PROPS & 3-SEAL MAGMA MONOLITH! ===
      drawSoftShadow(106 - camX, islandGroundY + 12, 42, 9, 0.9, 0.8);
      sprites.drawLavaProp(ctx, 'spire', 106 - camX, islandGroundY + 14, 152);
      drawSoftShadow(204 - camX, islandGroundY + 12, 28, 7, 0.9, 0.7);
      sprites.drawLavaProp(ctx, 'vent', 204 - camX, islandGroundY + 14, 86);
      drawSoftShadow(254 - camX, islandGroundY + 12, 22, 6, 0.9, 0.7);
      sprites.drawLavaProp(ctx, 'brazier', 254 - camX, islandGroundY + 14, 108);

      drawSoftShadow(460 - camX, islandGroundY + 12, 22, 6, 0.9, 0.7);
      sprites.drawLavaProp(ctx, 'brazier', 460 - camX, islandGroundY + 14, 108);
      drawSoftShadow(528 - camX, islandGroundY + 12, 28, 7, 0.9, 0.7);
      sprites.drawLavaProp(ctx, 'vent', 528 - camX, islandGroundY + 14, 84, true);
      drawSoftShadow(602 - camX, islandGroundY + 12, 36, 8, 0.9, 0.8);
      sprites.drawLavaProp(ctx, 'spire', 602 - camX, islandGroundY + 14, 134, true);

      // GRAND 3-SEAL MAGMA MONOLITH ALTAR (Tier 7 Joran Magma Purba!)
      const monoScreenX = Math.round(WORLD.altarX - camX);
      const monoFootY = islandGroundY + 18;
      const nearMono = isAtMonolith();
      const lm = store.state.lavaMonolith || {};
      const brokenCount = (lm.seal1 ? 1 : 0) + (lm.seal2 ? 1 : 0) + (lm.seal3 ? 1 : 0);
      const ownsLava = store.state.ownedRodIds.includes(LAVA_MONOLITH_SEALS.rodId);
      worldHotspots.altar = { x: monoScreenX - 96, y: monoFootY - 196, w: 192, h: 198 };

      // Blazing magma aura behind the Monolith (grows brighter with each seal broken!)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const monoPulse = 0.82 + 0.18 * Math.sin(time * 3.8);
      drawRadialGlow(
        monoScreenX,
        monoFootY - 96,
        Math.round((96 + brokenCount * 14) * monoPulse),
        'rgba(249, 115, 22, 0.42)',
        'rgba(220, 38, 38, 0.18)'
      );
      ctx.restore();

      drawSoftShadow(monoScreenX, monoFootY - 4, 84, 14, 1.0, 0.9);
      sprites.drawLavaStructure(ctx, 'monolith', monoScreenX, monoFootY, 212);

      // Trapped/Levitating Tier-7 Joran Magma Purba inside the Monolith arch!
      const rodHoverY = monoFootY - 114 + Math.sin(time * 3.2) * 4.5;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawRadialGlow(monoScreenX, rodHoverY, 42, 'rgba(253, 224, 71, 0.46)', 'rgba(239, 68, 68, 0.16)');
      ctx.restore();
      sprites.drawRodIcon(ctx, 'lava_magma', monoScreenX, rodHoverY, 66);

      if (monoScreenX > -120 && monoScreenX < width + 120) {
        const tagW = 160;
        const tagY = monoFootY - 216;
        drawPixelBox(monoScreenX - tagW / 2, tagY, tagW, 20, 'rgba(15, 23, 42, 0.92)', nearMono ? '#fde047' : '#f97316');
        ctx.font = `bold 9px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = ownsLava ? '#4ade80' : nearMono ? '#fde047' : '#fb923c';
        ctx.fillText(ownsLava ? '🔥 MONOLITH (TERBUKA)' : `🔥 MONOLITH SEGEL (${brokenCount}/3)`, monoScreenX, tagY + 10);
      }
    } else if (isGoa) {
      // === GOA KRISTAL KOSMIK: NO SHOPS, NO NPCs — ONLY CRYSTAL PROPS & ANCIENT RUNE ALTAR! ===
      drawSoftShadow(106 - camX, islandGroundY + 12, 42, 9, 0.9, 0.8);
      sprites.drawGoaProp(ctx, 'crystal', 106 - camX, islandGroundY + 14, 152);
      drawSoftShadow(204 - camX, islandGroundY + 12, 28, 7, 0.9, 0.7);
      sprites.drawGoaProp(ctx, 'mushroom', 204 - camX, islandGroundY + 14, 88);
      drawSoftShadow(254 - camX, islandGroundY + 12, 22, 6, 0.9, 0.7);
      sprites.drawGoaProp(ctx, 'lantern', 254 - camX, islandGroundY + 14, 106);

      drawSoftShadow(460 - camX, islandGroundY + 12, 22, 6, 0.9, 0.7);
      sprites.drawGoaProp(ctx, 'lantern', 460 - camX, islandGroundY + 14, 106);
      drawSoftShadow(528 - camX, islandGroundY + 12, 28, 7, 0.9, 0.7);
      sprites.drawGoaProp(ctx, 'mushroom', 528 - camX, islandGroundY + 14, 84, true);
      drawSoftShadow(602 - camX, islandGroundY + 12, 36, 8, 0.9, 0.8);
      sprites.drawGoaProp(ctx, 'crystal', 602 - camX, islandGroundY + 14, 132, true);

      // GRAND ANCIENT RUNE CRAFTING ALTAR (Tier 6 Joran Kristal Kosmik!)
      const altarScreenX = Math.round(WORLD.altarX - camX);
      const altarFootY = islandGroundY + 18;
      const nearAltar = isAtAltar();
      const ownsCosmic = store.state.ownedRodIds.includes(COSMIC_CRAFT_RECIPE.rodId);
      worldHotspots.altar = { x: altarScreenX - 96, y: altarFootY - 196, w: 192, h: 198 };

      // Mystical pulsing rune aura behind the Altar
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const altarPulse = 0.82 + 0.18 * Math.sin(time * 3.4);
      drawRadialGlow(
        altarScreenX,
        altarFootY - 94,
        Math.round(108 * altarPulse),
        'rgba(56, 189, 248, 0.34)',
        'rgba(168, 85, 247, 0.16)'
      );
      ctx.restore();

      drawSoftShadow(altarScreenX, altarFootY - 4, 84, 14, 1.0, 0.9);
      sprites.drawGoaStructure(ctx, 'altar', altarScreenX, altarFootY, 212);

      // Floating holographic Tier-6 Cosmic Crystal Rod levitating over the Altar!
      const rodHoverY = altarFootY - 118 + Math.sin(time * 3.2) * 5;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      drawRadialGlow(altarScreenX, rodHoverY, 40, 'rgba(192, 132, 252, 0.45)', 'rgba(56, 189, 248, 0.12)');
      ctx.restore();
      sprites.drawRodIcon(ctx, 'crystal_cosmic', altarScreenX, rodHoverY, 64);

      if (altarScreenX > -120 && altarScreenX < width + 120) {
        const tagW = 148;
        const tagY = altarFootY - 216;
        drawPixelBox(altarScreenX - tagW / 2, tagY, tagW, 20, 'rgba(15, 23, 42, 0.90)', nearAltar ? '#fde047' : '#38bdf8');
        ctx.font = `bold 9px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = ownsCosmic ? '#4ade80' : nearAltar ? '#fde047' : '#7dd3fc';
        ctx.fillText(ownsCosmic ? '✦ ALTAR RUNE (TERBUKA)' : '✦ ALTAR RUNE • TIER 6 ✦', altarScreenX, tagY + 10);
      }
    } else {
      // Floating blooming Lotus Lily Pads on Pulau Rawa Kristal lagoon!
      if (isRawa) {
        for (const pad of rawaLotusPads) {
          drawRawaLotusPad(pad.x, pierY + pad.yOff, pad.pink, pad.phase);
        }
      }

      // TALL REAL PNG TREES framing the area (Beach Palms | Crystal Trees | Blooming Sakura Trees!)
      const treeKey = isSakura ? 'sakura_tree' : isRawa ? 'rawa_tree' : 'palm';
      drawSoftShadow(124 - camX, islandGroundY + 3, 34, 8, 0.9, 1.3);
      drawSoftShadow(370 - camX, islandGroundY - 6, 40, 9, 0.85, 1.4);
      drawSoftShadow(606 - camX, islandGroundY + 5, 32, 8, 0.9, 1.3);
      sprites.drawBuilding(ctx, treeKey, 124 - camX, islandGroundY + 2, isSakura ? 236 : 224, true, Math.sin(time * 1.4) * 0.018);
      sprites.drawBuilding(ctx, treeKey, 370 - camX, islandGroundY - 8, isSakura ? 296 : 286, false, Math.sin(time * 1.6 + 1.5) * 0.016);
      sprites.drawBuilding(ctx, treeKey, 606 - camX, islandGroundY + 4, isSakura ? 232 : 218, false, Math.sin(time * 1.5 + 3.0) * 0.018);

      // Left Landmark: Beach Lighthouse | Mystic Crystal Tower | 3-Tier Vermilion Sakura Pagoda!
      const lhX = Math.round(70 - camX);
      drawSoftShadow(lhX, islandGroundY + 14, 58, 12, 1.0, 1.3);
      sprites.drawBuilding(
        ctx,
        isSakura ? 'sakura_pagoda' : isRawa ? 'rawa_tower' : 'lighthouse',
        lhX,
        islandGroundY + (isSakura ? 14 : 22),
        isSakura ? 286 : 276
      );
      if (isRawa) {
        drawRawaCrystalCluster(148, islandGroundY + 10, 1.05, true);
        drawRawaCrystalCluster(372, islandGroundY + 8, 1.15, false);
        drawRawaCrystalCluster(596, islandGroundY + 12, 1.05, true);
      } else if (isSakura) {
        // Mossy Stone Toro Lanterns & Shishi-Odoshi Bamboo Fountain along the Zen Terrace!
        drawSoftShadow(142 - camX, islandGroundY + 10, 18, 5, 0.9, 0.8);
        sprites.drawSakuraProp(ctx, 'lantern', 142 - camX, islandGroundY + 12, 82);
        drawSoftShadow(372 - camX, islandGroundY + 10, 18, 5, 0.9, 0.8);
        sprites.drawSakuraProp(ctx, 'lantern', 372 - camX, islandGroundY + 12, 82);
        drawSoftShadow(584 - camX, islandGroundY + 12, 26, 6, 0.95, 0.8);
        sprites.drawSakuraProp(ctx, 'fountain', 584 - camX, islandGroundY + 15, 86);
      }

      // Cozy Festive String Lights (Warm Beach | Mystic Crystal | Festive Sakura Shrine Lanterns!)
      drawStringLights(92, islandGroundY - 188, WORLD.rodShopX - 96, islandGroundY - 152, 5, island.id);
      drawStringLights(WORLD.rodShopX + 96, islandGroundY - 152, WORLD.fishShopX - 102, islandGroundY - 148, 6, island.id);
      drawStringLights(WORLD.fishShopX + 102, islandGroundY - 148, WORLD.pierStartX + 34, pierY - 82, 6, island.id);

      // SCALED-UP REAL PNG BUILDINGS + PER-ISLAND UNIQUE CHIBI SHOPKEEPERS!
      drawPNGShop({
        worldX: WORLD.rodShopX,
        groundY: islandGroundY + 2,
        buildingKey: isSakura ? 'sakura_rod_shop' : isRawa ? 'rawa_rod_shop' : 'rod_shop',
        npcKey: isSakura ? 'master_kenji' : isRawa ? 'mbah_kris' : 'pak_tono',
        title: isSakura ? 'KEDAI BAMBU' : isRawa ? 'PONDOK KRISTAL' : 'TOKO JORAN',
        keeperName: isSakura ? 'Master Kenji' : isRawa ? 'Mbah Kristal' : 'Pak Tono',
        accent: isSakura ? '#f472b6' : isRawa ? '#c084fc' : '#fb923c',
        isRodShop: true,
        isNear: isAtRodShop(),
      });

      drawPNGShop({
        worldX: WORLD.fishShopX,
        groundY: islandGroundY + 2,
        buildingKey: isSakura ? 'sakura_fish_shop' : isRawa ? 'rawa_fish_shop' : 'fish_shop',
        npcKey: isSakura ? 'chef_hana' : isRawa ? 'mbok_teratai' : 'bu_sari',
        title: isSakura ? 'WARUNG KOI' : isRawa ? 'PASAR TERATAI' : 'PASAR IKAN',
        keeperName: isSakura ? 'Chef Hana' : isRawa ? 'Mbok Teratai' : 'Bu Sari',
        accent: isSakura ? '#fb7185' : isRawa ? '#2dd4bf' : '#38bdf8',
        isRodShop: false,
        isNear: isAtFishShop(),
      });

      // Area Junction Landmark: Vermilion Torii Gate on Sakura Shrine vs Wooden Signpost on Beach/Rawa!
      const signX = Math.round(WORLD.pierStartX - 20 - camX);
      if (isSakura) {
        drawSoftShadow(signX, pierY + 12, 34, 7, 0.9, 0.9);
        sprites.drawSakuraProp(ctx, 'torii', signX, pierY + 15, 132);
        drawPixelBox(signX - 48, pierY - 126, 96, 16, 'rgba(15, 23, 42, 0.84)', '#f472b6');
        ctx.fillStyle = '#fce7f3';
        ctx.font = `bold 9px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('◀ KUIL | JEMBATAN ▶', signX, pierY - 118);
      } else {
        drawSoftShadow(signX, pierY + 12, 18, 5, 0.85, 0.8);
        const drewSign = sprites.drawDockProp(ctx, 'signpost', signX, pierY + 14, 72);
        if (!drewSign) {
          ctx.fillStyle = '#451a03';
          ctx.fillRect(signX - 2, pierY - 42, 5, 46);
        }
        drawPixelBox(signX - 44, pierY - 68, 88, 16, 'rgba(15, 23, 42, 0.82)', '#b45309');
        ctx.fillStyle = '#fef3c7';
        ctx.font = `bold 9px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('◀ TOKO | DERMAGA ▶', signX, pierY - 60);
      }
    }

    // 4. REAL 16-BIT PNG FISHING DECK (Wooden Pier | Sakura Red Bridge | Goa Crystal Bridge | Goa Lava Obsidian Bridge!)
    const pierDrawX = WORLD.pierStartX - camX;
    const pierDrawW = WORLD.pierEndX - WORLD.pierStartX + 12;
    const pierDrawH = isLava ? 218 : isGoa ? 198 : isSakura ? 190 : 168;
    const pierTopY = isLava ? (pierY - 68) : isGoa ? (pierY - 66) : isSakura ? (pierY - 66) : (pierY - 94);
    const fullWidthBridge = isSakura || isGoa || isLava;
    const shadeW = fullWidthBridge ? Math.max(pierDrawW, width - pierDrawX + 40) : Math.round(pierDrawW - 8);

    // Deep realistic cast shadow directly beneath the pier/bridge on the water/lava
    const pierShade = ctx.createLinearGradient(0, pierY + 18, 0, pierY + 92);
    pierShade.addColorStop(0, 'rgba(4, 15, 34, 0.48)');
    pierShade.addColorStop(0.55, 'rgba(4, 15, 34, 0.22)');
    pierShade.addColorStop(1, 'rgba(4, 15, 34, 0)');
    ctx.fillStyle = pierShade;
    ctx.fillRect(Math.round(pierDrawX + 4), pierY + 18, Math.round(shadeW), 74);

    // REAL PNG Deck (drawn BEFORE foreground boat/portal so travel trigger stays prominent!)
    let drewPier = false;
    if (fullWidthBridge) {
      const segW = 592;
      const d1 = sprites.drawPierDeck(ctx, pierDrawX, pierTopY, segW, pierDrawH, island.id);
      const d2 = sprites.drawPierDeck(ctx, pierDrawX + segW - 2, pierTopY, segW, pierDrawH, island.id);
      drewPier = d1 || d2;
    } else {
      drewPier = sprites.drawPierDeck(ctx, pierDrawX, pierTopY, pierDrawW, pierDrawH, island.id);
    }
    if (!drewPier) {
      drawPixelBox(pierDrawX, pierY, fullWidthBridge ? Math.max(pierDrawW, width - pierDrawX + 40) : pierDrawW, 30, '#92400e', '#451a03', '#b45309');
    }

    // TRAVEL HUB: Magma Portal in Goa Lava | Crystal Portal in Goa Kristal | Wooden Rowboat on Outdoor Islands!
    if (isLava) {
      const portalX = Math.round(WORLD.pierStartX + 74 - camX);
      const portalFootY = pierY + 12;
      worldHotspots.boat = { x: portalX - 66, y: portalFootY - 152, w: 132, h: 158 };
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pPulse = 0.85 + 0.15 * Math.sin(time * 4.5);
      drawRadialGlow(portalX, portalFootY - 76, Math.round(90 * pPulse), 'rgba(249, 115, 22, 0.46)', 'rgba(220, 38, 38, 0.22)');
      ctx.restore();
      drawSoftShadow(portalX, portalFootY, 58, 10, 1.0, 0.8);
      sprites.drawLavaStructure(ctx, 'portal', portalX, portalFootY, 158);
      if (portalX > -80 && portalX < width + 80) {
        drawPixelBox(portalX - 58, portalFootY - 166, 116, 18, 'rgba(15, 23, 42, 0.92)', '#f97316');
        ctx.font = `bold 9px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fed7aa';
        ctx.fillText('🌀 PORTAL MAGMA', portalX, portalFootY - 157);
      }
    } else if (isGoa) {
      const portalX = Math.round(WORLD.pierStartX + 74 - camX);
      const portalFootY = pierY + 12;
      worldHotspots.boat = { x: portalX - 66, y: portalFootY - 152, w: 132, h: 158 };
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pPulse = 0.85 + 0.15 * Math.sin(time * 4.2);
      drawRadialGlow(portalX, portalFootY - 76, Math.round(86 * pPulse), 'rgba(56, 189, 248, 0.42)', 'rgba(168, 85, 247, 0.18)');
      ctx.restore();
      drawSoftShadow(portalX, portalFootY, 58, 10, 1.0, 0.8);
      sprites.drawGoaStructure(ctx, 'portal', portalX, portalFootY, 158);
      if (portalX > -80 && portalX < width + 80) {
        drawPixelBox(portalX - 58, portalFootY - 166, 116, 18, 'rgba(15, 23, 42, 0.90)', '#c084fc');
        ctx.font = `bold 9px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#e9d5ff';
        ctx.fillText('🌀 PORTAL PULAU', portalX, portalFootY - 157);
      }
    } else {
      const boatX = Math.round(WORLD.pierStartX + 172 - camX);
      const boatBob = Math.round(Math.sin(time * 2.1) * 3.5);
      const boatFootY = (isSakura ? (pierY + 132) : (pierY + 116)) + boatBob;
      worldHotspots.boat = { x: boatX - 58, y: boatFootY - 88, w: 116, h: 98 };
      drawSoftShadow(boatX, boatFootY - 8, 48, 9, 0.9, 0.6);
      const drewBoat = sprites.drawDockProp(ctx, 'boat', boatX, boatFootY, 118);
      if (!drewBoat) {
        drawDockedBoat(WORLD.pierStartX + 172, boatFootY - 64);
      } else {
        ctx.fillStyle = 'rgba(224, 242, 254, 0.45)';
        ctx.fillRect(boatX - 44, boatFootY - 10, 88, 3);
      }
      if (boatX > -60 && boatX < width + 60) {
        const tagTxt = '⛵ PINDAH PULAU';
        drawPixelBox(boatX - 54, boatFootY, 108, 17, 'rgba(15, 23, 42, 0.86)', isSakura ? '#f472b6' : '#2dd4bf');
        ctx.font = `bold 9px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = isSakura ? '#fbcfe8' : '#5eead4';
        ctx.fillText(tagTxt, boatX, boatFootY + 9);
      }
    }

    // Deck Props & Ambient Particles per Area!
    if (isLava) {
      drawSoftShadow(WORLD.pierEndX - 38 - camX, pierY + 12, 20, 5, 0.9, 0.7);
      sprites.drawLavaProp(ctx, 'brazier', WORLD.pierEndX - 38 - camX, pierY + 14, 96);
      // Rising glowing orange-gold volcanic fire embers inside Goa Lava!
      for (const ff of rawaFireflies) {
        const fx = Math.round(ff.x + Math.sin(time * 1.4 + ff.phase) * 20 - camX);
        if (fx < -10 || fx > width + 10) continue;
        const fy = Math.round(((ff.yBase * height - time * 18) % (height * 0.78) + height * 0.78) % (height * 0.78));
        const alpha = 0.45 + 0.50 * Math.abs(Math.sin(time * 4.0 + ff.phase));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = ff.phase % 2 > 1 ? '#fde047' : '#fb923c';
        ctx.fillRect(fx, fy, 3, 3);
        ctx.restore();
      }
    } else if (isGoa) {
      drawSoftShadow(WORLD.pierEndX - 38 - camX, pierY + 12, 20, 5, 0.9, 0.7);
      sprites.drawGoaProp(ctx, 'lantern', WORLD.pierEndX - 38 - camX, pierY + 14, 92);
      // Drifting glowing bioluminescent cyan & violet crystal dust motes inside Goa Kristal!
      for (const ff of rawaFireflies) {
        const fx = Math.round(ff.x + Math.sin(time * 1.1 + ff.phase) * 18 - camX);
        if (fx < -10 || fx > width + 10) continue;
        const fy = Math.round(ff.yBase * height + Math.cos(time * 1.6 + ff.phase) * 14);
        const alpha = 0.35 + 0.55 * Math.abs(Math.sin(time * 2.8 + ff.phase));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = ff.phase % 2 > 1 ? '#38bdf8' : '#c084fc';
        ctx.fillRect(fx, fy, 3, 3);
        ctx.restore();
      }
    } else if (isSakura) {
      drawSoftShadow(WORLD.pierStartX + 44 - camX, pierY + 12, 18, 5, 0.9, 0.7);
      sprites.drawSakuraProp(ctx, 'lantern', WORLD.pierStartX + 44 - camX, pierY + 14, 78);
      drawSoftShadow(WORLD.pierEndX - 38 - camX, pierY + 12, 18, 5, 0.9, 0.7);
      sprites.drawSakuraProp(ctx, 'lantern', WORLD.pierEndX - 38 - camX, pierY + 14, 78);
      // Drifting Pink Cherry Blossom Petals fluttering in the spring breeze!
      for (const pt of sakuraPetals) {
        const px = ((pt.x + time * pt.speedX + Math.sin(time * 2.2 + pt.phase) * 18) % WORLD.width) - camX;
        if (px < -12 || px > width + 12) continue;
        const py = ((pt.yRatio * height + time * pt.speedY) % (height * 0.78));
        ctx.save();
        ctx.globalAlpha = 0.85;
        ctx.fillStyle = pt.color;
        ctx.fillRect(Math.round(px), Math.round(py), pt.size, Math.max(2, pt.size - 1));
        ctx.restore();
      }
    } else {
      drawSoftShadow(WORLD.pierStartX + 66 - camX, pierY + 12, 24, 6, 0.95, 0.7);
      sprites.drawDockProp(ctx, 'barrel', WORLD.pierStartX + 66 - camX, pierY + 14, 58);
      if (isRawa) {
        drawRawaCrystalCluster(WORLD.pierStartX + 26, pierY + 14, 1.05, false);
        drawRawaCrystalCluster(WORLD.pierEndX - 38, pierY + 14, 1.2, true);
        // Drifting mystic firefly sparkles over Pulau Rawa Kristal
        for (const ff of rawaFireflies) {
          const fx = Math.round(ff.x + Math.sin(time * 1.4 + ff.phase) * 14 - camX);
          if (fx < -10 || fx > width + 10) continue;
          const fy = Math.round(ff.yBase * height + Math.cos(time * 1.9 + ff.phase) * 10);
          const alpha = 0.40 + 0.50 * Math.abs(Math.sin(time * 3.2 + ff.phase));
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = ff.color;
          ctx.fillRect(fx, fy, 3, 3);
          ctx.restore();
        }
      }
    }

    // Tap-to-walk destination marker
    if (player.walkTargetX !== null && fishing.phase === 'idle') {
      const tx = Math.round(player.walkTargetX - camX);
      const bounce = Math.round(Math.sin(time * 10) * 3);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(tx - 6, pierY + 4 + bounce, 12, 4);
      ctx.fillRect(tx - 3, pierY + 8 + bounce, 6, 3);
    }

    // 5. PER-ISLAND HANGOUT PEER CHIBIS ON PIER (Mika & Raka on Chibi | Luna & Kiko on Rawa!)
    for (const peer of peers) {
      if (peer.island !== island.id) continue;
      const px = Math.round(peer.worldX - camX);
      if (px < -90 || px > width + 90) continue;

      const bob = Math.round(Math.sin(time * 2.5 + peer.phaseOffset) * 1.5);
      const footY = pierY + 12;
      const peerSize = 82;

      // Soft elliptical contact + cast shadow under peer
      drawSoftShadow(px, pierY + 9, 22, 6, 1.0, 0.7);

      sprites.drawNPC(ctx, peer.npcKey, px, footY + bob, peerSize, false);

      // REAL PNG Fishing Rod in peer's hand + fishing line!
      const peerRod = sprites.drawHeldRod(ctx, peer.rodId || 'carbon', px + 14, footY - 26 + bob, 66, 1, 0.08);

      const peerBobberX = px + 26;
      const peerBobberY = Math.round(pierY + 102 + Math.sin(time * 3 + peer.phaseOffset) * 3);
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.58)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(peerRod.tipX, peerRod.tipY);
      ctx.lineTo(peerBobberX, peerBobberY);
      ctx.stroke();

      ctx.fillStyle = '#f87171';
      ctx.fillRect(peerBobberX - 3, peerBobberY - 3, 6, 6);

      ctx.font = `bold 10px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.80)';
      ctx.fillRect(px - 26, footY - peerSize - 10 + bob, 52, 14);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(peer.name, px, footY - peerSize - 2 + bob);

      // Frameless spinning upward fish animation above NPC hangout peer (no white frame!)
      if (peer.bubbleDuration > 0 && peer.bubbleSpecies) {
        const elapsed = peer._catchElapsed ?? (3.5 - peer.bubbleDuration);
        drawFramelessPeerCatch(
          peer.bubbleSpecies,
          peer.bubbleKg || 1,
          peerBobberX,
          peerBobberY,
          px,
          footY - peerSize - 44 + bob,
          elapsed,
          peer._catchTotal || 3.5
        );
      }
    }

    // 5b. LIVE ONLINE MULTIPLAYER PLAYERS (Same-island players only! Online count & Room Chat remain 1 unified server!)
    const remotePlayers = net.getRemotePlayers();
    for (const rp of remotePlayers) {
      if ((rp.islandId || 'chibi') !== island.id) continue;
      const rx = Math.round(rp.displayX - camX);
      if (rx < -90 || rx > width + 90) continue;

      const isRpHappy = rp.happyTimer > 0;
      const isRpReeling = isReelingPhase(rp.fishingPhase);
      const rpBossRarity = getBossRarityFromPhase(rp.fishingPhase);
      const isRpBite = rp.fishingPhase === 'bite';
      const isRpCasting = (rp.fishingPhase === 'casting' && (rp._castAnim ?? 1) < 1) || isRpBite;
      const isRpMoving = rp.isWalking || Math.abs(rp.x - rp.displayX) > 2.5;
      const rpFrame = isRpHappy
        ? PLAYER_FRAMES.HAPPY
        : isRpReeling
          ? PLAYER_FRAMES.REEL
          : isRpCasting
            ? PLAYER_FRAMES.CAST
            : isRpMoving
              ? WALK_CYCLE[Math.floor(rp.walkAnim) % WALK_CYCLE.length]
              : ((time + rp.phaseOffset) % 3.6) > 3.25
                ? PLAYER_FRAMES.IDLE_2
                : PLAYER_FRAMES.IDLE_1;

      const bossShakeBoost = rpBossRarity === 'secret' ? 1.85 : rpBossRarity === 'mythic' ? 1.5 : 1.0;
      const rpReelShakeY = isRpReeling ? Math.round(Math.sin(time * 22 + rp.phaseOffset) * 2.4 * bossShakeBoost) : 0;
      const rpReelShakeX = isRpReeling ? Math.round(Math.cos(time * 20 + rp.phaseOffset) * 1.4 * bossShakeBoost) : 0;
      const rpBob = isRpHappy
        ? -Math.abs(Math.round(Math.sin(time * 9) * 7))
        : isRpMoving
          ? -Math.abs(Math.round(Math.sin(rp.walkAnim * 2) * 3))
          : isRpReeling
            ? rpReelShakeY
            : Math.round(Math.sin(time * 2.8 + rp.phaseOffset) * 1.2);

      const rpFootY = pierY + 12;
      const rpSize = 78;
      const rpDrawX = rx + rpReelShakeX;
      if (rp.petId) {
        drawCompanionPet(rp.petId, rp.petX ?? (rp.displayX - rp.facing * 42), pierY, isRpMoving, rp.facing, rp.phaseOffset);
      }
      drawSoftShadow(rx, pierY + 9, 22, 6, 1.0, 0.72);
      sprites.drawPlayer(ctx, rpFrame, rpDrawX, rpFootY + rpBob, rpSize, rp.facing < 0, rp.characterId);
      remotePlayerHotspots.push({
        x: rx - 28,
        y: rpFootY - rpSize - 16,
        w: 56,
        h: rpSize + 20,
        peer: rp,
      });

      // Rod is HIDDEN when holding a fish OR when walking on the island; visible on the pier!
      const rpOnPier = rp.displayX >= WORLD.pierStartX + 14;
      const rpHasHeldFish = Boolean(rp.heldFish && rp.heldFish.species);
      const rpShowRod = !isRpHappy && !rpHasHeldFish && (rpOnPier || (rp.fishingPhase && rp.fishingPhase !== 'idle'));

      if (rpShowRod) {
        const rpHandX = rpDrawX + rp.facing * (isRpReeling ? 15 : isRpCasting ? 18 : 13);
        const rpHandY = rpFootY - 24 + rpBob;
        const rpAngle = isRpReeling
          ? (-0.36 + Math.sin(time * 19 + rp.phaseOffset) * 0.11)
          : isRpCasting
            ? 0.28
            : 0.04;
        const rpRod = sprites.drawHeldRod(ctx, rp.rodId || 'bamboo', rpHandX, rpHandY, 68, rp.facing, rpAngle, rp.rodSkinId || 'none');

        if (rp.fishingPhase && rp.fishingPhase !== 'idle') {
          const fallbackWaterX = clamp(
            rp.bobberX > 0 ? rp.bobberX : (rp.displayX + rp.facing * 26),
            WORLD.pierStartX + 34,
            WORLD.pierEndX - 14
          );
          const fallbackWaterY = resolveRemoteBobberWaterY(rp.bobberY, pierY, height, rp.phaseOffset || 0);
          const rbx = Math.round((rp._visBobberX ?? fallbackWaterX) - camX);
          const rby = Math.round(rp._visBobberY ?? fallbackWaterY);
          const rpBobberId = rp.bobberId || 'classic';
          ctx.strokeStyle = rpBossRarity === 'secret'
            ? '#2dd4bf'
            : rpBossRarity === 'mythic'
              ? '#fb7185'
              : isRpReeling
                ? '#fde047'
                : 'rgba(248, 250, 252, 0.78)';
          ctx.lineWidth = rpBossRarity ? 2.8 : isRpReeling ? 2.1 : 1.5;
          ctx.beginPath();
          ctx.moveTo(rpRod.tipX, rpRod.tipY);
          ctx.quadraticCurveTo((rpRod.tipX + rbx) * 0.5, Math.max(rpRod.tipY, rby) - (isRpReeling ? 4 : 20), rbx, rby);
          ctx.stroke();
          drawBobberSprite(rbx, rby, rpBobberId);

          if (isRpBite) {
            const pulse = 1 + Math.sin(time * 24 + rp.phaseOffset) * 0.12;
            const ax = rbx;
            const ay = rby - 32;
            drawPixelBox(ax - 12 * pulse, ay - 13 * pulse, 24 * pulse, 24 * pulse, '#facc15', '#0f172a');
            ctx.fillStyle = '#dc2626';
            ctx.font = `bold ${Math.round(18 * pulse)}px ${FONT_FAMILY}`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('!', ax, ay - 1);
          }
        }
      }

      // Held fish shown off by remote player (weight-scaled + overhead pose if heavy!)
      const rpHeldInfo = rpHasHeldFish
        ? drawHeldFishOnPlayer(rx, rpFootY, rpSize, rpBob, rp.facing, rp.heldFish)
        : { topY: rpFootY - rpSize + rpBob, isOverhead: false };

      // Online player name badge with green dot (shifts cleanly above overhead fish!)
      const label = rp.name.length > 12 ? rp.name.slice(0, 11) + '…' : rp.name;
      const tagW = Math.max(54, label.length * 7 + 18);
      const rpTagY = rpHeldInfo.topY - 17;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
      ctx.fillRect(Math.round(rx - tagW / 2), rpTagY, tagW, 15);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(Math.round(rx - tagW / 2 + 5), rpTagY + 5, 5, 5);
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#a7f3d0';
      ctx.fillText(label, Math.round(rx - tagW / 2 + 13), rpTagY + 8);

      // Chat speech bubble & frameless spinning upward fish animation above remote player!
      if (rp.chatTimer > 0 && rp.chatText) {
        drawChatBubble(rx, rpTagY, rp.chatText, rp.chatTimer, width);
      }
      if (rp.bubbleDuration > 0 && rp.bubbleSpecies) {
        const elapsed = rp._catchElapsed ?? ((rp._catchTotal || 3.8) - rp.bubbleDuration);
        const startSX = (rp._catchStartX ?? (rp.displayX + rp.facing * 26)) - camX;
        const startSY = rp._catchStartY ?? (pierY + 104);
        const targetY = (rp.chatTimer > 0 && rp.chatText) ? (rpTagY - 82) : (rpTagY - 46);
        drawFramelessPeerCatch(
          rp.bubbleSpecies,
          rp.bubbleKg || 1,
          startSX,
          startSY,
          rx,
          targetY,
          elapsed,
          rp._catchTotal || 3.8
        );
      }
    }

    // 6. PLAYER CHIBI ANGLER (8-Frame Animated PNG + REAL PNG Upgradable Fishing Rod / Held Trophy Fish!)
    const rod = store.getEquippedRod();
    const myHeldFish = store.getHeldFish();
    const playerScreenX = Math.round(player.x - camX);
    const isReeling = fishing.phase === 'reeling';
    const isCasting = fishing.phase === 'casting' || fishing.phase === 'bite';
    const isHappy = activeModal === 'catch' || player.happyTimer > 0;
    const rarityOrder = fishing.hooked ? RARITIES[fishing.hooked.species.rarity].order : 1;

    const frameIdx = getPlayerFrame();
    const walkBounce = player.isWalking ? -Math.abs(Math.round(Math.sin(player.walkAnim * 2) * 3)) : 0;
    const happyJump = isHappy ? -Math.abs(Math.round(Math.sin(time * 9) * 8)) : 0;
    const reelShake = isReeling ? Math.round(Math.sin(time * (18 + rarityOrder * 3)) * (1.2 + rarityOrder * 0.35)) : 0;
    const idleBob = isHappy ? happyJump : player.isWalking ? walkBounce : isReeling ? reelShake : Math.round(Math.sin(time * 3.0) * 1.2);

    const pSize = 78;
    const footY = pierY + 12;

    // Companion Pet walking/floating right beside local player!
    if (store.state.equippedPetId) {
      drawCompanionPet(store.state.equippedPetId, localPetX, pierY, player.isWalking, player.facing, 0);
    }

    // Dynamic contact shadow shrinks smoothly when jumping / bouncing!
    const jumpFactor = clamp(1 - Math.abs(Math.min(0, idleBob)) * 0.05, 0.62, 1.0);
    drawSoftShadow(playerScreenX, pierY + 9, 23 * jumpFactor, 6.5 * jumpFactor, 1.08 * jumpFactor, 0.75);

    const dir = player.facing;
    sprites.drawPlayer(ctx, frameIdx, playerScreenX, footY + idleBob, pSize, dir < 0, store.state.characterId);

    // REAL PNG Fishing Rod: HIDDEN when holding a fish OR when on the island; visible on the pier!
    let rodTipX = playerScreenX + dir * 48;
    let rodTipY = footY - 68 + idleBob;
    const showMyRod = !isHappy && !myHeldFish && (isOnPier() || fishing.phase !== 'idle');
    if (showMyRod) {
      const handX = playerScreenX + dir * (isReeling ? 15 : isCasting ? 18 : 13);
      const handY = footY - 24 + idleBob;
      const rodAngle = isReeling
        ? (-0.32 - rarityOrder * 0.04 + Math.sin(time * 18) * 0.08)
        : isCasting
          ? 0.28
          : 0.04;
      const held = sprites.drawHeldRod(ctx, rod.id, handX, handY, 70, dir, rodAngle, store.state.equippedRodSkinId || 'none');
      rodTipX = held.tipX;
      rodTipY = held.tipY;
    }

    // Held fish shown off by local player (scales by kg; overhead pose when heavy!)
    const myHeldInfo = (!isHappy && myHeldFish && fishing.phase === 'idle')
      ? drawHeldFishOnPlayer(playerScreenX, footY, pSize, idleBob, dir, myHeldFish)
      : { topY: footY - pSize + idleBob, isOverhead: false };

    // Player Name Badge (shifts cleanly above overhead fish!)
    const myTagRaw = store.state.playerName && store.state.playerName !== 'Kamu' ? store.state.playerName : 'KAMU';
    const myTag = myTagRaw.length > 11 ? myTagRaw.slice(0, 10) + '…' : myTagRaw;
    const myTagW = Math.max(60, myTag.length * 7 + 22);
    const myTagY = myHeldInfo.topY - 16;
    ctx.font = `bold 11px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fillRect(Math.round(playerScreenX - myTagW / 2), myTagY, myTagW, 15);
    ctx.fillStyle = '#fde047';
    ctx.fillText(`★ ${myTag}`, playerScreenX, myTagY + 8);

    // Local Player Chat Speech Bubble right above their head!
    const myBubble = net.getLocalChatBubble();
    if (myBubble && myBubble.timer > 0 && myBubble.text) {
      drawChatBubble(playerScreenX, myTagY, myBubble.text, myBubble.timer, width);
    }

    // 7. Ripples
    for (const rp of ripples) {
      const rx = rp.x - camX;
      ctx.strokeStyle = `rgba(224, 242, 254, ${rp.alpha.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(rx, rp.y, rp.r, rp.r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 8. Fishing Line & Bobber
    if (fishing.phase !== 'idle') {
      const bobOffset = fishing.phase === 'waiting'
        ? Math.sin(time * 4.5) * 3
        : fishing.phase === 'bite'
          ? 7 + Math.sin(time * 30) * 3
          : 0;
      const bx = Math.round(fishing.bobberX - camX);
      const by = Math.round(fishing.bobberY + bobOffset);

      const lineColor = isReeling && fishing.hooked
        ? RARITIES[fishing.hooked.species.rarity].color
        : 'rgba(248, 250, 252, 0.90)';
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = isReeling ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(rodTipX, rodTipY);
      const ctrlX = (rodTipX + bx) * 0.5;
      const ctrlY = Math.max(rodTipY, by) - (isReeling ? 4 : 24);
      ctx.quadraticCurveTo(ctrlX, ctrlY, bx, by);
      ctx.stroke();

      drawBobberSprite(bx, by, store.state.equippedBobberId || 'classic');

      // Intense continuous Energy Pillar, Double Counter-Rotating Vortex & Line Crackle during MYTHIC & SECRET reeling!
      if (isReeling && fishing.hooked && RARITIES[fishing.hooked.species.rarity].order >= 6) {
        const isSecret = RARITIES[fishing.hooked.species.rarity].order >= 7;
        const vr = (isSecret ? 54 : 44) + Math.sin(time * 16) * 7;
        const colH = isSecret ? 240 : 185;
        const colW = (isSecret ? 34 : 26) + Math.sin(time * 18) * 6;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Continuous surging vertical energy aura rising from the bobber!
        const auraGrad = ctx.createLinearGradient(bx, by, bx, by - colH);
        auraGrad.addColorStop(0, isSecret ? 'rgba(45, 212, 191, 0.55)' : 'rgba(251, 113, 133, 0.52)');
        auraGrad.addColorStop(0.5, 'rgba(253, 224, 71, 0.24)');
        auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = auraGrad;
        ctx.fillRect(bx - colW * 0.5, by - colH, colW, colH);

        // Live crackling energy arc jumping along the taut fishing line!
        ctx.beginPath();
        for (let s = 0; s <= 6; s++) {
          const sf = s / 6;
          const jx = (s === 0 || s === 6) ? 0 : Math.sin(time * 45 + s * 2.7) * (isSecret ? 9 : 6);
          const jy = (s === 0 || s === 6) ? 0 : Math.cos(time * 42 + s * 3.1) * (isSecret ? 7 : 5);
          const lx = lerp(rodTipX, bx, sf) + jx;
          const ly = lerp(rodTipY, by, sf) + jy;
          if (s === 0) ctx.moveTo(lx, ly);
          else ctx.lineTo(lx, ly);
        }
        ctx.strokeStyle = isSecret ? 'rgba(45, 212, 191, 0.90)' : 'rgba(251, 113, 133, 0.88)';
        ctx.lineWidth = 3.2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Double counter-rotating boss energy rings in the water!
        ctx.translate(bx, by);
        ctx.scale(1, 0.38);
        ctx.save();
        ctx.rotate(time * (isSecret ? 7.5 : 5.2));
        ctx.strokeStyle = isSecret ? 'rgba(45, 212, 191, 0.96)' : 'rgba(251, 113, 133, 0.94)';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.arc(0, 0, vr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          const px = Math.cos(a) * vr * 0.86;
          const py = Math.sin(a) * vr * 0.86;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();

        ctx.rotate(-time * (isSecret ? 6.0 : 4.2));
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, vr * 0.66, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      if (fishing.phase === 'bite') {
        const pulse = 1 + Math.sin(time * 24) * 0.14;
        const ax = bx;
        const ay = by - 36;
        drawPixelBox(ax - 15 * pulse, ay - 16 * pulse, 30 * pulse, 30 * pulse, '#facc15', '#0f172a');
        ctx.fillStyle = '#dc2626';
        ctx.font = `bold ${Math.round(22 * pulse)}px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('!', ax, ay - 1);
      }
    }

    // 9. Particles (square dust & crisp 4-point cosmic stars!)
    for (const pt of particles) {
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      const ptx = Math.round(pt.x - camX);
      const pty = Math.round(pt.y);
      if (pt.shape === 'star') {
        const r = Math.max(2, Math.round(pt.size * 0.9));
        ctx.fillRect(ptx - r, pty - 1, r * 2 + 1, 2);
        ctx.fillRect(ptx - 1, pty - r, 2, r * 2 + 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ptx - 1, pty - 1, 2, 2);
      } else {
        ctx.fillRect(ptx, pty, pt.size, pt.size);
      }
    }
    ctx.globalAlpha = 1;

    // 10. Atmospheric Lighting, Warm Glow Pools & Vignette!
    drawAtmosphericLighting(width, height, horizonY, pierY);

    // 10b. Epic Rod Skin Splashdown VFX (Lightning Strike, Sakura Magic Circle, Sky Beam, Dragon Fire!)
    drawSplashEffects(width, height);

    // 11. Floating Feedback Texts (always bright & readable above lighting!)
    for (const ft of floatTexts) {
      ctx.globalAlpha = clamp(ft.life / ft.maxLife, 0, 1);
      ctx.font = `bold 15px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = '#0f172a';
      ctx.fillText(ft.text, ft.x + 2, ft.y + 2);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function drawSplashEffects(width, height) {
    if (splashEffects.length === 0) return;
    ctx.save();
    for (const fx of splashEffects) {
      const sx = fx.worldX - camX;
      if (sx < -160 || sx > width + 160) continue;
      const p = clamp(1 - fx.life / fx.maxLife, 0, 1);
      const fade = clamp(fx.life / (fx.maxLife * 0.45), 0, 1);

      if (fx.type === 'lightning') {
        const boltAlpha = p < 0.42 ? (1 - p / 0.42) : 0;
        const flashAlpha = p < 0.25 ? (1 - p / 0.25) : 0;

        if (flashAlpha > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          drawRadialGlow(sx, fx.waterY, 88 * (0.6 + p * 1.4), `rgba(186, 230, 253, ${(0.75 * flashAlpha).toFixed(2)})`, `rgba(56, 189, 248, ${(0.32 * flashAlpha).toFixed(2)})`);
          ctx.restore();
        }

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const ringR = 16 + p * 76;
        ctx.strokeStyle = `rgba(56, 189, 248, ${(0.85 * fade).toFixed(2)})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(sx, fx.waterY, ringR, ringR * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.75 * fade).toFixed(2)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(sx, fx.waterY, ringR * 0.68, ringR * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();

        if (boltAlpha > 0.02 && fx.bolt) {
          const topY = -12;
          const drawBoltPath = () => {
            ctx.beginPath();
            fx.bolt.forEach((seg, idx) => {
              const bx = sx + seg.dx * (1 - seg.frac * 0.25);
              const by = lerp(topY, fx.waterY, seg.frac);
              if (idx === 0) ctx.moveTo(bx, by);
              else ctx.lineTo(bx, by);
            });
            ctx.stroke();
          };
          ctx.strokeStyle = `rgba(56, 189, 248, ${(0.65 * boltAlpha).toFixed(2)})`;
          ctx.lineWidth = 11;
          drawBoltPath();
          ctx.strokeStyle = `rgba(253, 224, 71, ${(0.90 * boltAlpha).toFixed(2)})`;
          ctx.lineWidth = 5;
          drawBoltPath();
          ctx.strokeStyle = `rgba(255, 255, 255, ${boltAlpha.toFixed(2)})`;
          ctx.lineWidth = 2.4;
          drawBoltPath();

          for (const br of fx.branches || []) {
            const origin = fx.bolt[br.startIdx];
            if (!origin) continue;
            const ox = sx + origin.dx;
            const oy = lerp(topY, fx.waterY, origin.frac);
            ctx.strokeStyle = `rgba(125, 211, 252, ${(0.85 * boltAlpha).toFixed(2)})`;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(ox, oy);
            ctx.lineTo(ox + br.dx1, oy + br.dy1);
            ctx.lineTo(ox + br.dx2, oy + br.dy2);
            ctx.stroke();
          }
        }
        ctx.restore();
      } else if (fx.type === 'magic') {
        const grow = Math.min(1, p * 3.5);
        const R = 64 * grow;
        const spin = time * 2.9 + p * 3.2;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Soft glowing sakura-gold rising rune pillar
        const pilW = 54 * grow * (1 - p * 0.22);
        const grad = ctx.createLinearGradient(sx, fx.waterY, sx, fx.waterY - 290);
        grad.addColorStop(0, `rgba(244, 114, 182, ${(0.56 * fade).toFixed(2)})`);
        grad.addColorStop(0.5, `rgba(253, 224, 71, ${(0.28 * fade).toFixed(2)})`);
        grad.addColorStop(1, 'rgba(244, 114, 182, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(sx - pilW * 0.5, fx.waterY - 290, pilW, 290);

        // Two expanding pink-gold water shockwave rings
        const mRing = 20 + p * 82;
        ctx.strokeStyle = `rgba(244, 114, 182, ${(0.88 * fade).toFixed(2)})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(sx, fx.waterY, mRing, mRing * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.75 * fade).toFixed(2)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(sx, fx.waterY - p * 44, mRing * 0.72, mRing * 0.26, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Perspective-flattened rotating Sakura Magic Circle + 5-petal blossom!
        ctx.save();
        ctx.translate(sx, fx.waterY);
        ctx.scale(1, 0.38);
        ctx.rotate(spin);

        ctx.strokeStyle = `rgba(244, 114, 182, ${(0.95 * fade).toFixed(2)})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.90 * fade).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.78, 0, Math.PI * 2);
        ctx.stroke();

        // 5 glowing sakura petals inside the circle
        ctx.fillStyle = `rgba(251, 207, 232, ${(0.45 * fade).toFixed(2)})`;
        for (let pk = 0; pk < 5; pk++) {
          const pa = (pk * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.ellipse(Math.cos(pa) * R * 0.38, Math.sin(pa) * R * 0.38, R * 0.26, R * 0.14, pa, 0, Math.PI * 2);
          ctx.fill();
        }

        for (let tri = 0; tri < 2; tri++) {
          ctx.beginPath();
          for (let k = 0; k < 3; k++) {
            const a = (k * Math.PI * 2) / 3 + (tri * Math.PI) / 3;
            const px = Math.cos(a) * R * 0.78;
            const py = Math.sin(a) * R * 0.78;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.strokeStyle = tri === 0
            ? `rgba(251, 207, 232, ${(0.92 * fade).toFixed(2)})`
            : `rgba(253, 224, 71, ${(0.86 * fade).toFixed(2)})`;
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }

        ctx.fillStyle = `rgba(255, 255, 255, ${(0.95 * fade).toFixed(2)})`;
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI * 2) / 6;
          ctx.fillRect(Math.cos(a) * R * 0.89 - 3, Math.sin(a) * R * 0.89 - 3, 6, 6);
        }
        ctx.restore();

        drawRadialGlow(sx, fx.waterY, 76 * fade + 14, `rgba(255, 241, 242, ${(0.72 * fade).toFixed(2)})`, `rgba(244, 114, 182, ${(0.32 * fade).toFixed(2)})`);
        ctx.restore();
      } else if (fx.type === 'beam') {
        const expand = Math.min(1, p * 4.5);
        const beamW = (52 * expand) * (0.45 + 0.55 * fade);
        const coreW = beamW * 0.44;
        const R = 60 * expand;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const bGrad = ctx.createLinearGradient(sx - beamW, 0, sx + beamW, 0);
        bGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        bGrad.addColorStop(0.28, `rgba(56, 189, 248, ${(0.52 * fade).toFixed(2)})`);
        bGrad.addColorStop(0.5, `rgba(254, 240, 138, ${(0.90 * fade).toFixed(2)})`);
        bGrad.addColorStop(0.72, `rgba(56, 189, 248, ${(0.52 * fade).toFixed(2)})`);
        bGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = bGrad;
        ctx.fillRect(sx - beamW, 0, beamW * 2, fx.waterY);

        ctx.fillStyle = `rgba(255, 255, 255, ${(0.92 * fade).toFixed(2)})`;
        ctx.fillRect(sx - coreW * 0.5, 0, coreW, fx.waterY);

        // Rotating Celestial Starlight Circle at the base of the sky beam!
        ctx.save();
        ctx.translate(sx, fx.waterY);
        ctx.scale(1, 0.36);
        ctx.rotate(time * 3.4);
        ctx.strokeStyle = `rgba(125, 211, 252, ${(0.92 * fade).toFixed(2)})`;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.88 * fade).toFixed(2)})`;
        ctx.lineWidth = 2.0;
        for (let sq = 0; sq < 2; sq++) {
          ctx.beginPath();
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2 + (sq * Math.PI) / 4;
            const px = Math.cos(a) * R * 0.82;
            const py = Math.sin(a) * R * 0.82;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
        ctx.restore();

        // 3 Rising Starlight Rings climbing up the beam!
        for (let ri = 0; ri < 3; ri++) {
          const ringY = fx.waterY - p * (145 + ri * 65) - ri * 12;
          const ringR = (26 + ri * 8) + p * 32;
          ctx.strokeStyle = ri % 2 === 0
            ? `rgba(254, 240, 138, ${(0.92 * fade).toFixed(2)})`
            : `rgba(125, 211, 252, ${(0.86 * fade).toFixed(2)})`;
          ctx.lineWidth = 3.2 - ri * 0.5;
          ctx.beginPath();
          ctx.ellipse(sx, ringY, ringR, ringR * 0.34, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        drawRadialGlow(sx, fx.waterY, 88 * fade + 18, `rgba(255, 255, 255, ${(0.82 * fade).toFixed(2)})`, `rgba(253, 224, 71, ${(0.36 * fade).toFixed(2)})`);
        const r1 = 20 + p * 92;
        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.92 * fade).toFixed(2)})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(sx, fx.waterY, r1, r1 * 0.35, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (fx.type === 'dragon') {
        // GRAND GOLDEN INFERNO DRAGON VFX: Rotating Imperial Magic Circle + Full-Sky Molten Pillar + Helical Fire Ribbons + 4 Fire Rings!
        const grow = Math.min(1, p * 3.8);
        const R = 74 * grow;
        const spin = time * 3.8 + p * 4.2;
        const colW = (52 * grow) * (0.45 + 0.55 * fade);
        const coreW = colW * 0.44;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // 1. Towering Full-Sky Molten Gold & Crimson Dragon Beam Pillar
        const dBeam = ctx.createLinearGradient(sx - colW, 0, sx + colW, 0);
        dBeam.addColorStop(0, 'rgba(220, 38, 38, 0)');
        dBeam.addColorStop(0.24, `rgba(239, 68, 68, ${(0.52 * fade).toFixed(2)})`);
        dBeam.addColorStop(0.5, `rgba(253, 224, 71, ${(0.92 * fade).toFixed(2)})`);
        dBeam.addColorStop(0.76, `rgba(239, 68, 68, ${(0.52 * fade).toFixed(2)})`);
        dBeam.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = dBeam;
        ctx.fillRect(sx - colW, 0, colW * 2, fx.waterY);

        // Blinding white-gold inner core
        ctx.fillStyle = `rgba(255, 251, 235, ${(0.88 * fade).toFixed(2)})`;
        ctx.fillRect(sx - coreW * 0.5, 0, coreW, fx.waterY);

        // 2. Twin Helical Dragon Flame Ribbons twisting up into the sky!
        for (let strand = 0; strand < 2; strand++) {
          ctx.beginPath();
          for (let step = 0; step <= 26; step++) {
            const frac = step / 26;
            const hy = fx.waterY - frac * (fx.waterY * 0.92);
            const twist = frac * Math.PI * 5 - time * 11 + strand * Math.PI;
            const hx = sx + Math.sin(twist) * (34 * grow * (1 - frac * 0.35));
            if (step === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.strokeStyle = strand === 0
            ? `rgba(253, 224, 71, ${(0.92 * fade).toFixed(2)})`
            : `rgba(249, 115, 22, ${(0.88 * fade).toFixed(2)})`;
          ctx.lineWidth = strand === 0 ? 4.5 : 3.2;
          ctx.stroke();
        }

        // 3. Rotating Imperial Dragon Magic Circle directly beneath on the water surface!
        ctx.save();
        ctx.translate(sx, fx.waterY);
        ctx.scale(1, 0.38);
        ctx.rotate(spin);

        // Triple concentric golden-crimson rune rings
        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.96 * fade).toFixed(2)})`;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(239, 68, 68, ${(0.92 * fade).toFixed(2)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.80, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.88 * fade).toFixed(2)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, R * 0.54, 0, Math.PI * 2);
        ctx.stroke();

        // 8-Pointed Imperial Dragon Star (two interlocking squares!)
        for (let sq = 0; sq < 2; sq++) {
          ctx.beginPath();
          for (let k = 0; k < 4; k++) {
            const a = (k * Math.PI) / 2 + (sq * Math.PI) / 4;
            const px = Math.cos(a) * R * 0.80;
            const py = Math.sin(a) * R * 0.80;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.strokeStyle = sq === 0
            ? `rgba(253, 224, 71, ${(0.94 * fade).toFixed(2)})`
            : `rgba(251, 146, 60, ${(0.90 * fade).toFixed(2)})`;
          ctx.lineWidth = 2.6;
          ctx.stroke();
        }

        // 8 glowing ruby-gold rune nodes around outer rim
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI * 2) / 8;
          ctx.fillStyle = k % 2 === 0
            ? `rgba(255, 255, 255, ${(0.98 * fade).toFixed(2)})`
            : `rgba(251, 146, 60, ${(0.95 * fade).toFixed(2)})`;
          ctx.fillRect(Math.cos(a) * R * 0.90 - 4, Math.sin(a) * R * 0.90 - 4, 8, 8);
        }
        ctx.restore();

        // 4. Four Expanding Molten Fire Shockwave Rings soaring upward!
        for (let ri = 0; ri < 4; ri++) {
          const ringY = fx.waterY - p * (150 + ri * 62) - ri * 14;
          const ringR = (30 + ri * 12) * (1 - p * 0.20) + p * 38;
          ctx.strokeStyle = ri % 2 === 0
            ? `rgba(253, 224, 71, ${(0.95 * fade).toFixed(2)})`
            : `rgba(239, 68, 68, ${(0.90 * fade).toFixed(2)})`;
          ctx.lineWidth = 3.8 - ri * 0.5;
          ctx.beginPath();
          ctx.ellipse(sx, ringY, ringR, ringR * 0.34, 0, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 5. Blazing impact flash dome on the water
        drawRadialGlow(sx, fx.waterY, 108 * fade + 22, `rgba(255, 251, 235, ${(0.88 * fade).toFixed(2)})`, `rgba(239, 68, 68, ${(0.42 * fade).toFixed(2)})`);
        ctx.restore();
      } else if (fx.type === 'cosmic_crystal') {
        // SUPERCHARGED TIER-6 JORAN KRISTAL KOSMIK VFX:
        // 1) Triple counter-rotating cosmic magic circle on the water beneath the bobber
        // 2) Grand Left & Right tilted diagonal magic circles aiming straight at the bobber
        // 3) Twin supercharged diagonal energy beams + spiraling plasma ribbons -> bobber
        // 4) HUGE multi-layered SPHERICAL cosmic nova explosion (membulat, BUKAN pillar!) + cosmic stars & dust!
        const grow = Math.min(1, p * 4.6);
        const beamAlpha = p < 0.78 ? clamp(1 - Math.max(0, p - 0.28) / 0.50, 0, 1) : 0;
        const sphereT = clamp((p - 0.05) / 0.68, 0, 1);
        const sphereEase = 1 - Math.pow(1 - sphereT, 3);
        const sphereFade = clamp((1 - p) / 0.62, 0, 1);
        const flashAlpha = p >= 0.05 && p < 0.24 ? (1 - (p - 0.05) / 0.19) : 0;
        const waterR = 96 * grow;
        const spin = time * 4.2 + p * 4.8;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // 1. Triple Counter-Rotating Cosmic Magic Circle on the water beneath the bobber!
        ctx.save();
        ctx.translate(sx, fx.waterY);
        ctx.scale(1, 0.38);

        // Outer spinning cyan-violet rune rings + 12 celestial ticks
        ctx.save();
        ctx.rotate(spin);
        ctx.strokeStyle = `rgba(34, 211, 238, ${(0.98 * fade).toFixed(2)})`;
        ctx.lineWidth = 4.4;
        ctx.beginPath();
        ctx.arc(0, 0, waterR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(192, 132, 252, ${(0.94 * fade).toFixed(2)})`;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.arc(0, 0, waterR * 0.84, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.88 * fade).toFixed(2)})`;
        ctx.lineWidth = 2.0;
        for (let k = 0; k < 12; k++) {
          const a = (k * Math.PI * 2) / 12;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * waterR * 0.84, Math.sin(a) * waterR * 0.84);
          ctx.lineTo(Math.cos(a) * waterR * 1.0, Math.sin(a) * waterR * 1.0);
          ctx.stroke();
        }
        // 8 bright diamond crystal nodes around the outer ring
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI * 2) / 8;
          ctx.fillStyle = k % 2 === 0
            ? `rgba(255, 255, 255, ${(0.98 * fade).toFixed(2)})`
            : `rgba(232, 121, 249, ${(0.95 * fade).toFixed(2)})`;
          ctx.fillRect(Math.cos(a) * waterR * 0.92 - 4, Math.sin(a) * waterR * 0.92 - 4, 8, 8);
        }
        ctx.restore();

        // Inner counter-rotating hexagram + 8-pointed star sigil
        ctx.save();
        ctx.rotate(-spin * 1.35);
        ctx.strokeStyle = `rgba(125, 211, 252, ${(0.92 * fade).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, waterR * 0.56, 0, Math.PI * 2);
        ctx.stroke();
        for (let tri = 0; tri < 2; tri++) {
          ctx.beginPath();
          for (let k = 0; k < 3; k++) {
            const a = (k * Math.PI * 2) / 3 + (tri * Math.PI) / 3;
            const px = Math.cos(a) * waterR * 0.82;
            const py = Math.sin(a) * waterR * 0.82;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.strokeStyle = tri === 0
            ? `rgba(56, 189, 248, ${(0.96 * fade).toFixed(2)})`
            : `rgba(253, 224, 71, ${(0.92 * fade).toFixed(2)})`;
          ctx.lineWidth = 2.6;
          ctx.stroke();
        }
        ctx.restore();
        ctx.restore();

        // 2 & 3. Grand Left & Right Tilted Diagonal Magic Circles + Supercharged Twin Energy Beams!
        const origins = [
          { ox: sx - 118, oy: fx.waterY - 104, side: -1 },
          { ox: sx + 118, oy: fx.waterY - 104, side: 1 },
        ];
        for (const orig of origins) {
          const dx = sx - orig.ox;
          const dy = fx.waterY - orig.oy;
          const dist = Math.hypot(dx, dy) || 1;
          const nx = -dy / dist;
          const ny = dx / dist;
          const aimAngle = Math.atan2(dy, dx);
          const circleR = 54 * grow;

          // Radiant cosmic charge aura behind each tilted magic circle
          drawRadialGlow(
            orig.ox,
            orig.oy,
            56 * grow,
            `rgba(255, 255, 255, ${(0.76 * fade).toFixed(2)})`,
            `rgba(168, 85, 247, ${(0.42 * fade).toFixed(2)})`
          );

          // Tilted diagonal magic circle aiming straight toward the bobber
          ctx.save();
          ctx.translate(orig.ox, orig.oy);
          ctx.rotate(aimAngle);
          ctx.scale(0.42, 1.0);

          // Outer spinning ring + 6 crystal sigil nodes
          ctx.save();
          ctx.rotate(orig.side * spin * 1.5);
          ctx.strokeStyle = `rgba(232, 121, 249, ${(0.98 * fade).toFixed(2)})`;
          ctx.lineWidth = 5.0;
          ctx.beginPath();
          ctx.arc(0, 0, circleR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(34, 211, 238, ${(0.96 * fade).toFixed(2)})`;
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.arc(0, 0, circleR * 0.78, 0, Math.PI * 2);
          ctx.stroke();

          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI * 2) / 6;
            ctx.fillStyle = `rgba(255, 255, 255, ${(0.96 * fade).toFixed(2)})`;
            ctx.fillRect(Math.cos(a) * circleR * 0.89 - 4, Math.sin(a) * circleR * 0.89 - 4, 8, 8);
          }
          ctx.restore();

          // Inner counter-spinning 6-point cosmic star inside tilted portal
          ctx.save();
          ctx.rotate(-orig.side * spin * 2.0);
          for (let tri = 0; tri < 2; tri++) {
            ctx.beginPath();
            for (let k = 0; k < 3; k++) {
              const a = (k * Math.PI * 2) / 3 + (tri * Math.PI) / 3;
              const px = Math.cos(a) * circleR * 0.76;
              const py = Math.sin(a) * circleR * 0.76;
              if (k === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.strokeStyle = tri === 0
              ? `rgba(254, 240, 138, ${(0.94 * fade).toFixed(2)})`
              : `rgba(125, 211, 252, ${(0.92 * fade).toFixed(2)})`;
            ctx.lineWidth = 2.6;
            ctx.stroke();
          }
          ctx.restore();
          ctx.restore();

          // Supercharged 4-Layer Diagonal Energy Beam + Spiraling Plasma Ribbon -> Bobber!
          if (beamAlpha > 0.02) {
            const reach = clamp(p * 9.5, 0, 1);
            const bx2 = lerp(orig.ox, sx, reach);
            const by2 = lerp(orig.oy, fx.waterY, reach);
            const pulseW = 1 + 0.16 * Math.sin(time * 38 + orig.side);
            ctx.lineCap = 'round';

            ctx.strokeStyle = `rgba(147, 51, 234, ${(0.52 * beamAlpha).toFixed(2)})`;
            ctx.lineWidth = (28 * beamAlpha + 6) * pulseW;
            ctx.beginPath();
            ctx.moveTo(orig.ox, orig.oy);
            ctx.lineTo(bx2, by2);
            ctx.stroke();

            ctx.strokeStyle = `rgba(232, 121, 249, ${(0.72 * beamAlpha).toFixed(2)})`;
            ctx.lineWidth = (18 * beamAlpha + 4) * pulseW;
            ctx.beginPath();
            ctx.moveTo(orig.ox, orig.oy);
            ctx.lineTo(bx2, by2);
            ctx.stroke();

            ctx.strokeStyle = `rgba(34, 211, 238, ${(0.94 * beamAlpha).toFixed(2)})`;
            ctx.lineWidth = (10 * beamAlpha + 2.5) * pulseW;
            ctx.beginPath();
            ctx.moveTo(orig.ox, orig.oy);
            ctx.lineTo(bx2, by2);
            ctx.stroke();

            ctx.strokeStyle = `rgba(255, 255, 255, ${(0.98 * beamAlpha).toFixed(2)})`;
            ctx.lineWidth = (4.5 * beamAlpha + 1.2) * pulseW;
            ctx.beginPath();
            ctx.moveTo(orig.ox, orig.oy);
            ctx.lineTo(bx2, by2);
            ctx.stroke();

            // Spiraling golden-cyan plasma helix twisting along the diagonal beam!
            ctx.beginPath();
            for (let st = 0; st <= 18; st++) {
              const f = (st / 18) * reach;
              const wave = Math.sin(f * Math.PI * 6 - time * 24) * (12 * beamAlpha) * Math.sin(f * Math.PI);
              const px = lerp(orig.ox, sx, f) + nx * wave;
              const py = lerp(orig.oy, fx.waterY, f) + ny * wave;
              if (st === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.strokeStyle = `rgba(254, 240, 138, ${(0.92 * beamAlpha).toFixed(2)})`;
            ctx.lineWidth = 2.6;
            ctx.stroke();
          }
        }

        // 4. MASSIVE SPHERICAL COSMIC NOVA EXPLOSION (Ledakan Membulat Super Heboh — BUKAN Pillar!)
        if (sphereT > 0) {
          const cy = fx.waterY - 6;
          const blastR = 24 + sphereEase * 124;

          // Blinding initial spherical core flash
          if (flashAlpha > 0.02) {
            drawRadialGlow(
              sx,
              cy,
              blastR * 1.35,
              `rgba(255, 255, 255, ${(0.95 * flashAlpha).toFixed(2)})`,
              `rgba(56, 189, 248, ${(0.55 * flashAlpha).toFixed(2)})`
            );
          }

          // Multi-stop spherical nebula plasma explosion dome
          const domeGrad = ctx.createRadialGradient(sx, cy, 3, sx, cy, blastR);
          domeGrad.addColorStop(0, `rgba(255, 255, 255, ${(0.98 * sphereFade).toFixed(2)})`);
          domeGrad.addColorStop(0.22, `rgba(254, 240, 138, ${(0.82 * sphereFade).toFixed(2)})`);
          domeGrad.addColorStop(0.45, `rgba(34, 211, 238, ${(0.76 * sphereFade).toFixed(2)})`);
          domeGrad.addColorStop(0.72, `rgba(168, 85, 247, ${(0.52 * sphereFade).toFixed(2)})`);
          domeGrad.addColorStop(0.90, `rgba(232, 121, 249, ${(0.28 * sphereFade).toFixed(2)})`);
          domeGrad.addColorStop(1, 'rgba(124, 58, 237, 0)');
          ctx.fillStyle = domeGrad;
          ctx.beginPath();
          ctx.arc(sx, cy, blastR, 0, Math.PI * 2);
          ctx.fill();

          // 12 Symmetrical Radial Star-Nova Energy Spikes bursting spherically from center!
          ctx.save();
          ctx.translate(sx, cy);
          ctx.rotate(time * 1.6);
          const spikeLen = blastR * 1.18;
          for (let si = 0; si < 12; si++) {
            const a = (si * Math.PI * 2) / 12;
            const len = si % 2 === 0 ? spikeLen : spikeLen * 0.72;
            const baseW = si % 2 === 0 ? 7 : 4.5;
            ctx.save();
            ctx.rotate(a);
            ctx.fillStyle = si % 3 === 0
              ? `rgba(254, 240, 138, ${(0.62 * sphereFade).toFixed(2)})`
              : si % 3 === 1
                ? `rgba(125, 211, 252, ${(0.62 * sphereFade).toFixed(2)})`
                : `rgba(232, 121, 249, ${(0.54 * sphereFade).toFixed(2)})`;
            ctx.beginPath();
            ctx.moveTo(0, -baseW);
            ctx.lineTo(len, 0);
            ctx.lineTo(0, baseW);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }
          ctx.restore();

          // 3 Staggered Concentric Spherical Shockwave Shells!
          ctx.strokeStyle = `rgba(125, 211, 252, ${(0.96 * sphereFade).toFixed(2)})`;
          ctx.lineWidth = 4.4;
          ctx.beginPath();
          ctx.arc(sx, cy, blastR * 1.04, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(232, 121, 249, ${(0.90 * sphereFade).toFixed(2)})`;
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.arc(sx, cy, blastR * 0.80, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 255, ${(0.88 * sphereFade).toFixed(2)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(sx, cy, blastR * 0.52, 0, Math.PI * 2);
          ctx.stroke();

          // 2 Crossing Tilted Cosmic Orbital Rings (Supernova Galaxy Rings!)
          for (const tilt of [-0.42, 0.42]) {
            ctx.save();
            ctx.translate(sx, cy);
            ctx.rotate(tilt + (tilt < 0 ? p * 0.65 : -p * 0.65));
            ctx.strokeStyle = tilt < 0
              ? `rgba(254, 240, 138, ${(0.92 * sphereFade).toFixed(2)})`
              : `rgba(56, 189, 248, ${(0.90 * sphereFade).toFixed(2)})`;
            ctx.lineWidth = 3.0;
            ctx.beginPath();
            ctx.ellipse(0, 0, blastR * 1.18, blastR * 0.34, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
        ctx.restore();
      } else if (fx.type === 'lava_magma') {
        // TIER-7 JORAN MAGMA PURBA VFX:
        // Cracked Volcanic Caldera Rune Ring + 3 Diagonal Fire Meteors + Spherical Magma Eruption Nova!
        const grow = Math.min(1, p * 4.5);
        const meteorT = clamp(p / 0.28, 0, 1);
        const blastT = clamp((p - 0.10) / 0.65, 0, 1);
        const blastEase = 1 - Math.pow(1 - blastT, 3);
        const blastFade = clamp((1 - p) / 0.60, 0, 1);
        const calderaR = 94 * grow;
        const spin = time * 3.4 + p * 3.8;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // 1. Glowing Cracked Volcanic Caldera Rune Circle beneath the bobber
        ctx.save();
        ctx.translate(sx, fx.waterY);
        ctx.scale(1, 0.38);
        ctx.rotate(spin);
        ctx.strokeStyle = `rgba(249, 115, 22, ${(0.98 * fade).toFixed(2)})`;
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.arc(0, 0, calderaR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(253, 224, 71, ${(0.94 * fade).toFixed(2)})`;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(0, 0, calderaR * 0.78, 0, Math.PI * 2);
        ctx.stroke();

        // 8 Volcanic Caldera Cracks radiating outward
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI * 2) / 8;
          ctx.strokeStyle = k % 2 === 0
            ? `rgba(254, 240, 138, ${(0.94 * fade).toFixed(2)})`
            : `rgba(239, 68, 68, ${(0.90 * fade).toFixed(2)})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * calderaR * 0.36, Math.sin(a) * calderaR * 0.36);
          ctx.lineTo(Math.cos(a + 0.14) * calderaR * 0.68, Math.sin(a + 0.14) * calderaR * 0.68);
          ctx.lineTo(Math.cos(a) * calderaR * 1.04, Math.sin(a) * calderaR * 1.04);
          ctx.stroke();
        }
        ctx.restore();

        // 2. Three Blazing Magma Meteors streaking diagonally down into the bobber!
        if (meteorT < 1) {
          const meteors = [
            { ox: sx - 135, oy: fx.waterY - 190 },
            { ox: sx + 125, oy: fx.waterY - 180 },
            { ox: sx - 25,  oy: fx.waterY - 210 },
          ];
          const mAlpha = 1 - meteorT * 0.4;
          for (const m of meteors) {
            const mx2 = lerp(m.ox, sx, meteorT);
            const my2 = lerp(m.oy, fx.waterY, meteorT);
            const tailT = Math.max(0, meteorT - 0.38);
            const mx1 = lerp(m.ox, sx, tailT);
            const my1 = lerp(m.oy, fx.waterY, tailT);

            ctx.lineCap = 'round';
            ctx.strokeStyle = `rgba(220, 38, 38, ${(0.65 * mAlpha).toFixed(2)})`;
            ctx.lineWidth = 18;
            ctx.beginPath();
            ctx.moveTo(mx1, my1);
            ctx.lineTo(mx2, my2);
            ctx.stroke();

            ctx.strokeStyle = `rgba(253, 224, 71, ${(0.95 * mAlpha).toFixed(2)})`;
            ctx.lineWidth = 7;
            ctx.beginPath();
            ctx.moveTo(mx1, my1);
            ctx.lineTo(mx2, my2);
            ctx.stroke();

            drawRadialGlow(mx2, my2, 22, 'rgba(255, 255, 255, 0.96)', 'rgba(249, 115, 22, 0.65)');
          }
        }

        // 3. Spherical Molten Caldera Eruption Explosion!
        if (blastT > 0) {
          const cy = fx.waterY - 8;
          const blastR = 26 + blastEase * 128;
          const dome = ctx.createRadialGradient(sx, cy, 4, sx, cy, blastR);
          dome.addColorStop(0, `rgba(255, 255, 255, ${(0.96 * blastFade).toFixed(2)})`);
          dome.addColorStop(0.25, `rgba(254, 240, 138, ${(0.88 * blastFade).toFixed(2)})`);
          dome.addColorStop(0.54, `rgba(249, 115, 22, ${(0.70 * blastFade).toFixed(2)})`);
          dome.addColorStop(0.82, `rgba(220, 38, 38, ${(0.42 * blastFade).toFixed(2)})`);
          dome.addColorStop(1, 'rgba(153, 27, 27, 0)');
          ctx.fillStyle = dome;
          ctx.beginPath();
          ctx.arc(sx, cy, blastR, 0, Math.PI * 2);
          ctx.fill();

          // 3 Volcanic Magma Shockwave Rings + Fiery Flare Spikes
          ctx.strokeStyle = `rgba(254, 240, 138, ${(0.96 * blastFade).toFixed(2)})`;
          ctx.lineWidth = 4.6;
          ctx.beginPath();
          ctx.arc(sx, cy, blastR * 1.02, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(239, 68, 68, ${(0.90 * blastFade).toFixed(2)})`;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(sx, cy, blastR * 0.74, 0, Math.PI * 2);
          ctx.stroke();

          // Tilted molten magma ring
          ctx.save();
          ctx.translate(sx, cy);
          ctx.rotate(0.24 - p * 0.45);
          ctx.strokeStyle = `rgba(251, 146, 60, ${(0.92 * blastFade).toFixed(2)})`;
          ctx.lineWidth = 3.6;
          ctx.beginPath();
          ctx.ellipse(0, 0, blastR * 1.22, blastR * 0.36, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      } else if (fx.type === 'crystal_zap') {
        // Pelampung Kristal Skill: Diagonal Cyan-Violet Lightning Strike into the bobber!
        const boltAlpha = p < 0.72 ? clamp(1 - p / 0.72, 0, 1) : 0;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const ringR = 14 + p * 54;
        ctx.strokeStyle = `rgba(34, 211, 238, ${(0.94 * fade).toFixed(2)})`;
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        ctx.ellipse(sx, fx.waterY, ringR, ringR * 0.38, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(192, 132, 252, ${(0.85 * fade).toFixed(2)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(sx, fx.waterY, ringR * 0.65, ringR * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();

        drawRadialGlow(sx, fx.waterY, 64 * fade + 12, `rgba(224, 242, 254, ${(0.78 * fade).toFixed(2)})`, `rgba(168, 85, 247, ${(0.36 * fade).toFixed(2)})`);

        if (boltAlpha > 0.02 && fx.bolt) {
          const drawDiagBolt = () => {
            ctx.beginPath();
            fx.bolt.forEach((pt, idx) => {
              const bx = pt.wx - camX;
              const by = pt.wy;
              if (idx === 0) ctx.moveTo(bx, by);
              else ctx.lineTo(bx, by);
            });
            ctx.stroke();
          };
          ctx.lineCap = 'round';
          ctx.strokeStyle = `rgba(168, 85, 247, ${(0.68 * boltAlpha).toFixed(2)})`;
          ctx.lineWidth = 10;
          drawDiagBolt();
          ctx.strokeStyle = `rgba(34, 211, 238, ${(0.95 * boltAlpha).toFixed(2)})`;
          ctx.lineWidth = 4.6;
          drawDiagBolt();
          ctx.strokeStyle = `rgba(255, 255, 255, ${boltAlpha.toFixed(2)})`;
          ctx.lineWidth = 2.0;
          drawDiagBolt();

          for (const br of fx.branches || []) {
            ctx.strokeStyle = `rgba(125, 211, 252, ${(0.88 * boltAlpha).toFixed(2)})`;
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(br.x0 - camX, br.y0);
            ctx.lineTo(br.x1 - camX, br.y1);
            ctx.lineTo(br.x2 - camX, br.y2);
            ctx.stroke();
          }
        }
        ctx.restore();
      } else if (fx.type === 'boss_mythic' || fx.type === 'boss_secret') {
        // EPIC MYTHIC / SECRET BOSS EXPLOSION (Sky Beam + Magic Circle + Secret Anomaly Lightning!)
        const isSecret = fx.type === 'boss_secret';
        const grow = Math.min(1, p * 4.5);
        const mult = fx.isFinisher ? 1.32 : 0.95;
        const beamW = (46 * mult * grow) * (0.45 + 0.55 * fade);
        const R = 64 * mult * grow;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Sky-piercing Rarity Pillar Beam
        const bGrad = ctx.createLinearGradient(sx - beamW, 0, sx + beamW, 0);
        bGrad.addColorStop(0, isSecret ? 'rgba(45, 212, 191, 0)' : 'rgba(244, 63, 94, 0)');
        bGrad.addColorStop(0.28, isSecret ? `rgba(45, 212, 191, ${(0.55 * fade).toFixed(2)})` : `rgba(251, 113, 133, ${(0.55 * fade).toFixed(2)})`);
        bGrad.addColorStop(0.5, `rgba(254, 240, 138, ${(0.90 * fade).toFixed(2)})`);
        bGrad.addColorStop(0.72, isSecret ? `rgba(45, 212, 191, ${(0.55 * fade).toFixed(2)})` : `rgba(251, 113, 133, ${(0.55 * fade).toFixed(2)})`);
        bGrad.addColorStop(1, isSecret ? 'rgba(45, 212, 191, 0)' : 'rgba(244, 63, 94, 0)');
        ctx.fillStyle = bGrad;
        ctx.fillRect(sx - beamW, 0, beamW * 2, fx.waterY);

        ctx.fillStyle = `rgba(255, 255, 255, ${(0.88 * fade).toFixed(2)})`;
        ctx.fillRect(sx - beamW * 0.22, 0, beamW * 0.44, fx.waterY);

        // Rotating Boss Magic Rune Circle on the water
        ctx.save();
        ctx.translate(sx, fx.waterY);
        ctx.scale(1, 0.38);
        ctx.rotate(time * (isSecret ? 5.5 : 3.8));
        ctx.strokeStyle = isSecret
          ? `rgba(45, 212, 191, ${(0.95 * fade).toFixed(2)})`
          : `rgba(251, 113, 133, ${(0.95 * fade).toFixed(2)})`;
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.arc(0, 0, R, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(254, 240, 138, ${(0.90 * fade).toFixed(2)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k * Math.PI * 2) / 6;
          const px = Math.cos(a) * R * 0.85;
          const py = Math.sin(a) * R * 0.85;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
        ctx.restore();

        // Secret Anomaly Lightning Strike from sky!
        if (isSecret && fx.bolt && p < 0.5) {
          const bAlpha = 1 - p / 0.5;
          const drawSecretBolt = () => {
            ctx.beginPath();
            fx.bolt.forEach((seg, idx) => {
              const bx = sx + seg.dx * (1 - seg.frac * 0.2);
              const by = lerp(-12, fx.waterY, seg.frac);
              if (idx === 0) ctx.moveTo(bx, by);
              else ctx.lineTo(bx, by);
            });
            ctx.stroke();
          };
          ctx.strokeStyle = `rgba(45, 212, 191, ${(0.75 * bAlpha).toFixed(2)})`;
          ctx.lineWidth = 12;
          drawSecretBolt();
          ctx.strokeStyle = `rgba(254, 240, 138, ${(0.92 * bAlpha).toFixed(2)})`;
          ctx.lineWidth = 5;
          drawSecretBolt();
          ctx.strokeStyle = `rgba(255, 255, 255, ${bAlpha.toFixed(2)})`;
          ctx.lineWidth = 2.4;
          drawSecretBolt();
        }

        // Expanding Water Shockwave Explosion Rings
        const rExp = 24 + p * (fx.isFinisher ? 115 : 82);
        ctx.strokeStyle = isSecret
          ? `rgba(45, 212, 191, ${(0.95 * fade).toFixed(2)})`
          : `rgba(251, 113, 133, ${(0.95 * fade).toFixed(2)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(sx, fx.waterY, rExp, rExp * 0.36, 0, 0, Math.PI * 2);
        ctx.stroke();

        drawRadialGlow(
          sx,
          fx.waterY,
          (fx.isFinisher ? 115 : 84) * fade + 18,
          `rgba(255, 255, 255, ${(0.85 * fade).toFixed(2)})`,
          isSecret ? `rgba(45, 212, 191, ${(0.45 * fade).toFixed(2)})` : `rgba(244, 63, 94, ${(0.45 * fade).toFixed(2)})`
        );
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawFramelessPeerCatch(species, kg, startSX, startSY, targetSX, targetSY, elapsed, totalDur) {
    const rar = RARITIES[species.rarity] || RARITIES.common;
    const flyDur = 0.72;
    const flyT = clamp(elapsed / flyDur, 0, 1);
    const easeOut = 1 - Math.pow(1 - flyT, 3);
    const fadeOut = elapsed > totalDur - 0.45
      ? clamp((totalDur - elapsed) / 0.45, 0, 1)
      : 1;

    const curX = flyT < 1 ? lerp(startSX, targetSX, easeOut) : targetSX;
    const hoverBob = flyT >= 1 ? Math.sin((elapsed - flyDur) * 5.2) * 3.5 : 0;
    const curY = flyT < 1
      ? lerp(startSY, targetSY, easeOut) - Math.sin(flyT * Math.PI) * 44
      : targetSY + hoverBob;

    const spinAngle = flyT < 1 ? (easeOut * Math.PI * 4) : Math.sin((elapsed - flyDur) * 3.6) * 0.06;
    const bossBoost = rar.order >= 6 ? 1.22 : rar.order === 5 ? 1.10 : 1.0;
    const popScale = (flyT < 1 ? lerp(0.55, 1.05, easeOut) : 1.0 + Math.sin((elapsed - flyDur) * 4) * 0.03) * bossBoost;
    const fw = Math.round(62 * popScale);
    const fh = Math.round(46 * popScale);

    ctx.save();
    ctx.globalAlpha = fadeOut;

    // Soft frameless rarity glow (plus rotating starburst rays for Mythic / Secret!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (rar.order >= 6) {
      ctx.save();
      ctx.translate(curX, curY);
      ctx.rotate(time * 2.2);
      for (let ri = 0; ri < 6; ri++) {
        ctx.rotate((Math.PI * 2) / 6);
        ctx.fillStyle = ri % 2 === 0 ? rar.color : '#fde047';
        ctx.globalAlpha = fadeOut * 0.32;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-5, -42 * popScale);
        ctx.lineTo(5, -42 * popScale);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    const glowR = (rar.order >= 6 ? 48 : 34) * popScale;
    const g = ctx.createRadialGradient(curX, curY, 2, curX, curY, glowR);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.50)');
    g.addColorStop(0.5, rar.color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = fadeOut * 0.48;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(curX, curY, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Spinning/floating frameless fish sprite
    ctx.save();
    ctx.translate(Math.round(curX), Math.round(curY));
    ctx.rotate(spinAngle);
    sprites.drawFish(ctx, species, 0, 0, fw, fh, false, false);
    ctx.restore();

    // Compact frameless Fish Name + Weight below the fish once near apex!
    if (flyT > 0.65) {
      const txtAlpha = clamp((flyT - 0.65) / 0.35, 0, 1) * fadeOut;
      ctx.globalAlpha = txtAlpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = species.name.length > 14 ? species.name.slice(0, 13) + '…' : species.name;
      const ny = curY + fh * 0.5 + 8;
      ctx.font = `bold 9px ${FONT_FAMILY}`;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.fillText(label, curX + 1, ny + 1);
      ctx.fillText(label, curX - 1, ny);
      ctx.fillStyle = rar.color;
      ctx.fillText(label, curX, ny);

      const wy = ny + 11;
      const wTxt = `${kg} kg`;
      ctx.font = `bold 8px ${FONT_FAMILY}`;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.fillText(wTxt, curX + 1, wy + 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(wTxt, curX, wy);
    }

    ctx.restore();
  }

  function drawCatchShowcase(width, height) {
    if (!catchShowcase || activeModal) return;
    const cs = catchShowcase;
    const rar = RARITIES[cs.species.rarity] || RARITIES.common;
    const targetX = width * 0.5;
    const targetY = Math.max(118, height * 0.21);

    const flyT = clamp(cs.elapsed / cs.flyDur, 0, 1);
    const easeOut = 1 - Math.pow(1 - flyT, 3);
    const fadeOut = cs.elapsed > cs.totalDur - 0.5
      ? clamp((cs.totalDur - cs.elapsed) / 0.5, 0, 1)
      : 1;

    const startScreenX = clamp(cs.startWorldX - camX, 40, width - 40);
    const curX = flyT < 1 ? lerp(startScreenX, targetX, easeOut) : targetX;
    const hoverBob = flyT >= 1 ? Math.sin((cs.elapsed - cs.flyDur) * 5.2) * 5 : 0;
    const curY = flyT < 1
      ? lerp(cs.startY, targetY, easeOut) - Math.sin(flyT * Math.PI) * 60
      : targetY + hoverBob;

    const spinAngle = flyT < 1 ? (easeOut * Math.PI * 4) : Math.sin((cs.elapsed - cs.flyDur) * 3.5) * 0.06;
    const bossScaleBoost = rar.order >= 6 ? 1.24 : rar.order === 5 ? 1.12 : 1.0;
    const popScale = (flyT < 1 ? lerp(0.52, 1.12, easeOut) : 1.0 + Math.sin((cs.elapsed - cs.flyDur) * 4) * 0.04) * bossScaleBoost;
    const fishW = Math.round(112 * popScale);
    const fishH = Math.round(84 * popScale);

    ctx.save();
    ctx.globalAlpha = fadeOut;

    // Soft frameless rarity radiance behind the fish (NO box, NO frame!) + rotating starburst rays for Mythic & Secret!
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (rar.order >= 6) {
      ctx.save();
      ctx.translate(curX, curY);
      ctx.rotate(time * (rar.order >= 7 ? 2.4 : 1.6));
      const rayCount = 8;
      const rayLen = 84 * popScale;
      for (let ri = 0; ri < rayCount; ri++) {
        ctx.rotate((Math.PI * 2) / rayCount);
        ctx.fillStyle = ri % 2 === 0 ? rar.color : '#fde047';
        ctx.globalAlpha = fadeOut * 0.34;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-9, -rayLen);
        ctx.lineTo(9, -rayLen);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    const glowR = (rar.order >= 6 ? 94 : rar.order >= 4 ? 76 : 56) * popScale;
    const g = ctx.createRadialGradient(curX, curY, 4, curX, curY, glowR);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
    g.addColorStop(0.45, rar.color);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.globalAlpha = fadeOut * 0.52;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(curX, curY, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Spinning/floating frameless fish sprite
    ctx.save();
    ctx.translate(Math.round(curX), Math.round(curY));
    ctx.rotate(spinAngle);
    sprites.drawFish(ctx, cs.species, 0, 0, fishW, fishH, false, false);
    ctx.restore();

    // Frameless crisp Name & Weight text right below the floating fish
    if (flyT > 0.65) {
      const txtAlpha = clamp((flyT - 0.65) / 0.35, 0, 1) * fadeOut;
      ctx.globalAlpha = txtAlpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const nameY = curY + fishH * 0.5 + 16;
      const badgePrefix = cs.isNew ? '★ BARU! ' : cs.isRecordKg ? '★ REKOR! ' : '';
      const displayTitle = `${badgePrefix}${cs.species.name}`;

      ctx.font = `bold 15px ${FONT_FAMILY}`;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.fillText(displayTitle, curX - 1.5, nameY);
      ctx.fillText(displayTitle, curX + 1.5, nameY);
      ctx.fillText(displayTitle, curX, nameY - 1.5);
      ctx.fillText(displayTitle, curX, nameY + 1.5);
      ctx.fillText(displayTitle, curX + 2, nameY + 2);
      ctx.fillStyle = rar.color;
      ctx.fillText(displayTitle, curX, nameY);

      const weightTxt = cs.isMaterial
        ? `INVENTORY (Total: ${cs.materialTotal})`
        : `${cs.kg} kg`;
      const weightY = nameY + 18;
      ctx.font = `bold 13px ${FONT_FAMILY}`;
      ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.fillText(weightTxt, curX - 1.5, weightY);
      ctx.fillText(weightTxt, curX + 1.5, weightY);
      ctx.fillText(weightTxt, curX, weightY - 1.5);
      ctx.fillText(weightTxt, curX, weightY + 1.5);
      ctx.fillText(weightTxt, curX + 2, weightY + 2);
      ctx.fillStyle = cs.isMaterial ? '#fde047' : '#ffffff';
      ctx.fillText(weightTxt, curX, weightY);
    }

    ctx.restore();
  }

  function drawTopHUD(width) {
    const pad = 12;
    const topY = 12;
    const rod = store.getEquippedRod();

    drawPixelBox(pad, topY, 166, 50, 'rgba(15, 23, 42, 0.86)', '#334155');
    sprites.drawPixelSprite(ctx, sprites.getIconSprite('coin', '#f59e0b'), pad + 8, topY + 6, 2);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 13px ${FONT_FAMILY}`;
    ctx.fillStyle = '#fde047';
    ctx.fillText(`${formatNum(store.state.coins)} Koin`, pad + 30, topY + 14);

    sprites.drawPixelSprite(ctx, sprites.getIconSprite('star', '#38bdf8'), pad + 8, topY + 28, 2);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(`${formatNum(store.state.points)} Poin`, pad + 30, topY + 36);

    const rightW = Math.min(182, width - 192);
    const rightX = width - pad - rightW;
    drawPixelBox(rightX, topY, rightW, 50, 'rgba(15, 23, 42, 0.86)', '#334155');

    const netStatus = net.getStatus();
    const curIsland = store.getCurrentIsland();
    ctx.fillStyle = netStatus.connected ? '#4ade80' : '#fbbf24';
    ctx.fillRect(rightX + 10, topY + 10, 7, 7);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `bold 10px ${FONT_FAMILY}`;
    const zoneLabel = isAtMonolith()
      ? 'Monolith Magma'
      : isAtAltar()
        ? 'Altar Rune'
        : isAtRodShop()
          ? 'Toko Joran'
          : isAtFishShop()
            ? 'Pasar Ikan'
            : `${curIsland.shortName} (${netStatus.onlineCount})`;
    ctx.fillText(zoneLabel, rightX + 22, topY + 14);

    ctx.fillStyle = rod.tipColor;
    ctx.font = `bold 11px ${FONT_FAMILY}`;
    const shortRod = rod.name.length > 16 ? rod.name.slice(0, 15) + '…' : rod.name;
    ctx.fillText(shortRod, rightX + 10, topY + 36);

    // Collapsible Room Chat Toggle Bar (replaces Minimap UI!) + BGM & SFX Toggle Buttons
    const barY = topY + 58;
    const chatBtnW = 86;
    const unread = net.getUnreadChatCount();
    const chats = net.getChatMessages();
    const latestChat = chats.length > 0 ? chats[chats.length - 1] : null;

    drawPixelButton('chat_toggle', pad, barY - 1, chatBtnW, 24, chatPanelOpen ? 'CHAT ▲' : 'CHAT ▼', {
      fill: chatPanelOpen ? '#0284c7' : '#1e293b',
      highlight: chatPanelOpen ? '#38bdf8' : '#475569',
      fontSize: 10,
      onClick: () => {
        if (activeModal) return;
        platform.sfx.playClick();
        chatPanelOpen = !chatPanelOpen;
        net.setChatOpen(chatPanelOpen);
      },
    });

    if (unread > 0 && !chatPanelOpen) {
      const badgeTxt = unread > 9 ? '9+' : String(unread);
      drawPixelBox(pad + chatBtnW - 14, barY - 6, 18, 13, '#dc2626', '#0f172a');
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 8px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badgeTxt, pad + chatBtnW - 5, barY + 1);
    }

    // Compact 1-line latest chat ticker beside CHAT button when collapsed
    const tickerX = pad + chatBtnW + 6;
    const tickerW = width - pad - 98 - tickerX;
    if (!chatPanelOpen && tickerW >= 70) {
      drawPixelBox(tickerX, barY, tickerW, 22, 'rgba(15, 23, 42, 0.78)', '#334155');
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `10px ${FONT_FAMILY}`;
      const maxChars = Math.max(8, Math.floor((tickerW - 12) / 6.2));
      const preview = latestChat
        ? `${latestChat.name}: ${latestChat.text}`
        : 'Tap CHAT untuk ngobrol!';
      ctx.fillStyle = latestChat ? '#e2e8f0' : '#94a3b8';
      ctx.fillText(preview.length > maxChars ? preview.slice(0, maxChars - 1) + '…' : preview, tickerX + 6, barY + 11);
      registerButton('chat_ticker', tickerX, barY, tickerW, 22, () => {
        if (activeModal) return;
        platform.sfx.playClick();
        chatPanelOpen = true;
        net.setChatOpen(true);
      });
    }

    drawPixelButton('bgm_toggle', width - pad - 92, barY - 1, 44, 24, platform.bgm.muted ? 'OFF' : 'BGM', {
      fill: platform.bgm.muted ? '#475569' : '#2563eb',
      highlight: platform.bgm.muted ? '#64748b' : '#60a5fa',
      fontSize: 10,
      onClick: () => {
        const isMuted = platform.bgm.toggle();
        platform.sfx.playClick();
        addFloatText(width / 2, 114, isMuted ? 'MUSIK: MATI' : 'MUSIK: NYALA ♪', '#7dd3fc');
      },
    });

    drawPixelButton('mute', width - pad - 42, barY - 1, 42, 24, platform.sfx.muted ? 'MUTE' : 'SFX', {
      fill: platform.sfx.muted ? '#475569' : '#0f766e',
      highlight: platform.sfx.muted ? '#64748b' : '#14b8a6',
      fontSize: 10,
      onClick: () => {
        platform.sfx.muted = !platform.sfx.muted;
        if (!platform.sfx.muted) platform.sfx.playClick();
      },
    });

    // Live Room Luck Party Countdown Banner!
    const party = net.getRoomParty();
    if (party.active && !chatPanelOpen && !activeModal) {
      const mm = Math.floor(party.remainingSec / 60);
      const ss = String(party.remainingSec % 60).padStart(2, '0');
      const bw = Math.min(316, width - 24);
      const bx = Math.round((width - bw) / 2);
      const by = barY + 28;
      drawPixelBox(bx, by, bw, 22, 'rgba(88, 28, 135, 0.90)', '#fde047');
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fef08a';
      ctx.fillText(`★ PESTA HOKI 2x (${party.host}) • ${mm}:${ss} ★`, width / 2, by + 11);
    }

    // Daily Missions & Rewards Button (with live red claimable badge!)
    if (!chatPanelOpen && !activeModal && fishing.phase !== 'reeling') {
      const claimable = store.getClaimableMissionCount();
      const misiY = party.active ? (barY + 56) : (barY + 28);
      const misiW = 86;
      const misiH = 25;
      drawPixelButton('open_missions_btn', pad, misiY, misiW, misiH, '📋 MISI', {
        fill: claimable > 0 ? '#b45309' : '#1e293b',
        highlight: claimable > 0 ? '#fbbf24' : '#475569',
        fontSize: 10,
        onClick: () => {
          if (activeModal || fishing.phase === 'reeling') return;
          platform.sfx.playClick();
          activeModal = 'missions';
          modalScroll = 0;
        },
      });
      if (claimable > 0) {
        const bTxt = claimable > 9 ? '9+' : String(claimable);
        drawPixelBox(pad + misiW - 14, misiY - 5, 18, 14, '#dc2626', '#0f172a');
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 8px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(bTxt, pad + misiW - 5, misiY + 2);
      }
    }
  }

  function drawRoomChatPanel(width, height) {
    chatPanelRect = null;
    if (!chatPanelOpen || activeModal) return;

    const pad = 12;
    const panelW = Math.min(340, width - pad * 2);
    const panelH = platform.isTikTok ? 196 : 226;
    const px = pad;
    const py = 98;
    chatPanelRect = { x: px, y: py, w: panelW, h: panelH };

    const netStatus = net.getStatus();
    drawPixelBox(px, py, panelW, panelH, 'rgba(15, 23, 42, 0.92)', '#38bdf8');

    // Header
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(px, py, panelW, 28);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(px, py + 27, panelW, 2);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 11px ${FONT_FAMILY}`;
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(`ROOM CHAT • ${netStatus.room} (${netStatus.onlineCount} Online)`, px + 10, py + 14);

    drawPixelButton('chat_close', px + panelW - 26, py + 4, 20, 20, 'X', {
      fill: '#dc2626',
      highlight: '#f87171',
      fontSize: 10,
      onClick: () => {
        platform.sfx.playClick();
        chatPanelOpen = false;
        net.setChatOpen(false);
      },
    });

    // Recent messages list (last 6 messages)
    const msgTop = py + 34;
    const msgBoxH = 104;
    drawPixelBox(px + 8, msgTop, panelW - 16, msgBoxH, 'rgba(2, 6, 23, 0.65)', '#334155');

    const allChats = net.getChatMessages();
    const recent = allChats.slice(-6);
    if (recent.length === 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#64748b';
      ctx.font = `10px ${FONT_FAMILY}`;
      ctx.fillText('Belum ada chat. Sapa pemancing lain!', px + panelW / 2, msgTop + msgBoxH / 2);
    } else {
      const maxLineChars = Math.max(24, Math.floor((panelW - 32) / 6.1));
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      recent.forEach((m, i) => {
        const my = msgTop + 11 + i * 16;
        const namePart = `${m.name}: `;
        ctx.font = `bold 10px ${FONT_FAMILY}`;
        ctx.fillStyle = m.isMe ? '#fde047' : '#7dd3fc';
        ctx.fillText(namePart, px + 14, my);

        const nameW = ctx.measureText(namePart).width;
        const remainChars = Math.max(8, maxLineChars - namePart.length);
        const txt = m.text.length > remainChars ? m.text.slice(0, remainChars - 1) + '…' : m.text;
        ctx.font = `10px ${FONT_FAMILY}`;
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(txt, px + 14 + nameW, my);
      });
    }

    // 1-Tap Quick Chat Chips (works great on Mobile & TikTok!)
    const quickY = msgTop + msgBoxH + 8;
    const chipLabels = QUICK_CHATS.slice(0, 4);
    const chipGap = 5;
    const chipW = Math.floor((panelW - 16 - chipGap * (chipLabels.length - 1)) / chipLabels.length);
    chipLabels.forEach((phrase, idx) => {
      const cx = px + 8 + idx * (chipW + chipGap);
      const shortLbl = phrase.length > 10 ? phrase.slice(0, 9) + '…' : phrase;
      drawPixelButton(`qchat_${idx}`, cx, quickY, chipW, 24, shortLbl, {
        fill: '#1e293b',
        highlight: '#475569',
        textColor: '#e2e8f0',
        fontSize: 9,
        onClick: () => {
          platform.sfx.playClick();
          net.sendChat(phrase);
        },
      });
    });

    // Custom Chat Input button (Browser/Mobile Web)
    if (!platform.isTikTok) {
      const inputY = quickY + 32;
      drawPixelButton('chat_type_btn', px + 8, inputY, panelW - 16, 30, '✎ TULIS PESAN CHAT...', {
        fill: '#2563eb',
        highlight: '#60a5fa',
        fontSize: 11,
        onClick: () => {
          platform.sfx.playClick();
          const typed = platform.promptChat?.();
          if (typed) {
            net.sendChat(typed);
            platform.sfx.playCoin();
          }
        },
      });
    }
  }

  function drawActionAndWalkControls(width, height) {
    const navH = 66;
    const bottomSafe = height - navH - 14;
    moveRects = { left: null, right: null };

    if (fishing.phase === 'reeling' && fishing.hooked) {
      const rarity = RARITIES[fishing.hooked.species.rarity];
      const barW = Math.min(324, width - 36);
      const barX = Math.round((width - barW) / 2);
      const barY = bottomSafe - 134;
      const shakeX = rarity.order >= 4 ? Math.round(Math.sin(time * 32) * (rarity.order - 3)) : 0;

      const snapFlash = fishing.lineSnapWarning && Math.sin(time * 24) > 0;
      drawPixelBox(barX - 10 + shakeX, barY - 38, barW + 20, 140, 'rgba(15, 23, 42, 0.94)', snapFlash ? '#ef4444' : rarity.border);

      ctx.fillStyle = snapFlash ? '#f87171' : rarity.color;
      ctx.font = `bold 12px ${FONT_FAMILY}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        fishing.lineSnapWarning
          ? (fishing.lineSnapIsBurn ? '🔥 RAWAN TERBAKAR (<TIER 7)!' : '⚠ RISIKO TALI PUTUS (<TIER 6)!')
          : rarity.tensionText,
        barX + shakeX,
        barY - 22
      );

      const pct = Math.round(clamp(fishing.progress, 0, 1) * 100);
      ctx.textAlign = 'right';
      ctx.fillStyle = fishing.crystalStunTimer > 0 ? '#22d3ee' : '#fde047';
      ctx.fillText(fishing.crystalStunTimer > 0 ? `⚡STUN ${pct}%` : `${pct}%`, barX + barW + shakeX, barY - 22);

      ctx.fillStyle = '#94a3b8';
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText('TAHAN LAYAR = KANAN  |  LEPAS = KIRI', width / 2 + shakeX, barY - 6);

      drawPixelBox(barX + shakeX, barY + 6, barW, 34, '#1e293b', '#475569');

      const zoneW = barW * fishing.zoneSize;
      const zoneX = barX + shakeX + fishing.zonePos * barW - zoneW / 2;
      const inZone = Math.abs(fishing.fishPos - fishing.zonePos) <= fishing.zoneSize * 0.5 + 0.03;
      ctx.fillStyle = inZone ? '#22c55e' : '#15803d';
      ctx.fillRect(Math.round(zoneX), barY + 8, Math.round(zoneW), 30);
      ctx.fillStyle = '#86efac';
      ctx.fillRect(Math.round(zoneX), barY + 8, Math.round(zoneW), 4);

      // Mystery pitch-black pixel fish shadow inside skill-check track (hides identity until caught!)
      const fx = Math.round(barX + shakeX + fishing.fishPos * barW);
      const fy = barY + 23;
      const facingLeft = fishing.fishVel < -0.02;
      ctx.save();
      ctx.translate(fx, fy);
      if (facingLeft) ctx.scale(-1, 1);

      // Subtle rim outline so the black fish stays clearly visible over the dark track
      ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.fillRect(-16, -5, 7, 10);
      ctx.fillRect(-10, -9, 19, 18);
      ctx.fillRect(9, -6, 6, 12);
      ctx.fillRect(-5, -12, 9, 4);

      // Pure black mystery fish body & tail
      ctx.fillStyle = '#020617';
      ctx.fillRect(-15, -4, 6, 8);
      ctx.fillRect(-17, -7, 4, 5);
      ctx.fillRect(-17, 2, 4, 5);
      ctx.fillRect(-9, -8, 17, 16);
      ctx.fillRect(8, -5, 6, 10);
      ctx.fillRect(14, -2, 3, 4);
      ctx.fillRect(-4, -11, 7, 3);
      ctx.fillRect(-3, 8, 6, 3);
      ctx.restore();

      // Tiny upright '?' hint in the center of the black mystery shadow (or electric STUN sparks!)
      if (fishing.crystalStunTimer > 0) {
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(fx - 16, fy - 12);
        ctx.lineTo(fx - 8, fy - 4);
        ctx.lineTo(fx - 12, fy + 2);
        ctx.moveTo(fx + 14, fy - 11);
        ctx.lineTo(fx + 7, fy - 3);
        ctx.lineTo(fx + 12, fy + 4);
        ctx.stroke();
      }
      ctx.fillStyle = fishing.crystalStunTimer > 0 ? '#67e8f9' : 'rgba(226, 232, 240, 0.78)';
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(fishing.crystalStunTimer > 0 ? '⚡' : '?', fx, fy + 1);

      const progY = barY + 48;
      drawPixelBox(barX + shakeX, progY, barW, 16, '#1e293b', '#475569');
      const fillW = Math.round(barW * clamp(fishing.progress, 0, 1));
      ctx.fillStyle = inZone ? (rarity.order >= 4 ? rarity.color : '#4ade80') : '#f59e0b';
      ctx.fillRect(barX + shakeX, progY, fillW, 16);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(barX + shakeX, progY + 2, fillW, 4);

      const holdActive = isHolding || platform.isKeyDown('Space');
      drawPixelButton('reel_hold', barX + shakeX, progY + 24, barW, 34, holdActive ? 'MENARIK KUAT... >>>' : 'TAHAN UNTUK TARIK!', {
        fill: holdActive ? '#16a34a' : '#2563eb',
        highlight: holdActive ? '#4ade80' : '#60a5fa',
        fontSize: 13,
      });
      return;
    }

    const btnH = 54;
    const btnY = bottomSafe - btnH - 6;
    const pad = 12;
    const arrowW = 54;
    const gap = 10;
    const centerW = Math.min(220, width - pad * 2 - arrowW * 2 - gap * 2);
    const totalW = arrowW * 2 + centerW + gap * 2;
    const startX = Math.round((width - totalW) / 2);

    if (fishing.phase === 'idle') {
      const leftX = startX;
      const rightX = startX + arrowW + gap + centerW + gap;
      moveRects.left = { x: leftX, y: btnY, w: arrowW, h: btnH };
      moveRects.right = { x: rightX, y: btnY, w: arrowW, h: btnH };

      drawPixelButton('walk_left', leftX, btnY, arrowW, btnH, '◀', {
        fill: holdMoveDir === -1 ? '#2563eb' : '#1e293b',
        highlight: holdMoveDir === -1 ? '#60a5fa' : '#475569',
        fontSize: 20,
      });
      drawPixelButton('walk_right', rightX, btnY, arrowW, btnH, '▶', {
        fill: holdMoveDir === 1 ? '#2563eb' : '#1e293b',
        highlight: holdMoveDir === 1 ? '#60a5fa' : '#475569',
        fontSize: 20,
      });
    }

    const centerX = fishing.phase === 'idle' ? startX + arrowW + gap : Math.round((width - Math.min(240, width - 60)) / 2);
    const mainW = fishing.phase === 'idle' ? centerW : Math.min(240, width - 60);

    // Floating Held-Fish Status Pill above action buttons (lets player stow fish in 1 tap!)
    const activeHeld = store.getHeldFish();
    if (fishing.phase === 'idle' && !activeModal && activeHeld) {
      const pillW = Math.min(310, width - 28);
      const pillX = Math.round((width - pillW) / 2);
      const pillY = btnY - 34;
      const hr = RARITIES[activeHeld.species.rarity] || RARITIES.common;
      drawPixelBox(pillX, pillY, pillW, 26, 'rgba(15, 23, 42, 0.88)', hr.border);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      ctx.fillStyle = hr.color;
      const poseLbl = activeHeld.kg >= 12 ? '▲ ' : '';
      const infoTxt = `${poseLbl}PAMER: ${activeHeld.species.name} (${activeHeld.kg}kg)`;
      ctx.fillText(infoTxt.length > 30 ? infoTxt.slice(0, 29) + '…' : infoTxt, pillX + 10, pillY + 13);

      drawPixelButton('stow_held_btn', pillX + pillW - 62, pillY + 3, 56, 20, 'TARUH', {
        fill: '#475569',
        highlight: '#64748b',
        fontSize: 9,
        onClick: () => {
          platform.sfx.playClick();
          store.clearHeldFish();
          net.notifyHeldFishChanged();
        },
      });
    }

    if (fishing.phase === 'idle') {
      const curIsl = store.getCurrentIsland().id;
      const inGoa = curIsl === 'goa';
      const inLava = curIsl === 'lava';
      if (isAtMonolith()) {
        const ownsLava = store.state.ownedRodIds.includes(LAVA_MONOLITH_SEALS.rodId);
        const lm = store.state.lavaMonolith || {};
        const broken = (lm.seal1 ? 1 : 0) + (lm.seal2 ? 1 : 0) + (lm.seal3 ? 1 : 0);
        drawPixelButton('open_monolith_btn', centerX, btnY, mainW, btnH, '🔥 MONOLITH MAGMA', {
          fill: '#c2410c',
          highlight: '#fb923c',
          fontSize: 14,
          subLabel: ownsLava ? 'Joran Tier 7 Terbuka!' : `Buka 3 Segel (${broken}/3) • Tier 7`,
          onClick: () => {
            platform.sfx.playClick();
            activeModal = 'monolith';
            modalScroll = 0;
          },
        });
      } else if (isAtAltar()) {
        const ownsCosmic = store.state.ownedRodIds.includes(COSMIC_CRAFT_RECIPE.rodId);
        drawPixelButton('open_altar_btn', centerX, btnY, mainW, btnH, '✦ ALTAR RUNE', {
          fill: '#7c3aed',
          highlight: '#c084fc',
          fontSize: 15,
          subLabel: ownsCosmic ? 'Joran Tier 6 Terbuka!' : 'Craft Joran Kristal Kosmik',
          onClick: () => {
            platform.sfx.playClick();
            activeModal = 'altar';
            modalScroll = 0;
          },
        });
      } else if (isAtFishShop()) {
        const val = store.getBucketValue();
        drawPixelButton('open_fish_shop', centerX, btnY, mainW, btnH, 'PASAR IKAN', {
          fill: '#d97706',
          highlight: '#fbbf24',
          fontSize: 15,
          subLabel: val > 0 ? `Jual Ikan (+${formatNum(val)} K)` : 'Lihat & Jual Ikan',
          onClick: () => {
            platform.sfx.playClick();
            activeModal = 'bucket';
            modalScroll = 0;
          },
        });
      } else if (isAtRodShop()) {
        drawPixelButton('open_rod_shop', centerX, btnY, mainW, btnH, 'TOKO JORAN', {
          fill: '#ea580c',
          highlight: '#fb923c',
          fontSize: 15,
          subLabel: 'Beli & Upgrade Pancing',
          onClick: () => {
            platform.sfx.playClick();
            activeModal = 'shop';
            modalScroll = 0;
          },
        });
      } else if (isOnPier()) {
        if (fishing.catchCooldown > 0) {
          drawPixelButton('cast_cooldown_btn', centerX, btnY, mainW, btnH, `★ DAPAT IKAN! (${fishing.catchCooldown.toFixed(1)}s)`, {
            fill: '#b45309',
            highlight: '#f59e0b',
            fontSize: 13,
            subLabel: 'Otomatis tersimpan ke Tas/Inventory',
            onClick: () => {},
          });
        } else {
          drawPixelButton('cast_btn', centerX, btnY, mainW, btnH, 'LEMPAR KAIL', {
            fill: '#16a34a',
            highlight: '#4ade80',
            fontSize: 16,
            subLabel: inLava ? 'Tahan ◀ ke Monolith' : inGoa ? 'Tahan ◀ ke Altar Rune' : 'Tahan ◀ untuk ke pulau',
            onClick: startCast,
          });
        }
      } else {
        drawPixelButton('go_pier_btn', centerX, btnY, mainW, btnH, (inGoa || inLava) ? 'KE JEMBATAN ▶' : 'KE DERMAGA ▶', {
          fill: '#0284c7',
          highlight: '#38bdf8',
          fontSize: 14,
          subLabel: 'Jalan ke spot mancing',
          onClick: () => {
            platform.sfx.playClick();
            walkTo(WORLD.defaultPlayerX);
          },
        });
      }
    } else if (fishing.phase === 'casting' || fishing.phase === 'waiting') {
      drawPixelButton('wait_btn', centerX, btnY, mainW, btnH, 'MENUNGGU IKAN...', {
        fill: '#334155',
        highlight: '#64748b',
        fontSize: 14,
        subLabel: 'Tap untuk tarik kail kembali',
        onClick: cancelFishing,
      });
    } else if (fishing.phase === 'bite') {
      const pulseY = Math.round(Math.sin(time * 24) * 3);
      drawPixelButton('hook_btn', centerX, btnY + pulseY, mainW, btnH, 'IKAN MENYAMBAR!', {
        fill: '#dc2626',
        highlight: '#f87171',
        fontSize: 15,
        subLabel: 'TAP SEKARANG!!',
        onClick: triggerHook,
      });
    }
  }

  function drawBottomNav(width, height) {
    const navH = 66;
    const navY = height - navH;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.fillRect(0, navY, width, navH);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, navY, width, 3);

    const colProg = store.getCollectionProgress();
    const items = [
      { id: 'bucket', label: 'TAS', icon: 'bag', color: '#f59e0b', badge: store.state.bucket.length > 0 ? String(store.state.bucket.length) : null },
      { id: 'shop', label: 'TOKO', icon: 'rod', color: '#38bdf8', badge: null },
      { id: 'collection', label: 'KOLEKSI', icon: 'book', color: '#c084fc', badge: `${colProg.discovered}/${colProg.total}` },
      { id: 'leaderboard', label: 'RANK', icon: 'trophy', color: '#fbbf24', badge: null },
      { id: 'profile', label: 'PROFIL', icon: 'profile', color: store.state.characterId === 'girl' ? '#fb7185' : '#60a5fa', badge: null },
    ];

    const gap = 6;
    const btnW = Math.floor((width - gap * (items.length + 1)) / items.length);

    items.forEach((item, idx) => {
      const bx = gap + idx * (btnW + gap);
      const by = navY + 9;
      const bh = 48;
      const isActive = activeModal === item.id;

      drawPixelBox(
        bx,
        by,
        btnW,
        bh,
        isActive ? '#1e3a8a' : '#1e293b',
        isActive ? '#60a5fa' : '#0f172a',
        isActive ? '#3b82f6' : '#334155'
      );

      const icon = sprites.getIconSprite(item.icon, item.color);
      sprites.drawPixelSprite(ctx, icon, bx + btnW / 2 - 8, by + 6, 2.0);

      ctx.fillStyle = '#f8fafc';
      ctx.font = `bold 9px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(item.label, bx + btnW / 2, by + 37);

      if (item.badge) {
        const bw = Math.max(18, item.badge.length * 6 + 8);
        drawPixelBox(bx + btnW - bw - 1, by - 4, bw, 14, '#dc2626', '#0f172a');
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 8px ${FONT_FAMILY}`;
        ctx.fillText(item.badge, bx + btnW - bw / 2 - 1, by + 3);
      }

      registerButton(`nav_${item.id}`, bx, by, btnW, bh, () => {
        if (fishing.phase === 'reeling' || activeModal === 'charSelect') return;
        platform.sfx.playClick();
        activeModal = activeModal === item.id ? null : item.id;
        modalScroll = 0;
        if (activeModal === 'collection') {
          collectionTab = store.getCurrentIsland().id;
        }
        if (activeModal === 'leaderboard') {
          net.syncScore();
          net.fetchLeaderboard();
          net.fetchFriendsLeaderboard();
        }
      });
    });
  }

  function drawModalShell(width, height, title, accent = '#38bdf8') {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
    ctx.fillRect(0, 0, width, height);

    const mw = Math.min(368, width - 24);
    const mh = Math.min(540, height - 110);
    const mx = Math.round((width - mw) / 2);
    const my = Math.round((height - mh) / 2 - 18);

    drawPixelBox(mx, my, mw, mh, '#0f172a', accent, '#1e293b');

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(mx, my, mw, 44);
    ctx.fillStyle = accent;
    ctx.fillRect(mx, my + 42, mw, 2);

    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 15px ${FONT_FAMILY}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, mx + 14, my + 22);

    drawPixelButton('modal_close', mx + mw - 38, my + 8, 28, 28, 'X', {
      fill: '#dc2626',
      highlight: '#f87171',
      fontSize: 13,
      onClick: () => {
        platform.sfx.playClick();
        activeModal = null;
      },
    });

    return { mx, my, mw, mh, contentY: my + 52, contentH: mh - 62 };
  }

  function drawCatchModal(width, height) {
    const res = fishing.lastCatchResult;
    if (!res) {
      activeModal = null;
      return;
    }
    const { caught, entry, isNew, isRecordKg } = res;
    const rarity = RARITIES[caught.species.rarity] || RARITIES.common;
    const bucketItem = entry ? store.state.bucket.find((b) => b.uid === entry.uid) : null;
    const isFav = Boolean(bucketItem && bucketItem.favorite);

    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.fillRect(0, 0, width, height);

    const mw = Math.min(342, width - 28);
    const mh = 414;
    const mx = Math.round((width - mw) / 2);
    const my = Math.round((height - mh) / 2 - 10);

    drawPixelBox(mx, my, mw, mh, '#0f172a', rarity.border, rarity.bg);

    ctx.fillStyle = rarity.bg;
    ctx.fillRect(mx, my, mw, 42);
    ctx.fillStyle = rarity.color;
    ctx.font = `bold 14px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const headerTxt = caught.species.rarity === 'trash'
      ? '✦ DAPAT SAMPAH LAUT... ✦'
      : caught.species.rarity === 'secret'
        ? '❖ DAPAT SECRET ANOMALI!! ❖'
        : `★ DAPAT IKAN ${rarity.label}! ★`;
    ctx.fillText(headerTxt, mx + mw / 2, my + 21);

    if (isNew) {
      drawPixelBox(mx + mw - 68, my + 52, 56, 20, '#dc2626', '#0f172a');
      ctx.fillStyle = '#fef08a';
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      ctx.fillText('BARU!', mx + mw - 40, my + 62);
    } else if (isRecordKg) {
      drawPixelBox(mx + mw - 84, my + 52, 72, 20, '#0284c7', '#0f172a');
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      ctx.fillText('REKOR KG!', mx + mw - 48, my + 62);
    }

    // Large PNG Fish Preview Box
    const previewW = 132;
    const previewH = 112;
    const px = Math.round(mx + (mw - previewW) / 2);
    const py = my + 56;
    drawPixelBox(px, py, previewW, previewH, '#1e293b', rarity.border);
    const bob = Math.sin(time * 5) * 3;
    sprites.drawFish(ctx, caught.species, px + previewW / 2, py + previewH / 2 + bob, 110, 82);

    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 17px ${FONT_FAMILY}`;
    ctx.fillText(caught.species.name, mx + mw / 2, py + previewH + 24);

    ctx.fillStyle = '#94a3b8';
    ctx.font = `11px ${FONT_FAMILY}`;
    ctx.fillText(caught.species.flavor, mx + mw / 2, py + previewH + 44);

    const statY = py + previewH + 62;
    drawPixelBox(mx + 14, statY, mw - 28, 46, '#1e293b', '#334155');
    ctx.font = `bold 12px ${FONT_FAMILY}`;
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`${caught.kg} kg`, mx + mw * 0.22, statY + 17);
    ctx.fillStyle = '#7dd3fc';
    ctx.fillText(`+${caught.points} Poin`, mx + mw * 0.5, statY + 17);
    ctx.fillStyle = '#fde047';
    ctx.fillText(`${caught.coins} Koin`, mx + mw * 0.78, statY + 17);

    ctx.font = `10px ${FONT_FAMILY}`;
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(caught.kg >= 12 ? 'Berat (Besar!)' : 'Berat', mx + mw * 0.22, statY + 34);
    ctx.fillText('Leaderboard', mx + mw * 0.5, statY + 34);
    ctx.fillText('Harga Pasar', mx + mw * 0.78, statY + 34);

    // Quick Favorite + Hold/Show-Off Row
    const quickRowY = my + mh - 94;
    const halfW = Math.floor((mw - 38) / 2);
    if (bucketItem) {
      drawPixelButton('catch_fav', mx + 14, quickRowY, halfW, 32, isFav ? '★ FAVORIT (AMAN)' : '☆ FAVORITKAN', {
        fill: isFav ? '#ca8a04' : '#334155',
        highlight: isFav ? '#facc15' : '#475569',
        fontSize: 10,
        onClick: () => {
          const nextFav = store.toggleFavorite(bucketItem.uid);
          platform.sfx.playClick();
          addFloatText(width / 2, height * 0.28, nextFav ? '★ DIKUNCI DI FAVORIT' : '☆ FAVORIT DILEPAS', '#fde047');
        },
      });

      drawPixelButton('catch_hold', mx + 24 + halfW, quickRowY, halfW, 32, 'PEGANG & PAMER!', {
        fill: '#0284c7',
        highlight: '#38bdf8',
        fontSize: 10,
        onClick: () => {
          store.toggleHoldFish(bucketItem.uid);
          net.notifyHeldFishChanged();
          platform.sfx.playCoin();
          activeModal = null;
          addFloatText(width / 2, height * 0.34, `PAMERKAN ${caught.species.name.toUpperCase()}!`, '#7dd3fc');
        },
      });
    }

    const btnY = my + mh - 52;
    drawPixelButton('catch_keep', mx + 14, btnY, halfW, 38, 'SIMPAN TAS', {
      fill: '#16a34a',
      highlight: '#4ade80',
      fontSize: 12,
      onClick: () => {
        platform.sfx.playClick();
        activeModal = null;
      },
    });

    drawPixelButton('catch_go_market', mx + 24 + halfW, btnY, halfW, 38, 'KE PASAR ◀', {
      fill: '#d97706',
      highlight: '#fbbf24',
      fontSize: 12,
      onClick: () => {
        platform.sfx.playClick();
        activeModal = null;
        walkTo(WORLD.fishShopX, 'bucket');
      },
    });
  }

  function drawBucketModal(width, height) {
    const atMarket = isAtFishShop();
    const curIslId = store.getCurrentIsland().id;
    const title = atMarket
      ? (curIslId === 'sakura'
          ? `WARUNG KOI — CHEF HANA (${store.state.bucket.length})`
          : curIslId === 'rawa'
            ? `PASAR TERATAI — MBOK TERATAI (${store.state.bucket.length})`
            : `PASAR IKAN — BU SARI (${store.state.bucket.length})`)
      : `TAS IKAN (${store.state.bucket.length})`;
    const { mx, my, mw, mh, contentY, contentH } = drawModalShell(width, height, title, '#f59e0b');
    const summary = store.getSellableSummary();
    const totalVal = summary.totalCoins;

    drawPixelBox(mx + 12, contentY, mw - 24, 54, '#1e293b', atMarket ? '#fbbf24' : '#334155');
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `bold 10px ${FONT_FAMILY}`;
    ctx.fillText(summary.favCount > 0 ? `Bisa Dijual (★ ${summary.favCount} aman):` : 'Total Nilai Bisa Dijual:', mx + 22, contentY + 17);
    ctx.fillStyle = '#fde047';
    ctx.font = `bold 14px ${FONT_FAMILY}`;
    ctx.fillText(`${formatNum(totalVal)} Koin`, mx + 22, contentY + 37);

    if (atMarket) {
      drawPixelButton('sell_all', mx + mw - 134, contentY + 10, 114, 34, 'JUAL SEMUA', {
        fill: totalVal > 0 ? '#16a34a' : '#475569',
        highlight: totalVal > 0 ? '#4ade80' : '#64748b',
        fontSize: 11,
        onClick: () => {
          if (totalVal <= 0) {
            if (summary.favCount > 0) {
              platform.sfx.playFail();
              addFloatText(width / 2, height * 0.32, 'Semua ikan terkunci ★ Favorit!', '#fde047');
            }
            return;
          }
          const hadHeld = Boolean(store.state.heldFishUid);
          const res = store.sellAllFish();
          if (hadHeld && !store.state.heldFishUid) net.notifyHeldFishChanged();
          platform.sfx.playCoin();
          const keptNote = res.skippedFavorites > 0 ? ` (${res.skippedFavorites} ★ aman)` : '';
          addFloatText(width / 2, height * 0.35, `TERJUAL ${res.count} (+${formatNum(res.totalCoins)} K)${keptNote}`, '#fde047');
        },
      });
    } else if (curIslId === 'goa' || curIslId === 'lava') {
      drawPixelButton('goa_portal_sell', mx + mw - 150, contentY + 10, 130, 34, '🌀 PORTAL PULAU', {
        fill: curIslId === 'lava' ? '#c2410c' : '#7c3aed',
        highlight: curIslId === 'lava' ? '#fb923c' : '#c084fc',
        fontSize: 10,
        onClick: () => {
          platform.sfx.playClick();
          activeModal = 'shop';
          shopTab = 'event';
          modalScroll = 0;
        },
      });
    } else {
      drawPixelButton('walk_to_market', mx + mw - 150, contentY + 10, 130, 34, 'KE PASAR IKAN ◀', {
        fill: '#d97706',
        highlight: '#fbbf24',
        fontSize: 11,
        onClick: () => {
          platform.sfx.playClick();
          activeModal = null;
          walkTo(WORLD.fishShopX, 'bucket');
        },
      });
    }

    // Craft Material Inventory Strip (Kristal Emas, Rune Biru, Inti Magma — cannot be sold!)
    const matY = contentY + 60;
    drawPixelBox(mx + 12, matY, mw - 24, 30, '#0f172a', '#6366f1');
    const goldSp = store.getSpeciesById('kristal_emas');
    const runeSp = store.getSpeciesById('rune_biru');
    const magmaSp = store.getSpeciesById('inti_magma');
    const col3W = Math.floor((mw - 28) / 3);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `bold 9px ${FONT_FAMILY}`;

    sprites.drawFish(ctx, goldSp, mx + 26, matY + 15, 22, 18);
    ctx.fillStyle = '#fde047';
    ctx.fillText(`Kristal: ${store.state.goldCrystals || 0}`, mx + 39, matY + 15);

    const x2 = mx + 14 + col3W;
    sprites.drawFish(ctx, runeSp, x2 + 10, matY + 15, 20, 18);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`Rune: ${store.state.blueRunes || 0}`, x2 + 22, matY + 15);

    const x3 = mx + 14 + col3W * 2;
    sprites.drawFish(ctx, magmaSp, x3 + 10, matY + 15, 20, 18);
    ctx.fillStyle = '#fb923c';
    ctx.fillText(`Magma: ${store.state.magmaCores || 0}`, x3 + 22, matY + 15);

    ctx.fillStyle = '#94a3b8';
    ctx.font = `9px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText(
      '★ Favorit = aman | Bahan Craft tidak bisa dijual (pakai di Altar Goa)',
      mx + mw / 2,
      matY + 41
    );

    const listY = matY + 51;
    const listH = contentH - 115;
    const rowH = 74;
    // Favorited fish are ALWAYS pinned at the VERY TOP so players can grab & show them off without scrolling!
    const items = store.getSortedBucket();
    modalMaxScroll = Math.max(0, items.length * (rowH + 8) - listH + 24);
    modalScroll = clamp(modalScroll, 0, modalMaxScroll);

    if (items.length === 0) {
      ctx.fillStyle = '#64748b';
      ctx.font = `bold 13px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText('Tas masih kosong!', mx + mw / 2, listY + 56);
      ctx.font = `11px ${FONT_FAMILY}`;
      ctx.fillText('Jalan ke Dermaga dan lempar kailmu.', mx + mw / 2, listY + 78);
      if (atMarket) {
        drawPixelButton('back_to_pier_empty', mx + mw / 2 - 80, listY + 104, 160, 36, 'KE DERMAGA ▶', {
          fill: '#0284c7',
          highlight: '#38bdf8',
          fontSize: 12,
          onClick: () => {
            platform.sfx.playClick();
            activeModal = null;
            walkTo(WORLD.defaultPlayerX);
          },
        });
      }
      return;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(mx + 8, listY, mw - 16, listH);
    ctx.clip();

    items.forEach((item, idx) => {
      const ry = listY + idx * (rowH + 8) - modalScroll;
      if (ry + rowH < listY || ry > listY + listH) return;

      const sp = store.getSpeciesById(item.speciesId);
      const rarity = RARITIES[sp.rarity] || RARITIES.common;
      const isFav = Boolean(item.favorite);
      const isHeld = store.state.heldFishUid === item.uid;
      drawPixelBox(mx + 12, ry, mw - 24, rowH, isHeld ? '#172554' : '#1e293b', isFav ? '#facc15' : rarity.border);

      sprites.drawFish(ctx, sp, mx + 40, ry + 36, 48, 36);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 12px ${FONT_FAMILY}`;
      const nameTxt = `${isFav ? '★ ' : ''}${sp.name}`;
      ctx.fillText(nameTxt.length > 20 ? nameTxt.slice(0, 19) + '…' : nameTxt, mx + 70, ry + 16);

      ctx.fillStyle = rarity.color;
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      const bigHint = item.kg >= 12 ? ' • BESAR!' : '';
      ctx.fillText(`${rarity.label} • ${item.kg} kg${bigHint}`, mx + 70, ry + 33);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#fde047';
      ctx.font = `bold 11px ${FONT_FAMILY}`;
      ctx.fillText(`${item.coins} K`, mx + mw - 20, ry + 16);

      if (ry >= listY - 10 && ry + rowH <= listY + listH + 10) {
        const btnRowY = ry + 45;
        const btnH = 23;
        const favW = 62;
        const holdW = 78;

        drawPixelButton(`fav_${item.uid}`, mx + 70, btnRowY, favW, btnH, isFav ? '★ FAV' : '☆ FAV', {
          fill: isFav ? '#ca8a04' : '#334155',
          highlight: isFav ? '#facc15' : '#475569',
          fontSize: 9,
          onClick: () => {
            store.toggleFavorite(item.uid);
            platform.sfx.playClick();
          },
        });

        drawPixelButton(`hold_${item.uid}`, mx + 70 + favW + 6, btnRowY, holdW, btnH, isHeld ? 'TARUH' : 'PEGANG', {
          fill: isHeld ? '#16a34a' : '#0284c7',
          highlight: isHeld ? '#4ade80' : '#38bdf8',
          fontSize: 9,
          onClick: () => {
            const held = store.toggleHoldFish(item.uid);
            net.notifyHeldFishChanged();
            platform.sfx.playClick();
            if (held) {
              activeModal = null;
              addFloatText(width / 2, height * 0.34, `PAMERKAN ${sp.name.toUpperCase()}!`, '#7dd3fc');
            }
          },
        });

        if (atMarket) {
          const sellX = mx + 70 + favW + 6 + holdW + 6;
          const sellW = Math.max(66, (mx + mw - 18) - sellX);
          drawPixelButton(`sell_${item.uid}`, sellX, btnRowY, sellW, btnH, isFav ? 'TERKUNCI' : `JUAL +${item.coins}`, {
            fill: isFav ? '#475569' : '#d97706',
            highlight: isFav ? '#64748b' : '#fbbf24',
            fontSize: 9,
            onClick: () => {
              const res = store.sellFish(item.uid);
              if (res === -1) {
                platform.sfx.playFail();
                addFloatText(width / 2, height * 0.32, 'Lepas ★ Favorit dulu untuk jual!', '#fde047');
              } else if (res > 0) {
                net.notifyHeldFishChanged();
                platform.sfx.playCoin();
              }
            },
          });
        }
      }
    });

    ctx.restore();
  }

  function drawShopModal(width, height) {
    const atShop = isAtRodShop();
    const curIslId = store.getCurrentIsland().id;
    const tabTitle = shopTab === 'rods'
      ? (atShop
          ? (curIslId === 'sakura'
              ? 'KEDAI BAMBU — MASTER KENJI'
              : curIslId === 'rawa'
                ? 'PONDOK KRISTAL — MBAH KRISTAL'
                : 'TOKO JORAN — PAK TONO')
          : 'TOKO • JORAN')
      : shopTab === 'skins'
        ? 'TOKO • SKIN KARAKTER'
        : shopTab === 'pets'
          ? 'TOKO • PET & PELAMPUNG'
          : 'TOKO • PULAU & EVENT';
    const tabAccent = shopTab === 'rods' ? '#fb923c' : shopTab === 'skins' ? '#fb7185' : shopTab === 'pets' ? '#38bdf8' : '#2dd4bf';
    const { mx, my, mw, mh, contentY, contentH } = drawModalShell(width, height, tabTitle, tabAccent);

    // 4-Tab Shop Navigation Bar
    const tabs = [
      { id: 'rods',  label: 'JORAN', col: '#ea580c', hi: '#fb923c' },
      { id: 'skins', label: 'SKIN',  col: '#e11d48', hi: '#fb7185' },
      { id: 'pets',  label: 'PET',   col: '#0284c7', hi: '#38bdf8' },
      { id: 'event', label: 'PULAU', col: '#0d9488', hi: '#2dd4bf' },
    ];
    const tGap = 6;
    const tW = Math.floor((mw - 24 - tGap * (tabs.length - 1)) / tabs.length);
    tabs.forEach((t, i) => {
      const tx = mx + 12 + i * (tW + tGap);
      const active = shopTab === t.id;
      drawPixelButton(`shoptab_${t.id}`, tx, contentY, tW, 28, t.label, {
        fill: active ? t.col : '#1e293b',
        highlight: active ? t.hi : '#334155',
        fontSize: 10,
        onClick: () => {
          platform.sfx.playClick();
          shopTab = t.id;
          modalScroll = 0;
        },
      });
    });

    let listTop = contentY + 36;
    let listH = contentH - 36;

    // --- TAB 1: RODS ---
    if (shopTab === 'rods') {
      if (!atShop) {
        const inGoaShop = curIslId === 'goa';
        const inLavaShop = curIslId === 'lava';
        drawPixelBox(mx + 12, listTop, mw - 24, 38, '#1e293b', inLavaShop ? '#f97316' : inGoaShop ? '#a855f7' : '#fb923c');
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = inLavaShop ? '#fed7aa' : inGoaShop ? '#e9d5ff' : '#fed7aa';
        ctx.font = `bold 10px ${FONT_FAMILY}`;
        ctx.fillText(
          inLavaShop
            ? 'Di Goa Lava tidak ada toko! Buka Monolith!'
            : inGoaShop
              ? 'Di Goa tidak ada toko! Craft Tier 6 di Altar!'
              : 'Jalan ke Toko Joran untuk membeli!',
          mx + 20,
          listTop + 19
        );

        drawPixelButton(
          'walk_to_rod_shop',
          mx + mw - 114,
          listTop + 5,
          94,
          28,
          inLavaShop ? 'KE MONOLITH ◀' : inGoaShop ? 'KE ALTAR ◀' : 'KE TOKO ◀',
          {
            fill: inLavaShop ? '#c2410c' : inGoaShop ? '#7c3aed' : '#ea580c',
            highlight: inLavaShop ? '#fb923c' : inGoaShop ? '#c084fc' : '#fb923c',
            fontSize: 9,
            onClick: () => {
              platform.sfx.playClick();
              activeModal = null;
              if (inLavaShop) walkTo(WORLD.altarX, 'monolith');
              else if (inGoaShop) walkTo(WORLD.altarX, 'altar');
              else walkTo(WORLD.rodShopX, 'shop');
            },
          }
        );
        listTop += 46;
        listH -= 46;
      }

      const rowH = 82;
      const skinRowH = 76;
      const totalRodsH = 22 + RODS.length * (rowH + 10) + 34 + ROD_SKINS.length * (skinRowH + 8) + 28;
      modalMaxScroll = Math.max(0, totalRodsH - listH);
      modalScroll = clamp(modalScroll, 0, modalMaxScroll);

      ctx.save();
      ctx.beginPath();
      ctx.rect(mx + 8, listTop, mw - 16, listH);
      ctx.clip();

      let curY = listTop - modalScroll;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fed7aa';
      ctx.font = `bold 11px ${FONT_FAMILY}`;
      ctx.fillText('⚓ JORAN UTAMA (Stats & Rarity)', mx + 14, curY + 10);
      curY += 22;

      RODS.forEach((rod) => {
        const ry = curY;
        curY += rowH + 10;
        if (ry + rowH < listTop || ry > listTop + listH) return;

        const owned = store.state.ownedRodIds.includes(rod.id);
        const equipped = store.state.equippedRodId === rod.id;
        const canAfford = store.state.coins >= rod.price;

        drawPixelBox(mx + 12, ry, mw - 24, rowH, equipped ? '#172554' : '#1e293b', equipped ? '#38bdf8' : '#334155');
        drawPixelBox(mx + 18, ry + 13, 52, 56, '#0f172a', rod.tipColor);
        sprites.drawRodIcon(ctx, rod.id, mx + 44, ry + 41, 48);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 12px ${FONT_FAMILY}`;
        ctx.fillText(`Tier ${rod.tier} • ${rod.name}`, mx + 78, ry + 20);
        ctx.fillStyle = '#94a3b8';
        ctx.font = `10px ${FONT_FAMILY}`;
        ctx.fillText(rod.desc, mx + 78, ry + 40);
        ctx.fillStyle = '#7dd3fc';
        ctx.font = `bold 10px ${FONT_FAMILY}`;
        ctx.fillText(`Luck x${rod.luck}  •  Speed x${rod.biteSpeed}`, mx + 78, ry + 60);

        const btnY = ry + 22;
        if (btnY >= listTop - 6 && btnY + 36 <= listTop + listH + 6) {
          const isLavaRod = rod.id === 'lava_magma';
          let label = rod.craftOnly ? (isLavaRod ? 'MONOLITH' : 'ALTAR GOA') : `${formatNum(rod.price)} K`;
          let fill = rod.craftOnly ? (isLavaRod ? '#c2410c' : '#7c3aed') : (canAfford && atShop ? '#16a34a' : '#475569');
          let highlight = rod.craftOnly ? (isLavaRod ? '#fb923c' : '#c084fc') : (canAfford && atShop ? '#4ade80' : '#64748b');
          if (equipped) { label = 'DIPAKAI'; fill = '#0284c7'; highlight = '#38bdf8'; }
          else if (owned) { label = 'PAKAI'; fill = '#2563eb'; highlight = '#60a5fa'; }
          else if (!rod.craftOnly && !atShop) { fill = '#9a3412'; highlight = '#ea580c'; }

          drawPixelButton(`rod_${rod.id}`, mx + mw - 98, ry + 22, 78, 36, label, {
            fill, highlight, fontSize: rod.craftOnly && !owned ? 9 : 11,
            onClick: () => {
              if (!owned && rod.craftOnly) {
                platform.sfx.playClick();
                if (isLavaRod) {
                  if (curIslId === 'lava') {
                    activeModal = 'monolith';
                    modalScroll = 0;
                  } else {
                    shopTab = 'event';
                    modalScroll = 0;
                    addFloatText(width / 2, height * 0.25, 'Buka 3 Segel di Monolith Goa Lava!', '#fb923c');
                  }
                } else if (curIslId === 'goa') {
                  activeModal = 'altar';
                  modalScroll = 0;
                } else {
                  shopTab = 'event';
                  modalScroll = 0;
                  addFloatText(width / 2, height * 0.25, 'Hanya bisa di-Craft di Altar Goa Kristal!', '#c084fc');
                }
                return;
              }
              if (!owned && !atShop) {
                platform.sfx.playClick();
                activeModal = null;
                walkTo(WORLD.rodShopX, 'shop');
                return;
              }
              const res = store.buyOrEquipRod(rod.id);
              if (res.ok) {
                net.notifyCosmeticsChanged();
                platform.sfx.playCoin();
                addFloatText(width / 2, height * 0.25, res.action === 'bought' ? `BELI ${rod.name}!` : `PAKAI ${rod.name}`, '#7dd3fc');
              } else {
                platform.sfx.playFail();
                addFloatText(width / 2, height * 0.25, 'Koin belum cukup!', '#fb7185');
              }
            },
          });
        }
      });

      // --- SECTION 2: ROD SKINS (Cosmetic Look + Dramatic Splashdown VFX!) ---
      curY += 10;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fde047';
      ctx.font = `bold 11px ${FONT_FAMILY}`;
      ctx.fillText('✦ SKIN JORAN (Kosmetik + Efek Ledakan Air!)', mx + 14, curY + 10);
      curY += 24;

      ROD_SKINS.forEach((rs) => {
        const ry = curY;
        curY += skinRowH + 8;
        if (ry + skinRowH < listTop || ry > listTop + listH) return;

        const owned = store.state.ownedRodSkins.includes(rs.id);
        const equipped = (store.state.equippedRodSkinId || 'none') === rs.id;
        const canAfford = store.state.coins >= rs.price;

        drawPixelBox(mx + 12, ry, mw - 24, skinRowH, equipped ? '#312e81' : '#1e293b', equipped ? rs.accent : '#334155');
        drawPixelBox(mx + 18, ry + 10, 52, 56, '#0f172a', rs.accent);
        sprites.drawRodIcon(ctx, store.state.equippedRodId, mx + 44, ry + 38, 48, rs.id);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 11px ${FONT_FAMILY}`;
        ctx.fillText(rs.name, mx + 78, ry + 20);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = `9px ${FONT_FAMILY}`;
        const d1 = rs.desc.slice(0, 29);
        const d2 = rs.desc.slice(29, 60);
        ctx.fillText(d1, mx + 78, ry + 38);
        if (d2) ctx.fillText(d2.trim(), mx + 78, ry + 51);
        ctx.fillStyle = rs.accent;
        ctx.font = `bold 9px ${FONT_FAMILY}`;
        ctx.fillText(rs.id === 'none' ? 'Stats: Joran Utama' : 'Efek Spesial + Stats Joran Utama', mx + 78, ry + 65);

        const btnY = ry + 20;
        if (btnY >= listTop - 6 && btnY + 34 <= listTop + listH + 6) {
          let label = rs.price > 0 ? `${formatNum(rs.price)} K` : 'GRATIS';
          let fill = canAfford ? '#16a34a' : '#475569';
          let highlight = canAfford ? '#4ade80' : '#64748b';
          if (equipped) { label = 'DIPAKAI'; fill = '#7c3aed'; highlight = '#c084fc'; }
          else if (owned) { label = 'PAKAI'; fill = '#2563eb'; highlight = '#60a5fa'; }

          drawPixelButton(`rodskin_${rs.id}`, mx + mw - 98, btnY, 78, 34, label, {
            fill, highlight, fontSize: 10,
            onClick: () => {
              const res = store.buyOrEquipRodSkin(rs.id);
              if (res.ok) {
                net.notifyCosmeticsChanged();
                platform.sfx.playCoin();
                addFloatText(width / 2, height * 0.25, res.action === 'bought' ? `BELI ${rs.name.toUpperCase()}!` : `SKIN: ${rs.name}`, rs.accent);
              } else {
                platform.sfx.playFail();
                addFloatText(width / 2, height * 0.25, 'Koin belum cukup!', '#fb7185');
              }
            },
          });
        }
      });
      ctx.restore();
      return;
    }

    // --- TAB 2: CHARACTER SKINS ---
    if (shopTab === 'skins') {
      const rowH = 84;
      modalMaxScroll = Math.max(0, CHARACTER_SKINS.length * (rowH + 10) - listH + 28);
      modalScroll = clamp(modalScroll, 0, modalMaxScroll);

      ctx.save();
      ctx.beginPath();
      ctx.rect(mx + 8, listTop, mw - 16, listH);
      ctx.clip();

      const previewFrame = (time % 3.0) > 2.65 ? PLAYER_FRAMES.IDLE_2 : PLAYER_FRAMES.IDLE_1;
      CHARACTER_SKINS.forEach((skin, idx) => {
        const ry = listTop + idx * (rowH + 10) - modalScroll;
        if (ry + rowH < listTop || ry > listTop + listH) return;

        const owned = store.state.ownedSkins.includes(skin.id);
        const equipped = store.state.characterId === skin.id;
        const canAfford = store.state.coins >= skin.price;

        drawPixelBox(mx + 12, ry, mw - 24, rowH, equipped ? skin.bg : '#1e293b', equipped ? skin.accent : '#334155');
        drawPixelBox(mx + 18, ry + 10, 56, 64, '#0f172a', skin.accent);
        sprites.drawPlayer(ctx, equipped ? PLAYER_FRAMES.HAPPY : previewFrame, mx + 46, ry + 70, 60, false, skin.id);

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 12px ${FONT_FAMILY}`;
        ctx.fillText(skin.name, mx + 82, ry + 26);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = `10px ${FONT_FAMILY}`;
        ctx.fillText(skin.sub.length > 26 ? skin.sub.slice(0, 25) + '…' : skin.sub, mx + 82, ry + 46);
        ctx.fillStyle = owned ? '#4ade80' : '#fde047';
        ctx.font = `bold 10px ${FONT_FAMILY}`;
        ctx.fillText(owned ? 'Sudah dimiliki' : `Harga: ${formatNum(skin.price)} Koin`, mx + 82, ry + 64);

        const btnY = ry + 24;
        if (btnY >= listTop - 6 && btnY + 36 <= listTop + listH + 6) {
          const label = equipped ? 'DIPAKAI' : owned ? 'PAKAI' : `${formatNum(skin.price)} K`;
          const fill = equipped ? '#0284c7' : owned ? '#2563eb' : canAfford ? '#16a34a' : '#475569';
          const highlight = equipped ? '#38bdf8' : owned ? '#60a5fa' : canAfford ? '#4ade80' : '#64748b';
          drawPixelButton(`skin_${skin.id}`, mx + mw - 98, btnY, 78, 36, label, {
            fill, highlight, fontSize: 10,
            onClick: () => {
              const res = store.buyOrEquipSkin(skin.id);
              if (res.ok) {
                pendingCharId = skin.id;
                player.happyTimer = 1.6;
                net.notifyCosmeticsChanged();
                net.syncScore();
                platform.sfx.playCoin();
                addFloatText(width / 2, height * 0.25, res.action === 'bought' ? `SKIN BARU: ${skin.name}!` : `PAKAI ${skin.name}`, '#fde047');
              } else {
                platform.sfx.playFail();
                addFloatText(width / 2, height * 0.25, 'Koin belum cukup!', '#fb7185');
              }
            },
          });
        }
      });
      ctx.restore();
      if (modalMaxScroll > 0) {
        const thumbH = Math.max(28, Math.round((listH / (listH + modalMaxScroll)) * listH));
        const thumbY = listTop + Math.round((modalScroll / modalMaxScroll) * (listH - thumbH));
        ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
        ctx.fillRect(mx + mw - 6, listTop, 3, listH);
        ctx.fillStyle = '#fb7185';
        ctx.fillRect(mx + mw - 6, thumbY, 3, thumbH);
      }
      return;
    }

    // --- TAB 3: COMPANION PETS + CUSTOM BOBBER SKINS ---
    if (shopTab === 'pets') {
      const petRowH = 74;
      const bobRowH = 68;
      const totalH = 26 + PETS.length * (petRowH + 8) + 32 + BOBBERS.length * (bobRowH + 8) + 28;
      modalMaxScroll = Math.max(0, totalH - listH);
      modalScroll = clamp(modalScroll, 0, modalMaxScroll);

      ctx.save();
      ctx.beginPath();
      ctx.rect(mx + 8, listTop, mw - 16, listH);
      ctx.clip();

      let curY = listTop - modalScroll;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#7dd3fc';
      ctx.font = `bold 11px ${FONT_FAMILY}`;
      ctx.fillText('★ PET PENDAMPING (Terlihat Player Lain)', mx + 14, curY + 11);
      curY += 26;

      PETS.forEach((pet) => {
        const ry = curY;
        curY += petRowH + 8;
        if (ry + petRowH < listTop || ry > listTop + listH) return;

        const owned = store.state.ownedPets.includes(pet.id);
        const equipped = store.state.equippedPetId === pet.id;
        const canAfford = store.state.coins >= pet.price;

        drawPixelBox(mx + 12, ry, mw - 24, petRowH, equipped ? '#172554' : '#1e293b', equipped ? pet.accent : '#334155');
        drawPixelBox(mx + 18, ry + 11, 52, 52, '#0f172a', pet.accent);
        sprites.drawPet(ctx, pet.id, mx + 44, ry + 58, 46, false);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 12px ${FONT_FAMILY}`;
        ctx.fillText(pet.name, mx + 78, ry + 22);
        ctx.fillStyle = '#94a3b8';
        ctx.font = `10px ${FONT_FAMILY}`;
        ctx.fillText(pet.desc.length > 28 ? pet.desc.slice(0, 27) + '…' : pet.desc, mx + 78, ry + 42);
        ctx.fillStyle = owned ? '#4ade80' : '#fde047';
        ctx.font = `bold 10px ${FONT_FAMILY}`;
        ctx.fillText(equipped ? 'Sedang menemani' : owned ? 'Dimiliki' : `${formatNum(pet.price)} Koin`, mx + 78, ry + 58);

        if (ry >= listTop - 10 && ry + petRowH <= listTop + listH + 10) {
          const label = equipped ? 'LEPAS' : owned ? 'PAKAI' : `${formatNum(pet.price)} K`;
          const fill = equipped ? '#475569' : owned ? '#2563eb' : canAfford ? '#16a34a' : '#475569';
          const highlight = equipped ? '#64748b' : owned ? '#60a5fa' : canAfford ? '#4ade80' : '#64748b';
          drawPixelButton(`pet_${pet.id}`, mx + mw - 96, ry + 20, 76, 34, label, {
            fill, highlight, fontSize: 10,
            onClick: () => {
              const res = store.buyOrEquipPet(pet.id);
              if (res.ok) {
                net.notifyCosmeticsChanged();
                platform.sfx.playCoin();
                const msg = res.action === 'bought' ? `PET BARU: ${pet.name}!` : res.action === 'equipped' ? `PET: ${pet.name}` : 'Pet disimpan';
                addFloatText(width / 2, height * 0.25, msg, '#7dd3fc');
              } else {
                platform.sfx.playFail();
                addFloatText(width / 2, height * 0.25, 'Koin belum cukup!', '#fb7185');
              }
            },
          });
        }
      });

      curY += 6;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde047';
      ctx.font = `bold 11px ${FONT_FAMILY}`;
      ctx.fillText('★ SKIN PELAMPUNG UNIK', mx + 14, curY + 11);
      curY += 26;

      BOBBERS.forEach((bob) => {
        const ry = curY;
        curY += bobRowH + 8;
        if (ry + bobRowH < listTop || ry > listTop + listH) return;

        const owned = store.state.ownedBobbers.includes(bob.id);
        const equipped = store.state.equippedBobberId === bob.id;
        const isCrystalCost = Boolean(bob.crystalPrice && bob.crystalPrice > 0);
        const canAfford = isCrystalCost
          ? (store.state.goldCrystals || 0) >= bob.crystalPrice
          : store.state.coins >= bob.price;

        drawPixelBox(mx + 12, ry, mw - 24, bobRowH, equipped ? '#172554' : isCrystalCost ? '#1b1138' : '#1e293b', equipped || isCrystalCost ? bob.accent : '#334155');
        drawPixelBox(mx + 18, ry + 11, 46, 46, '#0f172a', bob.accent);
        drawBobberSprite(mx + 41, ry + 34, bob.id);

        ctx.textAlign = 'left';
        ctx.fillStyle = isCrystalCost ? '#67e8f9' : '#ffffff';
        ctx.font = `bold 12px ${FONT_FAMILY}`;
        ctx.fillText(bob.name, mx + 74, ry + 18);
        ctx.fillStyle = isCrystalCost ? '#fde047' : '#94a3b8';
        ctx.font = `9px ${FONT_FAMILY}`;
        const d1 = bob.desc.slice(0, 31);
        const d2 = bob.desc.slice(31, 64);
        ctx.fillText(d1, mx + 74, ry + 36);
        if (d2) ctx.fillText(d2.trim(), mx + 74, ry + 49);

        const btnY = ry + 17;
        if (btnY >= listTop - 6 && btnY + 34 <= listTop + listH + 6) {
          const label = equipped
            ? 'DIPAKAI'
            : owned
              ? 'PAKAI'
              : isCrystalCost
                ? `${bob.crystalPrice} KRISTAL`
                : `${formatNum(bob.price)} K`;
          const fill = equipped ? '#0284c7' : owned ? '#2563eb' : canAfford ? (isCrystalCost ? '#7c3aed' : '#16a34a') : '#475569';
          const highlight = equipped ? '#38bdf8' : owned ? '#60a5fa' : canAfford ? (isCrystalCost ? '#c084fc' : '#4ade80') : '#64748b';
          drawPixelButton(`bob_${bob.id}`, mx + mw - 98, ry + 17, 78, 34, label, {
            fill, highlight, fontSize: isCrystalCost && !owned ? 9 : 10,
            onClick: () => {
              const res = store.buyOrEquipBobber(bob.id);
              if (res.ok) {
                net.notifyCosmeticsChanged();
                platform.sfx.playCatch(isCrystalCost && res.action === 'bought');
                addFloatText(width / 2, height * 0.25, `PELAMPUNG: ${bob.name}`, isCrystalCost ? '#22d3ee' : '#fde047');
              } else {
                platform.sfx.playFail();
                addFloatText(
                  width / 2,
                  height * 0.25,
                  res.reason === 'goldCrystals'
                    ? `Butuh ${bob.crystalPrice} Kristal Emas!`
                    : 'Koin belum cukup!',
                  '#fb7185'
                );
              }
            },
          });
        }
      });
      ctx.restore();
      return;
    }

    // --- TAB 4: ISLAND TICKETS & ROOM LUCK PARTY ---
    const totalEventH = 26 + ISLANDS.length * 108 + 190;
    modalMaxScroll = Math.max(0, totalEventH - listH);
    modalScroll = clamp(modalScroll, 0, modalMaxScroll);

    ctx.save();
    ctx.beginPath();
    ctx.rect(mx + 8, listTop, mw - 16, listH);
    ctx.clip();

    let ey = listTop - modalScroll;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#5eead4';
    ctx.font = `bold 11px ${FONT_FAMILY}`;
    ctx.fillText('⛵ TIKET PERAHU & PINDAH PULAU', mx + 14, ey + 10);
    ey += 24;

    ISLANDS.forEach((isl) => {
      const cardH = 98;
      const ry = ey;
      ey += cardH + 10;
      if (ry + cardH < listTop || ry > listTop + listH) return;

      const unlocked = store.state.unlockedIslands.includes(isl.id);
      const isHere = store.state.currentIslandId === isl.id;
      const canAfford = store.state.coins >= isl.ticketPrice;

      drawPixelBox(mx + 12, ry, mw - 24, cardH, isHere ? '#134e4a' : '#1e293b', isHere ? isl.accent : '#334155');
      ctx.textAlign = 'left';
      ctx.fillStyle = isl.accent;
      ctx.font = `bold 13px ${FONT_FAMILY}`;
      ctx.fillText(isl.name, mx + 22, ry + 20);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = `10px ${FONT_FAMILY}`;
      const d1 = isl.desc.slice(0, 36);
      const d2 = isl.desc.slice(36, 74);
      ctx.fillText(d1, mx + 22, ry + 40);
      if (d2) ctx.fillText(d2.trim(), mx + 22, ry + 54);

      ctx.fillStyle = unlocked ? '#4ade80' : '#fde047';
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      ctx.fillText(isHere ? '● Kamu sedang di pulau ini' : unlocked ? 'Tiket sudah terbuka (Gratis PP)' : `Tiket Permanen: ${formatNum(isl.ticketPrice)} Koin`, mx + 22, ry + 78);

      const islBtnY = ry + 56;
      if (islBtnY >= listTop - 6 && islBtnY + 32 <= listTop + listH + 8) {
        const label = isHere ? 'DI SINI' : unlocked ? 'BERANGKAT' : `${formatNum(isl.ticketPrice)} K`;
        const fill = isHere ? '#0f766e' : unlocked ? '#0284c7' : canAfford ? '#16a34a' : '#475569';
        const highlight = isHere ? '#2dd4bf' : unlocked ? '#38bdf8' : canAfford ? '#4ade80' : '#64748b';
        drawPixelButton(`isl_${isl.id}`, mx + mw - 106, islBtnY, 86, 32, label, {
          fill, highlight, fontSize: 10,
          onClick: () => {
            if (isHere) return;
            const res = store.unlockOrTravelIsland(isl.id);
            if (res.ok) {
              fishing.phase = 'idle';
              fishing.hooked = null;
              player.x = WORLD.defaultPlayerX;
              localPetX = WORLD.defaultPlayerX - 44;
              // Stay in the SAME unified server room so all online players & chat remain connected!
              net.notifyCosmeticsChanged();
              activeModal = null;
              player.happyTimer = 1.6;
              platform.sfx.playCatch(true);
              addFloatText(width / 2, height * 0.34, `SELAMAT DATANG DI ${isl.shortName.toUpperCase()}!`, '#5eead4');
            } else {
              platform.sfx.playFail();
              addFloatText(width / 2, height * 0.25, 'Koin belum cukup!', '#fb7185');
            }
          },
        });
      }
    });

    // Room Luck Party Card
    const party = net.getRoomParty();
    const dailySnap = store.getDailyQuestSnapshot();
    const partyH = 144;
    if (ey + partyH >= listTop && ey <= listTop + listH) {
      drawPixelBox(mx + 12, ey, mw - 24, partyH, '#3b0764', '#fde047');
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde047';
      ctx.font = `bold 13px ${FONT_FAMILY}`;
      ctx.fillText(`★ ${PARTY_EVENT.name}`, mx + 22, ey + 20);

      ctx.fillStyle = '#f3e8ff';
      ctx.font = `10px ${FONT_FAMILY}`;
      ctx.fillText('Gandakan 2x peluang Epik, Legenda, Mitos', mx + 22, ey + 38);
      ctx.fillText('& SECRET untuk SEMUA player di server (3 mnt)!', mx + 22, ey + 52);

      ctx.fillStyle = dailySnap.partyBonusClaimed ? '#94a3b8' : '#4ade80';
      ctx.font = `bold 9px ${FONT_FAMILY}`;
      ctx.fillText(
        dailySnap.partyBonusClaimed
          ? '✓ Bonus Harian +1 Kristal Emas sudah diambil hari ini'
          : '✦ Bonus Traktir Harian: +1 Kristal Emas (1x/hari)!',
        mx + 22,
        ey + 69
      );

      ctx.fillStyle = party.active ? '#4ade80' : '#fbbf24';
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      ctx.fillText(
        party.active
          ? `● AKTIF (${party.host}) — Tambah +3 mnt lagi!`
          : `Biaya Traktir: ${formatNum(PARTY_EVENT.cost)} Koin`,
        mx + 22,
        ey + 87
      );

      const partyBtnY = ey + 102;
      if (partyBtnY >= listTop - 6 && partyBtnY + 30 <= listTop + listH + 8) {
        const canParty = store.state.coins >= PARTY_EVENT.cost;
        drawPixelButton('start_party_btn', mx + 22, partyBtnY, mw - 44, 32, `★ TRAKTIR ROOM (${formatNum(PARTY_EVENT.cost)} KOIN)`, {
          fill: canParty ? '#d97706' : '#475569',
          highlight: canParty ? '#fde047' : '#64748b',
          fontSize: 11,
          onClick: () => {
            if (!store.spendCoinsForParty(PARTY_EVENT.cost)) {
              platform.sfx.playFail();
              addFloatText(width / 2, height * 0.25, 'Koin belum cukup!', '#fb7185');
              return;
            }
            const gotBonusCrystal = store.grantPartyDailyCrystalBonus();
            net.startRoomParty(PARTY_EVENT.durationSec);
            activeModal = null;
            player.happyTimer = 2.0;
            spawnCelebration(player.x, height * 0.42, '#fde047');
            platform.sfx.playCatch(true);
            addFloatText(width / 2, height * 0.34, '★ PESTA HOKI 2x DIMULAI!! ★', '#fde047');
            if (gotBonusCrystal) {
              addFloatText(width / 2, height * 0.27, '✦ BONUS HARIAN: +1 KRISTAL EMAS!', '#fde047');
            }
          },
        });
      }
    }

    ctx.restore();
  }

  function drawCollectionModal(width, height) {
    const prog = store.getCollectionProgress();
    const tabAccentCol = collectionTab === 'lava'
      ? '#f97316'
      : collectionTab === 'goa'
        ? '#a855f7'
        : collectionTab === 'sakura'
          ? '#f472b6'
          : collectionTab === 'rawa'
            ? '#2dd4bf'
            : '#38bdf8';
    const { mx, my, mw, mh, contentY, contentH } = drawModalShell(
      width,
      height,
      `KOLEKSI IKAN (${prog.discovered}/${prog.total})`,
      tabAccentCol
    );

    // 5 Separate Fish Indexes per Area (Goa includes Kristal Emas & Rune Biru; Lava includes Inti Magma!)
    const chibiSpecies = FISH_SPECIES.filter((sp) => !sp.isMaterial && (!sp.island || sp.island === 'all' || sp.island === 'chibi'));
    const rawaSpecies = FISH_SPECIES.filter((sp) => sp.island === 'rawa');
    const sakuraSpecies = FISH_SPECIES.filter((sp) => sp.island === 'sakura');
    const goaSpecies = FISH_SPECIES.filter((sp) => sp.island === 'goa' || (sp.isMaterial && sp.island === 'all'));
    const lavaSpecies = FISH_SPECIES.filter((sp) => sp.island === 'lava');
    const chibiDisc = chibiSpecies.filter((sp) => Boolean(store.state.collection[sp.id])).length;
    const rawaDisc = rawaSpecies.filter((sp) => Boolean(store.state.collection[sp.id])).length;
    const sakuraDisc = sakuraSpecies.filter((sp) => Boolean(store.state.collection[sp.id])).length;
    const goaDisc = goaSpecies.filter((sp) => Boolean(store.state.collection[sp.id])).length;
    const lavaDisc = lavaSpecies.filter((sp) => Boolean(store.state.collection[sp.id])).length;

    const colTabs = [
      { id: 'chibi',  lbl: 'CHIBI',  col: '#2563eb', hi: '#60a5fa' },
      { id: 'rawa',   lbl: 'RAWA',   col: '#0d9488', hi: '#2dd4bf' },
      { id: 'sakura', lbl: 'SAKURA', col: '#db2777', hi: '#f472b6' },
      { id: 'goa',    lbl: 'GOA',    col: '#7c3aed', hi: '#c084fc' },
      { id: 'lava',   lbl: 'LAVA',   col: '#c2410c', hi: '#fb923c' },
    ];
    const tabGap = 4;
    const tabW = Math.floor((mw - 24 - tabGap * (colTabs.length - 1)) / colTabs.length);
    colTabs.forEach((t, i) => {
      const tx = mx + 12 + i * (tabW + tabGap);
      drawPixelButton(`col_tab_${t.id}`, tx, contentY, tabW, 30, t.lbl, {
        fill: collectionTab === t.id ? t.col : '#1e293b',
        highlight: collectionTab === t.id ? t.hi : '#334155',
        fontSize: 8,
        onClick: () => {
          platform.sfx.playClick();
          collectionTab = t.id;
          modalScroll = 0;
        },
      });
    });

    const activeList = collectionTab === 'lava'
      ? lavaSpecies
      : collectionTab === 'goa'
        ? goaSpecies
        : collectionTab === 'sakura'
          ? sakuraSpecies
          : collectionTab === 'rawa'
            ? rawaSpecies
            : chibiSpecies;
    const activeDisc = collectionTab === 'lava'
      ? lavaDisc
      : collectionTab === 'goa'
        ? goaDisc
        : collectionTab === 'sakura'
          ? sakuraDisc
          : collectionTab === 'rawa'
            ? rawaDisc
            : chibiDisc;
    const pbY = contentY + 38;
    const pbW = mw - 24;
    drawPixelBox(mx + 12, pbY, pbW, 18, '#1e293b', '#334155');
    ctx.fillStyle = collectionTab === 'lava'
      ? '#ea580c'
      : collectionTab === 'goa'
        ? '#9333ea'
        : collectionTab === 'sakura'
          ? '#ec4899'
          : collectionTab === 'rawa'
            ? '#14b8a6'
            : '#2563eb';
    ctx.fillRect(mx + 12, pbY, Math.round(pbW * (activeDisc / Math.max(1, activeList.length))), 18);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 10px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      collectionTab === 'lava'
        ? `Goa Lava & Inti Magma: ${activeDisc}/${activeList.length} • Total: ${store.state.totalCaught}`
        : collectionTab === 'goa'
          ? `Goa Kristal & Bahan Craft: ${activeDisc}/${activeList.length} • Total: ${store.state.totalCaught}`
          : collectionTab === 'sakura'
            ? `Eksklusif Kuil Sakura: ${activeDisc}/${activeList.length} • Total: ${store.state.totalCaught} Ekor`
            : collectionTab === 'rawa'
              ? `Eksklusif Pulau Rawa: ${activeDisc}/${activeList.length} • Total: ${store.state.totalCaught} Ekor`
              : `Pulau Chibi: ${activeDisc}/${activeList.length} • Total: ${store.state.totalCaught} Ekor`,
      mx + mw / 2,
      pbY + 9
    );

    const gridY = pbY + 26;
    const gridH = contentH - 68;
    const cols = 3;
    const gap = 8;
    const cardW = Math.floor((mw - 24 - gap * (cols - 1)) / cols);
    const cardH = 110;
    const rows = Math.ceil(activeList.length / cols);

    modalMaxScroll = Math.max(0, rows * (cardH + gap) - gridH + 16);
    modalScroll = clamp(modalScroll, 0, modalMaxScroll);

    ctx.save();
    ctx.beginPath();
    ctx.rect(mx + 8, gridY, mw - 16, gridH);
    ctx.clip();

    activeList.forEach((sp, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = mx + 12 + col * (cardW + gap);
      const cy = gridY + row * (cardH + gap) - modalScroll;
      if (cy + cardH < gridY || cy > gridY + gridH) return;

      const record = store.state.collection[sp.id];
      const unlocked = Boolean(record);
      const rarity = RARITIES[sp.rarity];

      drawPixelBox(cx, cy, cardW, cardH, unlocked ? '#1e293b' : '#0b1120', unlocked ? rarity.border : '#334155');

      ctx.fillStyle = unlocked ? rarity.bg : '#1e293b';
      ctx.fillRect(cx, cy, cardW, 18);
      ctx.fillStyle = unlocked ? rarity.color : '#64748b';
      ctx.font = `bold 9px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(rarity.label, cx + cardW / 2, cy + 9);

      // REAL PNG Fish (or crisp dark PNG silhouette if locked!)
      sprites.drawFish(ctx, sp, cx + cardW / 2, cy + 45, 62, 46, !unlocked);

      ctx.fillStyle = unlocked ? '#f8fafc' : (sp.rarity === 'secret' ? '#2dd4bf' : '#475569');
      ctx.font = `bold 9px ${FONT_FAMILY}`;
      const shortName = unlocked
        ? (sp.name.length > 13 ? sp.name.slice(0, 12) + '…' : sp.name)
        : sp.rarity === 'secret'
          ? '??? (SECRET)'
          : `??? (Tier ${sp.minTier})`;
      ctx.fillText(shortName, cx + cardW / 2, cy + 79);

      ctx.fillStyle = unlocked ? '#94a3b8' : (sp.isMaterial ? '#fde047' : sp.island === 'lava' ? '#fb923c' : sp.island === 'goa' ? '#c084fc' : sp.island === 'sakura' ? '#f472b6' : sp.island === 'rawa' ? '#2dd4bf' : '#334155');
      ctx.font = `9px ${FONT_FAMILY}`;
      const subTxt = unlocked
        ? (sp.isMaterial ? `${record.count}x • Bahan` : `${record.count}x • ${record.maxKg}kg`)
        : sp.isMaterial
          ? (sp.island === 'all' ? 'Semua Pulau' : sp.island === 'lava' ? 'Khusus Lava' : 'Khusus Goa')
          : sp.island === 'lava'
            ? 'Eksklusif Lava'
            : sp.island === 'goa'
              ? 'Eksklusif Goa'
              : sp.island === 'sakura'
                ? 'Eksklusif Sakura'
                : sp.island === 'rawa'
                  ? 'Eksklusif Rawa'
                  : 'Belum dapat';
      ctx.fillText(subTxt, cx + cardW / 2, cy + 95);
    });

    ctx.restore();
  }

  function openPlayerInfoModal(rawProfile) {
    if (!rawProfile || !rawProfile.id) return;
    const myId = net.getStatus().playerId;
    if (rawProfile.isMe || (myId && rawProfile.id === myId)) {
      activeModal = 'profile';
      modalScroll = 0;
      return;
    }
    // Enrich with live peer & leaderboard data if available
    const livePeer = net.getRemotePlayers().find((p) => p.playerId === rawProfile.id);
    const lbMatch = (net.getLiveGlobalLeaderboard() || []).find((r) => r.id === rawProfile.id)
      || (net.getLiveFriendsLeaderboard() || []).find((r) => r.id === rawProfile.id);

    const rodId = livePeer?.rodId || rawProfile.rodId || lbMatch?.rodId || null;
    const rodObj = RODS.find((r) => r.id === rodId);
    inspectedPlayer = {
      id: rawProfile.id,
      name: livePeer?.name || rawProfile.rawName || rawProfile.name || lbMatch?.rawName || 'Pemancing',
      characterId: livePeer?.characterId || rawProfile.characterId || lbMatch?.characterId || 'boy',
      online: Boolean(livePeer || rawProfile.online || lbMatch?.online),
      islandId: livePeer?.islandId || rawProfile.islandId || lbMatch?.islandId || null,
      points: Number(rawProfile.points ?? lbMatch?.points ?? 0),
      totalCaught: Number(rawProfile.totalCaught ?? lbMatch?.totalCaught ?? 0),
      rod: rodObj ? rodObj.name : (rawProfile.rod || lbMatch?.rod || 'Pancing Bambu'),
      rodId: rodId || 'bamboo',
      rodSkinId: livePeer?.rodSkinId || rawProfile.rodSkinId || lbMatch?.rodSkinId || 'none',
      petId: livePeer?.petId ?? rawProfile.petId ?? lbMatch?.petId ?? null,
      bobberId: livePeer?.bobberId || rawProfile.bobberId || lbMatch?.bobberId || 'classic',
    };
    activeModal = 'playerInfo';
    modalScroll = 0;
  }

  function drawPlayerInfoModal(width, height) {
    if (!inspectedPlayer) {
      activeModal = null;
      return;
    }
    const p = inspectedPlayer;
    const skin = CHARACTER_SKINS.find((s) => s.id === p.characterId) || CHARACTER_SKINS[0];
    const isl = ISLANDS.find((i) => i.id === p.islandId);
    const rodSkin = ROD_SKINS.find((rs) => rs.id === p.rodSkinId) || ROD_SKINS[0];
    const pet = PETS.find((pt) => pt.id === p.petId);
    const bobber = BOBBERS.find((b) => b.id === p.bobberId) || BOBBERS[0];
    const isFriended = store.isFriend(p.id);

    const { mx, my, mw, mh, contentY } = drawModalShell(width, height, 'INFO PEMANCING', skin.accent || '#38bdf8');

    // Hero Showcase Banner (animated character sprite + pet + rod + non-overlapping badges!)
    const hasT7 = p.rodId === 'lava_magma' || p.rod === 'Joran Magma Purba';
    const hasT6 = p.rodId === 'crystal_cosmic' || p.rod === 'Joran Kristal Kosmik';
    const hasPrestigeBadge = hasT7 || hasT6;
    const heroH = hasPrestigeBadge && isFriended ? 142 : 128;
    drawPixelBox(mx + 14, contentY, mw - 28, heroH, '#1e293b', skin.accent || '#38bdf8');
    const previewFrame = (time % 3.2) > 2.85 ? PLAYER_FRAMES.IDLE_2 : PLAYER_FRAMES.IDLE_1;
    const charX = mx + 68;
    const charFootY = contentY + 112;
    if (pet) {
      sprites.drawPet(ctx, pet.id, charX - 38, charFootY - 4, 38, false);
    }
    sprites.drawPlayer(ctx, previewFrame, charX, charFootY, 82, false, p.characterId);
    sprites.drawHeldRod(ctx, p.rodId || 'bamboo', charX + 14, charFootY - 26, 62, 1, 0.04, p.rodSkinId || 'none');

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold 15px ${FONT_FAMILY}`;
    const dispName = p.name.length > 14 ? p.name.slice(0, 13) + '…' : p.name;
    ctx.fillText(dispName, mx + 122, contentY + 24);

    // Online / Offline pill
    ctx.fillStyle = p.online ? '#4ade80' : '#94a3b8';
    ctx.font = `bold 10px ${FONT_FAMILY}`;
    const locTxt = p.online ? `● ONLINE${isl ? ' • ' + isl.shortName : ''}` : '● OFFLINE';
    ctx.fillText(locTxt, mx + 122, contentY + 44);

    ctx.fillStyle = skin.accent || '#7dd3fc';
    ctx.font = `bold 10px ${FONT_FAMILY}`;
    ctx.fillText(`Skin: ${skin.name}`, mx + 122, contentY + 64);

    ctx.fillStyle = '#fde047';
    ctx.font = `bold 12px ${FONT_FAMILY}`;
    ctx.fillText(`★ ${formatNum(p.points)} Poin`, mx + 122, contentY + 86);

    let badgeY = contentY + 100;
    if (isFriended) {
      drawPixelBox(mx + 122, badgeY, 86, 16, '#14532d', '#4ade80');
      ctx.fillStyle = '#86efac';
      ctx.font = `bold 9px ${FONT_FAMILY}`;
      ctx.textAlign = 'center';
      ctx.fillText('★ TEMANMU', mx + 165, badgeY + 8);
      badgeY += 20;
    }

    if (hasPrestigeBadge) {
      drawPixelBox(mx + 122, badgeY, mw - 146, 16, hasT7 ? '#450a0a' : '#3b0764', hasT7 ? '#fb923c' : '#c084fc');
      ctx.textAlign = 'left';
      ctx.fillStyle = hasT7 ? '#fed7aa' : '#e9d5ff';
      ctx.font = `bold 8px ${FONT_FAMILY}`;
      ctx.fillText(
        hasT7 ? '🔥 PEMILIK MAGMA PURBA (T7)' : '✦ PEMILIK KRISTAL KOSMIK (T6)',
        mx + 128,
        badgeY + 8
      );
    }

    // Detail Stats Card
    const cardY = contentY + heroH + 10;
    const cardH = 152;
    drawPixelBox(mx + 14, cardY, mw - 28, cardH, '#1e293b', '#334155');
    const detailRows = [
      ['Total Ikan', `${formatNum(p.totalCaught)} Ekor`, '#c084fc'],
      ['Joran Aktif', p.rod, '#7dd3fc'],
      ['Skin Joran', rodSkin.id === 'none' ? 'Asli' : rodSkin.name, rodSkin.accent],
      ['Pet Pendamping', pet ? pet.name : 'Tidak dipakai', pet ? pet.accent : '#64748b'],
      ['Pelampung', bobber.name, bobber.accent],
      ['Lokasi', isl ? isl.name : 'Pulau Chibi', isl ? isl.accent : '#38bdf8'],
    ];
    detailRows.forEach(([k, v, col], idx) => {
      const ry = cardY + 20 + idx * 22;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.font = `10px ${FONT_FAMILY}`;
      ctx.fillText(k, mx + 26, ry);
      ctx.textAlign = 'right';
      ctx.fillStyle = col;
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      ctx.fillText(v, mx + mw - 26, ry);
    });

    // Add Friend / Remove Friend + Close buttons
    const btnY = cardY + cardH + 14;
    const btnW = mw - 28;
    drawPixelButton(
      'info_toggle_friend',
      mx + 14,
      btnY,
      btnW,
      40,
      isFriended ? '✕ HAPUS DARI TEMAN' : '+ TAMBAH TEMAN',
      {
        fill: isFriended ? '#991b1b' : '#16a34a',
        highlight: isFriended ? '#f87171' : '#4ade80',
        fontSize: 13,
        onClick: () => {
          const res = store.toggleFriend({
            id: p.id,
            name: p.name,
            characterId: p.characterId,
          });
          if (res.ok) {
            net.fetchFriendsLeaderboard();
            platform.sfx.playCoin();
            addFloatText(
              width / 2,
              height * 0.28,
              res.added ? `★ ${p.name} DITAMBAHKAN KE TEMAN!` : `${p.name} DIHAPUS DARI TEMAN`,
              res.added ? '#4ade80' : '#fb7185'
            );
          } else if (res.reason === 'limit') {
            platform.sfx.playFail();
            addFloatText(width / 2, height * 0.28, 'Maksimal 35 teman!', '#fb7185');
          }
        },
      }
    );

    drawPixelButton('info_back_lb', mx + 14, btnY + 48, btnW, 34, 'BUKA LEADERBOARD TEMAN', {
      fill: '#2563eb',
      highlight: '#60a5fa',
      fontSize: 11,
      onClick: () => {
        platform.sfx.playClick();
        leaderboardTab = 'friends';
        activeModal = 'leaderboard';
        modalScroll = 0;
        net.fetchFriendsLeaderboard();
      },
    });
  }

  function drawLeaderboardModal(width, height) {
    const { mx, my, mw, mh, contentY, contentH } = drawModalShell(width, height, 'PAPAN LEADERBOARD', '#fbbf24');

    const tabW = Math.floor((mw - 32) / 2);
    const friendCount = store.getFriends().length;
    drawPixelButton('lb_friends', mx + 12, contentY, tabW, 34, `TEMAN (${friendCount})`, {
      fill: leaderboardTab === 'friends' ? '#2563eb' : '#1e293b',
      highlight: leaderboardTab === 'friends' ? '#60a5fa' : '#334155',
      fontSize: 12,
      onClick: () => {
        platform.sfx.playClick();
        leaderboardTab = 'friends';
        modalScroll = 0;
        net.fetchFriendsLeaderboard();
      },
    });
    drawPixelButton('lb_global', mx + 20 + tabW, contentY, tabW, 34, 'GLOBAL', {
      fill: leaderboardTab === 'global' ? '#d97706' : '#1e293b',
      highlight: leaderboardTab === 'global' ? '#fbbf24' : '#334155',
      fontSize: 12,
      onClick: () => {
        platform.sfx.playClick();
        leaderboardTab = 'global';
        modalScroll = 0;
        net.fetchLeaderboard();
      },
    });

    const listY = contentY + 46;
    const listH = contentH - 76;
    const netStatus = net.getStatus();
    const mySkin = CHARACTER_SKINS.find((s) => s.id === store.state.characterId) || CHARACTER_SKINS[0];
    const myRowFallback = {
      id: netStatus.playerId || 'me',
      name: `${netStatus.playerName} (Kamu)`,
      rawName: netStatus.playerName,
      points: store.state.points,
      rod: store.getEquippedRod().name,
      totalCaught: store.state.totalCaught,
      online: true,
      islandId: store.state.currentIslandId,
      avatarColor: mySkin.accent,
      characterId: store.state.characterId,
      isMe: true,
    };

    let rows = [];
    if (leaderboardTab === 'friends') {
      if (friendCount === 0) {
        // Clean empty friends guide!
        drawPixelBox(mx + 14, listY + 12, mw - 28, 174, '#1e293b', '#334155');
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fde047';
        ctx.font = `bold 13px ${FONT_FAMILY}`;
        ctx.fillText('Belum Ada Teman!', mx + mw / 2, listY + 42);
        ctx.fillStyle = '#cbd5e1';
        ctx.font = `10px ${FONT_FAMILY}`;
        ctx.fillText('Tap karakter player lain di pulau atau', mx + mw / 2, listY + 72);
        ctx.fillText('tap nama player di tab GLOBAL untuk', mx + mw / 2, listY + 90);
        ctx.fillText('melihat info & Tambah Teman!', mx + mw / 2, listY + 108);
        drawPixelButton('lb_empty_to_global', mx + mw / 2 - 84, listY + 132, 168, 36, 'LIHAT GLOBAL ▶', {
          fill: '#d97706',
          highlight: '#fbbf24',
          fontSize: 12,
          onClick: () => {
            platform.sfx.playClick();
            leaderboardTab = 'global';
            modalScroll = 0;
            net.fetchLeaderboard();
          },
        });
        ctx.fillStyle = '#94a3b8';
        ctx.font = `bold 10px ${FONT_FAMILY}`;
        ctx.fillText('Leaderboard TEMAN hanya menampilkan teman yang kamu tambahkan.', mx + mw / 2, my + mh - 16);
        return;
      }

      const liveFriends = net.getLiveFriendsLeaderboard();
      if (Array.isArray(liveFriends) && liveFriends.length > 0) {
        const hasMe = liveFriends.some((r) => r.isMe);
        rows = hasMe ? [...liveFriends] : [...liveFriends, myRowFallback];
      } else {
        // Immediate local preview from saved friends while server fetch completes
        rows = [
          myRowFallback,
          ...store.getFriends().map((f) => {
            const peer = net.getRemotePlayers().find((rp) => rp.playerId === f.id);
            const charId = (peer && peer.characterId) || f.characterId || 'boy';
            const sk = CHARACTER_SKINS.find((s) => s.id === charId) || CHARACTER_SKINS[0];
            return {
              id: f.id,
              name: (peer && peer.name) || f.name,
              rawName: (peer && peer.name) || f.name,
              points: 0,
              rod: 'Memuat...',
              online: Boolean(peer),
              islandId: (peer && peer.islandId) || null,
              avatarColor: sk.accent,
              characterId: charId,
              isMe: false,
            };
          }),
        ];
      }
      rows.sort((a, b) => b.points - a.points);
    } else {
      const liveRows = net.getLiveGlobalLeaderboard();
      if (liveRows && liveRows.length > 0) {
        const hasMe = liveRows.some((r) => r.isMe);
        rows = hasMe ? [...liveRows] : [...liveRows, myRowFallback];
        rows.sort((a, b) => b.points - a.points);
      } else {
        rows = store.getLeaderboard('global');
      }
    }

    const rowH = 54;
    modalMaxScroll = Math.max(0, rows.length * (rowH + 8) - listH + 12);
    modalScroll = clamp(modalScroll, 0, modalMaxScroll);

    ctx.save();
    ctx.beginPath();
    ctx.rect(mx + 8, listY, mw - 16, listH);
    ctx.clip();

    rows.forEach((entry, idx) => {
      const ry = listY + idx * (rowH + 8) - modalScroll;
      if (ry + rowH < listY || ry > listY + listH) return;

      const rank = idx + 1;
      const rankColor = rank === 1 ? '#fbbf24' : rank === 2 ? '#e2e8f0' : rank === 3 ? '#fb923c' : '#94a3b8';
      const isFr = !entry.isMe && store.isFriend(entry.id);

      drawPixelBox(
        mx + 12,
        ry,
        mw - 24,
        rowH,
        entry.isMe ? '#172554' : '#1e293b',
        entry.isMe ? '#fde047' : isFr ? '#4ade80' : '#334155'
      );

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = rankColor;
      ctx.font = `bold 15px ${FONT_FAMILY}`;
      ctx.fillText(`#${rank}`, mx + 33, ry + rowH / 2);

      // Real chibi character headshot portrait in Leaderboard!
      const avX = mx + 50;
      const avY = ry + 10;
      const avSize = 34;
      drawPixelBox(avX, avY, avSize, avSize, '#0f172a', entry.avatarColor || '#38bdf8');
      const drewHead = sprites.drawPlayerHeadshot(ctx, entry.characterId || 'boy', avX + 1, avY + 1, avSize - 2);
      if (!drewHead) {
        ctx.fillStyle = entry.avatarColor || '#38bdf8';
        ctx.fillRect(avX + 3, avY + 3, avSize - 6, avSize - 6);
      }
      if (entry.online) {
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(avX + avSize - 7, avY + avSize - 7, 8, 8);
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(avX + avSize - 6, avY + avSize - 6, 6, 6);
      }

      ctx.textAlign = 'left';
      ctx.fillStyle = entry.isMe ? '#fde047' : '#ffffff';
      ctx.font = `bold 12px ${FONT_FAMILY}`;
      const nm = `${isFr ? '★ ' : ''}${entry.name}`;
      ctx.fillText(nm.length > 16 ? nm.slice(0, 15) + '…' : nm, mx + 92, ry + 18);

      ctx.fillStyle = '#94a3b8';
      ctx.font = `10px ${FONT_FAMILY}`;
      ctx.fillText(entry.rod, mx + 92, ry + 36);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#7dd3fc';
      ctx.font = `bold 12px ${FONT_FAMILY}`;
      ctx.fillText(`${formatNum(entry.points)} pt`, mx + mw - 20, ry + 19);

      if (!entry.isMe) {
        ctx.fillStyle = isFr ? '#4ade80' : '#64748b';
        ctx.font = `bold 9px ${FONT_FAMILY}`;
        ctx.fillText(isFr ? 'TEMAN • INFO ▸' : 'INFO / ADD ▸', mx + mw - 20, ry + 38);
        if (ry >= listY - 8 && ry + rowH <= listY + listH + 8) {
          registerButton(`lb_row_${entry.id}_${idx}`, mx + 12, ry, mw - 24, rowH, () => {
            platform.sfx.playClick();
            openPlayerInfoModal(entry);
          });
        }
      }
    });

    ctx.restore();

    ctx.fillStyle = netStatus.connected ? '#4ade80' : '#64748b';
    ctx.font = `bold 9px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.fillText(
      leaderboardTab === 'friends'
        ? `● LEADERBOARD TEMAN (${friendCount} Teman) — Tap nama untuk Info / Hapus`
        : netStatus.connected
          ? `● LIVE GLOBAL (${netStatus.onlineCount} Online) — Tap nama untuk Info & Add Friend!`
          : 'Mode Lokal: hubungkan internet untuk leaderboard online.',
      mx + mw / 2,
      my + mh - 16
    );
  }

  function drawCharacterChoiceCards(mx, cardY, mw, selectedId, onPick) {
    const gap = 12;
    const cardW = Math.floor((mw - 28 - gap) / 2);
    const cardH = 166;
    const previewFrame = (time % 3.2) > 2.85 ? PLAYER_FRAMES.IDLE_2 : PLAYER_FRAMES.IDLE_1;
    const bob = Math.round(Math.sin(time * 3.5) * 2);

    const choices = [
      { id: 'boy',  name: 'Pemancing Putra', sub: 'Topi Jerami Biru', accent: '#38bdf8', bg: '#0c4a6e' },
      { id: 'girl', name: 'Pemancing Putri', sub: 'Pita Bunga Coral', accent: '#fb7185', bg: '#881337' },
    ];

    choices.forEach((ch, idx) => {
      const cx = mx + 14 + idx * (cardW + gap);
      const isSel = selectedId === ch.id;
      drawPixelBox(cx, cardY, cardW, cardH, isSel ? ch.bg : '#1e293b', isSel ? ch.accent : '#334155', isSel ? ch.accent : null);

      // Live animated chibi preview!
      sprites.drawPlayer(ctx, isSel ? PLAYER_FRAMES.HAPPY : previewFrame, cx + cardW / 2, cardY + 106 + (isSel ? bob : 0), 92, false, ch.id);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 11px ${FONT_FAMILY}`;
      ctx.fillText(ch.name, cx + cardW / 2, cardY + 122);

      ctx.fillStyle = isSel ? '#fef08a' : '#94a3b8';
      ctx.font = `10px ${FONT_FAMILY}`;
      ctx.fillText(ch.sub, cx + cardW / 2, cardY + 139);

      if (isSel) {
        drawPixelBox(cx + cardW / 2 - 36, cardY + 8, 72, 17, ch.accent, '#0f172a');
        ctx.fillStyle = '#0f172a';
        ctx.font = `bold 9px ${FONT_FAMILY}`;
        ctx.fillText('★ DIPILIH', cx + cardW / 2, cardY + 17);
      }

      registerButton(`pick_char_${ch.id}`, cx, cardY, cardW, cardH, () => onPick(ch.id));
    });
  }

  function drawCharSelectModal(width, height) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.84)';
    ctx.fillRect(0, 0, width, height);
    registerButton('charselect_backdrop', 0, 0, width, height, () => {});

    const netStatus = net.getStatus();
    const mw = Math.min(356, width - 22);

    // Step 1: Mandatory Nickname Prompt FIRST (non-TikTok web/PWA)
    if (!platform.isTikTok && onboardingStep === 'name') {
      const mh = 342;
      const mx = Math.round((width - mw) / 2);
      const my = Math.round((height - mh) / 2 - 12);

      drawPixelBox(mx, my, mw, mh, '#0f172a', '#fbbf24', '#1e293b');
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(mx, my, mw, 48);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(mx, my + 46, mw, 2);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fef08a';
      ctx.font = `bold 14px ${FONT_FAMILY}`;
      ctx.fillText('★ LANGKAH 1/2 — ISI NAMA ★', mx + mw / 2, my + 24);

      // Cute welcoming preview of both starter chibis
      const previewY = my + 124;
      const previewFrame = (time % 3.2) > 2.8 ? PLAYER_FRAMES.IDLE_2 : PLAYER_FRAMES.IDLE_1;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.beginPath();
      ctx.ellipse(mx + mw / 2, previewY - 2, 74, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      sprites.drawPlayer(ctx, mx + mw / 2 - 30, previewY, 1, previewFrame, 'boy', 1.45);
      sprites.drawPlayer(ctx, mx + mw / 2 + 30, previewY, -1, previewFrame, 'girl', 1.45);

      ctx.fillStyle = '#f8fafc';
      ctx.font = `bold 12px ${FONT_FAMILY}`;
      ctx.fillText('Selamat Datang di Chibi Cast!', mx + mw / 2, my + 150);

      ctx.fillStyle = '#94a3b8';
      ctx.font = `10px ${FONT_FAMILY}`;
      ctx.fillText('Wajib isi nama pemancing dulu sebelum pilih karakter.', mx + mw / 2, my + 168);

      const cleanPending = pendingName.trim();
      const nameReady = cleanPending.length >= 2;
      const inputY = my + 186;
      const inputW = mw - 28;
      const inputH = 42;
      const inputBorder = onboardingNameError ? '#f87171' : nameReady ? '#4ade80' : '#38bdf8';

      drawPixelBox(mx + 14, inputY, inputW, inputH, '#1e293b', inputBorder);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      if (cleanPending) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 13px ${FONT_FAMILY}`;
        ctx.fillText(cleanPending, mx + 26, inputY + inputH / 2);
      } else {
        ctx.fillStyle = '#64748b';
        ctx.font = `12px ${FONT_FAMILY}`;
        ctx.fillText('Tap untuk ketik nama...', mx + 26, inputY + inputH / 2);
      }

      const openNameEditor = () => {
        platform.sfx.playClick();
        const entered = platform.promptNickname?.(pendingName || '');
        if (entered === null) return;
        const trimmed = entered.trim().slice(0, 16);
        if (trimmed.length < 2) {
          onboardingNameError = 'Nama minimal 2 huruf ya!';
          platform.sfx.playFail();
          return;
        }
        pendingName = trimmed;
        onboardingNameError = '';
        platform.sfx.playCoin();
      };

      registerButton('onboarding_name_box', mx + 14, inputY, inputW - 78, inputH, openNameEditor);
      drawPixelButton('onboarding_name_btn', mx + mw - 90, inputY + 6, 70, 30, cleanPending ? 'UBAH' : 'KETIK', {
        fill: '#2563eb',
        highlight: '#60a5fa',
        fontSize: 10,
        onClick: openNameEditor,
      });

      ctx.textAlign = 'center';
      if (onboardingNameError) {
        ctx.fillStyle = '#f87171';
        ctx.font = `bold 10px ${FONT_FAMILY}`;
        ctx.fillText(`⚠ ${onboardingNameError}`, mx + mw / 2, inputY + inputH + 16);
      } else if (nameReady) {
        ctx.fillStyle = '#4ade80';
        ctx.font = `bold 10px ${FONT_FAMILY}`;
        ctx.fillText(`✓ Nama siap dipakai (${cleanPending.length}/16 huruf)`, mx + mw / 2, inputY + inputH + 16);
      } else {
        ctx.fillStyle = '#64748b';
        ctx.font = `10px ${FONT_FAMILY}`;
        ctx.fillText('Minimal 2 huruf, maksimal 16 huruf.', mx + mw / 2, inputY + inputH + 16);
      }

      const nextY = inputY + inputH + 34;
      drawPixelButton('onboarding_next_char', mx + 20, nextY, mw - 40, 44, 'LANJUT PILIH KARAKTER ▶', {
        fill: nameReady ? '#16a34a' : '#334155',
        highlight: nameReady ? '#4ade80' : '#475569',
        textColor: nameReady ? '#ffffff' : '#94a3b8',
        fontSize: 12,
        onClick: () => {
          if (pendingName.trim().length < 2) {
            onboardingNameError = 'Wajib isi nama dulu (min. 2 huruf)!';
            platform.sfx.playFail();
            openNameEditor();
            return;
          }
          platform.sfx.playClick();
          onboardingNameError = '';
          onboardingStep = 'char';
        },
      });
      return;
    }

    // Step 2: Character Selection
    const displayName = (pendingName || netStatus.playerName || store.state.playerName || 'Pemancing').trim();
    const mh = platform.isTikTok ? 350 : 390;
    const mx = Math.round((width - mw) / 2);
    const my = Math.round((height - mh) / 2 - 10);

    drawPixelBox(mx, my, mw, mh, '#0f172a', '#fbbf24', '#1e293b');
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(mx, my, mw, 48);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(mx, my + 46, mw, 2);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef08a';
    ctx.font = `bold 14px ${FONT_FAMILY}`;
    ctx.fillText(
      platform.isTikTok ? '★ BUAT PEMANCINGMU ★' : '★ LANGKAH 2/2 — PILIH KARAKTER ★',
      mx + mw / 2,
      my + 24
    );

    let cardsTopY = my + 82;

    if (!platform.isTikTok) {
      const barY = my + 58;
      drawPixelBox(mx + 14, barY, mw - 28, 34, '#1e293b', '#334155');
      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.font = `10px ${FONT_FAMILY}`;
      ctx.fillText('NAMA:', mx + 24, barY + 17);
      ctx.fillStyle = '#fef08a';
      ctx.font = `bold 12px ${FONT_FAMILY}`;
      const shownName = displayName.length > 14 ? displayName.slice(0, 13) + '…' : displayName;
      ctx.fillText(shownName, mx + 64, barY + 17);

      drawPixelButton('onboarding_back_name', mx + mw - 104, barY + 4, 84, 26, '◀ GANTI', {
        fill: '#334155',
        highlight: '#64748b',
        fontSize: 9,
        onClick: () => {
          platform.sfx.playClick();
          onboardingStep = 'name';
        },
      });
      cardsTopY = my + 104;
    } else {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = `11px ${FONT_FAMILY}`;
      ctx.fillText('Pilih pemancing chibi favoritmu untuk memulai!', mx + mw / 2, my + 66);
    }

    drawCharacterChoiceCards(mx, cardsTopY, mw, pendingCharId, (charId) => {
      pendingCharId = charId;
      platform.sfx.playClick();
    });

    const confirmY = cardsTopY + 182;
    drawPixelButton('confirm_char', mx + 24, confirmY, mw - 48, 44, 'MULAI MEMANCING!', {
      fill: '#16a34a',
      highlight: '#4ade80',
      fontSize: 14,
      onClick: () => {
        const chosenName = (pendingName || netStatus.playerName || 'Pemancing').trim().slice(0, 16);
        store.setCharacter(pendingCharId);
        net.setPlayerName(chosenName);
        player.happyTimer = 1.6;
        platform.sfx.playCatch(false);
        addFloatText(width / 2, height * 0.36, `HALO, ${chosenName.toUpperCase()}!`, '#fef08a');
        if (!platform.isTikTok && !platform.isStandaloneMode?.()) {
          installHintText = '';
          activeModal = 'installPrompt';
        } else {
          activeModal = null;
        }
      },
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `10px ${FONT_FAMILY}`;
    ctx.fillText('Nama & karakter bisa diganti kapan saja di PROFIL.', mx + mw / 2, my + mh - 14);
  }

  function drawInstallPromptModal(width, height) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.80)';
    ctx.fillRect(0, 0, width, height);
    registerButton('install_backdrop', 0, 0, width, height, () => {});

    const mw = Math.min(346, width - 24);
    const hasHint = Boolean(installHintText);
    const mh = hasHint ? 388 : 334;
    const mx = Math.round((width - mw) / 2);
    const my = Math.round((height - mh) / 2 - 8);

    drawPixelBox(mx, my, mw, mh, '#0f172a', '#38bdf8', '#1e293b');
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(mx, my, mw, 46);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(mx, my + 44, mw, 2);

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#7dd3fc';
    ctx.font = `bold 13px ${FONT_FAMILY}`;
    ctx.fillText('📲 INSTALL KE LAYAR UTAMA', mx + 14, my + 23);

    const dismissModal = () => {
      platform.sfx.playClick();
      installHintText = '';
      activeModal = null;
    };

    drawPixelButton('install_close_x', mx + mw - 38, my + 8, 28, 28, '✕', {
      fill: '#ef4444',
      highlight: '#f87171',
      fontSize: 13,
      onClick: dismissModal,
    });

    // Animated chibi hero preview badge
    const badgeCx = mx + mw / 2;
    const badgeCy = my + 106;
    const bob = Math.sin(time * 4) * 3;
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.beginPath();
    ctx.arc(badgeCx, badgeCy, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const charId = store.state.characterId || 'boy';
    const previewFrame = (time % 2.6) > 2.2 ? PLAYER_FRAMES.HAPPY : PLAYER_FRAMES.IDLE_1;
    sprites.drawPlayer(ctx, badgeCx, badgeCy + 28 + bob, 1, previewFrame, charId, 1.5);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fef08a';
    ctx.font = `bold 13px ${FONT_FAMILY}`;
    ctx.fillText('Main Layar Penuh Tanpa Bar Web!', mx + mw / 2, my + 168);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = `11px ${FONT_FAMILY}`;
    ctx.fillText('Pasang Chibi Cast ke Layar Utama HP', mx + mw / 2, my + 188);
    ctx.fillText('agar tampil seperti APK game asli.', mx + mw / 2, my + 204);

    let btnStartY = my + 226;

    if (hasHint) {
      const hintBoxY = my + 220;
      const hintLines = installHintText.split('\n');
      drawPixelBox(mx + 14, hintBoxY, mw - 28, 48, '#1e293b', '#facc15');
      ctx.fillStyle = '#fde047';
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      hintLines.forEach((line, idx) => {
        ctx.fillText(line, mx + mw / 2, hintBoxY + 16 + idx * 16);
      });
      btnStartY = hintBoxY + 58;
    }

    drawPixelButton('install_now_btn', mx + 18, btnStartY, mw - 36, 42, '📲 INSTALL SEKARANG', {
      fill: '#16a34a',
      highlight: '#4ade80',
      fontSize: 13,
      onClick: () => {
        platform.sfx.playClick();
        platform.promptInstallApp?.().then((res) => {
          if (res === 'accepted' || res === 'installed') {
            installHintText = '';
            activeModal = null;
            platform.sfx.playCatch(true);
            addFloatText(width / 2, height * 0.3, '★ CHIBI CAST TERPASANG!', '#4ade80');
          } else if (res === 'ios_hint') {
            installHintText = 'Safari iPhone: Ketuk tombol Share (⬆)\nlalu pilih "Tambah ke Layar Utama"';
          } else if (res === 'manual_hint') {
            installHintText = 'Chrome: Ketuk menu (⋮) di pojok kanan atas\nlalu pilih "Install App / Layar Utama"';
          } else if (res === 'dismissed') {
            installHintText = '';
            activeModal = null;
          }
        });
      },
    });

    drawPixelButton('install_reject_btn', mx + 18, btnStartY + 50, mw - 36, 36, 'NANTI SAJA', {
      fill: '#334155',
      highlight: '#64748b',
      textColor: '#e2e8f0',
      fontSize: 11,
      onClick: dismissModal,
    });
  }

  function drawProfileModal(width, height) {
    const { mx, my, mw, mh, contentY } = drawModalShell(width, height, 'PROFIL PEMANCING', '#fb7185');
    const rod = store.getEquippedRod();
    const prog = store.getCollectionProgress();
    const netStatus = net.getStatus();
    const curIsland = store.getCurrentIsland();
    const curPet = store.getEquippedPet();
    const curBobber = store.getEquippedBobber();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde047';
    ctx.font = `bold 11px ${FONT_FAMILY}`;
    ctx.fillText('Skin Dimiliki (Tap untuk ganti):', mx + 14, contentY + 10);

    drawPixelButton('profile_more_skins', mx + mw - 104, contentY, 90, 22, '+ BELI SKIN', {
      fill: '#e11d48',
      highlight: '#fb7185',
      fontSize: 9,
      onClick: () => {
        platform.sfx.playClick();
        activeModal = 'shop';
        shopTab = 'skins';
        modalScroll = 0;
      },
    });

    // Owned skins grid (1 row for <=4 skins, 2 compact rows for up to 12 skins!)
    const ownedList = CHARACTER_SKINS.filter((s) => store.state.ownedSkins.includes(s.id));
    const cols = ownedList.length > 10 ? 6 : ownedList.length > 8 ? 5 : Math.min(4, Math.max(2, ownedList.length));
    const rowsCount = Math.ceil(ownedList.length / cols);
    const sGap = 5;
    const sCardW = Math.floor((mw - 28 - sGap * (cols - 1)) / cols);
    const sCardH = rowsCount > 1 ? 74 : 114;
    const sY = contentY + 28;
    const previewFrame = (time % 3.2) > 2.85 ? PLAYER_FRAMES.IDLE_2 : PLAYER_FRAMES.IDLE_1;

    ownedList.forEach((ch, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = mx + 14 + col * (sCardW + sGap);
      const cy = sY + row * (sCardH + sGap);
      const isSel = store.state.characterId === ch.id;
      drawPixelBox(cx, cy, sCardW, sCardH, isSel ? ch.bg : '#1e293b', isSel ? ch.accent : '#334155');
      const sprSize = rowsCount > 1 ? Math.min(52, sCardW - 2) : Math.min(72, sCardW - 2);
      sprites.drawPlayer(ctx, isSel ? PLAYER_FRAMES.HAPPY : previewFrame, cx + sCardW / 2, cy + (rowsCount > 1 ? 56 : 84), sprSize, false, ch.id);
      ctx.textAlign = 'center';
      ctx.fillStyle = isSel ? '#fef08a' : '#e2e8f0';
      ctx.font = `bold 8px ${FONT_FAMILY}`;
      const shortN = ch.name.split(' ').pop();
      ctx.fillText(shortN.slice(0, 7), cx + sCardW / 2, cy + sCardH - 10);
      registerButton(`prof_skin_${ch.id}`, cx, cy, sCardW, sCardH, () => {
        if (store.state.characterId === ch.id) return;
        store.setCharacter(ch.id);
        pendingCharId = ch.id;
        player.happyTimer = 1.5;
        net.notifyCosmeticsChanged();
        net.syncScore();
        platform.sfx.playCoin();
        addFloatText(width / 2, height * 0.30, `SKIN: ${ch.name.toUpperCase()}!`, '#fef08a');
      });
    });

    // Player Stats Card
    const statsY = sY + rowsCount * (sCardH + sGap) + 6;
    const statsH = 172;
    drawPixelBox(mx + 14, statsY, mw - 28, statsH, '#1e293b', '#334155');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#7dd3fc';
    ctx.font = `bold 11px ${FONT_FAMILY}`;
    ctx.fillText('STATISTIK & MULTIPLAYER', mx + 26, statsY + 16);

    if (!platform.isTikTok) {
      drawPixelButton('edit_name', mx + mw - 104, statsY + 5, 78, 21, 'UBAH NAMA', {
        fill: '#2563eb',
        highlight: '#60a5fa',
        fontSize: 9,
        onClick: () => {
          const next = platform.promptNickname?.(netStatus.playerName);
          if (next) {
            net.setPlayerName(next);
            platform.sfx.playCoin();
            addFloatText(width / 2, height * 0.28, `NAMA: ${next}`, '#fef08a');
          }
        },
      });
    }

    const rows = [
      ['Nama', netStatus.playerName, '#ffffff'],
      ['Pulau / Room', `${curIsland.shortName} (${netStatus.onlineCount} Online)`, '#4ade80'],
      ['Total Poin', `${formatNum(store.state.points)} Poin`, '#7dd3fc'],
      ['Total Koin', `${formatNum(store.state.coins)} Koin`, '#fde047'],
      ['Koleksi Index', `${formatNum(store.state.totalCaught)} Ekor • ${prog.discovered}/${prog.total}`, '#c084fc'],
      ['Joran Aktif', rod.name, rod.tipColor],
      ['Pet Aktif', curPet ? curPet.name : 'Belum dipakai', curPet ? curPet.accent : '#64748b'],
      ['Pelampung', curBobber.name, curBobber.accent],
    ];
    rows.forEach(([k, v, col], idx) => {
      const ry = statsY + 34 + idx * 17;
      ctx.textAlign = 'left';
      ctx.fillStyle = '#94a3b8';
      ctx.font = `10px ${FONT_FAMILY}`;
      ctx.fillText(k, mx + 26, ry);
      ctx.textAlign = 'right';
      ctx.fillStyle = col;
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      ctx.fillText(v, mx + mw - 26, ry);
    });

    // Mode App (PWA Install tanpa bar web) & Fullscreen Toggle!
    if (!platform.isTikTok) {
      const appRowY = statsY + statsH + 8;
      const btnGap = 8;
      const halfW = Math.floor((mw - 28 - btnGap) / 2);
      const isFull = platform.isFullscreen?.();
      const isStandalone = platform.isStandaloneMode?.();
      const canInstall = platform.canInstallApp?.();

      drawPixelButton(
        'prof_fullscreen',
        mx + 14,
        appRowY,
        halfW,
        32,
        isFull ? '⛶ KELUAR FULL' : '⛶ LAYAR PENUH',
        {
          fill: isFull ? '#475569' : '#0284c7',
          highlight: isFull ? '#64748b' : '#38bdf8',
          fontSize: 10,
          onClick: () => {
            platform.sfx.playClick();
            platform.toggleFullscreen?.().then((nowFull) => {
              addFloatText(width / 2, height * 0.28, nowFull ? 'MODE LAYAR PENUH!' : 'LAYAR NORMAL', '#7dd3fc');
            });
          },
        }
      );

      drawPixelButton(
        'prof_install_app',
        mx + 14 + halfW + btnGap,
        appRowY,
        halfW,
        32,
        isStandalone ? '✓ MODE APP AKTIF' : '📲 INSTALL APP',
        {
          fill: isStandalone ? '#15803d' : canInstall ? '#16a34a' : '#7c3aed',
          highlight: isStandalone ? '#4ade80' : canInstall ? '#4ade80' : '#a855f7',
          fontSize: 10,
          onClick: () => {
            platform.sfx.playClick();
            if (isStandalone) {
              addFloatText(width / 2, height * 0.28, 'SUDAH DALAM MODE APP!', '#4ade80');
              return;
            }
            platform.promptInstallApp?.().then((res) => {
              if (res === 'accepted') {
                platform.sfx.playCatch(true);
                addFloatText(width / 2, height * 0.28, 'APP CHIBI CAST TERPASANG!', '#4ade80');
              } else if (res === 'ios_hint') {
                addFloatText(width / 2, height * 0.28, 'Safari: Share > Layar Utama!', '#fde047');
              } else if (res === 'manual_hint') {
                addFloatText(width / 2, height * 0.28, 'Menu Chrome (⋮) > Install App!', '#fde047');
              }
            });
          },
        }
      );
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748b';
    ctx.font = `9px ${FONT_FAMILY}`;
    ctx.fillText('Install App untuk main layar penuh tanpa bar browser!', mx + mw / 2, my + mh - 12);
  }

  function drawAltarModal(width, height) {
    const { mx, my, mw, mh, contentY } = drawModalShell(width, height, '✦ ALTAR RUNE KUNO', '#a855f7');
    const cosmicRod = RODS.find((r) => r.id === COSMIC_CRAFT_RECIPE.rodId);
    const owned = store.state.ownedRodIds.includes(COSMIC_CRAFT_RECIPE.rodId);
    const equipped = store.state.equippedRodId === COSMIC_CRAFT_RECIPE.rodId;

    // Cosmic Showcase Banner with levitating Tier-6 Joran Kristal Kosmik
    const heroH = 136;
    drawPixelBox(mx + 14, contentY, mw - 28, heroH, '#170f2e', '#c084fc');
    const cx = mx + mw / 2;
    const cy = contentY + 52;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawRadialGlow(cx, cy, 56, 'rgba(56, 189, 248, 0.42)', 'rgba(168, 85, 247, 0.14)');
    ctx.restore();
    sprites.drawRodIcon(ctx, 'crystal_cosmic', cx, cy + Math.sin(time * 3.4) * 4, 82);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f5d0fe';
    ctx.font = `bold 14px ${FONT_FAMILY}`;
    ctx.fillText(`Tier 6 • ${cosmicRod ? cosmicRod.name : 'Joran Kristal Kosmik'}`, cx, contentY + 102);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = `bold 10px ${FONT_FAMILY}`;
    ctx.fillText('Luck 2x (x4.8) • Speed x2.18 • Anti Putus Secret!', cx, contentY + 121);

    // 3-Slot Craft Recipe Requirements
    const reqY = contentY + heroH + 12;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fde047';
    ctx.font = `bold 11px ${FONT_FAMILY}`;
    ctx.fillText('SYARAT CRAFT ALTAR RUNE:', mx + 16, reqY + 8);

    const hasCoins = store.state.coins >= COSMIC_CRAFT_RECIPE.coins;
    const hasGold = (store.state.goldCrystals || 0) >= COSMIC_CRAFT_RECIPE.goldCrystals;
    const hasRune = (store.state.blueRunes || 0) >= COSMIC_CRAFT_RECIPE.blueRunes;
    const canCraft = !owned && hasCoins && hasGold && hasRune;

    const rows = [
      {
        title: 'Koin',
        sub: 'Hasil jual ikan di pasar pulau',
        cur: formatNum(store.state.coins),
        need: formatNum(COSMIC_CRAFT_RECIPE.coins),
        ok: hasCoins,
        iconType: 'coin',
      },
      {
        title: 'Kristal Emas (Legenda)',
        sub: 'Dipancing di lokasi mana saja',
        cur: String(store.state.goldCrystals || 0),
        need: String(COSMIC_CRAFT_RECIPE.goldCrystals),
        ok: hasGold,
        speciesId: 'kristal_emas',
      },
      {
        title: 'Rune Biru (Mitos)',
        sub: 'Eksklusif hanya di Goa Kristal',
        cur: String(store.state.blueRunes || 0),
        need: String(COSMIC_CRAFT_RECIPE.blueRunes),
        ok: hasRune,
        speciesId: 'rune_biru',
      },
    ];

    rows.forEach((r, idx) => {
      const ry = reqY + 22 + idx * 54;
      drawPixelBox(mx + 14, ry, mw - 28, 46, '#1e293b', r.ok || owned ? '#4ade80' : '#475569');
      if (r.iconType === 'coin') {
        sprites.drawPixelSprite(ctx, sprites.getIconSprite('coin', '#f59e0b'), mx + 26, ry + 11, 3.0);
      } else {
        const sp = store.getSpeciesById(r.speciesId);
        sprites.drawFish(ctx, sp, mx + 38, ry + 23, 36, 30);
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = `bold 11px ${FONT_FAMILY}`;
      ctx.fillText(r.title, mx + 64, ry + 15);
      ctx.fillStyle = '#94a3b8';
      ctx.font = `9px ${FONT_FAMILY}`;
      ctx.fillText(r.sub, mx + 64, ry + 32);

      ctx.textAlign = 'right';
      ctx.fillStyle = owned || r.ok ? '#4ade80' : '#fb7185';
      ctx.font = `bold 12px ${FONT_FAMILY}`;
      ctx.fillText(owned ? '✓ SELESAI' : `${r.cur} / ${r.need}`, mx + mw - 24, ry + 23);
    });

    const btnY = reqY + 22 + rows.length * 54 + 12;
    const btnLbl = equipped
      ? '✓ SEDANG DIPAKAI (TIER 6)'
      : owned
        ? '✦ PAKAI JORAN KRISTAL KOSMIK'
        : canCraft
          ? '✦ CRAFT JORAN KRISTAL KOSMIK ✦'
          : 'BAHAN CRAFT BELUM LENGKAP';
    drawPixelButton('altar_craft_btn', mx + 18, btnY, mw - 36, 46, btnLbl, {
      fill: equipped ? '#0284c7' : owned ? '#2563eb' : canCraft ? '#16a34a' : '#334155',
      highlight: equipped ? '#38bdf8' : owned ? '#60a5fa' : canCraft ? '#4ade80' : '#475569',
      fontSize: 12,
      onClick: () => {
        if (owned) {
          store.buyOrEquipRod(COSMIC_CRAFT_RECIPE.rodId);
          net.notifyCosmeticsChanged();
          platform.sfx.playCoin();
          activeModal = null;
          addFloatText(width / 2, height * 0.3, '✦ MEMAKAI JORAN KRISTAL KOSMIK!', '#c084fc');
          return;
        }
        const res = store.craftCosmicCrystalRod();
        if (res.ok) {
          net.notifyCosmeticsChanged();
          activeModal = null;
          player.happyTimer = 2.6;
          spawnCelebration(player.x, height * 0.38, '#c084fc');
          spawnRodSplashVFX(WORLD.altarX, height * 0.54, 'none', 'crystal_cosmic');
          platform.sfx.playAltarCraft?.();
          platform.vibrate('heavy');
          addFloatText(width / 2, height * 0.28, '★ JORAN KRISTAL KOSMIK TERBENTUK!! ★', '#fde047');
        } else {
          platform.sfx.playFail();
          const msg = res.reason === 'coins'
            ? 'Butuh 50.000 Koin!'
            : res.reason === 'goldCrystals'
              ? 'Butuh 20 Kristal Emas!'
              : 'Butuh 2 Rune Biru dari Goa Kristal!';
          addFloatText(width / 2, height * 0.26, msg, '#fb7185');
        }
      },
    });
  }

  function getResetCountdownText() {
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    const diffSec = Math.max(0, Math.floor((midnight.getTime() - now.getTime()) / 1000));
    const h = String(Math.floor(diffSec / 3600)).padStart(2, '0');
    const m = String(Math.floor((diffSec % 3600) / 60)).padStart(2, '0');
    return `${h}j ${m}m`;
  }

  function drawMissionsModal(width, height) {
    const snap = store.getDailyQuestSnapshot();
    const goldSp = store.getSpeciesById('kristal_emas');
    const tabAccent = missionTab === 'login' ? '#38bdf8' : missionTab === 'milestone' ? '#c084fc' : '#fbbf24';
    const { mx, my, mw, mh, contentY, contentH } = drawModalShell(width, height, '📋 MISI & KRISTAL EMAS', tabAccent);

    // Compact Kristal Emas progress strip at top
    drawPixelBox(mx + 12, contentY, mw - 24, 28, '#1e293b', '#f59e0b');
    sprites.drawFish(ctx, goldSp, mx + 28, contentY + 14, 24, 20);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde047';
    ctx.font = `bold 11px ${FONT_FAMILY}`;
    ctx.fillText(`Kristal Emas: ${store.state.goldCrystals || 0}`, mx + 44, contentY + 14);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = `9px ${FONT_FAMILY}`;
    ctx.fillText(`Reset: ${getResetCountdownText()}`, mx + mw - 20, contentY + 14);

    // 3 Mission Tabs with individual claimable counts
    const dailyClaimable = snap.quests.filter((q) => q.canClaim).length + (snap.canClaimAllBonus ? 1 : 0);
    const loginClaimable = snap.loginClaimedToday ? 0 : 1;
    const mileClaimable = snap.milestones.filter((m) => m.canClaim).length;
    const mTabs = [
      { id: 'daily',     label: 'HARIAN',   cnt: dailyClaimable, col: '#d97706', hi: '#fbbf24' },
      { id: 'login',     label: 'LOGIN 7H', cnt: loginClaimable, col: '#0284c7', hi: '#38bdf8' },
      { id: 'milestone', label: 'INDEX',    cnt: mileClaimable,  col: '#7c3aed', hi: '#c084fc' },
    ];
    const tabY = contentY + 34;
    const tGap = 6;
    const tW = Math.floor((mw - 24 - tGap * 2) / 3);
    mTabs.forEach((t, i) => {
      const tx = mx + 12 + i * (tW + tGap);
      drawPixelButton(`misitab_${t.id}`, tx, tabY, tW, 28, t.cnt > 0 ? `${t.label} (${t.cnt})` : t.label, {
        fill: missionTab === t.id ? t.col : '#1e293b',
        highlight: missionTab === t.id ? t.hi : '#334155',
        fontSize: 9,
        onClick: () => {
          platform.sfx.playClick();
          missionTab = t.id;
          modalScroll = 0;
        },
      });
    });

    const bodyY = tabY + 36;
    const bodyH = contentH - 72;

    if (missionTab === 'daily') {
      const bonusH = 74;
      const rowH = 74;
      const totalH = bonusH + 10 + snap.quests.length * (rowH + 8) + 42;
      modalMaxScroll = Math.max(0, totalH - bodyH);
      modalScroll = clamp(modalScroll, 0, modalMaxScroll);

      ctx.save();
      ctx.beginPath();
      ctx.rect(mx + 8, bodyY, mw - 16, bodyH);
      ctx.clip();

      let cy = bodyY - modalScroll;

      // 1. Bonus 5/5 Daily Chest Card
      drawPixelBox(mx + 12, cy, mw - 24, bonusH, snap.allBonusClaimed ? '#14532d' : '#3b0764', snap.canClaimAllBonus ? '#fde047' : '#a855f7');
      sprites.drawFish(ctx, goldSp, mx + 36, cy + 36, 40, 32);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fde047';
      ctx.font = `bold 11px ${FONT_FAMILY}`;
      ctx.fillText(`★ ${DAILY_ALL_BONUS.title}`, mx + 62, cy + 18);
      ctx.fillStyle = '#e9d5ff';
      ctx.font = `9px ${FONT_FAMILY}`;
      ctx.fillText(`Selesai: ${snap.claimedCount}/${snap.quests.length} Misi Hari Ini`, mx + 62, cy + 36);
      ctx.fillStyle = '#4ade80';
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      ctx.fillText(`+${DAILY_ALL_BONUS.goldCrystals} Kristal Emas  •  +${formatNum(DAILY_ALL_BONUS.coins)} K`, mx + 62, cy + 54);

      if (cy + 18 >= bodyY - 8 && cy + 54 <= bodyY + bodyH + 8) {
        drawPixelButton(
          'claim_daily_all',
          mx + mw - 94,
          cy + 20,
          74,
          34,
          snap.allBonusClaimed ? 'DIKLAIM' : snap.canClaimAllBonus ? 'KLAIM!' : `${snap.claimedCount}/${snap.quests.length}`,
          {
            fill: snap.allBonusClaimed ? '#15803d' : snap.canClaimAllBonus ? '#16a34a' : '#475569',
            highlight: snap.allBonusClaimed ? '#4ade80' : snap.canClaimAllBonus ? '#4ade80' : '#64748b',
            fontSize: 10,
            onClick: () => {
              const res = store.claimDailyAllBonus();
              if (res.ok) {
                platform.sfx.playCatch(true);
                addFloatText(width / 2, height * 0.26, `+${DAILY_ALL_BONUS.goldCrystals} KRISTAL EMAS & +${formatNum(DAILY_ALL_BONUS.coins)} K!`, '#fde047');
              } else {
                platform.sfx.playFail();
              }
            },
          }
        );
      }
      cy += bonusH + 10;

      // 2. 5 Daily Quest Cards
      snap.quests.forEach((q) => {
        const ry = cy;
        cy += rowH + 8;
        if (ry + rowH < bodyY || ry > bodyY + bodyH) return;

        drawPixelBox(mx + 12, ry, mw - 24, rowH, q.isClaimed ? '#0f172a' : '#1e293b', q.canClaim ? '#4ade80' : q.isClaimed ? '#334155' : '#475569');
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = q.isClaimed ? '#94a3b8' : '#ffffff';
        ctx.font = `bold 11px ${FONT_FAMILY}`;
        ctx.fillText(q.title, mx + 22, ry + 16);

        ctx.fillStyle = '#94a3b8';
        ctx.font = `9px ${FONT_FAMILY}`;
        ctx.fillText(q.desc, mx + 22, ry + 32);

        // Progress bar
        const pbW = mw - 134;
        const pbY = ry + 43;
        drawPixelBox(mx + 22, pbY, pbW, 12, '#0f172a', '#334155');
        ctx.fillStyle = q.isClaimed ? '#15803d' : q.canClaim ? '#22c55e' : '#38bdf8';
        ctx.fillRect(mx + 22, pbY, Math.round(pbW * clamp(q.current / q.target, 0, 1)), 12);
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 8px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.fillText(`${q.current} / ${q.target}`, mx + 22 + pbW / 2, pbY + 6);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#fde047';
        ctx.font = `bold 9px ${FONT_FAMILY}`;
        ctx.fillText(`Hadiah: +${q.goldCrystals} Kristal Emas • +${formatNum(q.coins)} K`, mx + 22, ry + 64);

        if (ry + 18 >= bodyY - 8 && ry + 54 <= bodyY + bodyH + 8) {
          drawPixelButton(
            `claim_dq_${q.id}`,
            mx + mw - 94,
            ry + 20,
            74,
            34,
            q.isClaimed ? 'SELESAI' : q.canClaim ? 'KLAIM!' : 'BELUM',
            {
              fill: q.isClaimed ? '#334155' : q.canClaim ? '#16a34a' : '#475569',
              highlight: q.isClaimed ? '#475569' : q.canClaim ? '#4ade80' : '#64748b',
              fontSize: 10,
              onClick: () => {
                const res = store.claimDailyQuest(q.id);
                if (res.ok) {
                  platform.sfx.playCoin();
                  addFloatText(width / 2, height * 0.26, `+${q.goldCrystals} KRISTAL EMAS • +${formatNum(q.coins)} K!`, '#fde047');
                } else {
                  platform.sfx.playFail();
                }
              },
            }
          );
        }
      });

      // Tip footer about Luck Party daily bonus
      ctx.textAlign = 'center';
      ctx.fillStyle = snap.partyBonusClaimed ? '#64748b' : '#c084fc';
      ctx.font = `bold 9px ${FONT_FAMILY}`;
      ctx.fillText(
        snap.partyBonusClaimed
          ? '✓ Bonus Traktir Pesta Hoki (+1 Kristal) sudah diambil hari ini!'
          : '💡 Tip: Traktir Pesta Hoki 2x juga memberi +1 Kristal Emas (1x/hari)!',
        mx + mw / 2,
        cy + 14
      );
      ctx.restore();
    } else if (missionTab === 'login') {
      modalMaxScroll = 0;
      modalScroll = 0;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#e0f2fe';
      ctx.font = `bold 11px ${FONT_FAMILY}`;
      ctx.fillText(`ABSEN HARIAN 7 HARI • Streak: ${snap.loginStreak} Hari`, mx + mw / 2, bodyY + 12);

      // Days 1..6 in 3x2 grid, Day 7 grand banner below!
      const gap = 8;
      const cardW = Math.floor((mw - 24 - gap * 2) / 3);
      const cardH = 74;
      const gridTop = bodyY + 26;

      DAILY_LOGIN_REWARDS.slice(0, 6).forEach((rw, idx) => {
        const col = idx % 3;
        const row = Math.floor(idx / 3);
        const cx = mx + 12 + col * (cardW + gap);
        const cy = gridTop + row * (cardH + gap);
        const isPast = snap.loginClaimedToday ? rw.day <= snap.loginStreak : rw.day < snap.nextLoginDay;
        const isToday = !snap.loginClaimedToday && rw.day === snap.nextLoginDay;

        drawPixelBox(cx, cy, cardW, cardH, isToday ? '#172554' : isPast ? '#0f172a' : '#1e293b', isToday ? '#fde047' : isPast ? '#22c55e' : '#334155');
        ctx.fillStyle = isToday ? '#fde047' : isPast ? '#4ade80' : '#94a3b8';
        ctx.font = `bold 10px ${FONT_FAMILY}`;
        ctx.fillText(`HARI ${rw.day}`, cx + cardW / 2, cy + 14);

        if (rw.goldCrystals > 0) {
          sprites.drawFish(ctx, goldSp, cx + cardW / 2, cy + 38, 30, 24);
          ctx.fillStyle = '#fde047';
          ctx.font = `bold 9px ${FONT_FAMILY}`;
          ctx.fillText(`+${rw.goldCrystals} Kristal`, cx + cardW / 2, cy + 56);
          ctx.fillStyle = '#cbd5e1';
          ctx.font = `8px ${FONT_FAMILY}`;
          ctx.fillText(`+${formatNum(rw.coins)} K`, cx + cardW / 2, cy + 66);
        } else {
          sprites.drawPixelSprite(ctx, sprites.getIconSprite('coin', '#f59e0b'), cx + cardW / 2 - 8, cy + 28, 2.2);
          ctx.fillStyle = '#fde047';
          ctx.font = `bold 10px ${FONT_FAMILY}`;
          ctx.fillText(`+${formatNum(rw.coins)} K`, cx + cardW / 2, cy + 58);
        }
        if (isPast) {
          ctx.fillStyle = '#4ade80';
          ctx.font = `bold 9px ${FONT_FAMILY}`;
          ctx.fillText('✓', cx + cardW - 12, cy + 14);
        }
      });

      // Day 7 Grand Reward Card
      const d7 = DAILY_LOGIN_REWARDS[6];
      const d7Y = gridTop + 2 * (cardH + gap);
      const d7Past = snap.loginClaimedToday && snap.loginStreak >= 7;
      const d7Today = !snap.loginClaimedToday && snap.nextLoginDay === 7;
      drawPixelBox(mx + 12, d7Y, mw - 24, 68, d7Today ? '#3b0764' : '#1e293b', d7Today ? '#fde047' : '#a855f7');
      sprites.drawFish(ctx, goldSp, mx + 42, d7Y + 34, 44, 34);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde047';
      ctx.font = `bold 12px ${FONT_FAMILY}`;
      ctx.fillText('★ HARI 7 — HADIAH UTAMA!', mx + 72, d7Y + 22);
      ctx.fillStyle = '#4ade80';
      ctx.font = `bold 11px ${FONT_FAMILY}`;
      ctx.fillText(`+${d7.goldCrystals} Kristal Emas  •  +${formatNum(d7.coins)} Koin`, mx + 72, d7Y + 44);
      if (d7Past) {
        ctx.textAlign = 'right';
        ctx.fillStyle = '#4ade80';
        ctx.fillText('✓ DIKLAIM', mx + mw - 22, d7Y + 34);
      }

      const claimBtnY = d7Y + 80;
      drawPixelButton(
        'claim_daily_login_btn',
        mx + 18,
        claimBtnY,
        mw - 36,
        44,
        snap.loginClaimedToday ? '✓ SUDAH ABSEN HARI INI (KEMBALI BESOK)' : `★ KLAIM ABSEN HARI ${snap.nextLoginDay}!`,
        {
          fill: snap.loginClaimedToday ? '#334155' : '#16a34a',
          highlight: snap.loginClaimedToday ? '#475569' : '#4ade80',
          fontSize: snap.loginClaimedToday ? 10 : 12,
          onClick: () => {
            const res = store.claimDailyLogin();
            if (res.ok) {
              platform.sfx.playCatch(res.reward.goldCrystals > 0);
              const bonusTxt = res.reward.goldCrystals > 0
                ? `+${res.reward.goldCrystals} KRISTAL EMAS & +${formatNum(res.reward.coins)} K!`
                : `+${formatNum(res.reward.coins)} KOIN!`;
              addFloatText(width / 2, height * 0.26, `ABSEN HARI ${res.day}: ${bonusTxt}`, '#fde047');
            } else {
              platform.sfx.playFail();
            }
          },
        }
      );
    } else {
      // Tab 3: Collection Index Milestones (One-Time Gold Crystal Rewards!)
      const rowH = 82;
      modalMaxScroll = Math.max(0, snap.milestones.length * (rowH + 8) + 28 - bodyH);
      modalScroll = clamp(modalScroll, 0, modalMaxScroll);

      ctx.save();
      ctx.beginPath();
      ctx.rect(mx + 8, bodyY, mw - 16, bodyH);
      ctx.clip();

      let cy = bodyY - modalScroll;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#e9d5ff';
      ctx.font = `bold 10px ${FONT_FAMILY}`;
      const prog = store.getCollectionProgress();
      ctx.fillText(`Lengkapi Index Ikan Semua Pulau (${prog.discovered}/${prog.total} Spesies)`, mx + mw / 2, cy + 10);
      cy += 24;

      snap.milestones.forEach((m) => {
        const ry = cy;
        cy += rowH + 8;
        if (ry + rowH < bodyY || ry > bodyY + bodyH) return;

        drawPixelBox(mx + 12, ry, mw - 24, rowH, m.isClaimed ? '#0f172a' : '#1e293b', m.canClaim ? '#4ade80' : m.isClaimed ? '#334155' : '#6366f1');
        sprites.drawFish(ctx, goldSp, mx + 36, ry + 40, 38, 30);

        ctx.textAlign = 'left';
        ctx.fillStyle = m.isClaimed ? '#94a3b8' : '#ffffff';
        ctx.font = `bold 11px ${FONT_FAMILY}`;
        ctx.fillText(m.title, mx + 62, ry + 16);

        ctx.fillStyle = '#94a3b8';
        ctx.font = `9px ${FONT_FAMILY}`;
        ctx.fillText(m.desc, mx + 62, ry + 32);

        const pbW = mw - 174;
        const pbY = ry + 44;
        drawPixelBox(mx + 62, pbY, pbW, 12, '#0f172a', '#334155');
        ctx.fillStyle = m.isClaimed ? '#15803d' : m.canClaim ? '#22c55e' : '#a855f7';
        ctx.fillRect(mx + 62, pbY, Math.round(pbW * clamp(m.current / m.target, 0, 1)), 12);
        ctx.fillStyle = '#ffffff';
        ctx.font = `bold 8px ${FONT_FAMILY}`;
        ctx.textAlign = 'center';
        ctx.fillText(`${m.current} / ${m.target}`, mx + 62 + pbW / 2, pbY + 6);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#fde047';
        ctx.font = `bold 9px ${FONT_FAMILY}`;
        ctx.fillText(`+${m.goldCrystals} Kristal Emas • +${formatNum(m.coins)} K`, mx + 62, ry + 68);

        if (ry + 22 >= bodyY - 8 && ry + 58 <= bodyY + bodyH + 8) {
          drawPixelButton(
            `claim_ms_${m.id}`,
            mx + mw - 94,
            ry + 24,
            74,
            34,
            m.isClaimed ? 'DIKLAIM' : m.canClaim ? 'KLAIM!' : `${m.current}/${m.target}`,
            {
              fill: m.isClaimed ? '#334155' : m.canClaim ? '#16a34a' : '#475569',
              highlight: m.isClaimed ? '#475569' : m.canClaim ? '#4ade80' : '#64748b',
              fontSize: 10,
              onClick: () => {
                const res = store.claimCollectionMilestone(m.id);
                if (res.ok) {
                  platform.sfx.playCatch(true);
                  addFloatText(width / 2, height * 0.26, `MILESTONE: +${m.goldCrystals} KRISTAL EMAS & +${formatNum(m.coins)} K!`, '#fde047');
                } else {
                  platform.sfx.playFail();
                }
              },
            }
          );
        }
      });

      ctx.restore();
    }
  }

  function drawMonolithModal(width, height) {
    const { mx, my, mw, mh, contentY, contentH } = drawModalShell(width, height, '🔥 MONOLITH 3 SEGEL MAGMA', '#f97316');
    const lm = store.state.lavaMonolith || { seal1: false, seal2: false, seal3: false, lavaCatches: 0, lavaMythics: 0 };
    const ownsLava = store.state.ownedRodIds.includes(LAVA_MONOLITH_SEALS.rodId);
    const equippedLava = store.state.equippedRodId === LAVA_MONOLITH_SEALS.rodId;

    // Hero Showcase Banner for Tier-7 Joran Magma Purba
    const heroH = 120;
    drawPixelBox(mx + 14, contentY, mw - 28, heroH, '#240b09', '#fb923c');
    const cx = mx + mw / 2;
    const cy = contentY + 46;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    drawRadialGlow(cx, cy, 54, 'rgba(249, 115, 22, 0.45)', 'rgba(220, 38, 38, 0.16)');
    ctx.restore();
    sprites.drawRodIcon(ctx, 'lava_magma', cx, cy + Math.sin(time * 3.4) * 3.5, 78);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fed7aa';
    ctx.font = `bold 13px ${FONT_FAMILY}`;
    ctx.fillText('Tier 7 • Joran Magma Purba', cx, contentY + 91);
    ctx.fillStyle = '#fde047';
    ctx.font = `bold 9px ${FONT_FAMILY}`;
    ctx.fillText('Spesialis Lava (T7 Anti Terbakar) • Hoki 2.5x Semua Area!', cx, contentY + 108);

    const s1Ready = !lm.seal1 && (lm.lavaCatches || 0) >= LAVA_MONOLITH_SEALS.seal1.lavaCatches && (store.state.goldCrystals || 0) >= LAVA_MONOLITH_SEALS.seal1.goldCrystals;
    const s2Ready = lm.seal1 && !lm.seal2 && (lm.lavaMythics || 0) >= LAVA_MONOLITH_SEALS.seal2.lavaMythics && (store.state.magmaCores || 0) >= LAVA_MONOLITH_SEALS.seal2.magmaCores;
    const s3Ready = lm.seal1 && lm.seal2 && !ownsLava && store.state.coins >= LAVA_MONOLITH_SEALS.seal3.coins;

    const seals = [
      {
        num: 1,
        title: LAVA_MONOLITH_SEALS.seal1.title,
        line1: `Pancing Goa Lava: ${Math.min(lm.lavaCatches || 0, 50)} / ${LAVA_MONOLITH_SEALS.seal1.lavaCatches}`,
        line2: `Setor ${LAVA_MONOLITH_SEALS.seal1.goldCrystals} Kristal Emas (Punyamu: ${store.state.goldCrystals || 0})`,
        done: Boolean(lm.seal1),
        locked: false,
        ready: s1Ready,
        btnText: 'BUKA 1',
      },
      {
        num: 2,
        title: LAVA_MONOLITH_SEALS.seal2.title,
        line1: `Mitos Goa Lava: ${Math.min(lm.lavaMythics || 0, 3)} / ${LAVA_MONOLITH_SEALS.seal2.lavaMythics}`,
        line2: `Setor ${LAVA_MONOLITH_SEALS.seal2.magmaCores} Inti Magma (Punyamu: ${store.state.magmaCores || 0})`,
        done: Boolean(lm.seal2),
        locked: !lm.seal1,
        ready: s2Ready,
        btnText: 'BUKA 2',
      },
      {
        num: 3,
        title: LAVA_MONOLITH_SEALS.seal3.title,
        line1: `Setor ${formatNum(LAVA_MONOLITH_SEALS.seal3.coins)} Koin (Punyamu: ${formatNum(store.state.coins)})`,
        line2: 'Melelehkan rantai terakhir & cabut Joran Tier 7!',
        done: Boolean(lm.seal3 && ownsLava),
        locked: !(lm.seal1 && lm.seal2),
        ready: s3Ready,
        btnText: 'CABUT!',
      },
    ];

    const listTop = contentY + heroH + 10;
    seals.forEach((s, idx) => {
      const ry = listTop + idx * 78;
      const borderCol = s.done ? '#4ade80' : s.ready ? '#fde047' : s.locked ? '#334155' : '#f97316';
      drawPixelBox(mx + 14, ry, mw - 28, 70, s.done ? '#0f291e' : '#1e293b', borderCol);

      ctx.textAlign = 'left';
      ctx.fillStyle = s.done ? '#4ade80' : s.locked ? '#64748b' : '#fed7aa';
      ctx.font = `bold 11px ${FONT_FAMILY}`;
      ctx.fillText(s.done ? `✓ ${s.title}` : s.title, mx + 24, ry + 17);

      ctx.fillStyle = s.done ? '#86efac' : '#cbd5e1';
      ctx.font = `9px ${FONT_FAMILY}`;
      ctx.fillText(s.line1, mx + 24, ry + 36);
      ctx.fillStyle = s.done ? '#86efac' : '#fde047';
      ctx.fillText(s.line2, mx + 24, ry + 52);

      const lbl = s.done ? 'TERBUKA' : s.locked ? 'TERKUNCI' : s.btnText;
      drawPixelButton(`lava_seal_${s.num}`, mx + mw - 92, ry + 18, 70, 34, lbl, {
        fill: s.done ? '#15803d' : s.ready ? '#16a34a' : '#334155',
        highlight: s.done ? '#4ade80' : s.ready ? '#4ade80' : '#475569',
        fontSize: 9,
        onClick: () => {
          if (s.done) return;
          const res = store.unlockLavaSeal(s.num);
          if (res.ok) {
            platform.sfx.playAltarCraft?.();
            platform.vibrate('heavy');
            if (res.seal === 3) {
              net.notifyCosmeticsChanged();
              activeModal = null;
              player.happyTimer = 2.8;
              spawnCelebration(player.x, height * 0.36, '#fb923c');
              spawnRodSplashVFX(WORLD.altarX, height * 0.54, 'none', 'lava_magma');
              addFloatText(width / 2, height * 0.28, '🔥 JORAN MAGMA PURBA (T7) TERBUKA!! 🔥', '#fde047');
            } else {
              spawnCelebration(WORLD.altarX, height * 0.44, '#f97316');
              addFloatText(width / 2, height * 0.26, `🔥 SEGEL ${res.seal} MONOLITH TERBUKA!`, '#fde047');
            }
          } else {
            platform.sfx.playFail();
            const msg = res.reason === 'prevSeal'
              ? 'Buka segel sebelumnya dulu!'
              : res.reason === 'lavaCatches'
                ? 'Pancing 50 ikan di Goa Lava dulu!'
                : res.reason === 'goldCrystals'
                  ? 'Butuh 15 Kristal Emas!'
                  : res.reason === 'lavaMythics'
                    ? 'Tangkap 3 ikan Mitos di Goa Lava dulu!'
                    : res.reason === 'magmaCores'
                      ? 'Butuh 3 Inti Magma dari Goa Lava!'
                      : 'Butuh 100.000 Koin!';
            addFloatText(width / 2, height * 0.26, msg, '#fb7185');
          }
        },
      });
    });

    if (ownsLava) {
      const eqY = listTop + 3 * 78 + 4;
      drawPixelButton('monolith_equip_t7', mx + 18, eqY, mw - 36, 38, equippedLava ? '✓ SEDANG DIPAKAI (TIER 7)' : '🔥 PAKAI JORAN MAGMA PURBA', {
        fill: equippedLava ? '#0284c7' : '#c2410c',
        highlight: equippedLava ? '#38bdf8' : '#fb923c',
        fontSize: 11,
        onClick: () => {
          store.buyOrEquipRod(LAVA_MONOLITH_SEALS.rodId);
          net.notifyCosmeticsChanged();
          platform.sfx.playCoin();
          activeModal = null;
          addFloatText(width / 2, height * 0.3, '🔥 MEMAKAI JORAN MAGMA PURBA!', '#fb923c');
        },
      });
    }
  }

  function render() {
    const { width, height, pixelRatio } = platform.getSize();
    buttons = [];
    worldHotspots = { rodShop: null, fishShop: null, boat: null, altar: null };
    remotePlayerHotspots = [];

    ctx.save();
    ctx.scale(pixelRatio, pixelRatio);
    ctx.imageSmoothingEnabled = false;

    drawScene(width, height);
    drawTopHUD(width);
    drawCatchShowcase(width, height);
    drawActionAndWalkControls(width, height);
    drawBottomNav(width, height);
    drawRoomChatPanel(width, height);

    if (activeModal === 'charSelect') {
      drawCharSelectModal(width, height);
    } else if (activeModal === 'installPrompt') {
      drawInstallPromptModal(width, height);
    } else if (activeModal === 'altar') {
      drawAltarModal(width, height);
    } else if (activeModal === 'monolith') {
      drawMonolithModal(width, height);
    } else if (activeModal === 'missions') {
      drawMissionsModal(width, height);
    } else if (activeModal === 'profile') {
      drawProfileModal(width, height);
    } else if (activeModal === 'playerInfo') {
      drawPlayerInfoModal(width, height);
    } else if (activeModal === 'bucket') {
      drawBucketModal(width, height);
    } else if (activeModal === 'shop') {
      drawShopModal(width, height);
    } else if (activeModal === 'collection') {
      drawCollectionModal(width, height);
    } else if (activeModal === 'leaderboard') {
      drawLeaderboardModal(width, height);
    }

    ctx.restore();
  }

  // Pointer / Touch Routing
  platform.onPointerDown((x, y) => {
    isHolding = true;
    dragStartY = y;
    dragStartScroll = modalScroll;
    wasDragging = false;

    if (!activeModal && fishing.phase === 'bite') {
      triggerHook();
      return;
    }

    if (!activeModal && fishing.phase === 'reeling') {
      return;
    }

    if (!activeModal && fishing.phase === 'idle') {
      if (hitRect(x, y, moveRects.left)) {
        holdMoveDir = -1;
        return;
      }
      if (hitRect(x, y, moveRects.right)) {
        holdMoveDir = 1;
        return;
      }
    }
  });

  platform.onPointerMove((x, y) => {
    if (holdMoveDir !== 0) {
      if (hitRect(x, y, moveRects.left)) holdMoveDir = -1;
      else if (hitRect(x, y, moveRects.right)) holdMoveDir = 1;
      else holdMoveDir = 0;
      return;
    }

    if (!activeModal || modalMaxScroll <= 0) return;
    const dy = y - dragStartY;
    if (Math.abs(dy) > 6) {
      wasDragging = true;
      modalScroll = clamp(dragStartScroll - dy, 0, modalMaxScroll);
    }
  });

  platform.onWheel?.((deltaY) => {
    if (!activeModal || modalMaxScroll <= 0) return;
    modalScroll = clamp(modalScroll + deltaY * 0.45, 0, modalMaxScroll);
  });

  platform.onPointerUp((x, y) => {
    const wasWalkingHold = holdMoveDir !== 0;
    isHolding = false;
    holdMoveDir = 0;

    if (wasWalkingHold) return;
    if (wasDragging) {
      wasDragging = false;
      return;
    }
    if (x < 0 || y < 0) return;

    for (let i = buttons.length - 1; i >= 0; i--) {
      const b = buttons[i];
      if (hitRect(x, y, b)) {
        b.onClick?.();
        return;
      }
    }

    // Consume taps inside the open Room Chat panel so player doesn't walk behind it
    if (chatPanelOpen && chatPanelRect && hitRect(x, y, chatPanelRect)) {
      return;
    }

    if (!activeModal && fishing.phase === 'idle') {
      const { height } = platform.getSize();
      const { pierY } = getLayoutMetrics(height);

      // Tap any online player character to open their Info & Add Friend card!
      for (let i = remotePlayerHotspots.length - 1; i >= 0; i--) {
        const hs = remotePlayerHotspots[i];
        if (hitRect(x, y, hs)) {
          platform.sfx.playClick();
          net.fetchLeaderboard();
          openPlayerInfoModal({
            id: hs.peer.playerId,
            name: hs.peer.name,
            characterId: hs.peer.characterId,
            online: true,
            islandId: hs.peer.islandId,
            rodId: hs.peer.rodId,
            rodSkinId: hs.peer.rodSkinId,
            petId: hs.peer.petId,
            bobberId: hs.peer.bobberId,
          });
          return;
        }
      }

      if (hitRect(x, y, worldHotspots.altar)) {
        platform.sfx.playClick();
        const isLavaCur = store.getCurrentIsland().id === 'lava';
        if (isLavaCur) {
          if (isAtMonolith()) {
            activeModal = 'monolith';
            modalScroll = 0;
          } else {
            walkTo(WORLD.altarX, 'monolith');
          }
        } else if (isAtAltar()) {
          activeModal = 'altar';
          modalScroll = 0;
        } else {
          walkTo(WORLD.altarX, 'altar');
        }
        return;
      }

      if (hitRect(x, y, worldHotspots.rodShop)) {
        platform.sfx.playClick();
        if (isAtRodShop()) {
          activeModal = 'shop';
          modalScroll = 0;
        } else {
          walkTo(WORLD.rodShopX, 'shop');
        }
        return;
      }

      if (hitRect(x, y, worldHotspots.fishShop)) {
        platform.sfx.playClick();
        if (isAtFishShop()) {
          activeModal = 'bucket';
          modalScroll = 0;
        } else {
          walkTo(WORLD.fishShopX, 'bucket');
        }
        return;
      }

      if (hitRect(x, y, worldHotspots.boat)) {
        platform.sfx.playClick();
        activeModal = 'shop';
        shopTab = 'event';
        modalScroll = 0;
        return;
      }

      if (y >= pierY - 82 && y <= pierY + 66) {
        const targetWorldX = x + camX;
        platform.sfx.playClick();
        walkTo(targetWorldX);
        return;
      }

      if (y > pierY + 66 && y < height - 140) {
        if (isOnPier()) {
          startCast();
        } else {
          walkTo(WORLD.defaultPlayerX);
        }
      }
    }
  });

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    update(dt);
    render();
    platform.requestFrame(loop);
  }

  return {
    start() {
      net.init();
      platform.requestFrame(loop);
    },
  };
}
