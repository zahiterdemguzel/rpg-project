const connectionStatusElement = document.querySelector("#connectionStatus");
const heroGridElement = document.querySelector("#heroGrid");
const roundCounterElement = document.querySelector("#roundCounter");
const hostSourceElement = document.querySelector("#hostSource");
const hostNarrationElement = document.querySelector("#hostNarration");
const hostNotesElement = document.querySelector("#hostNotes");
const refreshHostButton = document.querySelector("#refreshHostButton");
const actionListElement = document.querySelector("#actionList");
const mapGridElement = document.querySelector("#mapGrid");
const positionPillElement = document.querySelector("#positionPill");
const tileDetailElement = document.querySelector("#tileDetail");
const resourceGridElement = document.querySelector("#resourceGrid");
const objectiveListElement = document.querySelector("#objectiveList");
const characterListElement = document.querySelector("#characterList");
const diceButtonsElement = document.querySelector("#diceButtons");
const diceLogElement = document.querySelector("#diceLog");
const rulesContentElement = document.querySelector("#rulesContent");
const rulesTabElements = Array.from(document.querySelectorAll(".rules-tab"));
const eventLogElement = document.querySelector("#eventLog");
const toastElement = document.querySelector("#toast");
const roomStatusElement = document.querySelector("#roomStatus");
const copyRoomLinkButton = document.querySelector("#copyRoomLinkButton");
const newRoomButton = document.querySelector("#newRoomButton");

let currentState = null;
let webSocket = null;
let selectedRulesSection = "dice";
let currentRoomId = readRoomIdFromUrl();

connectToGameServer();
renderDiceButtons([4, 6, 8, 10, 12, 20, 100]);

refreshHostButton.addEventListener("click", () => {
  sendClientMessage({ type: "refreshHost" });
});

copyRoomLinkButton.addEventListener("click", async () => {
  const roomLink = createRoomLink(currentState?.room?.id || currentRoomId);

  try {
    await navigator.clipboard.writeText(roomLink);
    showToast("Room link copied.");
  } catch {
    showToast(roomLink);
  }
});

newRoomButton.addEventListener("click", () => {
  const newRoomId = createRandomRoomId();
  window.location.href = createRoomLink(newRoomId);
});

for (const rulesTabElement of rulesTabElements) {
  rulesTabElement.addEventListener("click", () => {
    selectedRulesSection = rulesTabElement.dataset.rulesSection;
    updateRulesTabState();
    renderRulesReference(currentState?.rules?.reference);
  });
}

function connectToGameServer() {
  const socketProtocol = window.location.protocol === "https:" ? "wss" : "ws";
  webSocket = new WebSocket(`${socketProtocol}://${window.location.host}?room=${encodeURIComponent(currentRoomId)}`);
  setConnectionStatus("Connecting", "is-pending");

  webSocket.addEventListener("open", () => {
    setConnectionStatus("Connected", "is-connected");
  });

  webSocket.addEventListener("close", () => {
    setConnectionStatus("Disconnected", "is-disconnected");
    window.setTimeout(connectToGameServer, 1200);
  });

  webSocket.addEventListener("message", (event) => {
    const serverMessage = JSON.parse(event.data);

    if (serverMessage.type === "error") {
      showToast(serverMessage.message);
      return;
    }

    if (serverMessage.type === "state") {
      currentState = serverMessage;
      renderState(serverMessage);
    }
  });
}

function renderState(state) {
  currentRoomId = state.room?.id || currentRoomId;
  roundCounterElement.textContent = `Round ${state.roundNumber}`;
  roomStatusElement.textContent = `Room ${currentRoomId} - ${state.room?.connectedPlayerCount || 0} online`;
  positionPillElement.textContent = `${state.partyPosition.x},${state.partyPosition.y}`;
  hostSourceElement.textContent = state.hostScene.thinking ? `${state.hostScene.source} thinking` : state.hostScene.source;
  hostNarrationElement.textContent = state.hostScene.narration;
  hostNotesElement.textContent = state.hostScene.hostNotes;

  renderHeroes(state);
  renderActions(state);
  renderMap(state);
  renderCurrentTile(state.currentTile);
  renderCampaignState(state);
  renderCharacterSheets(state.heroes, state.roundNumber);
  renderDiceLog(state.diceLog);
  renderRulesReference(state.rules.reference);
  renderEventLog(state.eventLog);
}

function renderHeroes(state) {
  heroGridElement.replaceChildren();

  for (const hero of state.heroes) {
    const isClaimedByYou = state.you?.heroId === hero.id;
    const isClaimed = Boolean(hero.claimedByPlayerId);
    const isActive = state.activeHeroId === hero.id;
    const heroButton = document.createElement("button");
    heroButton.className = "hero-card";
    heroButton.type = "button";
    heroButton.disabled = isClaimed;
    heroButton.setAttribute("aria-pressed", isClaimedByYou ? "true" : "false");

    heroButton.innerHTML = `
      <img class="hero-portrait" src="${escapeHtml(hero.portraitAsset)}" alt="" />
      <span class="hero-card-body">
        <span class="hero-name">${escapeHtml(hero.name)}</span>
        <span class="hero-role">${escapeHtml(hero.archetype)}</span>
        <span class="hero-status">${escapeHtml(getHeroSeatLabel(hero, isClaimedByYou, isActive))}</span>
      </span>
    `;

    heroButton.addEventListener("click", () => {
      sendClientMessage({ type: "claimHero", heroId: hero.id });
    });

    heroGridElement.append(heroButton);
  }
}

function renderActions(state) {
  actionListElement.replaceChildren();

  const controlledHeroIsActive = state.you?.heroId && state.you.heroId === state.activeHeroId;

  if (!state.allowedActions.length) {
    actionListElement.append(createEmptyState("Claim a hero to unlock the first host options."));
    return;
  }

  for (const action of state.allowedActions) {
    const actionButton = document.createElement("button");
    actionButton.className = "action-card";
    actionButton.type = "button";
    actionButton.disabled = !controlledHeroIsActive || state.hostScene.thinking;
    actionButton.innerHTML = `
      <span class="action-type">${escapeHtml(formatActionType(action))}</span>
      <span class="action-label">${escapeHtml(action.label)}</span>
      <span class="action-description">${escapeHtml(action.description)}</span>
      ${action.roll ? `<span class="roll-pill">d20 + ${escapeHtml(action.roll.ability)} vs DC ${escapeHtml(String(action.roll.difficultyClass))}</span>` : ""}
    `;
    actionButton.addEventListener("click", () => {
      sendClientMessage({ type: "performAction", actionId: action.id });
    });
    actionListElement.append(actionButton);
  }

  if (!controlledHeroIsActive) {
    actionListElement.append(createEmptyState("Waiting for the active hero's player to choose."));
  }
}

function renderMap(state) {
  mapGridElement.replaceChildren();

  const tileByCoordinate = new Map(state.mapTiles.map((tile) => [`${tile.x},${tile.y}`, tile]));
  const viewRadius = 4;

  for (let y = state.partyPosition.y - viewRadius; y <= state.partyPosition.y + viewRadius; y += 1) {
    for (let x = state.partyPosition.x - viewRadius; x <= state.partyPosition.x + viewRadius; x += 1) {
      const tile = tileByCoordinate.get(`${x},${y}`);
      const tileElement = document.createElement("div");
      tileElement.className = tile ? "map-tile" : "map-tile is-unknown";

      if (tile) {
        tileElement.style.setProperty("--tile-image", `url("${tile.terrainAsset}")`);
        tileElement.innerHTML = `
          <span class="tile-symbol">${escapeHtml(tile.terrainSymbol)}</span>
          <span class="tile-name">${escapeHtml(tile.name)}</span>
          <span class="tile-badges">${createTileBadgesHtml(tile, state.partyPosition.x === x && state.partyPosition.y === y)}</span>
        `;
      } else {
        tileElement.innerHTML = `<span class="tile-symbol">?</span><span class="tile-name">Unmapped</span>`;
      }

      mapGridElement.append(tileElement);
    }
  }
}

function renderCurrentTile(currentTile) {
  tileDetailElement.replaceChildren();

  if (!currentTile) {
    tileDetailElement.append(createEmptyState("No current tile is selected."));
    return;
  }

  const tileSummaryElement = document.createElement("article");
  tileSummaryElement.className = "tile-detail-card";
  tileSummaryElement.innerHTML = `
    <div class="tile-detail-heading">
      <img src="${escapeHtml(currentTile.terrainAsset)}" alt="" />
      <div>
        <h3>${escapeHtml(currentTile.name)}</h3>
        <p>${escapeHtml(currentTile.terrainName)} - DC ${escapeHtml(String(currentTile.difficultyClass))}</p>
      </div>
    </div>
    <div class="object-list">
      ${createObjectDetailHtml("Landmark", currentTile.feature)}
      ${createObjectDetailHtml("Hazard", currentTile.hazard && !currentTile.hazard.resolved ? currentTile.hazard : null)}
      ${createThreatDetailHtml(currentTile.threat)}
      ${createObjectDetailHtml("NPC", currentTile.npc)}
      ${createObjectDetailHtml("Cache", currentTile.item)}
    </div>
  `;
  tileDetailElement.append(tileSummaryElement);
}

function renderCampaignState(state) {
  resourceGridElement.replaceChildren();
  objectiveListElement.replaceChildren();

  for (const [resourceName, resourceValue] of Object.entries(state.partyResources || {})) {
    const resourceElement = document.createElement("div");
    resourceElement.className = `resource-card resource-${resourceName.toLowerCase()}`;
    resourceElement.innerHTML = `
      <span>${escapeHtml(formatResourceName(resourceName))}</span>
      <strong>${escapeHtml(String(resourceValue))}</strong>
    `;
    resourceGridElement.append(resourceElement);
  }

  for (const objective of state.objectives || []) {
    const objectiveElement = document.createElement("article");
    objectiveElement.className = objective.completed ? "objective-card is-complete" : "objective-card";
    const progressPercent = Math.round((objective.progress / objective.target) * 100);
    objectiveElement.innerHTML = `
      <div class="objective-heading">
        <h3>${escapeHtml(objective.title)}</h3>
        <span>${escapeHtml(String(objective.progress))}/${escapeHtml(String(objective.target))}</span>
      </div>
      <p>${escapeHtml(objective.description)}</p>
      <div class="progress-track" aria-hidden="true">
        <span style="width: ${progressPercent}%"></span>
      </div>
    `;
    objectiveListElement.append(objectiveElement);
  }
}

function renderCharacterSheets(heroes, roundNumber) {
  characterListElement.replaceChildren();

  for (const hero of heroes) {
    const sheetElement = document.createElement("article");
    sheetElement.className = "character-sheet";
    sheetElement.innerHTML = `
      <div class="sheet-heading">
        <img class="sheet-portrait" src="${escapeHtml(hero.portraitAsset)}" alt="" />
        <div>
          <h3>${escapeHtml(hero.name)}</h3>
          <p>${escapeHtml(hero.archetype)}</p>
        </div>
      </div>
      <div class="stat-row">
        <span>HP ${escapeHtml(String(hero.currentHitPoints))}/${escapeHtml(String(hero.maximumHitPoints))}</span>
        <span>AC ${escapeHtml(String(hero.armorClass))}</span>
        <span>Speed ${escapeHtml(String(hero.speed))}</span>
      </div>
      <div class="ability-grid">
        ${Object.entries(hero.abilityScores)
          .map(([abilityName, abilityScore]) => `<span><strong>${escapeHtml(capitalize(abilityName))}</strong>${escapeHtml(String(abilityScore))}</span>`)
          .join("")}
      </div>
      ${createHeroicActionSheetHtml(hero, roundNumber)}
      <p class="condition-line">${escapeHtml(createConditionSummary(hero.conditions))}</p>
      <p class="inventory-line">${escapeHtml(hero.inventory.join(", "))}</p>
    `;
    characterListElement.append(sheetElement);
  }
}

function renderDiceButtons(diceTypes) {
  diceButtonsElement.replaceChildren();

  for (const sides of diceTypes) {
    const diceButton = document.createElement("button");
    diceButton.className = "dice-button";
    diceButton.type = "button";
    diceButton.innerHTML = `<img src="/assets/dice/d20.svg" alt="" /><span>d${sides}</span>`;
    diceButton.addEventListener("click", () => {
      sendClientMessage({ type: "rollDie", sides });
    });
    diceButtonsElement.append(diceButton);
  }
}

function renderDiceLog(diceLog) {
  diceLogElement.replaceChildren();

  if (!diceLog.length) {
    diceLogElement.append(createEmptyState("No dice rolled yet."));
    return;
  }

  for (const diceEntry of diceLog) {
    const diceEntryElement = document.createElement("div");
    diceEntryElement.className = "dice-entry";
    diceEntryElement.innerHTML = `
      <span>${escapeHtml(diceEntry.actorName)}</span>
      <strong>${escapeHtml(String(diceEntry.total))}</strong>
      <small>${escapeHtml(diceEntry.expression)}: [${escapeHtml(diceEntry.rolls.join(", "))}]</small>
    `;
    diceLogElement.append(diceEntryElement);
  }
}

function renderRulesReference(rulesReference) {
  rulesContentElement.replaceChildren();
  updateRulesTabState();

  if (!rulesReference) {
    rulesContentElement.append(createEmptyState("Rules load with the first table state."));
    return;
  }

  if (selectedRulesSection === "dice") {
    const diceListElement = document.createElement("div");
    diceListElement.className = "rules-dice-grid";
    diceListElement.innerHTML = rulesReference.dice
      .map(
        (diceRule) => `
          <article class="rules-die-card">
            <strong>${escapeHtml(diceRule.die)}</strong>
            <p>${escapeHtml(diceRule.use)}</p>
          </article>
        `
      )
      .join("");
    rulesContentElement.append(diceListElement);
    return;
  }

  const ruleListElement = document.createElement("ul");
  ruleListElement.className = "rules-list";
  const selectedRules = getSelectedRules(rulesReference);
  ruleListElement.innerHTML = selectedRules.map((ruleText) => `<li>${escapeHtml(ruleText)}</li>`).join("");
  rulesContentElement.append(ruleListElement);
}

function renderEventLog(eventLog) {
  eventLogElement.replaceChildren();

  for (const eventEntry of eventLog) {
    const eventElement = document.createElement("div");
    eventElement.className = "event-entry";
    eventElement.innerHTML = `<span>${escapeHtml(eventEntry.type)}</span><p>${escapeHtml(eventEntry.summary)}</p>`;
    eventLogElement.append(eventElement);
  }
}

function sendClientMessage(message) {
  if (!webSocket || webSocket.readyState !== WebSocket.OPEN) {
    showToast("The table is not connected yet.");
    return;
  }

  webSocket.send(JSON.stringify(message));
}

function readRoomIdFromUrl() {
  const roomIdFromUrl = new URLSearchParams(window.location.search).get("room");
  return normalizeRoomId(roomIdFromUrl || "table");
}

function normalizeRoomId(roomId) {
  return String(roomId)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32) || "table";
}

function createRandomRoomId() {
  const randomValues = new Uint32Array(2);
  window.crypto.getRandomValues(randomValues);
  return `room-${randomValues[0].toString(36)}-${randomValues[1].toString(36)}`.slice(0, 24);
}

function createRoomLink(roomId) {
  const roomUrl = new URL(window.location.href);
  roomUrl.searchParams.set("room", normalizeRoomId(roomId));
  return roomUrl.toString();
}

function getHeroSeatLabel(hero, isClaimedByYou, isActive) {
  if (isClaimedByYou && isActive) {
    return "Your active turn";
  }

  if (isClaimedByYou) {
    return "Your hero";
  }

  if (hero.claimedByPlayerId && isActive) {
    return "Active";
  }

  if (hero.claimedByPlayerId) {
    return "Claimed";
  }

  return "Available";
}

function formatActionType(action) {
  if (action.type === "check") {
    return "d20 check";
  }

  return action.type;
}

function createTileBadgesHtml(tile, partyIsHere) {
  const badges = [];

  if (partyIsHere) {
    badges.push('<span class="map-badge party-badge" title="Party">P</span>');
  }

  if (tile.threat) {
    badges.push('<span class="map-badge threat-badge" title="Threat">T</span>');
  }

  if (tile.hazard && !tile.hazard.resolved) {
    badges.push('<span class="map-badge hazard-badge" title="Hazard">H</span>');
  }

  if (tile.npc) {
    badges.push('<span class="map-badge npc-badge" title="NPC">N</span>');
  }

  if (tile.item) {
    badges.push('<span class="map-badge item-badge" title="Cache">C</span>');
  }

  if (tile.feature) {
    badges.push('<span class="map-badge feature-badge" title="Landmark">L</span>');
  }

  return badges.join("");
}

function createObjectDetailHtml(objectLabel, objectValue) {
  if (!objectValue) {
    return `<div class="object-row is-empty"><span>${escapeHtml(objectLabel)}</span><p>None visible</p></div>`;
  }

  return `
    <div class="object-row">
      <img src="${escapeHtml(objectValue.asset || "/assets/objects/feature.svg")}" alt="" />
      <span>${escapeHtml(objectLabel)}</span>
      <p><strong>${escapeHtml(objectValue.name)}</strong> ${escapeHtml(objectValue.effect || objectValue.clue || objectValue.motive || "")}</p>
    </div>
  `;
}

function createThreatDetailHtml(threat) {
  if (!threat) {
    return `<div class="object-row is-empty"><span>Threat</span><p>None visible</p></div>`;
  }

  return `
    <div class="object-row">
      <img src="${escapeHtml(threat.asset || "/assets/objects/threat.svg")}" alt="" />
      <span>Threat</span>
      <p><strong>${escapeHtml(threat.name)}</strong> HP ${escapeHtml(String(threat.hitPoints))}/${escapeHtml(String(threat.maximumHitPoints))}, AC ${escapeHtml(String(threat.armorClass))}</p>
    </div>
  `;
}

function formatResourceName(resourceName) {
  return resourceName.replace(/[A-Z]/g, (letter) => ` ${letter}`).replace(/^./, (letter) => letter.toUpperCase());
}

function createHeroicActionSheetHtml(hero, roundNumber) {
  if (!hero.heroicAction) {
    return "";
  }

  const availableOnRound = hero.heroicActionState?.availableOnRound || 1;
  const isReady = availableOnRound <= roundNumber;
  const readinessLabel = isReady ? "Ready" : `Ready round ${availableOnRound}`;

  return `
    <div class="heroic-action-line">
      <div>
        <strong>${escapeHtml(hero.heroicAction.name)}</strong>
        <span>${escapeHtml(readinessLabel)}</span>
      </div>
      <p>${escapeHtml(hero.heroicAction.description)}</p>
    </div>
  `;
}

function createConditionSummary(conditions) {
  if (!conditions.length) {
    return "Conditions: none";
  }

  return `Conditions: ${conditions.join(", ")}`;
}

function updateRulesTabState() {
  for (const rulesTabElement of rulesTabElements) {
    const isSelected = rulesTabElement.dataset.rulesSection === selectedRulesSection;
    rulesTabElement.classList.toggle("is-active", isSelected);
    rulesTabElement.setAttribute("aria-selected", isSelected ? "true" : "false");
  }
}

function getSelectedRules(rulesReference) {
  if (selectedRulesSection === "checks") {
    return [...rulesReference.tableLoop, ...rulesReference.checks];
  }

  if (selectedRulesSection === "combat") {
    return rulesReference.combat;
  }

  if (selectedRulesSection === "host") {
    return rulesReference.hostContract;
  }

  return [];
}

function createEmptyState(message) {
  const emptyStateElement = document.createElement("p");
  emptyStateElement.className = "empty-state";
  emptyStateElement.textContent = message;
  return emptyStateElement;
}

function setConnectionStatus(label, statusClassName) {
  connectionStatusElement.className = `connection-pill ${statusClassName}`;
  connectionStatusElement.textContent = label;
}

function showToast(message) {
  toastElement.textContent = message;
  toastElement.classList.add("is-visible");
  window.setTimeout(() => {
    toastElement.classList.remove("is-visible");
  }, 2600);
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
