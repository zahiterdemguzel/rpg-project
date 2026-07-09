import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { createAiHostProvider } from "./ai/aiProviderFactory.js";
import { readServerConfiguration } from "./environment.js";
import { createGameEngine } from "./game/gameEngine.js";

const serverConfiguration = readServerConfiguration();
const aiHostProvider = createAiHostProvider(serverConfiguration.ai);
const currentFilePath = fileURLToPath(import.meta.url);
const currentDirectoryPath = path.dirname(currentFilePath);
const publicDirectoryPath = path.resolve(currentDirectoryPath, "../public");
const defaultRoomId = "table";
const gameEngineByRoomId = new Map();

const httpServer = createServer(async (request, response) => {
  try {
    const requestUrl = new URL(request.url, "http://localhost");

    if (requestUrl.pathname === "/api/health") {
      sendJson(response, 200, {
        ok: true,
        aiProvider: aiHostProvider.displayName,
        noFreeTextActions: true,
        serverAuthoritativeDice: true,
        activeRooms: gameEngineByRoomId.size
      });
      return;
    }

    await serveStaticFile(request, response);
  } catch (error) {
    sendText(response, 500, `Internal server error: ${error.message}`);
  }
});

const webSocketServer = new WebSocketServer({ server: httpServer });
const playerConnectionById = new Map();

webSocketServer.on("connection", async (socket, request) => {
  const roomId = readRoomIdFromRequest(request);
  const gameEngine = getOrCreateGameEngineForRoom(roomId);
  const playerId = createPlayerId();
  playerConnectionById.set(playerId, {
    socket,
    roomId,
    gameEngine
  });
  gameEngine.addPlayer(playerId);

  sendStateToSocket(socket, playerId);
  broadcastRoomState(roomId);

  socket.on("message", async (rawMessage) => {
    const playerConnection = playerConnectionById.get(playerId);

    if (!playerConnection) {
      sendError(socket, "Player connection is no longer active.");
      return;
    }

    const clientMessage = parseClientMessage(rawMessage);

    if (!clientMessage) {
      sendError(socket, "Invalid message.");
      return;
    }

    const result = await handleClientMessage(playerConnection.gameEngine, playerId, clientMessage);

    if (!result.ok) {
      sendError(socket, result.error);
    }

    broadcastRoomState(playerConnection.roomId);
  });

  socket.on("close", () => {
    const playerConnection = playerConnectionById.get(playerId);
    playerConnectionById.delete(playerId);

    if (!playerConnection) {
      return;
    }

    gameEngine.removePlayer(playerId);
    broadcastRoomState(playerConnection.roomId);
  });
});

httpServer.listen(serverConfiguration.port, () => {
  console.log(`AI-hosted tabletop RPG server running at http://localhost:${serverConfiguration.port}`);
  console.log(`AI provider: ${aiHostProvider.displayName}`);
});

async function handleClientMessage(gameEngine, playerId, clientMessage) {
  if (clientMessage.type === "claimHero") {
    return gameEngine.claimHero(playerId, String(clientMessage.heroId || ""));
  }

  if (clientMessage.type === "performAction") {
    return gameEngine.performAction(playerId, String(clientMessage.actionId || ""));
  }

  if (clientMessage.type === "rollDie") {
    return gameEngine.rollUtilityDie(playerId, Number(clientMessage.sides));
  }

  if (clientMessage.type === "refreshHost") {
    await gameEngine.refreshHostScene();
    return { ok: true };
  }

  return { ok: false, error: "Unknown client message type." };
}

async function serveStaticFile(request, response) {
  const requestUrl = new URL(request.url, "http://localhost");
  const requestedPath = requestUrl.pathname === "/" ? "/index.html" : requestUrl.pathname;
  const resolvedFilePath = path.resolve(publicDirectoryPath, `.${decodeURIComponent(requestedPath)}`);

  if (!resolvedFilePath.startsWith(publicDirectoryPath)) {
    sendText(response, 403, "Forbidden");
    return;
  }

  try {
    const fileBuffer = await readFile(resolvedFilePath);
    response.writeHead(200, { "Content-Type": getContentType(resolvedFilePath) });
    response.end(fileBuffer);
  } catch {
    sendText(response, 404, "Not found");
  }
}

function parseClientMessage(rawMessage) {
  try {
    return JSON.parse(rawMessage.toString());
  } catch {
    return null;
  }
}

function broadcastRoomState(roomId) {
  for (const [playerId, playerConnection] of playerConnectionById.entries()) {
    if (playerConnection.roomId === roomId) {
      sendStateToSocket(playerConnection.socket, playerId);
    }
  }
}

function sendStateToSocket(socket, playerId) {
  if (socket.readyState !== socket.OPEN) {
    return;
  }

  const playerConnection = playerConnectionById.get(playerId);

  if (!playerConnection) {
    return;
  }

  socket.send(JSON.stringify(playerConnection.gameEngine.getPublicState(playerId)));
}

function sendError(socket, message) {
  if (socket.readyState === socket.OPEN) {
    socket.send(JSON.stringify({ type: "error", message }));
  }
}

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, { "Content-Type": "application/json" });
  response.end(JSON.stringify(payload));
}

function sendText(response, statusCode, body) {
  response.writeHead(statusCode, { "Content-Type": "text/plain; charset=utf-8" });
  response.end(body);
}

function getContentType(filePath) {
  const extension = path.extname(filePath);
  const contentTypes = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".svg": "image/svg+xml",
    ".json": "application/json; charset=utf-8"
  };

  return contentTypes[extension] || "application/octet-stream";
}

function createPlayerId() {
  return `player-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function getOrCreateGameEngineForRoom(roomId) {
  if (!gameEngineByRoomId.has(roomId)) {
    gameEngineByRoomId.set(roomId, createGameEngine(aiHostProvider, { roomId }));
  }

  return gameEngineByRoomId.get(roomId);
}

function readRoomIdFromRequest(request) {
  const requestUrl = new URL(request.url, "http://localhost");
  return normalizeRoomId(requestUrl.searchParams.get("room"));
}

function normalizeRoomId(rawRoomId) {
  const normalizedRoomId = String(rawRoomId || defaultRoomId)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);

  return normalizedRoomId || defaultRoomId;
}
