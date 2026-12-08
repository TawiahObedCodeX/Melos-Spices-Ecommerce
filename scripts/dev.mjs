import { spawn } from "node:child_process";

const isWin = process.platform === "win32";

// Run the full stack in Docker. Logs from BOTH services stream into this same
// terminal (interleaved) and are relabeled so you can clearly see each one.
const args = ["compose", "up", "--build", "--remove-orphans", "server_api", "frontend_web"];
const child = spawn("docker", args, {
  stdio: ["inherit", "pipe", "pipe"],
  shell: isWin,
  env: process.env,
});

const labels = {
  server_api: "Server_API",
  frontend_web: "Frontend_Web",
  "Server_API": "Server_API",
  "Frontend_Web": "Frontend_Web",
};

function prefixStream(stream, out) {
  let buf = "";
  stream.on("data", (chunk) => {
    buf += chunk.toString();
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() ?? "";
    for (const line of lines) {
      // docker compose prefixes lines like "frontend_web-1  | ..." / "server_api-1  | ..."
      const m = line.match(/^([^\s|]+)\s*\|\s?(.*)$/);
      if (m) {
        const raw = m[1].replace(/-\d+$/, ""); // frontend_web-1 -> frontend_web
        const label = labels[raw] ?? labels[m[1]] ?? raw;
        out.write(`[${label}] ${m[2]}\n`);
      } else if (line.trim().length > 0) {
        out.write(`${line}\n`);
      } else {
        out.write("\n");
      }
    }
  });
  stream.on("end", () => {
    if (buf) out.write(`${buf}\n`);
  });
}

prefixStream(child.stdout, process.stdout);
prefixStream(child.stderr, process.stderr);

child.on("error", (err) => {
  process.stderr.write(`[dev] failed to start docker: ${err.message}\n`);
  process.stderr.write(`[dev] make sure Docker Desktop is running, then retry: npm run dev\n`);
  process.exit(1);
});

const shutdown = () => {
  // docker compose handles Ctrl+C when attached; fallback stop.
  try {
    const stop = spawn("docker", ["compose", "stop"], {
      stdio: "ignore",
      shell: isWin,
    });
    stop.on("error", () => {});
  } catch {
    // ignore
  }
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

child.on("exit", (code) => process.exit(code ?? 0));
