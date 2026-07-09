import { aiDungeonMasterInstructions, createAiHostContext } from "./aiDungeonMasterInstructions.js";
import { campaign, heroTemplates } from "./campaignData.js";
import { diceTypes, rollDice, resolveAttackRoll, resolveD20Check } from "./rules.js";
import { rulesReference } from "./rulesReference.js";
import { createInitialMapTiles, ensureMapTileExists, getMapTileKey, revealTilesAround } from "./worldGenerator.js";

const movementDirections = [
  { id: "north", label: "north", dx: 0, dy: -1 },
  { id: "east", label: "east", dx: 1, dy: 0 },
  { id: "south", label: "south", dx: 0, dy: 1 },
  { id: "west", label: "west", dx: -1, dy: 0 }
];

export function createGameEngine(aiHostProvider, gameEngineOptions = {}) {
  const roomId = gameEngineOptions.roomId || "table";
  const gameState = createInitialGameState(roomId);

  return {
    gameState,
    addPlayer,
    removePlayer,
    claimHero,
    performAction,
    rollUtilityDie,
    refreshHostScene,
    getPublicState
  };

  function addPlayer(playerId) {
    gameState.players[playerId] = {
      id: playerId,
      label: `Player ${Object.keys(gameState.players).length + 1}`,
      connected: true,
      heroId: null
    };

    addEvent("table", `${gameState.players[playerId].label} joined the table.`);
  }

  function removePlayer(playerId) {
    const player = gameState.players[playerId];

    if (!player) {
      return;
    }

    player.connected = false;
    addEvent("table", `${player.label} disconnected. Their hero remains reserved for this prototype session.`);
  }

  async function claimHero(playerId, heroId) {
    const player = gameState.players[playerId];
    const hero = gameState.heroes.find((candidateHero) => candidateHero.id === heroId);

    if (!player || !hero) {
      return { ok: false, error: "Unknown player or hero." };
    }

    if (player.heroId) {
      return { ok: false, error: "This player already controls a hero." };
    }

    if (hero.claimedByPlayerId) {
      return { ok: false, error: "That hero is already claimed." };
    }

    player.heroId = hero.id;
    hero.claimedByPlayerId = player.id;

    if (!gameState.activeHeroId) {
      gameState.activeHeroId = hero.id;
    }

    addEvent("party", `${hero.name}, ${hero.archetype}, joined the expedition.`);
    await refreshHostScene();
    return { ok: true };
  }

  async function performAction(playerId, actionId) {
    const activeHero = getActiveHero();

    if (!activeHero || activeHero.claimedByPlayerId !== playerId) {
      return { ok: false, error: "Only the player controlling the active hero can choose the next action." };
    }

    const allowedActions = createAllowedActions();
    const selectedAction = allowedActions.find((action) => action.id === actionId);

    if (!selectedAction) {
      return { ok: false, error: "That action is no longer available." };
    }

    resolveSelectedAction(activeHero, selectedAction);
    advanceTurn();
    await refreshHostScene();
    return { ok: true };
  }

  function rollUtilityDie(playerId, sides) {
    if (!diceTypes.includes(sides)) {
      return { ok: false, error: "Unsupported die type." };
    }

    const player = gameState.players[playerId];
    const hero = gameState.heroes.find((candidateHero) => candidateHero.id === player?.heroId);
    const diceResult = rollDice({ diceCount: 1, sides });

    gameState.diceLog.unshift({
      id: createEventId(),
      actorName: hero?.name || player?.label || "Observer",
      expression: `1d${sides}`,
      rolls: diceResult.rolls,
      total: diceResult.total,
      createdAt: new Date().toISOString()
    });
    gameState.diceLog = gameState.diceLog.slice(0, 12);

    addEvent("dice", `${hero?.name || player?.label || "Observer"} rolled 1d${sides} for ${diceResult.total}.`);
    return { ok: true };
  }

  async function refreshHostScene() {
    const allowedActions = createAllowedActions();
    const hostContext = createAiHostContext(gameState, allowedActions);

    gameState.hostScene = {
      ...gameState.hostScene,
      source: aiHostProvider.displayName,
      narration: "The AI host is reading the table state...",
      hostNotes: "Waiting for host narration.",
      optionTextById: {},
      thinking: true
    };

    const generatedHostScene = await aiHostProvider.createHostScene({
      systemInstructions: aiDungeonMasterInstructions,
      hostContext,
      allowedActions
    });

    gameState.hostScene = {
      ...generatedHostScene,
      thinking: false,
      refreshedAt: new Date().toISOString()
    };
  }

  function getPublicState(playerId) {
    const allowedActions = createAllowedActions();
    const player = gameState.players[playerId] || null;

    return {
      type: "state",
      you: player
        ? {
            playerId: player.id,
            label: player.label,
            heroId: player.heroId
          }
        : null,
      campaign: gameState.campaign,
      room: {
        id: gameState.roomId,
        connectedPlayerCount: Object.values(gameState.players).filter((player) => player.connected).length
      },
      players: Object.values(gameState.players),
      heroes: gameState.heroes,
      partyPosition: gameState.partyPosition,
      currentTile: getCurrentTile(),
      mapTiles: Object.values(gameState.mapTiles).filter((tile) => tile.discovered),
      activeHeroId: gameState.activeHeroId,
      roundNumber: gameState.roundNumber,
      partyResources: gameState.partyResources,
      objectives: gameState.objectives,
      hostScene: gameState.hostScene,
      allowedActions: allowedActions.map((action) => applyHostOptionText(action, gameState.hostScene.optionTextById)),
      eventLog: gameState.eventLog,
      diceLog: gameState.diceLog,
      rules: {
        diceTypes,
        noFreeTextActions: true,
        serverAuthoritativeDice: true,
        reference: rulesReference
      }
    };
  }

  function createInitialGameState(initialRoomId) {
    const seed = `asterfall-${Date.now()}`;
    const mapTiles = createInitialMapTiles(seed);

    return {
      roomId: initialRoomId,
      seed,
      campaign,
      partyResources: {
        supplies: 4,
        starMetal: 0,
        danger: 0,
        loreClues: 0
      },
      objectives: createInitialObjectives(mapTiles),
      players: {},
      heroes: heroTemplates.map((heroTemplate) => ({
        ...structuredClone(heroTemplate),
        currentHitPoints: heroTemplate.maximumHitPoints,
        conditions: [],
        heroicActionState: {
          availableOnRound: 1
        },
        claimedByPlayerId: null
      })),
      partyPosition: { x: 0, y: 0 },
      activeHeroId: null,
      roundNumber: 1,
      mapTiles,
      hostScene: {
        source: "Waiting",
        narration: "Choose a precreated hero to begin the expedition.",
        hostNotes: "No player has claimed the active seat yet.",
        optionTextById: {},
        thinking: false,
        refreshedAt: new Date().toISOString()
      },
      eventLog: [
        {
          id: createEventId(),
          type: "lore",
          summary: "The Lantern Cartographers opened a fresh charter for the Shattered Asterism expedition.",
          createdAt: new Date().toISOString()
        }
      ],
      diceLog: []
    };
  }

  function createAllowedActions() {
    const activeHero = getActiveHero();

    if (!activeHero) {
      return [];
    }

    const currentTile = getCurrentTile();
    const actions = [];

    for (const direction of movementDirections) {
      const destinationX = gameState.partyPosition.x + direction.dx;
      const destinationY = gameState.partyPosition.y + direction.dy;
      const destinationTile = ensureMapTileExists(gameState, destinationX, destinationY);
      actions.push({
        id: `move:${direction.id}`,
        type: "move",
        label: `Move ${direction.label}`,
        description: `Travel to ${destinationTile.name}. Movement reveals nearby map tiles but can expose new threats.`,
        target: {
          x: destinationX,
          y: destinationY,
          tileName: destinationTile.name
        }
      });
    }

    actions.push({
      id: "check:scout-area",
      type: "check",
      label: "Scout the area",
      description: "Read tracks, wind, and road signs to reveal more nearby tiles.",
      roll: {
        ability: "instinct",
        proficiency: "perception",
        difficultyClass: Math.max(10, currentTile.difficultyClass - 1)
      },
      effect: "reveal"
    });

    if (currentTile.feature && !currentTile.explored) {
      actions.push({
        id: "check:investigate-feature",
        type: "check",
        label: `Study the ${currentTile.feature.name}`,
        description: "Investigate the landmark for lore, items, or hidden danger.",
        roll: {
          ability: "wits",
          proficiency: "investigation",
          difficultyClass: currentTile.difficultyClass
        },
        effect: "investigate"
      });
    }

    if (currentTile.hazard && !currentTile.hazard.resolved) {
      actions.push({
        id: "check:disarm-hazard",
        type: "check",
        label: `Handle the ${currentTile.hazard.name}`,
        description: "Resolve the tile hazard before it turns travel or combat against the party.",
        roll: {
          ability: currentTile.hazard.ability,
          proficiency: currentTile.hazard.proficiency,
          difficultyClass: currentTile.difficultyClass
        },
        effect: "disarm-hazard"
      });
    }

    if (currentTile.npc) {
      actions.push({
        id: "check:parley",
        type: "check",
        label: `Parley with ${currentTile.npc.name}`,
        description: "Try to gain a clue, favor, or safe passage through conversation.",
        roll: {
          ability: "presence",
          proficiency: "persuasion",
          difficultyClass: Math.max(10, currentTile.difficultyClass - 2)
        },
        effect: "parley"
      });
    }

    if (currentTile.item) {
      actions.push({
        id: "claim:visible-cache",
        type: "claim",
        label: `Claim ${currentTile.item.name}`,
        description: `Add the visible cache to the party inventory and update shared resources.`,
        target: {
          itemName: currentTile.item.name
        }
      });
    }

    if (isHeroicActionAvailable(activeHero)) {
      actions.push(createHeroicAction(activeHero, currentTile));
    }

    if (currentTile.threat && currentTile.threat.hitPoints > 0) {
      actions.push({
        id: "combat:attack-threat",
        type: "combat",
        label: `Attack ${currentTile.threat.name}`,
        description: `Make an attack roll with ${activeHero.weapon.name}. A miss lets the threat counterattack.`,
        target: {
          threatId: currentTile.threat.id,
          threatName: currentTile.threat.name
        }
      });

      actions.push({
        id: "check:avoid-threat",
        type: "check",
        label: `Slip past ${currentTile.threat.name}`,
        description: "Avoid the threat without defeating it. Failure costs hit points or position.",
        roll: {
          ability: "agility",
          proficiency: "stealth",
          difficultyClass: currentTile.difficultyClass
        },
        effect: "avoid-threat"
      });
    }

    if (activeHero.currentHitPoints < activeHero.maximumHitPoints && gameState.partyResources.supplies > 0) {
      actions.push({
        id: "rest:spend-supplies",
        type: "rest",
        label: "Spend supplies",
        description: "Use one shared supply to patch wounds. The active hero recovers 1d8 hit points.",
        target: {
          heroId: activeHero.id
        }
      });
    }

    return actions.slice(0, 10);
  }

  function resolveSelectedAction(activeHero, selectedAction) {
    if (selectedAction.type === "move") {
      resolveMoveAction(activeHero, selectedAction);
      return;
    }

    if (selectedAction.type === "check") {
      resolveCheckAction(activeHero, selectedAction);
      return;
    }

    if (selectedAction.type === "combat") {
      resolveCombatAction(activeHero);
      return;
    }

    if (selectedAction.type === "claim") {
      resolveClaimAction(activeHero);
      return;
    }

    if (selectedAction.type === "heroic") {
      resolveHeroicAction(activeHero, selectedAction);
      return;
    }

    if (selectedAction.type === "rest") {
      resolveRestAction(activeHero);
    }
  }

  function resolveMoveAction(activeHero, selectedAction) {
    gameState.partyPosition = {
      x: selectedAction.target.x,
      y: selectedAction.target.y
    };
    const destinationTile = ensureMapTileExists(gameState, selectedAction.target.x, selectedAction.target.y);
    destinationTile.discovered = true;
    revealTilesAround(gameState, selectedAction.target.x, selectedAction.target.y, 1);
    synchronizeMappingObjective();

    if (destinationTile.threat && destinationTile.threat.hitPoints > 0) {
      adjustPartyResource("danger", 1);
    }

    addEvent("move", `${activeHero.name} led the party to ${destinationTile.name}.`);
  }

  function resolveCheckAction(activeHero, selectedAction) {
    const checkResult = resolveD20Check({
      hero: activeHero,
      ability: selectedAction.roll.ability,
      proficiency: selectedAction.roll.proficiency,
      difficultyClass: selectedAction.roll.difficultyClass
    });

    recordDiceResult(activeHero.name, `1d20 + modifiers vs DC ${selectedAction.roll.difficultyClass}`, checkResult.d20Rolls, checkResult.total);

    if (selectedAction.effect === "reveal") {
      resolveRevealEffect(activeHero, checkResult);
      return;
    }

    if (selectedAction.effect === "investigate") {
      resolveInvestigateEffect(activeHero, checkResult);
      return;
    }

    if (selectedAction.effect === "parley") {
      resolveParleyEffect(activeHero, checkResult);
      return;
    }

    if (selectedAction.effect === "avoid-threat") {
      resolveAvoidThreatEffect(activeHero, checkResult);
      return;
    }

    if (selectedAction.effect === "disarm-hazard") {
      resolveDisarmHazardEffect(activeHero, checkResult);
    }
  }

  function resolveRevealEffect(activeHero, checkResult) {
    if (checkResult.success) {
      revealTilesAround(gameState, gameState.partyPosition.x, gameState.partyPosition.y, checkResult.criticalSuccess ? 2 : 1);
      synchronizeMappingObjective();
      addEvent("check", `${activeHero.name} scouted successfully with a total of ${checkResult.total}; more of the map is now visible.`);
    } else {
      applyDamageToHero(activeHero, rollDice({ diceCount: 1, sides: 4 }).total, "scouting hazard");
      addEvent("check", `${activeHero.name} failed the scouting check with a total of ${checkResult.total} and triggered a minor hazard.`);
    }
  }

  function resolveInvestigateEffect(activeHero, checkResult) {
    const currentTile = getCurrentTile();

    if (checkResult.success) {
      currentTile.explored = true;
      const foundItem = currentTile.item || {
        name: "mapped shard clue",
        effect: "Adds a useful clue to the expedition log."
      };
      activeHero.inventory.push(foundItem.name);
      currentTile.item = null;
      adjustPartyResource("loreClues", 1);
      updateObjectiveProgress("secure-relics", 1);
      addEvent("discovery", `${activeHero.name} understood the ${currentTile.feature.name} and gained ${foundItem.name}.`);
    } else {
      applyDamageToHero(activeHero, rollDice({ diceCount: 1, sides: 6 }).total, "unstable landmark");
      addEvent("check", `${activeHero.name} misread the landmark with a total of ${checkResult.total}; the site lashed out.`);
    }
  }

  function resolveParleyEffect(activeHero, checkResult) {
    const currentTile = getCurrentTile();

    if (checkResult.success) {
      activeHero.inventory.push(`favor from ${currentTile.npc.name}`);
      adjustPartyResource("supplies", 1);
      addEvent("social", `${activeHero.name} won ${currentTile.npc.name}'s help with a total of ${checkResult.total}.`);
    } else {
      addEvent("social", `${currentTile.npc.name} withheld help after ${activeHero.name}'s total of ${checkResult.total}.`);
    }
  }

  function resolveAvoidThreatEffect(activeHero, checkResult) {
    const currentTile = getCurrentTile();

    if (checkResult.success) {
      currentTile.threat = null;
      adjustPartyResource("danger", -1);
      addEvent("check", `${activeHero.name} slipped past the danger with a total of ${checkResult.total}.`);
    } else {
      applyThreatCounterattack(activeHero, currentTile.threat);
      addEvent("check", `${activeHero.name} failed to slip past ${currentTile.threat.name}; it struck back.`);
    }
  }

  function resolveDisarmHazardEffect(activeHero, checkResult) {
    const currentTile = getCurrentTile();

    if (!currentTile.hazard || currentTile.hazard.resolved) {
      addEvent("check", `${activeHero.name} found no active hazard to handle.`);
      return;
    }

    if (checkResult.success) {
      currentTile.hazard.resolved = true;
      adjustPartyResource("danger", -1);
      updateObjectiveProgress("secure-relics", 1);
      addEvent("check", `${activeHero.name} resolved the ${currentTile.hazard.name} with a total of ${checkResult.total}.`);
    } else {
      const hazardDamageRoll = rollDice({
        diceCount: currentTile.hazard.damageDice.count,
        sides: currentTile.hazard.damageDice.sides
      });
      applyDamageToHero(activeHero, hazardDamageRoll.total, currentTile.hazard.name);
      adjustPartyResource("danger", 1);
      addEvent("check", `${activeHero.name} failed to handle the ${currentTile.hazard.name}; the hazard remains active.`);
    }
  }

  function resolveCombatAction(activeHero) {
    const currentTile = getCurrentTile();
    const threat = currentTile.threat;

    if (!threat || threat.hitPoints <= 0) {
      addEvent("combat", `${activeHero.name} found no standing enemy to attack.`);
      return;
    }

    const attackResult = resolveAttackRoll({
      attacker: activeHero,
      target: threat,
      weapon: activeHero.weapon
    });

    recordDiceResult(activeHero.name, `attack with ${activeHero.weapon.name}`, [attackResult.naturalRoll], attackResult.attackTotal);

    if (attackResult.hit) {
      threat.hitPoints = Math.max(0, threat.hitPoints - attackResult.damageRoll.total);
      recordDiceResult(activeHero.name, `damage with ${activeHero.weapon.name}`, attackResult.damageRoll.rolls, attackResult.damageRoll.total);

      if (threat.hitPoints === 0) {
        currentTile.threat = null;
        adjustPartyResource("danger", -1);
        updateObjectiveProgress("secure-relics", 1);
        addEvent("combat", `${activeHero.name} defeated ${threat.name} with ${attackResult.damageRoll.total} damage.`);
      } else {
        addEvent("combat", `${activeHero.name} hit ${threat.name} for ${attackResult.damageRoll.total} damage; it has ${threat.hitPoints} hit points left.`);
        applyThreatCounterattack(activeHero, threat);
      }
    } else {
      addEvent("combat", `${activeHero.name} missed ${threat.name} with an attack total of ${attackResult.attackTotal}.`);
      applyThreatCounterattack(activeHero, threat);
    }
  }

  function resolveClaimAction(activeHero) {
    const currentTile = getCurrentTile();
    const currentItem = currentTile.item;

    if (!currentItem) {
      addEvent("claim", `${activeHero.name} searched for a cache, but nothing useful remained.`);
      return;
    }

    activeHero.inventory.push(currentItem.name);

    if (currentItem.resource) {
      adjustPartyResource(currentItem.resource, currentItem.resourceAmount || 1);
    }

    if (currentItem.resource === "starMetal") {
      updateObjectiveProgress("secure-relics", currentItem.resourceAmount || 1);
    }

    currentTile.item = null;
    addEvent("claim", `${activeHero.name} claimed ${currentItem.name}.`);
  }

  function resolveHeroicAction(activeHero, selectedAction) {
    if (!isHeroicActionAvailable(activeHero)) {
      addEvent("heroic", `${activeHero.name}'s ${activeHero.heroicAction.name} is not ready yet.`);
      return;
    }

    const checkResult = resolveD20Check({
      hero: activeHero,
      ability: selectedAction.roll.ability,
      proficiency: selectedAction.roll.proficiency,
      difficultyClass: selectedAction.roll.difficultyClass
    });

    activeHero.heroicActionState.availableOnRound = gameState.roundNumber + activeHero.heroicAction.cooldownRounds;
    recordDiceResult(activeHero.name, `${activeHero.heroicAction.name} vs DC ${selectedAction.roll.difficultyClass}`, checkResult.d20Rolls, checkResult.total);

    if (checkResult.success) {
      applyHeroicSuccessEffect(activeHero);
    } else {
      applyHeroicFailureEffect(activeHero);
    }
  }

  function resolveRestAction(activeHero) {
    if (gameState.partyResources.supplies <= 0) {
      addEvent("rest", `${activeHero.name} reached for supplies, but the party has none left.`);
      return;
    }

    adjustPartyResource("supplies", -1);
    const healingRoll = rollDice({ diceCount: 1, sides: 8 });
    const previousHitPoints = activeHero.currentHitPoints;
    activeHero.currentHitPoints = Math.min(activeHero.maximumHitPoints, activeHero.currentHitPoints + healingRoll.total);

    if (activeHero.currentHitPoints > 0) {
      activeHero.conditions = activeHero.conditions.filter((condition) => condition !== "down");
    }

    recordDiceResult(activeHero.name, "field kit healing", healingRoll.rolls, healingRoll.total);
    addEvent("rest", `${activeHero.name} recovered ${activeHero.currentHitPoints - previousHitPoints} hit points by spending one supply.`);
  }

  function applyThreatCounterattack(activeHero, threat) {
    if (!threat || threat.hitPoints <= 0) {
      return;
    }

    const damageRoll = rollDice({
      diceCount: threat.damageDice.count,
      sides: threat.damageDice.sides,
      bonus: threat.damageBonus
    });
    applyDamageToHero(activeHero, damageRoll.total, threat.attackName);
    recordDiceResult(threat.name, threat.attackName, damageRoll.rolls, damageRoll.total);
  }

  function applyDamageToHero(hero, damageAmount, damageSource) {
    const preventedDamageAmount = hero.conditions.includes("warded") ? Math.min(2, damageAmount) : 0;
    const finalDamageAmount = Math.max(0, damageAmount - preventedDamageAmount);

    if (preventedDamageAmount > 0) {
      hero.conditions = hero.conditions.filter((condition) => condition !== "warded");
      addEvent("ward", `${hero.name}'s ward absorbed ${preventedDamageAmount} damage.`);
    }

    hero.currentHitPoints = Math.max(0, hero.currentHitPoints - finalDamageAmount);

    if (hero.currentHitPoints === 0 && !hero.conditions.includes("down")) {
      hero.conditions.push("down");
    }

    addEvent("damage", `${hero.name} took ${finalDamageAmount} damage from ${damageSource}.`);
  }

  function advanceTurn() {
    const claimedHeroes = gameState.heroes.filter((hero) => hero.claimedByPlayerId && hero.currentHitPoints > 0);

    if (claimedHeroes.length === 0) {
      gameState.activeHeroId = null;
      return;
    }

    const currentHeroIndex = claimedHeroes.findIndex((hero) => hero.id === gameState.activeHeroId);
    const nextHeroIndex = currentHeroIndex === -1 ? 0 : (currentHeroIndex + 1) % claimedHeroes.length;

    if (nextHeroIndex === 0 && currentHeroIndex !== -1) {
      gameState.roundNumber += 1;
    }

    gameState.activeHeroId = claimedHeroes[nextHeroIndex].id;
  }

  function getActiveHero() {
    return gameState.heroes.find((hero) => hero.id === gameState.activeHeroId) || null;
  }

  function getCurrentTile() {
    return gameState.mapTiles[getMapTileKey(gameState.partyPosition.x, gameState.partyPosition.y)];
  }

  function addEvent(type, summary) {
    gameState.eventLog.unshift({
      id: createEventId(),
      type,
      summary,
      createdAt: new Date().toISOString()
    });
    gameState.eventLog = gameState.eventLog.slice(0, 24);
  }

  function adjustPartyResource(resourceName, amount) {
    const currentResourceValue = gameState.partyResources[resourceName] || 0;
    gameState.partyResources[resourceName] = Math.max(0, currentResourceValue + amount);

    if (resourceName === "starMetal") {
      synchronizeRelicObjective();
    }
  }

  function updateObjectiveProgress(objectiveId, progressAmount) {
    const objective = gameState.objectives.find((candidateObjective) => candidateObjective.id === objectiveId);

    if (!objective || objective.completed) {
      return;
    }

    objective.progress = Math.min(objective.target, objective.progress + progressAmount);
    objective.completed = objective.progress >= objective.target;

    if (objective.completed) {
      addEvent("objective", `Objective complete: ${objective.title}.`);
    }
  }

  function synchronizeMappingObjective() {
    const mappingObjective = gameState.objectives.find((objective) => objective.id === "map-shardfall");

    if (!mappingObjective || mappingObjective.completed) {
      return;
    }

    mappingObjective.progress = Math.min(mappingObjective.target, countDiscoveredTiles(gameState.mapTiles));
    mappingObjective.completed = mappingObjective.progress >= mappingObjective.target;

    if (mappingObjective.completed) {
      addEvent("objective", `Objective complete: ${mappingObjective.title}.`);
    }
  }

  function synchronizeRelicObjective() {
    const relicObjective = gameState.objectives.find((objective) => objective.id === "secure-relics");

    if (!relicObjective || relicObjective.completed) {
      return;
    }

    relicObjective.progress = Math.min(relicObjective.target, Math.max(relicObjective.progress, gameState.partyResources.starMetal));
    relicObjective.completed = relicObjective.progress >= relicObjective.target;

    if (relicObjective.completed) {
      addEvent("objective", `Objective complete: ${relicObjective.title}.`);
    }
  }

  function recordDiceResult(actorName, expression, rolls, total) {
    gameState.diceLog.unshift({
      id: createEventId(),
      actorName,
      expression,
      rolls,
      total,
      createdAt: new Date().toISOString()
    });
    gameState.diceLog = gameState.diceLog.slice(0, 12);
  }

  function isHeroicActionAvailable(hero) {
    return Boolean(hero.heroicAction) && hero.currentHitPoints > 0 && hero.heroicActionState.availableOnRound <= gameState.roundNumber;
  }

  function createHeroicAction(hero, currentTile) {
    return {
      id: `heroic:${hero.heroicAction.id}`,
      type: "heroic",
      label: hero.heroicAction.name,
      description: `${hero.heroicAction.description} Cooldown: ${hero.heroicAction.cooldownRounds} rounds.`,
      roll: {
        ability: hero.heroicAction.ability,
        proficiency: hero.heroicAction.proficiency,
        difficultyClass: Math.max(10, currentTile.difficultyClass)
      },
      effect: hero.heroicAction.effect,
      target: {
        heroId: hero.id
      }
    };
  }

  function applyHeroicSuccessEffect(activeHero) {
    const heroicEffect = activeHero.heroicAction.effect;

    if (heroicEffect === "ward") {
      for (const hero of gameState.heroes.filter((candidateHero) => candidateHero.claimedByPlayerId && candidateHero.currentHitPoints > 0)) {
        if (!hero.conditions.includes("warded")) {
          hero.conditions.push("warded");
        }
      }

      adjustPartyResource("danger", -1);
      addEvent("heroic", `${activeHero.name} raised a ward over the party.`);
      return;
    }

    if (heroicEffect === "pattern") {
      revealTilesAround(gameState, gameState.partyPosition.x, gameState.partyPosition.y, 2);
      synchronizeMappingObjective();
      adjustPartyResource("loreClues", 1);
      addEvent("heroic", `${activeHero.name} read the shard pattern and expanded the map.`);
      return;
    }

    if (heroicEffect === "trail") {
      const currentTile = getCurrentTile();

      if (currentTile.hazard && !currentTile.hazard.resolved) {
        currentTile.hazard.resolved = true;
        updateObjectiveProgress("secure-relics", 1);
      }

      adjustPartyResource("danger", -1);
      revealTilesAround(gameState, gameState.partyPosition.x, gameState.partyPosition.y, 1);
      synchronizeMappingObjective();
      addEvent("heroic", `${activeHero.name} found a silent trail through the pressure.`);
      return;
    }

    if (heroicEffect === "bargain") {
      const currentTile = getCurrentTile();
      adjustPartyResource("supplies", currentTile.npc ? 2 : 1);

      if (currentTile.npc) {
        activeHero.inventory.push(`signed favor from ${currentTile.npc.name}`);
      }

      addEvent("heroic", `${activeHero.name} converted leverage into useful aid.`);
      return;
    }

    if (heroicEffect === "cinder") {
      applyCinderPulseSuccess(activeHero);
      return;
    }

    addEvent("heroic", `${activeHero.name}'s ${activeHero.heroicAction.name} succeeded.`);
  }

  function applyHeroicFailureEffect(activeHero) {
    const backlashRoll = rollDice({ diceCount: 1, sides: 4 });
    applyDamageToHero(activeHero, backlashRoll.total, `${activeHero.heroicAction.name} backlash`);
    adjustPartyResource("danger", 1);
    recordDiceResult(activeHero.name, `${activeHero.heroicAction.name} backlash`, backlashRoll.rolls, backlashRoll.total);
    addEvent("heroic", `${activeHero.name}'s ${activeHero.heroicAction.name} faltered and raised the pressure.`);
  }

  function applyCinderPulseSuccess(activeHero) {
    const currentTile = getCurrentTile();

    if (currentTile.threat && currentTile.threat.hitPoints > 0) {
      const cinderDamageRoll = rollDice({
        diceCount: 1,
        sides: 10,
        bonus: Math.max(0, activeHero.proficiencyBonus)
      });
      currentTile.threat.hitPoints = Math.max(0, currentTile.threat.hitPoints - cinderDamageRoll.total);
      recordDiceResult(activeHero.name, "Cinder Pulse damage", cinderDamageRoll.rolls, cinderDamageRoll.total);

      if (currentTile.threat.hitPoints === 0) {
        addEvent("heroic", `${activeHero.name} burned away ${currentTile.threat.name}.`);
        currentTile.threat = null;
        adjustPartyResource("danger", -1);
        updateObjectiveProgress("secure-relics", 1);
      } else {
        addEvent("heroic", `${activeHero.name} scorched ${currentTile.threat.name} for ${cinderDamageRoll.total} damage.`);
      }

      return;
    }

    if (currentTile.hazard && !currentTile.hazard.resolved) {
      currentTile.hazard.resolved = true;
      adjustPartyResource("danger", -1);
      updateObjectiveProgress("secure-relics", 1);
      addEvent("heroic", `${activeHero.name} burned the ${currentTile.hazard.name} out of the path.`);
      return;
    }

    adjustPartyResource("loreClues", 1);
    addEvent("heroic", `${activeHero.name} shaped cinders into a useful omen.`);
  }
}

function createInitialObjectives(mapTiles) {
  return [
    {
      id: "map-shardfall",
      title: "Map the first shardfall",
      description: "Reveal enough surrounding terrain for the Lantern Cartographers to draw a reliable route.",
      progress: countDiscoveredTiles(mapTiles),
      target: 18,
      completed: false
    },
    {
      id: "secure-relics",
      title: "Secure unstable sites",
      description: "Resolve hazards, defeat or bypass threats, and recover star-metal before the Ashen Choir does.",
      progress: 0,
      target: 5,
      completed: false
    }
  ];
}

function countDiscoveredTiles(mapTiles) {
  return Object.values(mapTiles).filter((tile) => tile.discovered).length;
}

function applyHostOptionText(action, optionTextById) {
  const hostOptionText = optionTextById?.[action.id];

  if (!hostOptionText) {
    return action;
  }

  return {
    ...action,
    label: hostOptionText.label || action.label,
    description: hostOptionText.description || action.description
  };
}

function createEventId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
