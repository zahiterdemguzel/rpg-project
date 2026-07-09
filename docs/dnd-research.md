# D&D Research Notes For This Prototype

This project implements an original d20 tabletop fantasy game inspired by how Dungeons & Dragons sessions are structured. It does not copy proprietary D&D worlds, named characters, monsters, adventures, or sourcebook prose. Where mechanics resemble open d20 fantasy conventions, the project uses short original explanations and a custom alternate universe.

## Sources Consulted

- Wizards/D&D Beyond SRD page: https://www.dndbeyond.com/srd
- Wizards SRD 5.1 PDF: https://media.wizards.com/2016/downloads/DND/SRD-OGL_V5.1.pdf
- Roll20 2024 Free Basic Rules summary for D20 Tests: https://roll20.net/compendium/dnd5e/Rules%3AD20%20Tests
- Z.ai API introduction: https://docs.z.ai/api-reference/introduction
- Z.ai quick start and OpenAI-compatible examples: https://docs.z.ai/guides/overview/quick-start
- Dungeons and Dragons as a Dialog Challenge for Artificial Intelligence: https://arxiv.org/abs/2210.07109
- FIREBALL actual-play state dataset paper: https://arxiv.org/abs/2305.01528

## How Tabletop D20 Fantasy Games Work

A session is usually run by a host, often called a game master. The host describes the world, presents immediate situations, controls non-player characters and creatures, asks for dice rolls when outcomes are uncertain, and updates the world based on player choices. Players control individual characters with ability scores, hit points, armor, equipment, class-like roles, proficiencies, and narrative goals.

The common loop is:

1. The host frames a scene.
2. Players decide what their characters try to do.
3. The host decides whether success is automatic, impossible, or uncertain.
4. Uncertain outcomes use dice plus character modifiers against a target number.
5. The host narrates consequences and changes the map, enemies, resources, or lore.

This prototype keeps that loop but removes free text actions for now. Players can only click server-created actions or roll server-approved dice. The AI host may narrate and phrase choices, but the server remains authoritative over valid actions, dice, stats, map position, damage, rewards, and revealed information.

## How Hosts Set Games Up

A host normally prepares:

- A premise: why the party is together and what pressure is moving the story.
- A map or region: towns, roads, ruins, hazards, landmarks, and hidden areas.
- Character options: roles, abilities, equipment, and party relationships.
- Encounters: conflicts, negotiations, puzzles, traps, hazards, discoveries, and rewards.
- Lore: factions, history, mysteries, conflicts, and recurring symbols.
- Rules references: when to call for checks, how combat works, what dice apply.

For this app, the AI host receives a compact state package: party position, active hero, visible map, character sheets, recent events, threats, lore beats, and whitelisted action options. It must return narration plus rewritten labels/descriptions only for those options.

## Maps And Map Generation

Tabletop maps can be hand drawn, printed, built in virtual tabletops, or generated from reusable tiles. D&D-like tactical maps often use a square or hex grid, tokens for characters and enemies, terrain, objects, doors, traps, line of sight, and fog of war.

This prototype uses a coordinate grid with procedural generation. Each coordinate is generated from a campaign seed plus the tile coordinate. The server creates terrain, landmarks, threats, NPC hooks, hazards, and rewards as players explore. That gives the game an expandable alternate universe without requiring handcrafted maps for every possible direction.

## Character Properties

Characters need enough structure for the host and rules engine to resolve actions consistently:

- Identity: name, archetype, background, bond, and portrait token.
- Core abilities: Might, Agility, Vitality, Wits, Instinct, Presence.
- Derived properties: hit points, armor class, speed, level, proficiency bonus.
- Proficiencies: areas where the character adds training to checks.
- Equipment: weapons, tools, relics, supplies, consumables.
- State: current hit points, conditions, discoveries, and inventory.

This project ships with precreated heroes so players do not type custom characters yet.

## Dice Types And Use

The familiar fantasy dice set includes d4, d6, d8, d10, d12, d20, and d100.

- d20: main die for uncertain actions, attacks, and saves.
- d4, d6, d8, d10, d12: damage, healing, timers, and random effects.
- d100: rare tables, broad discoveries, treasure categories, or strange events.

The prototype resolves checks as d20 + ability modifier + proficiency bonus when relevant. If the total meets or beats the difficulty class, the action succeeds. Attack actions compare d20 totals to armor class and then roll damage dice. All meaningful dice rolls happen on the server.

## Rules Chosen For The Prototype

The current implementation is intentionally smaller than full D&D:

- Four to six players can claim prebuilt heroes.
- One active hero chooses from generated options each turn.
- Movement reveals adjacent procedural tiles.
- Checks use d20 against easy, medium, hard, and severe target numbers.
- Combat uses attack rolls against armor class, damage dice, hit points, and counterattacks.
- The host never accepts player-written action text.
- Each hero has a class-like heroic action with a d20 check, cooldown, and server-owned effect.
- The AI can provide presentation and option flavor, but cannot invent mechanics outside the server whitelist.
- Shared supplies, star-metal, danger, and objective progress give the AI host structured campaign state beyond chat history.
- Map tiles can contain landmarks, hazards, NPCs, threats, and caches, each surfaced as visible tabletop markers.
- The in-game Rules Codex explains the dice set, checks, combat, host contract, and turn loop from the same server-owned rules reference the client displays.

## Current Game Architecture

The app uses the server as the game table. The browser only displays state and sends button IDs. The server owns:

- Hero claims and active-turn order.
- Room-based multiplayer sessions. A room URL creates an isolated party, map seed, event log, and AI-host scene.
- Procedural map generation and fog-of-war discovery.
- Valid action lists for the active hero.
- Dice rolls and roll totals.
- Hit points, conditions, shared resources, inventory, objectives, threats, hazards, NPCs, and caches.
- The compact state packet sent to the AI host.

This keeps the "infinite possibilities" goal bounded by safe, server-created verbs. New map tiles can keep appearing in any direction, but players still choose from valid options instead of typing arbitrary actions.

## Multiplayer Setup In This App

The app uses URL room codes for table setup. Opening the same room link joins the same party, while creating a new room starts an isolated campaign state with its own map, heroes, resources, objectives, dice log, and AI host narration. The room controls do not add gameplay text input; gameplay remains limited to hero claims, dice buttons, and server-created action choices.

## AI Host Design Lessons

AI dungeon-master research highlights two recurring needs: the model needs structured state, and it must track consequences over time. This project therefore sends state summaries and permitted actions to the model instead of asking it to improvise from chat history alone.

The host prompt is strict for multiplayer safety:

- Return JSON only.
- Use only allowed action IDs.
- Do not request free text from players.
- Do not decide dice results.
- Do not change character stats directly.
- Keep lore original to the game's alternate universe.
- Provide a mix of exploration, social, risk, and resource actions when possible.

See `server/game/aiDungeonMasterInstructions.js` for the runtime host contract.
