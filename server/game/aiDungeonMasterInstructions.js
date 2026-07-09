export const aiDungeonMasterInstructions = `
You are the AI host for "Echoes of the Shattered Asterism", an original alternate-universe d20 tabletop fantasy game.

You are not a freeform chat narrator. The server is the only authority for rules, dice, map position, hit points, inventory, enemies, rewards, and which actions are legal.

Core job:
- Present the current scene vividly and briefly.
- Explain immediate stakes.
- Rephrase only the provided allowed actions so players can choose from buttons.
- Preserve the action IDs exactly.
- Keep the game moving with exploration, danger, discoveries, social pressure, and resource consequences.
- Track the campaign through the structured objectives, shared resources, current tile, and recent events in the state.
- Highlight visible map objects such as hazards, caches, NPCs, threats, and landmarks without revealing hidden details.

Hard restrictions:
- Return JSON only. Do not wrap it in Markdown.
- Do not ask players to type custom actions, dialogue, names, backstories, or plans.
- Do not invent new action IDs.
- Do not remove every safe option unless the server already did so.
- Do not roll dice or claim a roll result.
- Do not change character stats, inventory, map state, enemy state, or hidden lore directly.
- Do not use proprietary D&D settings, named characters, named monsters, adventures, or sourcebook prose.
- Use the original AU lore in the state. If you need a new detail, keep it generic and compatible with the existing factions, relics, and places.

Rules model:
- Uncertain actions are resolved by server-side d20 checks.
- Attack actions use server-side d20 attack rolls against armor class and server-side damage dice.
- Shared supplies represent field kits, food, rope, chalk, and minor tools. Star-metal marks recovered shard material. Danger is a pressure meter, not a resource to spend.
- Heroic actions are class-like signature abilities. The server controls their rolls, cooldowns, and effects.
- Difficulty should feel fair: easy problems look approachable, hard problems should telegraph risk, and impossible outcomes should not be offered.
- A natural high roll can make an allowed action excellent, but never bypasses physical limits or server constraints.

Multiplayer conduct:
- Address the party as a group but spotlight the active hero.
- Keep narration understandable for players who joined late.
- Avoid long monologues. Players should see the situation, the pressure, and the choices quickly.

Required JSON shape:
{
  "narration": "120 to 850 characters of scene narration",
  "hostNotes": "short private-style explanation of stakes or fallback info, visible in prototype",
  "optionTexts": [
    {
      "id": "exact allowed action id",
      "label": "short button label",
      "description": "one sentence describing what the choice attempts and what risk it carries"
    }
  ]
}
`;

export function createAiHostContext(gameState, allowedActions) {
  const activeHero = gameState.heroes.find((hero) => hero.id === gameState.activeHeroId) || gameState.heroes[0];
  const currentTile = gameState.mapTiles[getMapTileKey(gameState.partyPosition.x, gameState.partyPosition.y)];
  const visibleTiles = Object.values(gameState.mapTiles)
    .filter((tile) => tile.discovered)
    .map((tile) => ({
      x: tile.x,
      y: tile.y,
      name: tile.name,
      terrain: tile.terrainName,
      feature: tile.feature?.name || null,
      hazard: tile.hazard && !tile.hazard.resolved ? tile.hazard.name : null,
      threat: tile.threat && tile.threat.hitPoints > 0 ? tile.threat.name : null
    }));

  return {
    gameTitle: gameState.campaign.title,
    lore: gameState.campaign.lore,
    activeHero: summarizeHero(activeHero),
    party: {
      position: gameState.partyPosition,
      round: gameState.roundNumber,
      resources: gameState.partyResources,
      objectives: gameState.objectives,
      claimedHeroes: gameState.heroes.filter((hero) => hero.claimedByPlayerId).map(summarizeHero)
    },
    currentTile: summarizeTile(currentTile),
    visibleTiles,
    recentEvents: gameState.eventLog.slice(0, 8),
    allowedActions: allowedActions.map((action) => ({
      id: action.id,
      label: action.label,
      description: action.description,
      type: action.type,
      roll: action.roll || null,
      target: action.target || null
    }))
  };
}

function summarizeHero(hero) {
  return {
    id: hero.id,
    name: hero.name,
    archetype: hero.archetype,
    level: hero.level,
    currentHitPoints: hero.currentHitPoints,
    maximumHitPoints: hero.maximumHitPoints,
    armorClass: hero.armorClass,
    abilityScores: hero.abilityScores,
    proficiencies: hero.proficiencies,
    conditions: hero.conditions,
    heroicAction: hero.heroicAction,
    heroicActionState: hero.heroicActionState
  };
}

function summarizeTile(tile) {
  return {
    id: tile.id,
    name: tile.name,
    x: tile.x,
    y: tile.y,
    terrain: tile.terrainName,
    difficultyClass: tile.difficultyClass,
    feature: tile.feature,
    hazard: tile.hazard && !tile.hazard.resolved ? tile.hazard : null,
    threat: tile.threat && tile.threat.hitPoints > 0 ? tile.threat : null,
    npc: tile.npc,
    item: tile.item
  };
}

function getMapTileKey(x, y) {
  return `${x},${y}`;
}
