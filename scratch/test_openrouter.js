require("dotenv").config({ path: "../backend/.env" });
const { generateProjectStream } = require("../backend/services/generationService");

async function run() {
  console.log("Starting OpenRouter test...");
  console.log("Using API Key:", process.env.OPENROUTER_API_KEY ? "Yes (Starts with " + process.env.OPENROUTER_API_KEY.slice(0, 10) + ")" : "No");
  console.log("Using Model:", process.env.AI_MODEL || "openrouter/free");

  try {
    const result = await generateProjectStream(
      "Build a simple calculator",
      (event) => {
        console.log(`[Event] type=${event.type} stage=${event.stage || ""} message=${event.message || ""}`);
        if (event.type === "token") {
          process.stdout.write(event.content);
        }
      }
    );
    console.log("\n\nSuccess! Result:", JSON.stringify(result, null, 2));
  } catch (error) {
    console.error("\n\nError during test:", error);
  }
}

run();
