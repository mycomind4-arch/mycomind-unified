import { createStudioServer } from "./server.js";

const port = Number.parseInt(process.env.STUDIO_PORT ?? "43110", 10);
const server = createStudioServer();
server.listen(port, "127.0.0.1", () => console.log(`Studio listening on http://127.0.0.1:${port}`));

const stop = () => server.close(() => process.exit(0));
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
