require("dotenv").config();

const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");

const { generatePlanAndStarterFile, MAX_PROMPT_LENGTH } = require("./services/generationService");

// ── Environment validation ──────────────────────────────────────────────
// Fail fast with a clear message instead of silently misbehaving later.
const REQUIRED_ENV_VARS = ["ANTHROPIC_API_KEY"];
const missing = REQUIRED_ENV_VARS.filter((key) => !process.env[key]);
if (missing.length > 0) {
  console.error(
    `Missing required environment variable(s): ${missing.join(", ")}.\n` +
      "Create backend/.env (see backend/.env.example) before starting the server."
  );
  process.exit(1);
}

// Comma-separated list of allowed origins, e.g. "http://localhost:3000,https://app.example.com"
const ALLOWED_ORIGINS = (process.env.FRONTEND_ORIGIN || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const app = express();

app.use(cors({ origin: ALLOWED_ORIGINS }));
app.use(express.json({ limit: "32kb" }));

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: ALLOWED_ORIGINS },
});

// ── Very small in-memory rate limiter ───────────────────────────────────
// Prevents a single client from hammering the (paid) Anthropic API.
// Good enough for a single-instance deployment; swap for a shared store
// (e.g. Redis) if you scale to multiple backend instances.
const COOLDOWN_MS = 10_000;
const lastRequestAt = new Map();

function isRateLimited(socketId) {
  const last = lastRequestAt.get(socketId);
  const now = Date.now();
  if (last && now - last < COOLDOWN_MS) {
    return true;
  }
  lastRequestAt.set(socketId, now);
  return false;
}

io.on("connection", (socket) => {
  console.log(`Client connected: ${socket.id}`);

  socket.on("generate-project", async (data) => {
    try {
      if (isRateLimited(socket.id)) {
        socket.emit("generation-error", {
          message: "Please wait a few seconds before generating again.",
        });
        return;
      }

      const prompt = data && typeof data === "object" ? data.prompt : undefined;

      socket.emit("generation-status", {
        stage: "planning",
        message: "Planner Agent: analyzing your prompt...",
      });

      const result = await generatePlanAndStarterFile(prompt);

      socket.emit("generation-status", {
        stage: "coding",
        message: "Code Agent: writing the starter implementation...",
      });

      socket.emit("generation-complete", result);
    } catch (error) {
      console.error("generate-project failed:", error.message);
      socket.emit("generation-error", {
        message: error.message || "Generation failed. Please try again.",
      });
    }
  });

  socket.on("disconnect", () => {
    console.log(`Client disconnected: ${socket.id}`);
    lastRequestAt.delete(socket.id);
  });
});

app.get("/", (_req, res) => {
  res.send("AutoGenesis Backend Running");
});

app.get("/health", (_req, res) => {
  res.json({ status: "ok", maxPromptLength: MAX_PROMPT_LENGTH });
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`AutoGenesis backend listening on port ${PORT}`);
  console.log(`Allowed CORS origins: ${ALLOWED_ORIGINS.join(", ")}`);
});
