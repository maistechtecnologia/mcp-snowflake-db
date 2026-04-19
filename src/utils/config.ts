export interface SnowflakeConfig {
  account: string;
  user: string;
  privateKeyPath?: string;
  privateKeyPassphrase?: string;
  password?: string;
  warehouse?: string;
  database?: string;
  schema?: string;
  role?: string;
  authenticator: "SNOWFLAKE_JWT" | "SNOWFLAKE";
  mode: "readonly" | "readwrite";
  maxRows: number;
  clientSessionKeepAlive: boolean;
}

export type ConfigResult =
  | { ok: true; config: SnowflakeConfig }
  | { ok: false; missingVars: string[]; message: string };

export const SETUP_INSTRUCTIONS = `
=== mcp-snowflake-db: Configuration Required ===

This MCP server requires environment variables to connect to Snowflake.

Required variables:
  SNOWFLAKE_ACCOUNT          Account locator (e.g. khb56279.us-east-1)
  SNOWFLAKE_USER             Username (e.g. MY_SERVICE_USER)

Authentication (choose one):
  SNOWFLAKE_PRIVATE_KEY_PATH  Path to .p8 PKCS#8 PEM private key (recommended)
  SNOWFLAKE_PASSPHRASE        Passphrase for encrypted private key
  -- OR --
  SNOWFLAKE_PASSWORD          Password (fallback)

Optional variables:
  SNOWFLAKE_WAREHOUSE        Default warehouse
  SNOWFLAKE_DATABASE         Default database
  SNOWFLAKE_SCHEMA           Default schema
  SNOWFLAKE_ROLE             Default role
  SNOWFLAKE_MODE             readonly (default) or readwrite
  SNOWFLAKE_MAX_ROWS         Max rows per query result (default: 1000)

Configuration example for Claude Code / Claude Desktop (settings.json or claude_desktop_config.json):

{
  "mcpServers": {
    "snowflake": {
      "command": "node",
      "args": ["/path/to/mcp-snowflake-db/dist/index.js"],
      "env": {
        "SNOWFLAKE_ACCOUNT": "khb56279.us-east-1",
        "SNOWFLAKE_USER": "YOUR_USER",
        "SNOWFLAKE_PRIVATE_KEY_PATH": "/path/to/rsa_key.p8",
        "SNOWFLAKE_PASSPHRASE": "your_passphrase",
        "SNOWFLAKE_WAREHOUSE": "MY_WAREHOUSE",
        "SNOWFLAKE_DATABASE": "MY_DATABASE",
        "SNOWFLAKE_SCHEMA": "PUBLIC",
        "SNOWFLAKE_MODE": "readonly"
      }
    }
  }
}

Generating a key pair:

  openssl genrsa 2048 | openssl pkcs8 -topk8 -v2 aes-256-cbc -out rsa_key.p8
  openssl rsa -in rsa_key.p8 -pubout -out rsa_key.pub

Register the public key on the Snowflake user:

  ALTER USER my_user SET RSA_PUBLIC_KEY='MIIBIjANBgk...';
`.trim();

export function loadConfig(): ConfigResult {
  const account = process.env.SNOWFLAKE_ACCOUNT;
  const user = process.env.SNOWFLAKE_USER;
  const privateKeyPath = normalizePath(process.env.SNOWFLAKE_PRIVATE_KEY_PATH);
  const password = process.env.SNOWFLAKE_PASSWORD;

  const missingVars: string[] = [];
  if (!account) missingVars.push("SNOWFLAKE_ACCOUNT");
  if (!user) missingVars.push("SNOWFLAKE_USER");
  if (!privateKeyPath && !password) {
    missingVars.push("SNOWFLAKE_PRIVATE_KEY_PATH or SNOWFLAKE_PASSWORD");
  }

  if (missingVars.length > 0) {
    return {
      ok: false,
      missingVars,
      message: `Missing environment variables: ${missingVars.join(", ")}\n\n${SETUP_INSTRUCTIONS}`,
    };
  }

  const privateKeyPassphrase = process.env.SNOWFLAKE_PASSPHRASE;

  const authenticator: "SNOWFLAKE_JWT" | "SNOWFLAKE" = privateKeyPath
    ? "SNOWFLAKE_JWT"
    : "SNOWFLAKE";

  const rawMode = process.env.SNOWFLAKE_MODE?.toLowerCase();
  const mode: "readonly" | "readwrite" =
    rawMode === "readwrite" ? "readwrite" : "readonly";

  const maxRowsRaw = parseInt(process.env.SNOWFLAKE_MAX_ROWS || "1000", 10);
  const maxRows = isNaN(maxRowsRaw) ? 1000 : maxRowsRaw;

  return {
    ok: true,
    config: {
      account: account!,
      user: user!,
      privateKeyPath,
      privateKeyPassphrase,
      password,
      warehouse: process.env.SNOWFLAKE_WAREHOUSE,
      database: process.env.SNOWFLAKE_DATABASE,
      schema: process.env.SNOWFLAKE_SCHEMA,
      role: process.env.SNOWFLAKE_ROLE,
      authenticator,
      mode,
      maxRows,
      clientSessionKeepAlive:
        (process.env.SNOWFLAKE_KEEP_ALIVE || "true").toLowerCase() === "true",
    },
  };
}

function normalizePath(p: string | undefined): string | undefined {
  if (!p) return undefined;
  let s = p.trim();
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    s = s.slice(1, -1).trim();
  }
  return s.length === 0 ? undefined : s;
}
