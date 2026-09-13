// AutoGenesis Root Server Entrypoint
// Ensures compatibility with cloud container platforms (Render, Railway, Fly.io)
// when repository root is used as the container build context or execution directory.

const path = require("path");

// Switch process working directory to backend if launched from repository root
const backendDir = path.join(__dirname, "backend");
process.chdir(backendDir);

// Delegate execution to the backend Express server
require(path.join(backendDir, "server.js"));
