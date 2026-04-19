import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { withConnection, executeStatement } from "../connection.js";

export function registerDBATools(server: McpServer): void {
  server.registerTool(
    "explain_plan",
    {
      title: "Explain Plan",
      description: "Generate execution plan for a SQL query (EXPLAIN USING TEXT)",
      inputSchema: z.object({
        sql: z.string().describe("SQL query to analyze"),
      }),
    },
    async ({ sql }) => {
      return withConnection(async (conn) => {
        const result = await executeStatement(conn, `EXPLAIN USING TEXT ${sql}`);
        const planLines = result.rows.map(
          (r) => r["EXPLAIN PLAN"] ?? r.STEP ?? JSON.stringify(r)
        );
        return {
          content: [{ type: "text" as const, text: planLines.join("\n") }],
        };
      });
    }
  );

  server.registerTool(
    "session_info",
    {
      title: "Session Info",
      description: "Get information about the current Snowflake session",
      inputSchema: z.object({}),
    },
    async () => {
      return withConnection(async (conn) => {
        const result = await executeStatement(
          conn,
          `SELECT
             CURRENT_ACCOUNT()        AS account,
             CURRENT_REGION()         AS region,
             CURRENT_USER()           AS user,
             CURRENT_ROLE()           AS role,
             CURRENT_WAREHOUSE()      AS warehouse,
             CURRENT_DATABASE()       AS database,
             CURRENT_SCHEMA()         AS schema,
             CURRENT_SESSION()        AS session_id,
             CURRENT_VERSION()        AS snowflake_version`
        );
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result.rows[0] ?? {}, null, 2) }],
        };
      });
    }
  );

  server.registerTool(
    "active_queries",
    {
      title: "Active Queries",
      description: "List currently running queries (account-level, requires privileges)",
      inputSchema: z.object({
        limit: z.number().optional().describe("Max rows to return (default 50)"),
      }),
    },
    async ({ limit }) => {
      return withConnection(async (conn) => {
        const result = await executeStatement(
          conn,
          `SELECT query_id, user_name, role_name, warehouse_name, database_name,
                  schema_name, query_text, execution_status, start_time, total_elapsed_time
           FROM TABLE(INFORMATION_SCHEMA.QUERY_HISTORY())
           WHERE execution_status = 'RUNNING'
           ORDER BY start_time DESC
           LIMIT ${Number.isFinite(limit) ? Math.max(1, Math.min(limit!, 1000)) : 50}`
        );
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result.rows, null, 2) }],
        };
      });
    }
  );

  server.registerTool(
    "query_history",
    {
      title: "Query History",
      description: "Recent query history for the current user (last N queries)",
      inputSchema: z.object({
        limit: z.number().optional().describe("Max rows to return (default 50, max 1000)"),
      }),
    },
    async ({ limit }) => {
      const safeLimit = Number.isFinite(limit)
        ? Math.max(1, Math.min(limit!, 1000))
        : 50;
      return withConnection(async (conn) => {
        const result = await executeStatement(
          conn,
          `SELECT query_id, query_text, execution_status, error_code, error_message,
                  warehouse_name, database_name, schema_name, start_time,
                  total_elapsed_time, rows_produced, bytes_scanned
           FROM TABLE(INFORMATION_SCHEMA.QUERY_HISTORY_BY_USER(RESULT_LIMIT => ${safeLimit}))
           ORDER BY start_time DESC`
        );
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result.rows, null, 2) }],
        };
      });
    }
  );

  server.registerTool(
    "warehouse_load",
    {
      title: "Warehouse Load",
      description: "Show load history for a warehouse over the last N hours",
      inputSchema: z.object({
        warehouse: z.string().describe("Warehouse name"),
        hours: z.number().optional().describe("Hours to look back (default 1)"),
      }),
    },
    async ({ warehouse, hours }) => {
      const lookbackMin = Math.max(1, Math.round((hours ?? 1) * 60));
      return withConnection(async (conn) => {
        const result = await executeStatement(
          conn,
          `SELECT start_time, end_time, avg_running, avg_queued_load, avg_queued_provisioning, avg_blocked
           FROM TABLE(INFORMATION_SCHEMA.WAREHOUSE_LOAD_HISTORY(
             DATE_RANGE_START => DATEADD('minute', -${lookbackMin}, CURRENT_TIMESTAMP()),
             WAREHOUSE_NAME => ?))
           ORDER BY start_time DESC`,
          [warehouse]
        );
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result.rows, null, 2) }],
        };
      });
    }
  );
}
