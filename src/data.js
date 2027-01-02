/**
 * Game Balance & Catalog Data
 * Islands (2 distinct islands), Character Skins (6), Companion Pets (4), Bobber Skins (5),
 * Room Luck Party Event, Balanced Rods (5), and 32 Fish/Trash/Secret Species!
 */

export const RARITIES = {
  trash:     { id: 'trash',     label: 'SAMPAH',  color: '#94a3b8', bg: '#1e293b', border: '#64748b', order: 0, fillMult: 1.55, drainMult: 0.35, weightPull: 0.00, tensionText: 'Lho... Nyangkut?!' },
  common:    { id: 'common',    label: 'BIASA',   color: '#cbd5e1', bg: '#334155', border: '#94a3b8', order: 1, fillMult: 1.00, drainMult: 0.80, weightPull: 0.00, tensionText: 'Tarikan Ringan' },
  uncommon:  { id: 'uncommon',  label: 'UNIK',    color: '#4ade80', bg: '#14532d', border: '#22c55e', order: 2, fillMult: 0.72, drainMult: 0.95, weightPull: 0.06, tensionText: 'Tarikan Sedang' },
  rare:      { id: 'rare',      label: 'LANGKA',  color: '#38bdf8', bg: '#0c4a6e', border: '#0ea5e9', order: 3, fillMult: 0.50, drainMult: 1.10, weightPull: 0.14, tensionText: 'Tarikan Berat!' },
  epic:      { id: 'epic',      label: 'EPIK',    color: '#c084fc', bg: '#4c1d95', border: '#a855f7', order: 4, fillMult: 0.36, drainMult: 1.25, weightPull: 0.22, tensionText: 'TARIKAN SANGAT BERAT!' },
  legendary: { id: 'legendary', label: 'LEGENDA', color: '#fbbf24', bg: '#78350f', border: '#f59e0b', order: 5, fillMult: 0.25, drainMult: 1.40, weightPull: 0.30, tensionText: '★ TARIKAN LEGENDA!! ★' },
  mythic:    { id: 'mythic',    label: 'MITOS',   color: '#fb7185', bg: '#881337', border: '#f43f5e', order: 6, fillMult: 0.18, drainMult: 1.55, weightPull: 0.38, tensionText: '✦ TARIKAN MITOS!!! ✦' },
  secret:    { id: 'secret',    label: 'SECRET',  color: '#2dd4bf', bg: '#134e4a', border: '#5eead4', order: 7, fillMult: 0.14, drainMult: 1.72, weightPull: 0.44, tensionText: '❖ ANOMALI SECRET!!! ❖' },
};

// Explicit balanced drop-rate percentages per Rod Tier
export const ROD_RARITY_RATES = {
  1: { trash: 14.0, common: 56.0, uncommon: 30.0 },
  2: { trash: 12.0, common: 38.0, uncommon: 32.0, rare: 18.0 },
  3: { trash: 10.0, common: 28.0, uncommon: 29.0, rare: 22.0, epic: 11.0 },
  4: { trash: 8.0,  common: 25.0, uncommon: 27.0, rare: 23.0, epic: 12.5, legendary: 4.5 },
  5: { trash: 6.0,  common: 22.0, uncommon: 26.0, rare: 23.0, epic: 14.0, legendary: 6.0, mythic: 2.2, secret: 0.8 },
  6: { trash: 2.0,  common: 14.0, uncommon: 18.0, rare: 20.0, epic: 24.0, legendary: 12.0, mythic: 5.5, secret: 4.5 },
  7: { trash: 1.5,  common: 12.0, uncommon: 16.5, rare: 19.0, epic: 24.0, legendary: 14.5, mythic: 7.0, secret: 5.5 },
};

export const COSMIC_CRAFT_RECIPE = {
  rodId: 'crystal_cosmic',
  coins: 50000,
  goldCrystals: 20,
  blueRunes: 2,
};

export const LAVA_MONOLITH_SEALS = {
  rodId: 'lava_magma',
  seal1: { title: 'Segel 1 — Uji Ketahanan', lavaCatches: 50, goldCrystals: 15 },
  seal2: { title: 'Segel 2 — Uji Pemburu',   lavaMythics: 3,  magmaCores: 3 },
  seal3: { title: 'Segel 3 — Uji Sultan',    coins: 100000 },
};

export const DAILY_QUESTS = [
  {
    id: 'catch_25',
    title: 'Pemanasan Dermaga',
    desc: 'Pancing 25 ikan apa saja hari ini',
    statKey: 'catch_any',
    target: 25,
    goldCrystals: 1,
    coins: 500,
  },
  {
    id: 'catch_100',
    title: 'Pemancing Tekun',
    desc: 'Pancing 100 ikan hari ini',
    statKey: 'catch_any',
    target: 100,
    goldCrystals: 2,
    coins: 1500,
  },
  {
    id: 'catch_epic_8',
    title: 'Kolektor Ikan Langka',
    desc: 'Tangkap 8 ikan Epik atau lebih tinggi',
    statKey: 'catch_epic_plus',
    target: 8,
    goldCrystals: 1,
    coins: 1000,
  },
  {
    id: 'catch_mythic_2',
    title: 'Pemburu Mitos',
    desc: 'Tangkap 2 ikan Mitos / Secret hari ini',
    statKey: 'catch_mythic_plus',
    target: 2,
    goldCrystals: 2,
    coins: 2500,
  },
  {
    id: 'catch_heavy_40',
    title: 'Penakluk Monster Berat',
    desc: 'Tangkap 1 ikan seberat >= 40 kg',
    statKey: 'catch_heavy_40',
    target: 1,
    goldCrystals: 1,
    coins: 1200,
  },
];

export const DAILY_ALL_BONUS = {
  title: 'Peti Bonus Harian (5/5)',
  desc: 'Selesaikan & klaim semua 5 misi hari ini!',
  goldCrystals: 2,
  coins: 3000,
};

export const DAILY_LOGIN_REWARDS = [
  { day: 1, coins: 400,  goldCrystals: 0 },
  { day: 2, coins: 750,  goldCrystals: 0 },
  { day: 3, coins: 600,  goldCrystals: 1 },
  { day: 4, coins: 1200, goldCrystals: 0 },
  { day: 5, coins: 1000, goldCrystals: 1 },
  { day: 6, coins: 2000, goldCrystals: 0 },
  { day: 7, coins: 3500, goldCrystals: 3 },
];

export const COLLECTION_MILESTONES = [
  { id: 'idx_20', title: 'Kolektor Pemula',  desc: 'Kumpulkan 20 spesies di Index', target: 20, goldCrystals: 2, coins: 1500 },
  { id: 'idx_35', title: 'Penjelajah Pulau', desc: 'Kumpulkan 35 spesies di Index', target: 35, goldCrystals: 2, coins: 3000 },
  { id: 'idx_50', title: 'Ahli Samudra',     desc: 'Kumpulkan 50 spesies di Index', target: 50, goldCrystals: 3, coins: 6000 },
  { id: 'idx_60', title: 'Dewa Pemancing',   desc: 'Kumpulkan 60 spesies di Index', target: 60, goldCrystals: 4, coins: 12000 },
];

export const ISLANDS = [
  {
    id: 'chibi',
    name: 'Pulau Chibi',
    shortName: 'Pulau Chibi',
    room: 'dermaga-1',
    ticketPrice: 0,
    accent: '#38bdf8',
    waterBands: ['rgba(2, 132, 199, 0.72)', '#0369a1', '#075985', '#0c4a6e', '#082f49'],
    waveColor: 'rgba(186, 230, 253, 0.34)',
    desc: 'Pulau tropis cerah dengan Ikan Buaya, Paus Bintang & 3 Secret.',
  },
  {
    id: 'rawa',
    name: 'Pulau Rawa Kristal',
    shortName: 'Rawa Kristal',
    room: 'dermaga-1',
    ticketPrice: 3000,
    accent: '#2dd4bf',
    waterBands: ['rgba(13, 148, 136, 0.76)', '#0f766e', '#115e59', '#134e4a', '#042f2e'],
    waveColor: 'rgba(153, 246, 228, 0.38)',
    desc: 'Laguna kristal mistis! Ikan Epik, Legenda, Mitos & Secret eksklusif!',
  },
  {
    id: 'sakura',
    name: 'Taman Kuil Sakura',
    shortName: 'Kuil Sakura',
    room: 'dermaga-1',
    ticketPrice: 6500,
    accent: '#f472b6',
    waterBands: ['rgba(16, 185, 129, 0.74)', '#0d9488', '#0f766e', '#115e59', '#064e3b'],
    waveColor: 'rgba(251, 207, 232, 0.42)',
    desc: 'Danau Koi & Kuil Jepang! 12 ikan baru eksklusif dari Common hingga Secret!',
  },
  {
    id: 'goa',
    name: 'Goa Kristal Kosmik',
    shortName: 'Goa Kristal',
    room: 'dermaga-1',
    ticketPrice: 15000,
    accent: '#a855f7',
    waterBands: ['rgba(30, 58, 138, 0.78)', '#1e1b4b', '#172554', '#0f172a', '#090d24'],
    waveColor: 'rgba(167, 139, 250, 0.42)',
    desc: 'Gua kristal mistis tanpa toko! Ada Altar Rune Craft Tier 6, Rune Biru, 3 Mitos & 4 Secret raksasa!',
  },
  {
    id: 'lava',
    name: 'Goa Lava Purba',
    shortName: 'Goa Lava',
    room: 'dermaga-1',
    ticketPrice: 35000,
    accent: '#f97316',
    waterBands: ['rgba(234, 88, 12, 0.84)', '#c2410c', '#9a3412', '#7c2d12', '#450a0a'],
    waveColor: 'rgba(253, 224, 71, 0.50)',
    desc: 'Kawah magma purba tanpa toko! Buka 3 Segel Monolith untuk Tier 7 + monster anomali & Plesiosaurus Magma!',
  },
];

export const CHARACTER_SKINS = [
  { id: 'boy',          name: 'Pemancing Putra',   sub: 'Topi Jerami Biru',             price: 0,    accent: '#38bdf8', bg: '#0c4a6e', starter: true },
  { id: 'girl',         name: 'Pemancing Putri',   sub: 'Pita Bunga Coral',             price: 0,    accent: '#fb7185', bg: '#881337', starter: true },
  { id: 'sakura_girl',  name: 'Putri Sakura',      sub: 'Gaun Sakura & Pita Pink',      price: 2200, accent: '#f472b6', bg: '#831843', starter: false },
  { id: 'pirate',       name: 'Kapten Bajak Laut', sub: 'Topi Tricorn & Mantel',        price: 2200, accent: '#f97316', bg: '#7c2d12', starter: false },
  { id: 'dino_pink',    name: 'Dino Pink Putri',   sub: 'Hoodie Dino Pink Mint',        price: 3800, accent: '#ec4899', bg: '#831843', starter: false },
  { id: 'dino',         name: 'Kostum Dino Chibi', sub: 'Hoodie Dinosaurus Hijau',      price: 3800, accent: '#4ade80', bg: '#14532d', starter: false },
  { id: 'queen',        name: 'Putri Samudra',     sub: 'Rambut Pirang & Topi Mutiara', price: 4800, accent: '#38bdf8', bg: '#1e3a8a', starter: false },
  { id: 'mermaid_girl', name: 'Putri Laut',        sub: 'Mahkota Emas & Gaun Duyung',   price: 5500, accent: '#2dd4bf', bg: '#134e4a', starter: false },
  { id: 'sultan',       name: 'Sultan Dermaga',    sub: 'Mahkota & Jubah Emas',         price: 5500, accent: '#fbbf24', bg: '#78350f', starter: false },
  { id: 'miko_girl',    name: 'Gadis Kuil Miko',   sub: 'Kimono Kuil & Bunga Sakura',   price: 6200, accent: '#fb7185', bg: '#881337', starter: false },
  { id: 'samurai',      name: 'Samurai Sakura',    sub: 'Zirah Merah & Bulan Emas',     price: 6500, accent: '#ef4444', bg: '#7f1d1d', starter: false },
];

export const PETS = [
  { id: 'cat',    name: 'Kucing Pantai',  price: 1800, index: 0, accent: '#fb923c', floaty: false, desc: 'Kucing oranye imut pakai bandana merah.' },
  { id: 'duck',   name: 'Bebek Pelaut',   price: 2600, index: 1, accent: '#facc15', floaty: false, desc: 'Bebek kuning lucu bertopi pelaut!' },
  { id: 'crab',   name: 'Kepiting Mini',  price: 3800, index: 2, accent: '#f87171', floaty: false, desc: 'Kepiting kecil ceria suka jalan bareng.' },
  { id: 'dragon', name: 'Bayi Naga Laut', price: 7500, index: 3, accent: '#2dd4bf', floaty: true,  desc: 'Naga laut mungil melayang penuh kilau!' },
];

export const BOBBERS = [
  { id: 'classic', name: 'Pelampung Klasik',  price: 0,    accent: '#ef4444', splashColor: '#e0f2fe', desc: 'Pelampung merah-putih andalan pemancing.' },
  { id: 'duck',    name: 'Pelampung Bebek',   price: 650,  accent: '#facc15', splashColor: '#fef08a', desc: 'Bebek kuning mengapung + percikan emas!' },
  { id: 'sakura',  name: 'Pelampung Sakura',  price: 1200, accent: '#f472b6', splashColor: '#fbcfe8', desc: 'Bunga sakura pink + kelopak lembut.' },
  { id: 'star',    name: 'Pelampung Bintang', price: 2400, accent: '#38bdf8', splashColor: '#7dd3fc', desc: 'Bintang neon berkilau di atas air!' },
  { id: 'rainbow', name: 'Pelampung Pelangi', price: 5000, accent: '#c084fc', splashColor: '#fde047', desc: 'Prisma warna-warni + kilau pelangi mewah!' },
  {
    id: 'crystal',
    name: 'Pelampung Kristal',
    price: 0,
    crystalPrice: 7,
    accent: '#22d3ee',
    splashColor: '#c084fc',
    desc: 'SKILL: Petir diagonal tiap 2 dtk stun & lambatkan ikan 1 dtk!',
  },
];

export const ROD_SKINS = [
  { id: 'none',    name: 'Skin Asli Joran',     price: 0,    index: -1, accent: '#94a3b8', fxType: 'none',      desc: 'Tampilan asli joran utama yang sedang dipakai.' },
  { id: 'thunder', name: 'Joran Petir Raijin',  price: 2800, index: 0,  accent: '#38bdf8', fxType: 'lightning', desc: 'Sambaran petir langit & ledakan listrik saat jatuh ke air!' },
  { id: 'arcane',  name: 'Joran Sihir Sakura',  price: 3600, index: 1,  accent: '#f472b6', fxType: 'magic',     desc: 'Lingkaran sihir rune sakura berputar bercahaya di air!' },
  { id: 'beam',    name: 'Joran Beam Langit',   price: 4800, index: 2,  accent: '#fde047', fxType: 'beam',      desc: 'Pilar cahaya kosmik memancar tinggi ke langit!' },
  { id: 'dragon',  name: 'Joran Naga Emas',     price: 6800, index: 3,  accent: '#f97316', fxType: 'dragon',    desc: 'Ledakan cincin api emas + pilar aura naga membara!' },
];

export const PARTY_EVENT = {
  cost: 4500,
  durationSec: 180,
  name: 'Traktir Pesta Hoki 2x',
  desc: 'Nyalakan hujan bintang 3 menit! Semua player di pulau ini dapat 2x peluang Epik, Legenda, Mitos & SECRET!',
};

export const QUICK_CHATS = [
  'Halo!',
  'Gacor!',
  'Mantap!',
  'Lihat ikanku!',
  'Pesta hoki yuk!',
];

export const WORLD = {
  width: 1240,
  minX: 112,
  maxX: 1165,
  islandEndX: 635,
  pierStartX: 630,
  pierEndX: 1210,
  rodShopX: 252,
  fishShopX: 492,
  altarX: 356,
  boatX: 802,
  defaultPlayerX: 895,
  interactRadius: 96,
};

export const RODS = [
  {
    id: 'bamboo',
    name: 'Pancing Bambu',
    tier: 1,
    price: 0,
    luck: 1.0,
    biteSpeed: 1.0,
    zoneSize: 0.34,
    catchPower: 0.34,
    color: '#a16207',
    tipColor: '#eab308',
    desc: 'Pancing pemula. Cocok untuk ikan pantai.',
  },
  {
    id: 'teak',
    name: 'Pancing Jati',
    tier: 2,
    price: 120,
    luck: 1.25,
    biteSpeed: 1.15,
    zoneSize: 0.37,
    catchPower: 0.38,
    color: '#7c2d12',
    tipColor: '#fb923c',
    desc: 'Lebih kokoh! Membuka ikan LANGKA.',
  },
  {
    id: 'carbon',
    name: 'Karbon Samudra',
    tier: 3,
    price: 420,
    luck: 1.55,
    biteSpeed: 1.32,
    zoneSize: 0.40,
    catchPower: 0.43,
    color: '#1e3a8a',
    tipColor: '#38bdf8',
    desc: 'Tarikan stabil. Membuka ikan EPIK.',
  },
  {
    id: 'golden',
    name: 'Joran Sultan Emas',
    tier: 4,
    price: 1350,
    luck: 1.95,
    biteSpeed: 1.50,
    zoneSize: 0.43,
    catchPower: 0.48,
    color: '#b45309',
    tipColor: '#fde047',
    desc: 'Aura sultan! Membuka ikan LEGENDA.',
  },
  {
    id: 'cosmic',
    name: 'Joran Bintang',
    tier: 5,
    price: 3800,
    luck: 2.4,
    biteSpeed: 1.72,
    zoneSize: 0.46,
    catchPower: 0.54,
    color: '#581c87',
    tipColor: '#f472b6',
    desc: 'Membuka ikan MITOS & SECRET langka!',
  },
  {
    id: 'crystal_cosmic',
    name: 'Joran Kristal Kosmik',
    tier: 6,
    price: 0,
    craftOnly: true,
    homeIsland: 'goa',
    luck: 4.8,
    biteSpeed: 2.18,
    zoneSize: 0.50,
    catchPower: 0.72,
    color: '#7c3aed',
    tipColor: '#38bdf8',
    fxType: 'cosmic_crystal',
    desc: 'Spesialis Goa Kristal (cepat & anti putus). Di area lain tarikan T5, Hoki 2x tetap aktif!',
  },
  {
    id: 'lava_magma',
    name: 'Joran Magma Purba',
    tier: 7,
    price: 0,
    craftOnly: true,
    homeIsland: 'lava',
    luck: 6.0,
    biteSpeed: 2.38,
    zoneSize: 0.52,
    catchPower: 0.78,
    color: '#b91c1c',
    tipColor: '#fb923c',
    fxType: 'lava_magma',
    desc: 'Buka 3 Segel Monolith Goa Lava! Spesialis Lava (anti terbakar) + Hoki 2.5x semua area!',
  },
];

// 32 total collectibles (Trash/Common/Uncommon/Rare on all islands; distinct Epic/Legend/Mythic/Secret per Island!)
export const FISH_SPECIES = [
  // --- TRASH (3 — All Islands) ---
  {
    id: 'plastik', name: 'Kantong Plastik', rarity: 'trash', island: 'all', minTier: 1, weight: 40,
    coins: 2, points: 1, minKg: 0.05, maxKg: 0.25, difficulty: 0.14, sheet: 'fishExtra', sheetIndex: 0,
    palette: { body: '#cbd5e1', belly: '#f1f5f9', fin: '#94a3b8', stripe: '#e2e8f0', eye: '#475569' },
    flavor: 'Kresek nyasar dari pantai sebelah.',
  },
  {
    id: 'sepatu', name: 'Sepatu Boot Tua', rarity: 'trash', island: 'all', minTier: 1, weight: 30,
    coins: 4, points: 2, minKg: 0.6, maxKg: 1.6, difficulty: 0.18, sheet: 'fishExtra', sheetIndex: 1,
    palette: { body: '#78350f', belly: '#92400e', fin: '#451a03', stripe: '#a16207', eye: '#1c1917' },
    flavor: 'Kiri doang, kanannya masih di dasar laut.',
  },
  {
    id: 'kaleng', name: 'Kaleng Penyok', rarity: 'trash', island: 'all', minTier: 1, weight: 30,
    coins: 3, points: 2, minKg: 0.15, maxKg: 0.5, difficulty: 0.15, sheet: 'fishExtra', sheetIndex: 2,
    palette: { body: '#64748b', belly: '#94a3b8', fin: '#475569', stripe: '#38bdf8', eye: '#0f172a' },
    flavor: 'Bekas sarden bajak laut zaman dulu.',
  },

  // --- COMMON (3 — All Islands) ---
  {
    id: 'teri', name: 'Ikan Teri Perak', rarity: 'common', island: 'all', minTier: 1, weight: 40,
    coins: 12, points: 10, minKg: 0.1, maxKg: 0.4, difficulty: 0.25, sheet: 'fish', sheetIndex: 0,
    palette: { body: '#cbd5e1', belly: '#f8fafc', fin: '#64748b', stripe: '#94a3b8', eye: '#0f172a' },
    flavor: 'Kecil-kecil enak digoreng crispy.',
  },
  {
    id: 'nila', name: 'Nila Dermaga', rarity: 'common', island: 'all', minTier: 1, weight: 34,
    coins: 18, points: 16, minKg: 0.5, maxKg: 1.5, difficulty: 0.32, sheet: 'fish', sheetIndex: 1,
    palette: { body: '#64748b', belly: '#cbd5e1', fin: '#475569', stripe: '#334155', eye: '#0f172a' },
    flavor: 'Sering nongkrong di bawah dermaga kayu.',
  },
  {
    id: 'cupang', name: 'Ikan Cupang Biru', rarity: 'common', island: 'all', minTier: 1, weight: 26,
    coins: 24, points: 22, minKg: 0.08, maxKg: 0.3, difficulty: 0.31, sheet: 'fishExtra', sheetIndex: 3,
    palette: { body: '#2563eb', belly: '#93c5fd', fin: '#1d4ed8', stripe: '#38bdf8', eye: '#0f172a' },
    flavor: 'Sirip birunya berkibar elegan di air tenang.',
  },

  // --- UNCOMMON (4 — All Islands) ---
  {
    id: 'badut', name: 'Ikan Badut Mini', rarity: 'uncommon', island: 'all', minTier: 1, weight: 28,
    coins: 34, points: 35, minKg: 0.2, maxKg: 0.8, difficulty: 0.42, sheet: 'fish', sheetIndex: 2,
    palette: { body: '#f97316', belly: '#ffedd5', fin: '#ea580c', stripe: '#ffffff', eye: '#0f172a' },
    flavor: 'Oranye cerah, suka main di karang dangkal.',
  },
  {
    id: 'lele', name: 'Lele Kumis Emas', rarity: 'uncommon', island: 'all', minTier: 1, weight: 25,
    coins: 42, points: 45, minKg: 1.0, maxKg: 3.4, difficulty: 0.48, sheet: 'fish', sheetIndex: 3,
    palette: { body: '#4d7c0f', belly: '#bef264', fin: '#365314', stripe: '#facc15', eye: '#0f172a' },
    flavor: 'Kumisnya berkilau saat kena cahaya matahari.',
  },
  {
    id: 'kepiting', name: 'Kepiting Karang', rarity: 'uncommon', island: 'all', minTier: 1, weight: 25,
    coins: 48, points: 50, minKg: 0.6, maxKg: 2.2, difficulty: 0.45, sheet: 'fishExtra', sheetIndex: 4,
    palette: { body: '#dc2626', belly: '#fca5a5', fin: '#991b1b', stripe: '#f97316', eye: '#0f172a' },
    flavor: 'Jalan miring, capitnya lumayan bikin kaget!',
  },
  {
    id: 'belut', name: 'Belut Pita Emas', rarity: 'uncommon', island: 'all', minTier: 1, weight: 22,
    coins: 54, points: 56, minKg: 1.2, maxKg: 4.0, difficulty: 0.51, sheet: 'fishExtra', sheetIndex: 5,
    palette: { body: '#eab308', belly: '#fef08a', fin: '#0d9488', stripe: '#14b8a6', eye: '#0f172a' },
    flavor: 'Licin dan meliuk-liuk seperti pita sutra.',
  },

  // --- RARE (3 — All Islands) ---
  {
    id: 'koi', name: 'Koi Sakura', rarity: 'rare', island: 'all', minTier: 2, weight: 38,
    coins: 88, points: 98, minKg: 1.5, maxKg: 4.8, difficulty: 0.56, sheet: 'fish', sheetIndex: 4,
    palette: { body: '#f8fafc', belly: '#ffe4e6', fin: '#fda4af', stripe: '#ef4444', eye: '#0f172a' },
    flavor: 'Konon membawa hoki bagi pemancing santai.',
  },
  {
    id: 'buntal', name: 'Buntal Chibi', rarity: 'rare', island: 'all', minTier: 2, weight: 32,
    coins: 108, points: 118, minKg: 0.8, maxKg: 2.6, difficulty: 0.60, sheet: 'fish', sheetIndex: 5,
    palette: { body: '#facc15', belly: '#fef9c3', fin: '#ca8a04', stripe: '#a16207', eye: '#0f172a' },
    flavor: 'Langsung menggembung kalau kaget.',
  },
  {
    id: 'gurita', name: 'Gurita Ungu', rarity: 'rare', island: 'all', minTier: 2, weight: 30,
    coins: 126, points: 138, minKg: 2.0, maxKg: 7.2, difficulty: 0.63, sheet: 'fishExtra', sheetIndex: 6,
    palette: { body: '#9333ea', belly: '#e9d5ff', fin: '#7e22ce', stripe: '#c084fc', eye: '#0f172a' },
    flavor: 'Suka nempel di tiang dermaga sambil ngintip.',
  },

  // --- EPIC (3 Pulau Chibi + 2 Pulau Rawa Kristal) ---
  {
    id: 'pari', name: 'Pari Safir', rarity: 'epic', island: 'chibi', minTier: 3, weight: 38,
    coins: 215, points: 245, minKg: 4.5, maxKg: 13.5, difficulty: 0.69, sheet: 'fish', sheetIndex: 6,
    palette: { body: '#0284c7', belly: '#bae6fd', fin: '#0369a1', stripe: '#38bdf8', eye: '#0f172a' },
    flavor: 'Meluncur anggun di perairan Pulau Chibi.',
  },
  {
    id: 'tuna', name: 'Tuna Kristal', rarity: 'epic', island: 'chibi', minTier: 3, weight: 34,
    coins: 265, points: 295, minKg: 8.5, maxKg: 26.0, difficulty: 0.74, sheet: 'fish', sheetIndex: 7,
    palette: { body: '#6366f1', belly: '#e0e7ff', fin: '#4338ca', stripe: '#38bdf8', eye: '#0f172a' },
    flavor: 'Sisiknya memantulkan cahaya seperti permata.',
  },
  {
    id: 'pedang', name: 'Ikan Todak Pedang', rarity: 'epic', island: 'chibi', minTier: 3, weight: 28,
    coins: 315, points: 350, minKg: 12.0, maxKg: 36.0, difficulty: 0.77, sheet: 'fishExtra', sheetIndex: 7,
    palette: { body: '#1d4ed8', belly: '#dbeafe', fin: '#0ea5e9', stripe: '#38bdf8', eye: '#0f172a' },
    flavor: 'Moncong runcingnya melesat secepat kilat!',
  },
  {
    id: 'arwana', name: 'Arwana Zamrud', rarity: 'epic', island: 'rawa', minTier: 3, weight: 52,
    coins: 340, points: 380, minKg: 3.5, maxKg: 13.0, difficulty: 0.72, sheet: 'fishIsland2', sheetIndex: 0,
    palette: { body: '#10b981', belly: '#a7f3d0', fin: '#047857', stripe: '#fde047', eye: '#0f172a' },
    flavor: '[Rawa Kristal] Sisik zamrud berkilau pembawa hoki!',
  },
  {
    id: 'arapaima', name: 'Arapaima Purba', rarity: 'epic', island: 'rawa', minTier: 3, weight: 48,
    coins: 410, points: 450, minKg: 18.0, maxKg: 60.0, difficulty: 0.78, sheet: 'fishIsland2', sheetIndex: 1,
    palette: { body: '#3f6212', belly: '#ecfccb', fin: '#dc2626', stripe: '#ef4444', eye: '#0f172a' },
    flavor: '[Rawa Kristal] Ikan sungai purba raksasa berekor merah!',
  },

  // --- LEGENDARY (3 Pulau Chibi + 2 Pulau Rawa Kristal) ---
  {
    id: 'hiu', name: 'Hiu Chibi Neon', rarity: 'legendary', island: 'chibi', minTier: 4, weight: 36,
    coins: 540, points: 640, minKg: 16.0, maxKg: 46.0, difficulty: 0.81, sheet: 'fish', sheetIndex: 8,
    palette: { body: '#0f766e', belly: '#ccfbf1', fin: '#115e59', stripe: '#2dd4bf', eye: '#fef08a' },
    flavor: 'Kelihatannya galak, tapi aslinya imut.',
  },
  {
    id: 'naga', name: 'Naga Laut Emas', rarity: 'legendary', island: 'chibi', minTier: 4, weight: 32,
    coins: 690, points: 820, minKg: 10.0, maxKg: 30.0, difficulty: 0.84, sheet: 'fish', sheetIndex: 9,
    palette: { body: '#f59e0b', belly: '#fef3c7', fin: '#dc2626', stripe: '#fde047', eye: '#7f1d1d' },
    flavor: 'Penjaga dermaga emas yang sangat pemalu.',
  },
  {
    id: 'buaya', name: 'Ikan Buaya', rarity: 'legendary', island: 'chibi', minTier: 4, weight: 32,
    coins: 780, points: 920, minKg: 20.0, maxKg: 72.0, difficulty: 0.86, sheet: 'fishExtra', sheetIndex: 8,
    palette: { body: '#3f6212', belly: '#d9f99d', fin: '#365314', stripe: '#84cc16', eye: '#fef08a' },
    flavor: 'Aligator gar bersisik baja, beratnya luar biasa!',
  },
  {
    id: 'leopard_ray', name: 'Pari Macan Kristal', rarity: 'legendary', island: 'rawa', minTier: 4, weight: 52,
    coins: 840, points: 980, minKg: 18.0, maxKg: 66.0, difficulty: 0.83, sheet: 'fishIsland2', sheetIndex: 2,
    palette: { body: '#0d9488', belly: '#ccfbf1', fin: '#115e59', stripe: '#fbbf24', eye: '#fef08a' },
    flavor: '[Rawa Kristal] Pari bercorak emas yang melayang di laguna!',
  },
  {
    id: 'buaya_emas', name: 'Buaya Rawa Emas', rarity: 'legendary', island: 'rawa', minTier: 4, weight: 48,
    coins: 960, points: 1150, minKg: 28.0, maxKg: 98.0, difficulty: 0.87, sheet: 'fishIsland2', sheetIndex: 3,
    palette: { body: '#d97706', belly: '#fef3c7', fin: '#10b981', stripe: '#2dd4bf', eye: '#fef08a' },
    flavor: '[Rawa Kristal] Raja buaya berlapis zirah emas & duri kristal!',
  },

  // --- MYTHIC (2 Pulau Chibi + 2 Pulau Rawa Kristal) ---
  {
    id: 'ubur', name: 'Ubur Nebula', rarity: 'mythic', island: 'chibi', minTier: 5, weight: 56,
    coins: 1350, points: 1650, minKg: 3.5, maxKg: 11.0, difficulty: 0.90, sheet: 'fish', sheetIndex: 10,
    palette: { body: '#ec4899', belly: '#fbcfe8', fin: '#a855f7', stripe: '#38bdf8', eye: '#ffffff' },
    flavor: 'Berpendar indah seperti galaksi mini.',
  },
  {
    id: 'paus', name: 'Paus Bintang Mini', rarity: 'mythic', island: 'chibi', minTier: 5, weight: 44,
    coins: 1950, points: 2500, minKg: 38.0, maxKg: 105.0, difficulty: 0.93, sheet: 'fish', sheetIndex: 11,
    palette: { body: '#312e81', belly: '#c7d2fe', fin: '#4f46e5', stripe: '#fde047', eye: '#fef08a' },
    flavor: 'Ikan mitos paling diburu di Pulau Chibi!',
  },
  {
    id: 'axolotl_raja', name: 'Axolotl Kristal', rarity: 'mythic', island: 'rawa', minTier: 5, weight: 55,
    coins: 1850, points: 2350, minKg: 14.0, maxKg: 50.0, difficulty: 0.91, sheet: 'fishIsland2', sheetIndex: 4,
    palette: { body: '#f472b6', belly: '#fce7f3', fin: '#2dd4bf', stripe: '#38bdf8', eye: '#ffffff' },
    flavor: '[Rawa Kristal] Axolotl raksasa imut berinsang kristal!',
  },
  {
    id: 'leviathan_rawa', name: 'Ular Naga Zamrud', rarity: 'mythic', island: 'rawa', minTier: 5, weight: 45,
    coins: 2400, points: 3100, minKg: 42.0, maxKg: 138.0, difficulty: 0.94, sheet: 'fishIsland2', sheetIndex: 5,
    palette: { body: '#059669', belly: '#a7f3d0', fin: '#047857', stripe: '#2dd4bf', eye: '#fef08a' },
    flavor: '[Rawa Kristal] Penjaga kuno dasar laguna zamrud!',
  },

  // --- SECRET (3 Pulau Chibi + 2 Pulau Rawa Kristal — Weird Bizarre Anomalies!) ---
  {
    id: 'mata_tiga', name: 'Ikan Mata Tiga', rarity: 'secret', island: 'chibi', minTier: 5, weight: 40,
    coins: 2800, points: 3800, minKg: 5.0, maxKg: 19.0, difficulty: 0.95, sheet: 'fishExtra', sheetIndex: 9,
    palette: { body: '#0f766e', belly: '#99f6e4', fin: '#2dd4bf', stripe: '#fde047', eye: '#22d3ee' },
    flavor: 'Makhluk aneh bermata tiga dari palung alien!',
  },
  {
    id: 'ikan_kubus', name: 'Ikan Kubus Glitch', rarity: 'secret', island: 'chibi', minTier: 5, weight: 34,
    coins: 3400, points: 4600, minKg: 3.0, maxKg: 16.0, difficulty: 0.96, sheet: 'fishExtra', sheetIndex: 10,
    palette: { body: '#06b6d4', belly: '#cffafe', fin: '#3b82f6', stripe: '#fde047', eye: '#ffffff' },
    flavor: 'Error 404: Bentuknya kotak-kotak melayang?!',
  },
  {
    id: 'ikan_kaki', name: 'Ikan Berkaki Raja', rarity: 'secret', island: 'chibi', minTier: 5, weight: 26,
    coins: 4500, points: 6000, minKg: 32.0, maxKg: 125.0, difficulty: 0.98, sheet: 'fishExtra', sheetIndex: 11,
    palette: { body: '#f59e0b', belly: '#fef3c7', fin: '#ec4899', stripe: '#2dd4bf', eye: '#ffffff' },
    flavor: 'Raja laut paling absurd... punya kaki mungil!',
  },
  {
    id: 'katak_ufo', name: 'Ikan Katak UFO', rarity: 'secret', island: 'rawa', minTier: 5, weight: 55,
    coins: 3900, points: 5400, minKg: 6.5, maxKg: 26.0, difficulty: 0.96, sheet: 'fishIsland2', sheetIndex: 6,
    palette: { body: '#22c55e', belly: '#bbf7d0', fin: '#06b6d4', stripe: '#fde047', eye: '#ffffff' },
    flavor: '[Rawa Kristal] Katak aneh nyetir piring terbang di rawa?!',
  },
  {
    id: 'ikan_hantu_mata', name: 'Kristal Seribu Mata', rarity: 'secret', island: 'rawa', minTier: 5, weight: 45,
    coins: 5200, points: 7200, minKg: 38.0, maxKg: 155.0, difficulty: 0.98, sheet: 'fishIsland2', sheetIndex: 7,
    palette: { body: '#0891b2', belly: '#a5f3fc', fin: '#fbbf24', stripe: '#2dd4bf', eye: '#fef08a' },
    flavor: '[Rawa Kristal] Anomali kristal raksasa bermata emas berkedip!',
  },

  // --- TAMAN KUIL SAKURA EXCLUSIVE ECOSYSTEM (12 Species: Common -> Secret!) ---
  {
    id: 'medaka_sakura', name: 'Medaka Sakura', rarity: 'common', island: 'sakura', minTier: 1, weight: 52,
    coins: 18, points: 16, minKg: 0.05, maxKg: 0.25, difficulty: 0.26, sheet: 'fishSakura', sheetIndex: 0,
    palette: { body: '#fbcfe8', belly: '#fff1f2', fin: '#f472b6', stripe: '#f9a8d4', eye: '#0f172a' },
    flavor: '[Kuil Sakura] Ikan mungil merah muda berkilau di tepi kolam kuil.',
  },
  {
    id: 'oranda_koi', name: 'Mas Koki Oranda', rarity: 'common', island: 'sakura', minTier: 1, weight: 48,
    coins: 26, points: 24, minKg: 0.25, maxKg: 0.95, difficulty: 0.32, sheet: 'fishSakura', sheetIndex: 1,
    palette: { body: '#fb923c', belly: '#fff7ed', fin: '#f97316', stripe: '#ef4444', eye: '#0f172a' },
    flavor: '[Kuil Sakura] Ikan mas koki gendut lucu berekor renda!',
  },
  {
    id: 'ayu_sungai', name: 'Ikan Ayu Sungai', rarity: 'uncommon', island: 'sakura', minTier: 1, weight: 52,
    coins: 46, points: 48, minKg: 0.3, maxKg: 1.2, difficulty: 0.43, sheet: 'fishSakura', sheetIndex: 2,
    palette: { body: '#94a3b8', belly: '#f1f5f9', fin: '#64748b', stripe: '#facc15', eye: '#0f172a' },
    flavor: '[Kuil Sakura] Ikan sungai jernih khas Jepang berbercak emas.',
  },
  {
    id: 'belut_unagi', name: 'Belut Unagi', rarity: 'uncommon', island: 'sakura', minTier: 1, weight: 48,
    coins: 64, points: 68, minKg: 0.9, maxKg: 3.2, difficulty: 0.50, sheet: 'fishSakura', sheetIndex: 3,
    palette: { body: '#57534e', belly: '#e7e5e4', fin: '#44403c', stripe: '#a8a29e', eye: '#0f172a' },
    flavor: '[Kuil Sakura] Belut air tawar favorit Chef Hana untuk unagi don!',
  },
  {
    id: 'koi_kohaku', name: 'Koi Kohaku', rarity: 'rare', island: 'sakura', minTier: 2, weight: 54,
    coins: 125, points: 138, minKg: 1.8, maxKg: 6.0, difficulty: 0.58, sheet: 'fishSakura', sheetIndex: 4,
    palette: { body: '#f8fafc', belly: '#fff1f2', fin: '#fca5a5', stripe: '#dc2626', eye: '#0f172a' },
    flavor: '[Kuil Sakura] Koi putih-merah klasik kebanggaan taman kuil!',
  },
  {
    id: 'kepiting_salju', name: 'Kepiting Salju', rarity: 'rare', island: 'sakura', minTier: 2, weight: 46,
    coins: 155, points: 170, minKg: 1.2, maxKg: 4.5, difficulty: 0.62, sheet: 'fishSakura', sheetIndex: 5,
    palette: { body: '#ef4444', belly: '#fee2e2', fin: '#b91c1c', stripe: '#fb923c', eye: '#0f172a' },
    flavor: '[Kuil Sakura] Kepiting merah mewah berkaki panjang!',
  },
  {
    id: 'koi_yamabuki', name: 'Koi Emas Yamabuki', rarity: 'epic', island: 'sakura', minTier: 3, weight: 52,
    coins: 390, points: 430, minKg: 4.0, maxKg: 15.0, difficulty: 0.74, sheet: 'fishSakura', sheetIndex: 6,
    palette: { body: '#facc15', belly: '#fef9c3', fin: '#eab308', stripe: '#f59e0b', eye: '#0f172a' },
    flavor: '[Kuil Sakura] Koi emas murni berkilau pembawa keberuntungan!',
  },
  {
    id: 'buntal_fugu', name: 'Buntal Fugu', rarity: 'epic', island: 'sakura', minTier: 3, weight: 48,
    coins: 450, points: 495, minKg: 2.2, maxKg: 8.5, difficulty: 0.77, sheet: 'fishSakura', sheetIndex: 7,
    palette: { body: '#a8a29e', belly: '#fef3c7', fin: '#78716c', stripe: '#57534e', eye: '#0f172a' },
    flavor: '[Kuil Sakura] Buntal legendaris Jepang yang menggemaskan tapi berduri!',
  },
  {
    id: 'koi_shogun', name: 'Koi Samurai Shogun', rarity: 'legendary', island: 'sakura', minTier: 4, weight: 100,
    coins: 1050, points: 1250, minKg: 14.0, maxKg: 48.0, difficulty: 0.86, sheet: 'fishSakura', sheetIndex: 8,
    palette: { body: '#dc2626', belly: '#fef08a', fin: '#f59e0b', stripe: '#1e293b', eye: '#fef08a' },
    flavor: '[Kuil Sakura] Panglima koi berzirah emas & helm kabuto megah!',
  },
  {
    id: 'naga_sakura', name: 'Naga Koi Sakura', rarity: 'mythic', island: 'sakura', minTier: 5, weight: 100,
    coins: 2650, points: 3400, minKg: 24.0, maxKg: 86.0, difficulty: 0.93, sheet: 'fishSakura', sheetIndex: 9,
    palette: { body: '#f472b6', belly: '#fdf2f8', fin: '#ec4899', stripe: '#38bdf8', eye: '#22d3ee' },
    flavor: '[Kuil Sakura] Naga koi merah muda yang menari bersama kelopak sakura!',
  },
  {
    id: 'katak_daruma', name: 'Katak Daruma Ajaib', rarity: 'secret', island: 'sakura', minTier: 5, weight: 55,
    coins: 4400, points: 6000, minKg: 8.0, maxKg: 32.0, difficulty: 0.96, sheet: 'fishSakura', sheetIndex: 10,
    palette: { body: '#dc2626', belly: '#fde047', fin: '#991b1b', stripe: '#f472b6', eye: '#fef08a' },
    flavor: '[Kuil Sakura] Katak Daruma berkumis tebal pembawa berkah kuil!',
  },
  {
    id: 'kitsune_koi', name: 'Roh Kitsune Koi', rarity: 'secret', island: 'sakura', minTier: 5, weight: 45,
    coins: 6200, points: 8500, minKg: 30.0, maxKg: 145.0, difficulty: 0.98, sheet: 'fishSakura', sheetIndex: 11,
    palette: { body: '#ffffff', belly: '#fff1f2', fin: '#ef4444', stripe: '#fde047', eye: '#ef4444' },
    flavor: '[Kuil Sakura] Roh koi berekor sembilan penjaga abadi Danau Sakura!',
  },

  // --- CRAFTING MATERIALS (Cannot be sold; stored directly in material inventory & logged in Index!) ---
  {
    id: 'kristal_emas', name: 'Kristal Emas', rarity: 'legendary', island: 'all', minTier: 4, weight: 42,
    coins: 0, points: 950, minKg: 1.5, maxKg: 5.5, difficulty: 0.84, sheet: 'fishGoaEndgame', sheetIndex: 5,
    isMaterial: true, materialKey: 'goldCrystals',
    palette: { body: '#fbbf24', belly: '#fef08a', fin: '#d97706', stripe: '#ffffff', eye: '#f59e0b' },
    flavor: '[Bahan Craft — Semua Pulau] Kristal emas murni untuk craft Joran Kristal Kosmik di Altar Rune!',
  },
  {
    id: 'rune_biru', name: 'Rune Biru', rarity: 'mythic', island: 'goa', minTier: 5, weight: 38,
    coins: 0, points: 2800, minKg: 2.5, maxKg: 8.5, difficulty: 0.93, sheet: 'fishGoaEndgame', sheetIndex: 6,
    isMaterial: true, materialKey: 'blueRunes',
    palette: { body: '#38bdf8', belly: '#bae6fd', fin: '#1d4ed8', stripe: '#22d3ee', eye: '#ffffff' },
    flavor: '[Bahan Craft — Khusus Goa Kristal] Batu rune biru kuno untuk membangkitkan Joran Tier 6!',
  },

  // --- GOA KRISTAL KOSMIK EXCLUSIVE ECOSYSTEM (17 Species: Common -> 3 Mythic -> 4 Secret!) ---
  {
    id: 'gua_tetra', name: 'Tetra Gua Bercahaya', rarity: 'common', island: 'goa', minTier: 1, weight: 52,
    coins: 36, points: 32, minKg: 0.12, maxKg: 0.45, difficulty: 0.34, sheet: 'fishGoa', sheetIndex: 0,
    palette: { body: '#94a3b8', belly: '#e0f2fe', fin: '#38bdf8', stripe: '#bae6fd', eye: '#0f172a' },
    flavor: '[Goa Kristal] Ikan kecil bening bercahaya lembut di tepi danau gua.',
  },
  {
    id: 'udang_kristal', name: 'Udang Kristal', rarity: 'common', island: 'goa', minTier: 1, weight: 48,
    coins: 48, points: 42, minKg: 0.18, maxKg: 0.68, difficulty: 0.38, sheet: 'fishGoa', sheetIndex: 1,
    palette: { body: '#fbcfe8', belly: '#e0f2fe', fin: '#f472b6', stripe: '#38bdf8', eye: '#0f172a' },
    flavor: '[Goa Kristal] Udang gua berkulit kaca merah muda yang suka bersembunyi di lumut.',
  },
  {
    id: 'axolotl_neon', name: 'Axolotl Kristal Neon', rarity: 'uncommon', island: 'goa', minTier: 1, weight: 52,
    coins: 84, points: 86, minKg: 0.7, maxKg: 2.4, difficulty: 0.50, sheet: 'fishGoa', sheetIndex: 2,
    palette: { body: '#a5f3fc', belly: '#ecfeff', fin: '#f472b6', stripe: '#c084fc', eye: '#0f172a' },
    flavor: '[Goa Kristal] Axolotl imut yang berpendar neon di kegelapan gua!',
  },
  {
    id: 'lele_batu', name: 'Lele Batu Safir', rarity: 'uncommon', island: 'goa', minTier: 1, weight: 48,
    coins: 112, points: 115, minKg: 1.8, maxKg: 6.2, difficulty: 0.56, sheet: 'fishGoa', sheetIndex: 3,
    palette: { body: '#334155', belly: '#94a3b8', fin: '#1e3a8a', stripe: '#38bdf8', eye: '#38bdf8' },
    flavor: '[Goa Kristal] Lele purba berlapis sisik batu dengan kumis bercahaya biru.',
  },
  {
    id: 'ubur_galaksi', name: 'Ubur-Ubur Kristal', rarity: 'rare', island: 'goa', minTier: 2, weight: 52,
    coins: 210, points: 225, minKg: 1.2, maxKg: 4.8, difficulty: 0.64, sheet: 'fishGoa', sheetIndex: 4,
    palette: { body: '#c084fc', belly: '#f3e8ff', fin: '#38bdf8', stripe: '#e879f9', eye: '#ffffff' },
    flavor: '[Goa Kristal] Melayang tenang seperti lentera kristal di bawah air!',
  },
  {
    id: 'ikan_kaca', name: 'Ikan Kaca Prisma', rarity: 'rare', island: 'goa', minTier: 2, weight: 48,
    coins: 260, points: 280, minKg: 2.0, maxKg: 7.5, difficulty: 0.68, sheet: 'fishGoa', sheetIndex: 5,
    palette: { body: '#e0f2fe', belly: '#ffffff', fin: '#c084fc', stripe: '#38bdf8', eye: '#0f172a' },
    flavor: '[Goa Kristal] Tubuhnya membiaskan cahaya gua menjadi pelangi prisma!',
  },
  {
    id: 'belut_plasma', name: 'Belut Plasma Ungu', rarity: 'epic', island: 'goa', minTier: 3, weight: 52,
    coins: 640, points: 710, minKg: 6.5, maxKg: 22.0, difficulty: 0.78, sheet: 'fishGoa', sheetIndex: 6,
    palette: { body: '#7c3aed', belly: '#ddd6fe', fin: '#38bdf8', stripe: '#22d3ee', eye: '#38bdf8' },
    flavor: '[Goa Kristal] Mengalirkan listrik plasma ungu yang lincah dan liar!',
  },
  {
    id: 'kepiting_ametis', name: 'Kepiting Ametis', rarity: 'epic', island: 'goa', minTier: 3, weight: 48,
    coins: 760, points: 840, minKg: 5.0, maxKg: 18.0, difficulty: 0.81, sheet: 'fishGoa', sheetIndex: 7,
    palette: { body: '#9333ea', belly: '#e9d5ff', fin: '#6b21a8', stripe: '#c084fc', eye: '#0f172a' },
    flavor: '[Goa Kristal] Tempurungnya penuh duri kristal ametis murni!',
  },
  {
    id: 'pari_nebula', name: 'Pari Nebula', rarity: 'legendary', island: 'goa', minTier: 4, weight: 52,
    coins: 1550, points: 1850, minKg: 22.0, maxKg: 74.0, difficulty: 0.88, sheet: 'fishGoa', sheetIndex: 8,
    palette: { body: '#1e3a8a', belly: '#bfdbfe', fin: '#3b82f6', stripe: '#a855f7', eye: '#38bdf8' },
    flavor: '[Goa Kristal] Sayapnya dipenuhi taburan bintang nebula biru tua!',
  },
  {
    id: 'hiu_kristal', name: 'Hiu Kristal Berlian', rarity: 'legendary', island: 'goa', minTier: 4, weight: 48,
    coins: 1850, points: 2200, minKg: 35.0, maxKg: 115.0, difficulty: 0.90, sheet: 'fishGoa', sheetIndex: 9,
    palette: { body: '#38bdf8', belly: '#e0f2fe', fin: '#0284c7', stripe: '#bae6fd', eye: '#0f172a' },
    flavor: '[Goa Kristal] Hiu berlapis kristal es tajam pemburu gua terdalam!',
  },
  {
    id: 'naga_gua', name: 'Naga Kristal Ametis', rarity: 'mythic', island: 'goa', minTier: 5, weight: 36,
    coins: 3600, points: 4600, minKg: 72.0, maxKg: 220.0, difficulty: 0.94, sheet: 'fishGoa', sheetIndex: 10,
    caveGiant: true,
    palette: { body: '#a855f7', belly: '#f3e8ff', fin: '#7e22ce', stripe: '#38bdf8', eye: '#e0f2fe' },
    flavor: '[Goa Kristal] Naga kristal ungu raksasa penjaga lorong bawah tanah!',
  },
  {
    id: 'phoenix_es', name: 'Ikan Phoenix Kristal', rarity: 'mythic', island: 'goa', minTier: 5, weight: 34,
    coins: 4200, points: 5400, minKg: 56.0, maxKg: 184.0, difficulty: 0.95, sheet: 'fishGoa', sheetIndex: 11,
    caveGiant: true,
    palette: { body: '#22d3ee', belly: '#ecfeff', fin: '#e879f9', stripe: '#a855f7', eye: '#ffffff' },
    flavor: '[Goa Kristal] Sirip sayapnya berkibar layaknya burung phoenix kosmik!',
  },
  {
    id: 'penyu_rune', name: 'Penyu Rune Kuno', rarity: 'mythic', island: 'goa', minTier: 5, weight: 30,
    coins: 4800, points: 6200, minKg: 94.0, maxKg: 276.0, difficulty: 0.96, sheet: 'fishGoaEndgame', sheetIndex: 0,
    caveGiant: true,
    palette: { body: '#1e3a8a', belly: '#93c5fd', fin: '#38bdf8', stripe: '#c084fc', eye: '#38bdf8' },
    flavor: '[Goa Kristal] Penyu purba raksasa berukiran rune kuno & puncak ametis!',
  },
  {
    id: 'leviathan_kosmik', name: 'Leviathan Kosmik', rarity: 'secret', island: 'goa', minTier: 5, weight: 30,
    coins: 7200, points: 9800, minKg: 120.0, maxKg: 340.0, difficulty: 0.98, sheet: 'fishGoaEndgame', sheetIndex: 1,
    caveGiant: true,
    palette: { body: '#1e40af', belly: '#93c5fd', fin: '#38bdf8', stripe: '#a855f7', eye: '#22d3ee' },
    flavor: '[Goa Kristal] Ular naga galaksi kolosal — mampu memutus joran di bawah Tier 6!',
  },
  {
    id: 'kraken_void', name: 'Kraken Dimensi', rarity: 'secret', island: 'goa', minTier: 5, weight: 27,
    coins: 8400, points: 11500, minKg: 105.0, maxKg: 310.0, difficulty: 0.98, sheet: 'fishGoaEndgame', sheetIndex: 2,
    caveGiant: true,
    palette: { body: '#7e22ce', belly: '#e9d5ff', fin: '#a855f7', stripe: '#38bdf8', eye: '#22d3ee' },
    flavor: '[Goa Kristal] Kraken kristal lintas dimensi bertentakel energi kosmik!',
  },
  {
    id: 'paus_astral', name: 'Paus Astral Galaksi', rarity: 'secret', island: 'goa', minTier: 5, weight: 24,
    coins: 9800, points: 13500, minKg: 150.0, maxKg: 420.0, difficulty: 0.99, sheet: 'fishGoaEndgame', sheetIndex: 3,
    caveGiant: true,
    palette: { body: '#312e81', belly: '#c7d2fe', fin: '#6366f1', stripe: '#38bdf8', eye: '#fde047' },
    flavor: '[Goa Kristal] Paus bintang raksasa bercincin halo surgawi!',
  },
  {
    id: 'dewa_kristal', name: 'Ikan Dewa Kristal', rarity: 'secret', island: 'goa', minTier: 5, weight: 19,
    coins: 12000, points: 16800, minKg: 130.0, maxKg: 380.0, difficulty: 0.99, sheet: 'fishGoaEndgame', sheetIndex: 4,
    caveGiant: true,
    palette: { body: '#f8fafc', belly: '#e0f2fe', fin: '#38bdf8', stripe: '#fbbf24', eye: '#38bdf8' },
    flavor: '[Goa Kristal] Entitas koi kristal bersayap penguasa tertinggi Goa Kristal!',
  },

  // --- GOA LAVA PURBA MATERIAL & EXCLUSIVE MONSTER ECOSYSTEM (19 Monsters + 1 Inti Magma!) ---
  {
    id: 'inti_magma', name: 'Inti Magma', rarity: 'mythic', island: 'lava', minTier: 5, weight: 32,
    coins: 0, points: 4200, minKg: 4.0, maxKg: 14.0, difficulty: 0.94, sheet: 'fishLavaEndgame', sheetIndex: 7,
    isMaterial: true, materialKey: 'magmaCores',
    palette: { body: '#450a0a', belly: '#f97316', fin: '#fbbf24', stripe: '#fde047', eye: '#ffffff' },
    flavor: '[Bahan Segel — Khusus Goa Lava] Inti batu magma membara untuk membuka Segel 2 Monolith!',
  },
  {
    id: 'bara_guppy', name: 'Ikan Bara Mini', rarity: 'common', island: 'lava', minTier: 1, weight: 52,
    coins: 58, points: 52, minKg: 0.2, maxKg: 0.75, difficulty: 0.40, sheet: 'fishLava', sheetIndex: 0,
    palette: { body: '#ea580c', belly: '#fde047', fin: '#9a3412', stripe: '#fb923c', eye: '#0f172a' },
    flavor: '[Goa Lava] Ikan kecil menyala yang berenang santai di tepi lava panas.',
  },
  {
    id: 'kepiting_obsidian', name: 'Kepiting Obsidian', rarity: 'common', island: 'lava', minTier: 1, weight: 48,
    coins: 74, points: 68, minKg: 0.8, maxKg: 2.8, difficulty: 0.44, sheet: 'fishLava', sheetIndex: 1,
    palette: { body: '#1e1b4b', belly: '#f97316', fin: '#450a0a', stripe: '#fb923c', eye: '#fde047' },
    flavor: '[Goa Lava] Capitnya sepanas besi pijar dari dasar kawah!',
  },
  {
    id: 'salamander_magma', name: 'Salamander Magma', rarity: 'uncommon', island: 'lava', minTier: 1, weight: 52,
    coins: 135, points: 135, minKg: 1.4, maxKg: 4.8, difficulty: 0.56, sheet: 'fishLava', sheetIndex: 2,
    palette: { body: '#27272a', belly: '#f97316', fin: '#ea580c', stripe: '#fde047', eye: '#0f172a' },
    flavor: '[Goa Lava] Salamander api lucu berinsang bara yang suka melompat!',
  },
  {
    id: 'belut_lahar', name: 'Belut Lahar', rarity: 'uncommon', island: 'lava', minTier: 1, weight: 48,
    coins: 170, points: 175, minKg: 2.8, maxKg: 9.5, difficulty: 0.62, sheet: 'fishLava', sheetIndex: 3,
    palette: { body: '#292524', belly: '#f97316', fin: '#dc2626', stripe: '#facc15', eye: '#fde047' },
    flavor: '[Goa Lava] Belut obsidian panjang dengan aliran magma di sekujur tubuh.',
  },
  {
    id: 'ubur_api', name: 'Ubur-Ubur Bara', rarity: 'rare', island: 'lava', minTier: 2, weight: 52,
    coins: 330, points: 350, minKg: 1.8, maxKg: 7.2, difficulty: 0.69, sheet: 'fishLava', sheetIndex: 4,
    palette: { body: '#dc2626', belly: '#fde047', fin: '#f97316', stripe: '#fb923c', eye: '#ffffff' },
    flavor: '[Goa Lava] Tentakelnya memercikkan api seperti kembang api bawah tanah!',
  },
  {
    id: 'pari_vulkanik', name: 'Pari Vulkanik', rarity: 'rare', island: 'lava', minTier: 2, weight: 48,
    coins: 410, points: 430, minKg: 6.0, maxKg: 22.0, difficulty: 0.73, sheet: 'fishLava', sheetIndex: 5,
    palette: { body: '#18181b', belly: '#fb923c', fin: '#ea580c', stripe: '#facc15', eye: '#fde047' },
    flavor: '[Goa Lava] Meluncur cepat di bawah lapisan lava cair yang membara.',
  },
  {
    id: 'kura_kaldera', name: 'Penyu Kaldera', rarity: 'epic', island: 'lava', minTier: 3, weight: 52,
    coins: 960, points: 1080, minKg: 18.0, maxKg: 62.0, difficulty: 0.82, sheet: 'fishLava', sheetIndex: 6,
    palette: { body: '#44403c', belly: '#f97316', fin: '#78716c', stripe: '#fbbf24', eye: '#f97316' },
    flavor: '[Goa Lava] Punggungnya adalah gunung berapi mini yang masih berasap!',
  },
  {
    id: 'hiu_magma', name: 'Hiu Magma Purba', rarity: 'epic', island: 'lava', minTier: 3, weight: 48,
    coins: 1180, points: 1320, minKg: 28.0, maxKg: 94.0, difficulty: 0.85, sheet: 'fishLava', sheetIndex: 7,
    palette: { body: '#27272a', belly: '#ea580c', fin: '#f97316', stripe: '#fde047', eye: '#ef4444' },
    flavor: '[Goa Lava] Predator ganas yang rahangnya dipenuhi bara cair!',
  },
  {
    id: 'naga_bara', name: 'Ikan Naga Bara', rarity: 'legendary', island: 'lava', minTier: 4, weight: 52,
    coins: 2450, points: 2950, minKg: 32.0, maxKg: 110.0, difficulty: 0.90, sheet: 'fishLava', sheetIndex: 8,
    palette: { body: '#dc2626', belly: '#fde047', fin: '#f59e0b', stripe: '#f97316', eye: '#fef08a' },
    flavor: '[Goa Lava] Arwana api berlapis sisik emas pijar kebanggaan kawah!',
  },
  {
    id: 'golem_obsidian', name: 'Golem Ikan Obsidian', rarity: 'legendary', island: 'lava', minTier: 4, weight: 48,
    coins: 2950, points: 3550, minKg: 58.0, maxKg: 195.0, difficulty: 0.92, sheet: 'fishLava', sheetIndex: 9,
    palette: { body: '#1c1917', belly: '#f97316', fin: '#44403c', stripe: '#facc15', eye: '#fde047' },
    flavor: '[Goa Lava] Monster batu vulkanik hidup bertangan raksasa & inti lava!',
  },
  {
    id: 'phoenix_api', name: 'Phoenix Api Abadi', rarity: 'mythic', island: 'lava', minTier: 5, weight: 26,
    coins: 5400, points: 7000, minKg: 76.0, maxKg: 240.0, difficulty: 0.95, sheet: 'fishLava', sheetIndex: 10,
    caveGiant: true,
    palette: { body: '#ef4444', belly: '#fde047', fin: '#f97316', stripe: '#fef08a', eye: '#ffffff' },
    flavor: '[Goa Lava] Makhluk mitos api abadi yang bangkit dari inti magma!',
  },
  {
    id: 'naga_magma', name: 'Naga Magma Purba', rarity: 'mythic', island: 'lava', minTier: 5, weight: 26,
    coins: 6400, points: 8400, minKg: 110.0, maxKg: 340.0, difficulty: 0.96, sheet: 'fishLava', sheetIndex: 11,
    caveGiant: true,
    palette: { body: '#27272a', belly: '#f97316', fin: '#dc2626', stripe: '#fde047', eye: '#fef08a' },
    flavor: '[Goa Lava] Naga penguasa gunung api bersisik obsidian & surai lahar!',
  },
  {
    id: 'hydra_lava', name: 'Monster Hydra Lava', rarity: 'mythic', island: 'lava', minTier: 5, weight: 24,
    coins: 6900, points: 9000, minKg: 98.0, maxKg: 310.0, difficulty: 0.96, sheet: 'fishLavaEndgame', sheetIndex: 0,
    caveGiant: true,
    palette: { body: '#450a0a', belly: '#ea580c', fin: '#f97316', stripe: '#facc15', eye: '#fde047' },
    flavor: '[Goa Lava] Monster ikan purba bergigi tajam & sirip duri bara!',
  },
  {
    id: 'tengkorak_magma', name: 'Ikan Tengkorak Magma', rarity: 'mythic', island: 'lava', minTier: 5, weight: 24,
    coins: 7400, points: 9800, minKg: 86.0, maxKg: 275.0, difficulty: 0.97, sheet: 'fishLavaEndgame', sheetIndex: 6,
    caveGiant: true,
    palette: { body: '#44403c', belly: '#f97316', fin: '#dc2626', stripe: '#fde047', eye: '#ef4444' },
    flavor: '[Goa Lava] Kerangka monster purba yang masih menyala oleh roh magma!',
  },
  {
    id: 'plesio_magma', name: 'Plesiosaurus Magma', rarity: 'secret', island: 'lava', minTier: 5, weight: 24,
    coins: 12500, points: 17500, minKg: 185.0, maxKg: 520.0, difficulty: 0.99, sheet: 'fishLavaEndgame', sheetIndex: 1,
    caveGiant: true,
    palette: { body: '#1c1917', belly: '#f97316', fin: '#ea580c', stripe: '#fde047', eye: '#fb923c' },
    flavor: '[Goa Lava] Dinosaurus air purba berleher panjang berurat magma pijar!',
  },
  {
    id: 'kraken_kawah', name: 'Kraken Kawah Hitam', rarity: 'secret', island: 'lava', minTier: 5, weight: 22,
    coins: 13800, points: 19200, minKg: 160.0, maxKg: 460.0, difficulty: 0.99, sheet: 'fishLavaEndgame', sheetIndex: 2,
    caveGiant: true,
    palette: { body: '#18181b', belly: '#ea580c', fin: '#dc2626', stripe: '#facc15', eye: '#fde047' },
    flavor: '[Goa Lava] Kraken obsidian raksasa penghuni palung kawah terdalam!',
  },
  {
    id: 'mata_magma', name: 'Anomali Mata Magma', rarity: 'secret', island: 'lava', minTier: 5, weight: 20,
    coins: 14800, points: 20800, minKg: 135.0, maxKg: 410.0, difficulty: 0.99, sheet: 'fishLavaEndgame', sheetIndex: 3,
    caveGiant: true,
    palette: { body: '#27272a', belly: '#f97316', fin: '#dc2626', stripe: '#fde047', eye: '#fef08a' },
    flavor: '[Goa Lava] Anomali mata api raksasa dikelilingi pecahan batu kawah!',
  },
  {
    id: 'leviathan_inti', name: 'Leviathan Inti Bumi', rarity: 'secret', island: 'lava', minTier: 5, weight: 18,
    coins: 16500, points: 23500, minKg: 220.0, maxKg: 590.0, difficulty: 0.99, sheet: 'fishLavaEndgame', sheetIndex: 4,
    caveGiant: true,
    palette: { body: '#292524', belly: '#fde047', fin: '#f97316', stripe: '#ffffff', eye: '#fde047' },
    flavor: '[Goa Lava] Ular naga inti planet berjantung magma putih menyilaukan!',
  },
  {
    id: 'iblis_kaldera', name: 'Raja Iblis Kaldera', rarity: 'secret', island: 'lava', minTier: 5, weight: 16,
    coins: 18500, points: 26500, minKg: 180.0, maxKg: 510.0, difficulty: 0.99, sheet: 'fishLavaEndgame', sheetIndex: 5,
    caveGiant: true,
    palette: { body: '#1c1917', belly: '#dc2626', fin: '#f97316', stripe: '#fde047', eye: '#fde047' },
    flavor: '[Goa Lava] Penguasa bermahkota kawah magma — memutus tali di bawah Tier 7!',
  },
];

// Simulated hangout peers on Pulau Chibi & Pulau Rawa Kristal
export const HANGOUT_PEERS = [
  {
    id: 'peer_mika',
    island: 'chibi',
    name: 'Mika',
    npcKey: 'mika',
    worldX: 745,
    rodId: 'carbon',
    phaseOffset: 0.4,
  },
  {
    id: 'peer_raka',
    island: 'chibi',
    name: 'Raka',
    npcKey: 'raka',
    worldX: 1065,
    rodId: 'golden',
    phaseOffset: 2.3,
  },
  {
    id: 'peer_luna',
    island: 'rawa',
    name: 'Luna',
    npcKey: 'luna',
    worldX: 735,
    rodId: 'cosmic',
    phaseOffset: 1.1,
  },
  {
    id: 'peer_kiko',
    island: 'rawa',
    name: 'Kiko',
    npcKey: 'kiko',
    worldX: 1075,
    rodId: 'golden',
    phaseOffset: 3.1,
  },
  {
    id: 'peer_yumi',
    island: 'sakura',
    name: 'Miko Yumi',
    npcKey: 'miko_yumi',
    worldX: 738,
    rodId: 'golden',
    phaseOffset: 0.8,
  },
  {
    id: 'peer_taro',
    island: 'sakura',
    name: 'Taro',
    npcKey: 'taro_teh',
    worldX: 1072,
    rodId: 'cosmic',
    phaseOffset: 2.6,
  },
];

export const MOCK_LEADERBOARD = {
  friends: [
    { id: 'f1', name: 'Mika_Chibi', points: 1420, rod: 'Karbon Samudra', avatarColor: '#f43f5e', characterId: 'girl' },
    { id: 'f2', name: 'RakaPancing', points: 780, rod: 'Pancing Jati', avatarColor: '#0ea5e9', characterId: 'boy' },
    { id: 'f3', name: 'SintaKoi', points: 360, rod: 'Pancing Jati', avatarColor: '#a855f7', characterId: 'miko_girl' },
    { id: 'f4', name: 'BudiSantuy', points: 120, rod: 'Pancing Bambu', avatarColor: '#22c55e', characterId: 'dino' },
  ],
  global: [
    { id: 'g1', name: 'SultanPaus99', points: 18450, rod: 'Joran Bintang', avatarColor: '#f59e0b', characterId: 'sultan' },
    { id: 'g2', name: 'NekoAngler', points: 12300, rod: 'Joran Bintang', avatarColor: '#ec4899', characterId: 'mermaid_girl' },
    { id: 'g3', name: 'KoiMasterID', points: 7840, rod: 'Joran Sultan Emas', avatarColor: '#ef4444', characterId: 'samurai' },
    { id: 'g4', name: 'Mika_Chibi', points: 1420, rod: 'Karbon Samudra', avatarColor: '#f43f5e', characterId: 'girl' },
    { id: 'g5', name: 'RakaPancing', points: 780, rod: 'Pancing Jati', avatarColor: '#0ea5e9', characterId: 'boy' },
  ],
};
