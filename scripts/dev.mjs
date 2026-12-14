import { spawn } from "node:child_process";

const isWin = process.platform === "win32";

// Run the full stack in Docker. Logs from BOTH services stream into this same
// terminal (interleaved) and are relabeled as [API] and [WEB] so you can
// clearly see which service each line came from.
const args = ["compose", "up", "--build", "--remove-orphans", "api", "web"];
const child = spawn("docker", args, {
  stdio: ["inherit", "pipe", "pipe"],
  shell: isWin,
  env: process.env,
});

const labels = {
  api: "API",
  web: "WEB",
  API: "API",
  WEB: "WEB",
  // Legacy container names (kept so older containers still read correctly)
  server_api: "API",
  frontend_web: "WEB",
  Server_API: "API",
  Frontend_Web: "WEB",
};

// Each service gets its own color so interleaved logs are easy to scan.
// ANSI escapes work in Windows Terminal, PowerShell 7, VS Code, and any
// modern terminal. Set NO_COLOR=1 (or FORCE_COLOR=0) to turn them off.
const colorEnabled =
  !process.env.NO_COLOR &&
  process.env.FORCE_COLOR !== "0" &&
  (Boolean(process.env.FORCE_COLOR) || Boolean(process.stdout.isTTY));

const RESET = "\x1b[0m";
const palette = {
  API: "\x1b[1;35m", // bold magenta
  WEB: "\x1b[1;36m", // bold cyan
};

function tag(label) {
  const text = `[${label}]`;
  if (!colorEnabled) return text;
  const color = palette[label];
  return color ? `${color}${text}${RESET}` : text;
}

function prefixStream(stream, out) {
  let buf = "";
  stream.on("data", (chunk) => {
    buf += chunk.toString();
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() ?? "";
    for (const line of lines) {
      // docker compose prefixes lines like "web-1  | ..." / "api-1  | ..."
      const m = line.match(/^([^\s|]+)\s*\|\s?(.*)$/);
      if (m) {
        const raw = m[1].replace(/-\d+$/, ""); // web-1 -> web
        const label = labels[raw] ?? labels[m[1]] ?? raw.toUpperCase();
        out.write(`${tag(label)} ${m[2]}\n`);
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
