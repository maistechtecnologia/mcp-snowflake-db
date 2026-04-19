# mcp-snowflake-db

MCP server for **Snowflake** — explore schemas, run queries, write data, and inspect warehouses.

Supports **key-pair JWT authentication** with `.p8` (PKCS#8 PEM) keys, encrypted or plain — the same scheme used by the `eqtl-sigma-backend` Java application. Falls back to password auth when no private key is provided.

Works with Claude Desktop, Claude Code, and any MCP client.

## Tools

### Exploration
- `list_databases` — list all databases
- `list_schemas` — list schemas in a database
- `list_tables` — list tables / views in a schema
- `describe_table` — columns, primary keys, foreign keys
- `list_warehouses` — list warehouses

### Query / Write
- `query` — SELECT / WITH / SHOW / DESCRIBE / EXPLAIN (always allowed)
- `execute` — INSERT / UPDATE / DELETE / MERGE / COPY (requires `SNOWFLAKE_MODE=readwrite`)
- `ddl` — CREATE / ALTER / DROP / TRUNCATE / GRANT / REVOKE / USE (requires `SNOWFLAKE_MODE=readwrite`)

### DBA / Observability
- `explain_plan` — execution plan (`EXPLAIN USING TEXT`)
- `session_info` — current account / user / role / warehouse / db / schema
- `active_queries` — currently running queries
- `query_history` — recent queries by current user
- `warehouse_load` — load history for a warehouse

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `SNOWFLAKE_ACCOUNT` | yes | Account locator, e.g. `khb56279.us-east-1` |
| `SNOWFLAKE_USER` | yes | Username |
| `SNOWFLAKE_PRIVATE_KEY_PATH` | yes (JWT) | Path to `.p8` PKCS#8 PEM private key |
| `SNOWFLAKE_PASSPHRASE` | if encrypted | Passphrase for encrypted private key |
| `SNOWFLAKE_PASSWORD` | yes (fallback) | Password — used only when no private key |
| `SNOWFLAKE_WAREHOUSE` | no | Default warehouse |
| `SNOWFLAKE_DATABASE` | no | Default database |
| `SNOWFLAKE_SCHEMA` | no | Default schema |
| `SNOWFLAKE_ROLE` | no | Default role |
| `SNOWFLAKE_MODE` | no | `readonly` (default) or `readwrite` |
| `SNOWFLAKE_MAX_ROWS` | no | Max rows per query result (default 1000) |
| `SNOWFLAKE_KEEP_ALIVE` | no | `true` (default) — keep session alive |

## Generating a key pair (matches sigma backend)

```bash
# Encrypted private key (PKCS#8 PEM)
openssl genrsa 2048 | openssl pkcs8 -topk8 -v2 aes-256-cbc -out rsa_key.p8

# Public key to register on Snowflake user
openssl rsa -in rsa_key.p8 -pubout -out rsa_key.pub
```

Register the public key on the Snowflake user:

```sql
ALTER USER my_user SET RSA_PUBLIC_KEY='MIIBIjANBgk...';
```

The startup logs print the SHA-256 fingerprint of the derived public key so you can compare it to:

```sql
DESC USER my_user;
-- column RSA_PUBLIC_KEY_FP
```

## Install / Build

```bash
npm install
npm run build
```

## Claude Desktop / Claude Code config

```json
{
  "mcpServers": {
    "snowflake": {
      "command": "node",
      "args": ["/absolute/path/to/mcp-snowflake-db/dist/index.js"],
      "env": {
        "SNOWFLAKE_ACCOUNT": "khb56279.us-east-1",
        "SNOWFLAKE_USER": "SMIPI@GRUPOEQUATORIALENERGIA.ONMICROSOFT.COM",
        "SNOWFLAKE_PRIVATE_KEY_PATH": "/Users/me/.snowflake/rsa_key.p8",
        "SNOWFLAKE_PASSPHRASE": "...",
        "SNOWFLAKE_WAREHOUSE": "WH_EQTLINFO",
        "SNOWFLAKE_DATABASE": "EQTLINFO_HML",
        "SNOWFLAKE_SCHEMA": "EQTL_MA",
        "SNOWFLAKE_MODE": "readonly"
      }
    }
  }
}
```
