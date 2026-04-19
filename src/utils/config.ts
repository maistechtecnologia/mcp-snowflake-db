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
=== mcp-snowflake-db: Configuracao necessaria ===

Este MCP server precisa de variaveis de ambiente para conectar ao Snowflake.

Variaveis obrigatorias:
  SNOWFLAKE_ACCOUNT          Account locator (ex: khb56279.us-east-1)
  SNOWFLAKE_USER             Usuario (ex: SMIPI@GRUPOEQUATORIALENERGIA.ONMICROSOFT.COM)

Autenticacao (escolha uma):
  SNOWFLAKE_PRIVATE_KEY_PATH  Caminho para chave .p8 PKCS#8 PEM (recomendado)
  SNOWFLAKE_PASSPHRASE        Passphrase da chave (se encrypted)
  -- OU --
  SNOWFLAKE_PASSWORD          Password (fallback)

Variaveis opcionais:
  SNOWFLAKE_WAREHOUSE        Warehouse padrao (ex: WH_EQTLINFO)
  SNOWFLAKE_DATABASE         Database padrao (ex: EQTLINFO_HML)
  SNOWFLAKE_SCHEMA           Schema padrao (ex: EQTL_MA)
  SNOWFLAKE_ROLE             Role padrao
  SNOWFLAKE_MODE             readonly (padrao) ou readwrite
  SNOWFLAKE_MAX_ROWS         Max linhas por query (padrao: 1000)

Como configurar no Claude Code / Claude Desktop (settings.json ou claude_desktop_config.json):

{
  "mcpServers": {
    "snowflake": {
      "command": "node",
      "args": ["/caminho/para/mcp-snowflake-db/dist/index.js"],
      "env": {
        "SNOWFLAKE_ACCOUNT": "khb56279.us-east-1",
        "SNOWFLAKE_USER": "SEU_USUARIO",
        "SNOWFLAKE_PRIVATE_KEY_PATH": "/caminho/para/rsa_key.p8",
        "SNOWFLAKE_PASSPHRASE": "sua_passphrase",
        "SNOWFLAKE_WAREHOUSE": "WH_EQTLINFO",
        "SNOWFLAKE_DATABASE": "EQTLINFO_HML",
        "SNOWFLAKE_SCHEMA": "EQTL_MA",
        "SNOWFLAKE_MODE": "readonly"
      }
    }
  }
}

Para gerar o par de chaves (mesmo padrao do sigma backend):

  openssl genrsa 2048 | openssl pkcs8 -topk8 -v2 aes-256-cbc -out rsa_key.p8
  openssl rsa -in rsa_key.p8 -pubout -out rsa_key.pub

Registrar a chave publica no Snowflake:

  ALTER USER seu_usuario SET RSA_PUBLIC_KEY='MIIBIjANBgk...';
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
    missingVars.push("SNOWFLAKE_PRIVATE_KEY_PATH ou SNOWFLAKE_PASSWORD");
  }

  if (missingVars.length > 0) {
    return {
      ok: false,
      missingVars,
      message: `Variaveis de ambiente nao configuradas: ${missingVars.join(", ")}\n\n${SETUP_INSTRUCTIONS}`,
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
