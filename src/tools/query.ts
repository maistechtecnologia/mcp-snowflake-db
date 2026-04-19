import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { withConnection, executeStatement } from "../connection.js";
import { isReadOnlySQL } from "../utils/sql-guard.js";
import { SnowflakeConfig } from "../utils/config.js";

export function registerQueryTools(server: McpServer, config: SnowflakeConfig): void {
  server.registerTool(
    "query",
    {
      title: "Execute Query",
      description:
        "Execute a SELECT/WITH/SHOW/DESCRIBE query against Snowflake. Returns results as JSON.",
      inputSchema: z.object({
        sql: z.string().describe("SQL read query to execute"),
        binds: z
          .array(z.union([z.string(), z.number(), z.boolean(), z.null()]))
          .optional()
          .describe("Positional bind variables (use ? in SQL)"),
        max_rows: z.number().optional().describe("Maximum number of rows to return"),
      }),
    },
    async ({ sql, binds, max_rows }) => {
      if (!isReadOnlySQL(sql)) {
        return {
          content: [
            {
              type: "text" as const,
              text: "Error: Only SELECT/WITH/SHOW/DESCRIBE/EXPLAIN are allowed. Use 'execute' or 'ddl' for write operations.",
            },
          ],
          isError: true,
        };
      }

      return withConnection(async (conn) => {
        const result = await executeStatement(
          conn,
          sql,
          binds,
          max_rows ?? config.maxRows
        );
        const response = {
          columns: result.columns,
          rows: result.rows,
          rowCount: result.rowCount,
        };
        return {
          content: [{ type: "text" as const, text: JSON.stringify(response, null, 2) }],
        };
      });
    }
  );
}
