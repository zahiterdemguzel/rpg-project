const terrainDefinitions = [
  {
    id: "haven",
    name: "Lantern Haven",
    asset: "/assets/tiles/haven.svg",
    symbol: "H",
    difficultyOffset: -2
  },
  {
    id: "forest",
    name: "Emberwood",
    asset: "/assets/tiles/forest.svg",
    symbol: "F",
    difficultyOffset: 0
  },
  {
    id: "ruin",
    name: "Glass Ruin",
    asset: "/assets/tiles/ruin.svg",
    symbol: "R",
    difficultyOffset: 2
  },
  {
    id: "mire",
    name: "Mirror Mire",
    asset: "/assets/tiles/mire.svg",
    symbol: "M",
    difficultyOffset: 1
  },
  {
    id: "ridge",
    name: "Iron Ridge",
    asset: "/assets/tiles/ridge.svg",
    symbol: "I",
    difficultyOffset: 1
  },
  {
    id: "road",
    name: "Wandering Road",
    asset: "/assets/tiles/road.svg",
    symbol: "W",
    difficultyOffset: -1
  },
  {
    id: "cavern",
    name: "Hollow Gate",
    asset: "/assets/tiles/cavern.svg",
    symbol: "G",
    difficultyOffset: 2
  }
];

const featureNames = [
  "singing milestone",
  "buried observatory",
  "tilted watchpost",
  "shard-cut arch",
  "salt-black fountain",
  "lantern grave",
  "star-metal cairn",
  "folded bridge"
];

const hazardTemplates = [
  {
    name: "memory briars",
    effect: "Tangling vines repeat a traveler's last mistake until cut or calmed.",
    ability: "instinct",
    proficiency: "survival",
    damageDice: { count: 1, sides: 6 }
  },
  {
    name: "star-salt sinkhole",
    effect: "A crust of bright dust hides unstable ground.",
    ability: "agility",
    proficiency: "acrobatics",
    damageDice: { count: 1, sides: 6 }
  },
  {
    name: "choir tripwire",
    effect: "A tuned wire calls hostile echoes when disturbed.",
    ability: "wits",
    proficiency: "investigation",
    damageDice: { count: 1, sides: 4 }
  },
  {
    name: "glass fever mist",
    effect: "A low fog turns breath hot and thoughts brittle.",
    ability: "vitality",
    proficiency: "endurance",
    damageDice: { count: 1, sides: 8 }
  }
];

const npcNames = [
  "Voss the Lost Surveyor",
  "Arel of the Quiet Bell",
  "Nim Vale, Road-Mender",
  "Sister Halden",
  "Perrin Underclock"
];

const threatTemplates = [
  {
    name: "Shardbound Brigand",
    armorClass: 13,
    hitPoints: 9,
    attackName: "hook blade",
    damageDice: { count: 1, sides: 6 },
    damageBonus: 1
  },
  {
    name: "Glass-Bristle Hound",
    armorClass: 12,
    hitPoints: 8,
    attackName: "shard bite",
    damageDice: { count: 1, sides: 6 },
    damageBonus: 2
  },
  {
    name: "Choir Echo",
    armorClass: 11,
    hitPoints: 7,
    attackName: "ringing command",
    damageDice: { count: 1, sides: 4 },
    damageBonus: 2
  },
  {
    name: "Road-Hungry Shade",
    armorClass: 14,
    hitPoints: 10,
    attackName: "cold reach",
    damageDice: { count: 1, sides: 8 },
    damageBonus: 0
  }
];

const itemNames = [
  "lamp oil flask",
  "clean bandage roll",
  "brass survey pin",
  "whisper shell",
  "sealed ration tin",
  "minor star-metal splinter"
];

export function createInitialMapTiles(seed) {
  const mapTiles = {};

  for (let y = -2; y <= 2; y += 1) {
    for (let x = -2; x <= 2; x += 1) {
      const tile = createMapTile(seed, x, y);
      tile.discovered = Math.abs(x) <= 1 && Math.abs(y) <= 1;
      mapTiles[getMapTileKey(x, y)] = tile;
    }
  }

  const startingTile = mapTiles[getMapTileKey(0, 0)];
  startingTile.discovered = true;
  startingTile.explored = true;
  startingTile.threat = null;
  startingTile.hazard = null;
  startingTile.npc = {
    name: "Quartermaster Elian",
    motive: "Keep the expedition alive long enough to map the first shardfall.",
    asset: "/assets/objects/npc.svg"
  };
  startingTile.item = {
    name: "shared field kit",
    effect: "A hero can spend it to recover 1d8 hit points.",
    resource: "supplies",
    resourceAmount: 1,
    asset: "/assets/objects/cache.svg"
  };

  return mapTiles;
}

export function ensureMapTileExists(gameState, x, y) {
  const tileKey = getMapTileKey(x, y);

  if (!gameState.mapTiles[tileKey]) {
    gameState.mapTiles[tileKey] = createMapTile(gameState.seed, x, y);
  }

  return gameState.mapTiles[tileKey];
}

export function revealTilesAround(gameState, centerX, centerY, radius = 1) {
  const revealedTiles = [];

  for (let y = centerY - radius; y <= centerY + radius; y += 1) {
    for (let x = centerX - radius; x <= centerX + radius; x += 1) {
      const tile = ensureMapTileExists(gameState, x, y);
      tile.discovered = true;
      revealedTiles.push(tile);
    }
  }

  return revealedTiles;
}

export function getMapTileKey(x, y) {
  return `${x},${y}`;
}

export function getTerrainDefinitions() {
  return terrainDefinitions;
}

function createMapTile(seed, x, y) {
  const random = createSeededRandom(`${seed}:${x}:${y}`);
  const terrain = x === 0 && y === 0 ? terrainDefinitions[0] : terrainDefinitions[1 + Math.floor(random() * (terrainDefinitions.length - 1))];
  const feature = random() > 0.42 ? createFeature(random) : null;
  const threat = random() > 0.62 && !(x === 0 && y === 0) ? createThreat(random, x, y) : null;
  const hazard = random() > 0.7 && !(x === 0 && y === 0) ? createHazard(random, x, y) : null;
  const npc = random() > 0.78 ? createNpc(random) : null;
  const item = random() > 0.68 ? createItem(random) : null;
  const distanceFromStart = Math.abs(x) + Math.abs(y);

  return {
    id: getMapTileKey(x, y),
    x,
    y,
    name: createTileName(terrain, random),
    terrainId: terrain.id,
    terrainName: terrain.name,
    terrainAsset: terrain.asset,
    terrainSymbol: terrain.symbol,
    difficultyClass: Math.max(8, Math.min(22, 10 + terrain.difficultyOffset + Math.floor(distanceFromStart / 2))),
    discovered: false,
    explored: false,
    feature,
    hazard,
    threat,
    npc,
    item
  };
}

function createTileName(terrain, random) {
  const prefixOptions = ["Low", "Bright", "Old", "Fallen", "North", "Hidden", "Red", "Quiet"];
  const suffixOptions = ["Crossing", "Rise", "Fold", "Watch", "Hollow", "Reach", "Mark", "Crown"];
  return `${prefixOptions[Math.floor(random() * prefixOptions.length)]} ${terrain.name} ${suffixOptions[Math.floor(random() * suffixOptions.length)]}`;
}

function createFeature(random) {
  return {
    name: featureNames[Math.floor(random() * featureNames.length)],
    clue: "It vibrates faintly when a star-metal shard is near.",
    asset: "/assets/objects/feature.svg"
  };
}

function createHazard(random, x, y) {
  const template = hazardTemplates[Math.floor(random() * hazardTemplates.length)];

  return {
    id: `hazard:${x}:${y}`,
    name: template.name,
    effect: template.effect,
    ability: template.ability,
    proficiency: template.proficiency,
    damageDice: template.damageDice,
    resolved: false,
    asset: "/assets/objects/hazard.svg"
  };
}

function createThreat(random, x, y) {
  const template = threatTemplates[Math.floor(random() * threatTemplates.length)];

  return {
    id: `threat:${x}:${y}`,
    name: template.name,
    armorClass: template.armorClass,
    maximumHitPoints: template.hitPoints,
    hitPoints: template.hitPoints,
    attackName: template.attackName,
    damageDice: template.damageDice,
    damageBonus: template.damageBonus,
    asset: "/assets/objects/threat.svg"
  };
}

function createNpc(random) {
  return {
    name: npcNames[Math.floor(random() * npcNames.length)],
    motive: "Trade a warning for protection from the next shardfall.",
    asset: "/assets/objects/npc.svg"
  };
}

function createItem(random) {
  return {
    name: itemNames[Math.floor(random() * itemNames.length)],
    effect: "Can be claimed by the active hero after a successful search.",
    resource: random() > 0.5 ? "supplies" : "starMetal",
    resourceAmount: 1,
    asset: "/assets/objects/cache.svg"
  };
}

function createSeededRandom(seedText) {
  let seed = 1779033703 ^ seedText.length;

  for (let characterIndex = 0; characterIndex < seedText.length; characterIndex += 1) {
    seed = Math.imul(seed ^ seedText.charCodeAt(characterIndex), 3432918353);
    seed = (seed << 13) | (seed >>> 19);
  }

  return function seededRandom() {
    seed = Math.imul(seed ^ (seed >>> 16), 2246822507);
    seed = Math.imul(seed ^ (seed >>> 13), 3266489909);
    const normalizedSeed = (seed ^= seed >>> 16) >>> 0;
    return normalizedSeed / 4294967296;
  };
}
