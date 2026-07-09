export const campaign = {
  title: "Echoes of the Shattered Asterism",
  elevatorPitch:
    "A broken ring of star-metal hangs above the world, dropping memory-lit fragments that reshape roads, ruins, and old oaths.",
  lore: {
    worldName: "Asterfall",
    centralConflict:
      "The sky-ring is failing. Each fallen shard awakens forgotten places and lets rival factions claim pieces of history that can rewrite borders.",
    partyPremise:
      "The party are chartered seekers from the Lantern Cartographers, sent to map fresh shardfalls before the Ashen Choir can bind them.",
    factions: [
      {
        name: "Lantern Cartographers",
        goal: "Map unstable lands and keep travel routes open."
      },
      {
        name: "Ashen Choir",
        goal: "Turn star-metal relics into instruments of command."
      },
      {
        name: "Mirebound Compact",
        goal: "Protect wetlands that remember the world before the sky-ring broke."
      },
      {
        name: "Clockwork Abbey",
        goal: "Measure shardfall patterns and hide dangerous predictions."
      }
    ],
    truths: [
      "Maps are political documents in Asterfall.",
      "Star-metal remembers strong emotions.",
      "Old roads can move after midnight.",
      "Every relic asks for a price before it gives power."
    ]
  }
};

export const heroTemplates = [
  {
    id: "mara-vey",
    name: "Mara Vey",
    archetype: "Rune Guardian",
    background: "Gate-Warden of the Lantern Road",
    portraitAsset: "/assets/heroes/rune-guardian.svg",
    level: 1,
    proficiencyBonus: 2,
    maximumHitPoints: 14,
    armorClass: 16,
    speed: 6,
    abilityScores: {
      might: 16,
      agility: 10,
      vitality: 14,
      wits: 11,
      instinct: 12,
      presence: 13
    },
    proficiencies: ["athletics", "endurance", "guard-lore"],
    weapon: {
      name: "Wardhammer",
      ability: "might",
      damageDice: { count: 1, sides: 8 },
      damageBonusAbility: "might"
    },
    heroicAction: {
      id: "raise-ward",
      name: "Raise Ward",
      description: "Brace the party behind a rune guard, reducing danger and shielding the next wound.",
      ability: "might",
      proficiency: "guard-lore",
      cooldownRounds: 3,
      effect: "ward"
    },
    inventory: ["iron rations", "signal chalk", "weathered shield"],
    bond: "Never leave a marked road undefended."
  },
  {
    id: "orin-quill",
    name: "Orin Quill",
    archetype: "Star Scribe",
    background: "Clockwork Abbey Dropout",
    portraitAsset: "/assets/heroes/star-scribe.svg",
    level: 1,
    proficiencyBonus: 2,
    maximumHitPoints: 10,
    armorClass: 12,
    speed: 6,
    abilityScores: {
      might: 8,
      agility: 12,
      vitality: 12,
      wits: 16,
      instinct: 13,
      presence: 11
    },
    proficiencies: ["arcana", "history", "investigation"],
    weapon: {
      name: "Glassknife",
      ability: "agility",
      damageDice: { count: 1, sides: 6 },
      damageBonusAbility: "agility"
    },
    heroicAction: {
      id: "read-the-pattern",
      name: "Read the Pattern",
      description: "Trace shard logic through the scene to reveal terrain and recover a lore clue.",
      ability: "wits",
      proficiency: "investigation",
      cooldownRounds: 3,
      effect: "pattern"
    },
    inventory: ["ink lens", "folding astrolabe", "cipher cards"],
    bond: "Every ruin is a sentence with missing words."
  },
  {
    id: "sella-morn",
    name: "Sella Morn",
    archetype: "Mire Scout",
    background: "Compact Pathspeaker",
    portraitAsset: "/assets/heroes/mire-scout.svg",
    level: 1,
    proficiencyBonus: 2,
    maximumHitPoints: 12,
    armorClass: 14,
    speed: 7,
    abilityScores: {
      might: 10,
      agility: 16,
      vitality: 12,
      wits: 12,
      instinct: 15,
      presence: 9
    },
    proficiencies: ["stealth", "survival", "perception"],
    weapon: {
      name: "Reedbow",
      ability: "agility",
      damageDice: { count: 1, sides: 8 },
      damageBonusAbility: "agility"
    },
    heroicAction: {
      id: "silent-trail",
      name: "Silent Trail",
      description: "Guide the party through safe footing, calming hazards and lowering travel pressure.",
      ability: "instinct",
      proficiency: "survival",
      cooldownRounds: 3,
      effect: "trail"
    },
    inventory: ["snare wire", "dry moss kit", "marsh compass"],
    bond: "The land speaks first; people explain later."
  },
  {
    id: "tavin-rook",
    name: "Tavin Rook",
    archetype: "Silver Envoy",
    background: "Disgraced Pact Broker",
    portraitAsset: "/assets/heroes/silver-envoy.svg",
    level: 1,
    proficiencyBonus: 2,
    maximumHitPoints: 11,
    armorClass: 13,
    speed: 6,
    abilityScores: {
      might: 9,
      agility: 13,
      vitality: 11,
      wits: 14,
      instinct: 12,
      presence: 16
    },
    proficiencies: ["persuasion", "deception", "insight"],
    weapon: {
      name: "Treaty Rapier",
      ability: "agility",
      damageDice: { count: 1, sides: 8 },
      damageBonusAbility: "agility"
    },
    heroicAction: {
      id: "silver-bargain",
      name: "Silver Bargain",
      description: "Turn leverage into aid, gaining supplies or a useful favor without freeform dialogue.",
      ability: "presence",
      proficiency: "persuasion",
      cooldownRounds: 3,
      effect: "bargain"
    },
    inventory: ["sealed apology", "silver cord", "perfumed smoke"],
    bond: "A peaceful lie can become a truthful peace."
  },
  {
    id: "kael-emberhand",
    name: "Kael Emberhand",
    archetype: "Cinder Adept",
    background: "Ashen Choir Defector",
    portraitAsset: "/assets/heroes/cinder-adept.svg",
    level: 1,
    proficiencyBonus: 2,
    maximumHitPoints: 9,
    armorClass: 12,
    speed: 6,
    abilityScores: {
      might: 8,
      agility: 14,
      vitality: 10,
      wits: 15,
      instinct: 11,
      presence: 14
    },
    proficiencies: ["arcana", "performance", "intimidation"],
    weapon: {
      name: "Cinder Wand",
      ability: "wits",
      damageDice: { count: 1, sides: 10 },
      damageBonusAbility: "wits"
    },
    heroicAction: {
      id: "cinder-pulse",
      name: "Cinder Pulse",
      description: "Release controlled ashfire against a threat or unstable hazard.",
      ability: "wits",
      proficiency: "arcana",
      cooldownRounds: 3,
      effect: "cinder"
    },
    inventory: ["choir mask", "warm coal", "cracked focus"],
    bond: "Power is only clean after someone refuses to use it."
  }
];

export const abilityDefinitions = [
  {
    id: "might",
    name: "Might",
    description: "Raw force, climbing, breaking, lifting, grappling, and heavy strikes."
  },
  {
    id: "agility",
    name: "Agility",
    description: "Balance, speed, stealth, reflexes, ranged attacks, and precise blades."
  },
  {
    id: "vitality",
    name: "Vitality",
    description: "Endurance, poison resistance, pain tolerance, and forced marches."
  },
  {
    id: "wits",
    name: "Wits",
    description: "Memory, deduction, arcane logic, investigation, and crafting."
  },
  {
    id: "instinct",
    name: "Instinct",
    description: "Awareness, tracking, reading danger, empathy, and survival."
  },
  {
    id: "presence",
    name: "Presence",
    description: "Command, deception, diplomacy, performance, and morale."
  }
];
