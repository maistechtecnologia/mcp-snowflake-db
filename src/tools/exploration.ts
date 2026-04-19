import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { withConnection, executeStatement } from "../connection.js";

export function registerExplorationTools(server: McpServer): void {
  server.registerTool(
    "list_databases",
    {
      title: "List Databases",
      description: "List all accessible databases in the Snowflake account",
      inputSchema: z.object({}),
    },
    async () => {
      return withConnection(async (conn) => {
        const result = await executeStatement(conn, `SHOW DATABASES`);
        const names = result.rows.map((r) => r.name ?? r.NAME);
        return {
          content: [{ type: "text" as const, text: JSON.stringify(names, null, 2) }],
        };
      });
    }
  );

  server.registerTool(
    "list_schemas",
    {
      title: "List Schemas",
      description: "List all schemas in a database (or current database if omitted)",
      inputSchema: z.object({
        database: z.string().optional().describe("Database name (optional)"),
      }),
    },
    async ({ database }) => {
      return withConnection(async (conn) => {
        const sql = database ? `SHOW SCHEMAS IN DATABASE ${quoteIdent(database)}` : `SHOW SCHEMAS`;
        const result = await executeStatement(conn, sql);
        const names = result.rows.map((r) => r.name ?? r.NAME);
        return {
          content: [{ type: "text" as const, text: JSON.stringify(names, null, 2) }],
        };
      });
    }
  );

  server.registerTool(
    "list_tables",
    {
      title: "List Tables",
      description: "List all tables and views in a schema",
      inputSchema: z.object({
        database: z.string().describe("Database name"),
        schema: z.string().describe("Schema name"),
      }),
    },
    async ({ database, schema }) => {
      return withConnection(async (conn) => {
        const result = await executeStatement(
          conn,
          `SELECT table_name, table_type
           FROM ${quoteIdent(database)}.INFORMATION_SCHEMA.TABLES
           WHERE table_schema = ?
           ORDER BY table_type, table_name`,
          [schema.toUpperCase()]
        );
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result.rows, null, 2) }],
        };
      });
    }
  );

  server.registerTool(
    "describe_table",
    {
      title: "Describe Table",
      description:
        "Show columns, types, primary keys, and foreign keys for a table",
      inputSchema: z.object({
        database: z.string().describe("Database name"),
        schema: z.string().describe("Schema name"),
        table: z.string().describe("Table name"),
      }),
    },
    async ({ database, schema, table }) => {
      return withConnection(async (conn) => {
        const dbU = database.toUpperCase();
        const schU = schema.toUpperCase();
        const tblU = table.toUpperCase();

        const columns = await executeStatement(
          conn,
          `SELECT column_name, data_type, character_maximum_length, numeric_precision, numeric_scale, is_nullable, column_default
           FROM ${quoteIdent(database)}.INFORMATION_SCHEMA.COLUMNS
           WHERE table_schema = ? AND table_name = ?
           ORDER BY ordinal_position`,
          [schU, tblU]
        );

        const pks = await executeStatement(
          conn,
          `SHOW PRIMARY KEYS IN TABLE ${quoteIdent(dbU)}.${quoteIdent(schU)}.${quoteIdent(tblU)}`
        );

        const fks = await executeStatement(
          conn,
          `SHOW IMPORTED KEYS IN TABLE ${quoteIdent(dbU)}.${quoteIdent(schU)}.${quoteIdent(tblU)}`
        );

        const description = {
          columns: columns.rows,
          primaryKeys: pks.rows.map((r) => r.column_name ?? r.COLUMN_NAME),
          foreignKeys: fks.rows.map((r) => ({
            column: r.fk_column_name ?? r.FK_COLUMN_NAME,
            refDatabase: r.pk_database_name ?? r.PK_DATABASE_NAME,
            refSchema: r.pk_schema_name ?? r.PK_SCHEMA_NAME,
            refTable: r.pk_table_name ?? r.PK_TABLE_NAME,
            refColumn: r.pk_column_name ?? r.PK_COLUMN_NAME,
          })),
        };

        return {
          content: [{ type: "text" as const, text: JSON.stringify(description, null, 2) }],
        };
      });
    }
  );

  server.registerTool(
    "list_warehouses",
    {
      title: "List Warehouses",
      description: "List all warehouses available in the account",
      inputSchema: z.object({}),
    },
    async () => {
      return withConnection(async (conn) => {
        const result = await executeStatement(conn, `SHOW WAREHOUSES`);
        return {
          content: [{ type: "text" as const, text: JSON.stringify(result.rows, null, 2) }],
        };
      });
    }
  );
}

function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`;
}
