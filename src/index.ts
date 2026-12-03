#!/usr/bin/env node

import { Writable } from "node:stream";

async function main() {
  // Reserve stdout for MCP frames, even when a dependency logs on import.
  const writeProtocol = process.stdout.write.bind(process.stdout);
  const protocolOutput = new Writable({
    write(chunk, encoding, callback) {
      writeProtocol(chunk, encoding, callback);
    },
  });
  process.stdout.write = process.stderr.write.bind(process.stderr);

  const { StdioServerTransport } = await import("@modelcontextprotocol/sdk/server/stdio.js");
  const { start } = await import("./server.js");
  await start(new StdioServerTransport(process.stdin, protocolOutput));
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exitCode = 1;
});
