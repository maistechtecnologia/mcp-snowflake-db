import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { withConnection, executeStatement } from "../connection.js";
import { isWriteSQL, isDDL } from "../utils/sql-guard.js";
import { SnowflakeConfig } from "../utils/config.js";

function readOnlyError(): { content: { type: "text"; text: string }[]; isError: true } {
  return {
    content: [
      {
        type: "text" as const,
        text: "Error: Write operations are disabled. Set SNOWFLAKE_MODE=readwrite to enable.",
      },
    ],
    isError: true,
  };
}

export function registerWriteTools(server: McpServer, config: SnowflakeConfig): void {
  server.registerTool(
    "execute",
    {
      title: "Execute DML",
      description:
        "Execute INSERT, UPDATE, DELETE, MERGE, COPY. Requires SNOWFLAKE_MODE=readwrite. Auto-commits on success.",
      inputSchema: z.object({
        sql: z.string().describe("DML SQL statement"),
        binds: z
          .array(z.union([z.string(), z.number(), z.boolean(), z.null()]))
          .optional()
          .describe("Positional bind variables (use ? in SQL)"),
      }),
    },
    async ({ sql, binds }) => {
      if (config.mode !== "readwrite") return readOnlyError();

      if (!isWriteSQL(sql)) {
        return {
          content: [
            {
              type: "text" as const,
              text: "Error: Only INSERT, UPDATE, DELETE, MERGE, COPY are allowed. Use 'query' for SELECT or 'ddl' for DDL.",
            },
          ],
          isError: true,
        };
      }

      return withConnection(async (conn) => {
        const result = await executeStatement(conn, sql, binds);
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                { rows: result.rows, rowCount: result.rowCount },
                null,
                2
              ),
            },
          ],
        };
      });
    }
  );

  server.registerTool(
    "ddl",
    {
      title: "Execute DDL",
      description:
        "Execute DDL (CREATE, ALTER, DROP, TRUNCATE, GRANT, REVOKE, USE). Requires SNOWFLAKE_MODE=readwrite.",
      inputSchema: z.object({
        sql: z.string().describe("DDL SQL statement"),
      }),
    },
    async ({ sql }) => {
      if (config.mode !== "readwrite") return readOnlyError();

      if (!isDDL(sql)) {
        return {
          content: [
            {
              type: "text" as const,
              text: "Error: Only DDL statements are allowed (CREATE, ALTER, DROP, TRUNCATE, RENAME, COMMENT, GRANT, REVOKE, USE).",
            },
          ],
          isError: true,
        };
      }

      return withConnection(async (conn) => {
        await executeStatement(conn, sql);
        return {
          content: [
            {
              type: "text" as const,
              text: `DDL executed successfully: ${sql.trimStart().split(/\s+/).slice(0, 3).join(" ")}...`,
            },
          ],
        };
      });
    }
  );
}
