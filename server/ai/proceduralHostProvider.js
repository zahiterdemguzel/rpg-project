export function createProceduralHostProvider() {
  return {
    name: "procedural",
    displayName: "Procedural host",
    async createHostScene(hostSceneRequest) {
      const { hostContext, fallbackReason } = hostSceneRequest;
      const activeHero = hostContext.activeHero;
      const currentTile = hostContext.currentTile;
      const recentEvent = hostContext.recentEvents[0];
      const resources = hostContext.party.resources;
      const primaryObjective = hostContext.party.objectives.find((objective) => !objective.completed) || hostContext.party.objectives[0];
      const threatLine = currentTile.threat
        ? `${currentTile.threat.name} is still a live danger here.`
        : "No obvious enemy controls this ground.";
      const hazardLine = currentTile.hazard
        ? `The ${currentTile.hazard.name} can punish careless movement.`
        : "The ground is stable enough for a deliberate choice.";
      const discoveryLine = currentTile.feature
        ? `${currentTile.feature.name} gives the party something concrete to investigate.`
        : "The path ahead is more important than the ground underfoot.";
      const pressureLine = `Supplies ${resources.supplies}, danger ${resources.danger}, star-metal ${resources.starMetal}.`;
      const optionTextById = createProceduralOptionTextById(hostSceneRequest.allowedActions, hostContext);

      return {
        source: fallbackReason ? "Procedural fallback" : "Procedural host",
        narration: [
          `${activeHero.name} holds the table's focus at ${currentTile.name}.`,
          `${discoveryLine}`,
          `${hazardLine}`,
          `${threatLine}`,
          primaryObjective ? `The live objective is ${primaryObjective.title}: ${primaryObjective.progress}/${primaryObjective.target}.` : pressureLine,
          recentEvent ? `The last consequence still matters: ${recentEvent.summary}` : "The first move will set the tone for this expedition."
        ].join(" "),
        hostNotes: fallbackReason || `Procedural host used structured state. ${pressureLine}`,
        optionTextById
      };
    }
  };
}

function createProceduralOptionTextById(allowedActions, hostContext) {
  const optionTextById = {};

  for (const action of allowedActions) {
    optionTextById[action.id] = createProceduralOptionText(action, hostContext);
  }

  return optionTextById;
}

function createProceduralOptionText(action, hostContext) {
  if (action.type === "move") {
    return {
      label: `Lead ${action.target.tileName}`,
      description: `Move the party to ${action.target.tileName}; the server reveals nearby terrain and updates travel pressure.`
    };
  }

  if (action.id === "check:scout-area") {
    return {
      label: "Read the route",
      description: `Roll a d20 Instinct check to reveal safer paths around ${hostContext.currentTile.name}.`
    };
  }

  if (action.id === "check:investigate-feature") {
    return {
      label: `Decode ${hostContext.currentTile.feature.name}`,
      description: "Roll a d20 Wits check to turn the landmark into lore, resources, or a controlled discovery."
    };
  }

  if (action.id === "check:disarm-hazard") {
    return {
      label: `Settle ${hostContext.currentTile.hazard.name}`,
      description: "Roll the listed d20 check to clear the hazard before it damages the active hero or raises danger."
    };
  }

  if (action.id === "check:parley") {
    return {
      label: `Win ${hostContext.currentTile.npc.name}'s help`,
      description: "Roll a d20 Presence check to gain supplies, favor, or route knowledge without freeform dialogue."
    };
  }

  if (action.id === "claim:visible-cache") {
    return {
      label: `Take ${hostContext.currentTile.item.name}`,
      description: "Claim the visible cache immediately; the server updates inventory and shared resources."
    };
  }

  if (action.id === "combat:attack-threat") {
    return {
      label: `Strike ${hostContext.currentTile.threat.name}`,
      description: "Make a server-side attack roll; a hit damages the threat and a miss risks a counterattack."
    };
  }

  if (action.id === "check:avoid-threat") {
    return {
      label: `Outmaneuver ${hostContext.currentTile.threat.name}`,
      description: "Roll a d20 Agility check to bypass the threat without defeating it."
    };
  }

  if (action.id === "rest:spend-supplies") {
    return {
      label: "Patch wounds",
      description: "Spend one shared supply and roll 1d8 healing for the active hero."
    };
  }

  if (action.type === "heroic") {
    return {
      label: action.label,
      description: `Use ${hostContext.activeHero.name}'s signature ability. The server rolls ${action.roll.ability} against DC ${action.roll.difficultyClass} and starts its cooldown.`
    };
  }

  return {
    label: action.label,
    description: action.description
  };
}
