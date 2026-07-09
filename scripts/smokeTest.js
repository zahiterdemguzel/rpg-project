import assert from "node:assert/strict";
import { createProceduralHostProvider } from "../server/ai/proceduralHostProvider.js";
import { createGameEngine } from "../server/game/gameEngine.js";

const gameEngine = createGameEngine(createProceduralHostProvider(), { roomId: "alpha-room" });

gameEngine.addPlayer("player-a");
gameEngine.addPlayer("player-b");

await gameEngine.claimHero("player-a", "mara-vey");
await gameEngine.claimHero("player-b", "orin-quill");

let playerAState = gameEngine.getPublicState("player-a");
let playerBState = gameEngine.getPublicState("player-b");

assert.equal(playerAState.you.heroId, "mara-vey");
assert.equal(playerBState.you.heroId, "orin-quill");
assert.equal(playerAState.room.id, "alpha-room");
assert.equal(playerAState.activeHeroId, "mara-vey");
assert.ok(playerAState.allowedActions.length > 0);
assert.ok(playerBState.allowedActions.every((action) => typeof action.id === "string"));
assert.equal(playerAState.rules.noFreeTextActions, true);
assert.equal(playerAState.rules.serverAuthoritativeDice, true);
assert.ok(playerAState.rules.reference.dice.some((diceRule) => diceRule.die === "d20"));
assert.equal(playerAState.currentTile.name.length > 0, true);
assert.equal(playerAState.partyResources.supplies, 4);
assert.ok(playerAState.objectives.some((objective) => objective.id === "map-shardfall"));
assert.ok(playerAState.allowedActions.some((action) => action.type === "heroic"));
assert.ok(Object.keys(playerAState.hostScene.optionTextById).every((actionId) => playerAState.allowedActions.some((action) => action.id === actionId)));

const invalidActionResult = await gameEngine.performAction("player-a", "freeform:invent-a-dragon");
playerAState = gameEngine.getPublicState("player-a");

assert.equal(invalidActionResult.ok, false);
assert.equal(playerAState.activeHeroId, "mara-vey");

const claimCacheAction = playerAState.allowedActions.find((action) => action.id === "claim:visible-cache");
assert.ok(claimCacheAction);

await gameEngine.performAction("player-a", claimCacheAction.id);

playerAState = gameEngine.getPublicState("player-a");
playerBState = gameEngine.getPublicState("player-b");

assert.equal(playerAState.activeHeroId, "orin-quill");
assert.equal(playerBState.activeHeroId, "orin-quill");
assert.equal(playerAState.partyResources.supplies, 5);

await gameEngine.performAction("player-b", playerBState.allowedActions[0].id);

playerAState = gameEngine.getPublicState("player-a");
playerBState = gameEngine.getPublicState("player-b");

assert.equal(playerAState.activeHeroId, "mara-vey");
assert.ok(playerAState.eventLog.some((eventEntry) => eventEntry.type === "move"));

const diceRollResult = gameEngine.rollUtilityDie("player-b", 20);
playerBState = gameEngine.getPublicState("player-b");

assert.equal(diceRollResult.ok, true);
assert.equal(playerBState.diceLog[0].expression, "1d20");
assert.equal(playerBState.diceLog[0].rolls.length, 1);

const separateGameEngine = createGameEngine(createProceduralHostProvider(), { roomId: "beta-room" });
separateGameEngine.addPlayer("player-c");
const separateRoomState = separateGameEngine.getPublicState("player-c");

assert.equal(separateRoomState.room.id, "beta-room");
assert.equal(separateRoomState.heroes.every((hero) => !hero.claimedByPlayerId), true);
assert.equal(separateRoomState.eventLog.some((eventEntry) => eventEntry.summary.includes("Mara Vey")), false);

const heroicGameEngine = createGameEngine(createProceduralHostProvider(), { roomId: "heroic-room" });
heroicGameEngine.addPlayer("player-heroic");
await heroicGameEngine.claimHero("player-heroic", "mara-vey");
let heroicState = heroicGameEngine.getPublicState("player-heroic");
const heroicAction = heroicState.allowedActions.find((action) => action.type === "heroic");

assert.ok(heroicAction);

const originalRandom = Math.random;

try {
  Math.random = () => 0.99;
  const heroicActionResult = await heroicGameEngine.performAction("player-heroic", heroicAction.id);
  assert.equal(heroicActionResult.ok, true);
} finally {
  Math.random = originalRandom;
}

heroicState = heroicGameEngine.getPublicState("player-heroic");
const maraVey = heroicState.heroes.find((hero) => hero.id === "mara-vey");

assert.ok(heroicState.diceLog.some((diceEntry) => diceEntry.expression.includes("Raise Ward")));
assert.ok(maraVey.conditions.includes("warded"));
assert.equal(heroicState.allowedActions.some((action) => action.type === "heroic"), false);
assert.ok(maraVey.heroicActionState.availableOnRound > heroicState.roundNumber);

console.log("Smoke test passed: multiplayer claims, turn rotation, action whitelist, heroic actions, and server dice work.");
