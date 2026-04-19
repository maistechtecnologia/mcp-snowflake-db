# mcp-snowflake-db

An [MCP](https://modelcontextprotocol.io) (Model Context Protocol) server for **Snowflake**.

Lets AI assistants explore your data warehouse schema, run queries, write data, and inspect warehouses — all through natural language.

Works with Claude Desktop, Claude Code, Cursor, Windsurf, and any MCP-compatible client.

## Features

- **Explore** — list databases, schemas, tables, columns, constraints, warehouses
- **Query** — execute SELECT, SHOW, DESCRIBE with bind variables
- **Write** — INSERT, UPDATE, DELETE, MERGE, COPY, DDL (opt-in)
- **Monitor** — explain plans, active queries, query history, warehouse load
- **Safe** — read-only by default, write requires explicit opt-in
- **Key-pair auth** — supports `.p8` PKCS#8 PEM keys (encrypted or plain) with JWT
- **Connection pooling** — efficient resource usage

## Quick Start

```bash
npx mcp-snowflake-db
```

Or install globally:

```bash
npm install -g mcp-snowflake-db
```

## Configuration

Set these environment variables:

| Variable | Required | Default | Description |
|---|---|---|---|
| `SNOWFLAKE_ACCOUNT` | Yes | — | Account locator (e.g. `xy12345.us-east-1`) |
| `SNOWFLAKE_USER` | Yes | — | Username |
| `SNOWFLAKE_PRIVATE_KEY_PATH` | Yes* | — | Path to `.p8` PKCS#8 PEM private key |
| `SNOWFLAKE_PASSPHRASE` | No | — | Passphrase for encrypted private key |
| `SNOWFLAKE_PASSWORD` | Yes* | — | Password (fallback when no private key) |
| `SNOWFLAKE_WAREHOUSE` | No | — | Default warehouse |
| `SNOWFLAKE_DATABASE` | No | — | Default database |
| `SNOWFLAKE_SCHEMA` | No | — | Default schema |
| `SNOWFLAKE_ROLE` | No | — | Default role |
| `SNOWFLAKE_MODE` | No | `readonly` | `readonly` or `readwrite` |
| `SNOWFLAKE_MAX_ROWS` | No | `1000` | Max rows per query |

\* Either `SNOWFLAKE_PRIVATE_KEY_PATH` (recommended) or `SNOWFLAKE_PASSWORD` must be provided.

### Key-pair authentication

Generate a key pair and register it with your Snowflake user:

```bash
# Generate encrypted private key (PKCS#8 PEM)
openssl genrsa 2048 | openssl pkcs8 -topk8 -v2 aes-256-cbc -out rsa_key.p8

# Extract public key
openssl rsa -in rsa_key.p8 -pubout -out rsa_key.pub
```

Register the public key on your Snowflake user:

```sql
ALTER USER my_user SET RSA_PUBLIC_KEY='MIIBIjANBgk...';
```

On startup, the server logs the SHA-256 fingerprint of the derived public key so you can verify it matches:

```sql
DESC USER my_user;
-- check column RSA_PUBLIC_KEY_FP
```

## Setup

### Claude Desktop

Add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "snowflake": {
      "command": "npx",
      "args": ["-y", "mcp-snowflake-db"],
      "env": {
        "SNOWFLAKE_ACCOUNT": "your_account.us-east-1",
        "SNOWFLAKE_USER": "your_user",
        "SNOWFLAKE_PRIVATE_KEY_PATH": "/path/to/rsa_key.p8",
        "SNOWFLAKE_PASSPHRASE": "your_passphrase",
        "SNOWFLAKE_WAREHOUSE": "your_warehouse",
        "SNOWFLAKE_DATABASE": "your_database",
        "SNOWFLAKE_SCHEMA": "PUBLIC"
      }
    }
  }
}
```

### Claude Code

Add to `.claude/settings.json`:

```json
{
  "mcpServers": {
    "snowflake": {
      "command": "npx",
      "args": ["-y", "mcp-snowflake-db"],
      "env": {
        "SNOWFLAKE_ACCOUNT": "your_account.us-east-1",
        "SNOWFLAKE_USER": "your_user",
        "SNOWFLAKE_PRIVATE_KEY_PATH": "/path/to/rsa_key.p8",
        "SNOWFLAKE_PASSPHRASE": "your_passphrase",
        "SNOWFLAKE_WAREHOUSE": "your_warehouse",
        "SNOWFLAKE_DATABASE": "your_database",
        "SNOWFLAKE_SCHEMA": "PUBLIC"
      }
    }
  }
}
```

### Cursor / Windsurf

Same format as Claude Code — add to your MCP settings with the env vars above.

## Tools

### Exploration

| Tool | Description |
|---|---|
| `list_databases` | List all accessible databases |
| `list_schemas` | List schemas in a database |
| `list_tables` | List tables and views in a schema |
| `describe_table` | Columns, PKs, FKs of a table |
| `list_warehouses` | List all warehouses |

### Query

| Tool | Description |
|---|---|
| `query` | Run SELECT / WITH / SHOW / DESCRIBE / EXPLAIN queries |

### Write *(requires `SNOWFLAKE_MODE=readwrite`)*

| Tool | Description |
|---|---|
| `execute` | Run DML — INSERT, UPDATE, DELETE, MERGE, COPY |
| `ddl` | Run DDL — CREATE, ALTER, DROP, TRUNCATE, GRANT, REVOKE, USE |

### DBA / Monitoring

| Tool | Description |
|---|---|
| `explain_plan` | Execution plan for a query |
| `session_info` | Current account, user, role, warehouse, database, schema |
| `active_queries` | Currently running queries |
| `query_history` | Recent queries by current user |
| `warehouse_load` | Load history for a warehouse |

## Security

- **Read-only by default** — writes blocked unless `SNOWFLAKE_MODE=readwrite`
- **SQL validation** — `query` only accepts SELECT/WITH/SHOW/DESCRIBE/EXPLAIN
- **Bind variables** — prevents SQL injection
- **No credentials in code** — everything via environment variables
- **Key-pair auth** — no password needed when using JWT

## Requirements

- Node.js >= 18
- Snowflake account

## License

MIT
