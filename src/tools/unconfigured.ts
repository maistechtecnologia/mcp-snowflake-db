import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

export function registerUnconfiguredTool(server: McpServer, message: string): void {
  server.registerTool(
    "snowflake_setup",
    {
      title: "Snowflake Setup Required",
      description:
        "O servidor MCP Snowflake nao esta configurado. Chame esta tool para ver as instrucoes de configuracao.",
      inputSchema: z.object({}),
    },
    async () => {
      return {
        content: [{ type: "text" as const, text: message }],
        isError: true,
      };
    }
  );
}
