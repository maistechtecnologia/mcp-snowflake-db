#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { loadConfig, SETUP_INSTRUCTIONS } from "./utils/config.js";
import { initPool, closePool } from "./connection.js";
import { registerExplorationTools } from "./tools/exploration.js";
import { registerQueryTools } from "./tools/query.js";
import { registerWriteTools } from "./tools/write.js";
import { registerDBATools } from "./tools/dba.js";
import { registerUnconfiguredTool } from "./tools/unconfigured.js";

async function main() {
  const result = loadConfig();

  const server = new McpServer({
    name: "mcp-snowflake-db",
    version: "1.0.0",
    description: result.ok
      ? `Snowflake MCP server conectado ao account ${result.config.account} (mode: ${result.config.mode}). Use as tools disponiveis para explorar schemas, executar queries e inspecionar warehouses.`
      : "Snowflake MCP server - NAO CONFIGURADO. Use a tool snowflake_setup para ver as instrucoes.",
  });

  if (!result.ok) {
    console.error(`mcp-snowflake-db: variaveis de ambiente nao configuradas: ${result.missingVars.join(", ")}`);
    registerUnconfiguredTool(server, result.message);
  } else {
    registerExplorationTools(server);
    registerQueryTools(server, result.config);
    registerWriteTools(server, result.config);
    registerDBATools(server);

    await initPool(result.config);
    console.error("MCP Snowflake DB server running on stdio");
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);

  process.on("SIGINT", async () => {
    await closePool();
    process.exit(0);
  });

  process.on("SIGTERM", async () => {
    await closePool();
    process.exit(0);
  });
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
