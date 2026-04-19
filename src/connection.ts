import snowflake from "snowflake-sdk";
import * as fs from "node:fs";
import * as path from "node:path";
import * as crypto from "node:crypto";
import { SnowflakeConfig } from "./utils/config.js";

let pool: snowflake.Pool<snowflake.Connection> | null = null;

export async function initPool(config: SnowflakeConfig): Promise<void> {
  const connectionOptions: snowflake.ConnectionOptions = {
    account: config.account,
    username: config.user,
    authenticator: config.authenticator,
    clientSessionKeepAlive: config.clientSessionKeepAlive,
    application: "mcp-snowflake-db",
  };

  if (config.warehouse) connectionOptions.warehouse = config.warehouse;
  if (config.database) connectionOptions.database = config.database;
  if (config.schema) connectionOptions.schema = config.schema;
  if (config.role) connectionOptions.role = config.role;

  if (config.authenticator === "SNOWFLAKE_JWT") {
    if (!config.privateKeyPath) {
      throw new Error("SNOWFLAKE_PRIVATE_KEY_PATH is required for JWT auth");
    }
    const pem = loadPrivateKeyPem(
      config.privateKeyPath,
      config.privateKeyPassphrase
    );
    connectionOptions.privateKey = pem;

    try {
      const fingerprint = computePublicKeyFingerprint(pem);
      console.error(
        `Derived Snowflake public key fingerprint (SHA-256): SHA256:${fingerprint}`
      );
    } catch (err) {
      console.error(
        `Could not derive public key fingerprint: ${(err as Error).message}`
      );
    }
  } else {
    if (!config.password) {
      throw new Error("SNOWFLAKE_PASSWORD is required for password auth");
    }
    connectionOptions.password = config.password;
  }

  pool = snowflake.createPool(connectionOptions, {
    max: 5,
    min: 1,
  });

  console.error(
    `Snowflake connection pool created (account: ${config.account}, mode: ${config.mode}, auth: ${config.authenticator})`
  );
}

export async function withConnection<T>(
  fn: (conn: snowflake.Connection) => Promise<T>
): Promise<T> {
  if (!pool) {
    throw new Error("Connection pool not initialized");
  }
  return pool.use(fn);
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.drain();
    await pool.clear();
    pool = null;
  }
}

export interface ExecuteResult {
  rows: any[];
  columns: { name: string; type: string }[];
  rowCount: number;
}

export function executeStatement(
  conn: snowflake.Connection,
  sqlText: string,
  binds?: any[],
  maxRows?: number
): Promise<ExecuteResult> {
  return new Promise((resolve, reject) => {
    conn.execute({
      sqlText,
      binds: binds as snowflake.Binds | undefined,
      complete: (err, stmt, rows) => {
        if (err) return reject(err);
        const columns =
          stmt
            .getColumns()
            ?.map((c) => ({ name: c.getName(), type: c.getType() })) ?? [];
        const allRows = rows ?? [];
        const sliced =
          typeof maxRows === "number" && maxRows > 0
            ? allRows.slice(0, maxRows)
            : allRows;
        resolve({ rows: sliced, columns, rowCount: sliced.length });
      },
    });
  });
}

function loadPrivateKeyPem(
  keyPath: string,
  passphrase: string | undefined
): string {
  const resolved = path.isAbsolute(keyPath)
    ? keyPath
    : path.resolve(process.cwd(), keyPath);

  if (!fs.existsSync(resolved)) {
    throw new Error(`Private key file not found: ${resolved}`);
  }

  const raw = fs.readFileSync(resolved, "utf8");
  const isEncrypted = raw.includes("BEGIN ENCRYPTED PRIVATE KEY");

  if (isEncrypted) {
    if (!passphrase) {
      throw new Error(
        `Private key is encrypted but SNOWFLAKE_PASSPHRASE was not provided`
      );
    }
    const keyObj = crypto.createPrivateKey({
      key: raw,
      format: "pem",
      passphrase,
    });
    return keyObj.export({ type: "pkcs8", format: "pem" }).toString();
  }

  const keyObj = crypto.createPrivateKey({ key: raw, format: "pem" });
  return keyObj.export({ type: "pkcs8", format: "pem" }).toString();
}

function computePublicKeyFingerprint(privateKeyPem: string): string {
  const privateKey = crypto.createPrivateKey({
    key: privateKeyPem,
    format: "pem",
  });
  const publicKey = crypto.createPublicKey(privateKey);
  const der = publicKey.export({ type: "spki", format: "der" });
  return crypto.createHash("sha256").update(der).digest("base64");
}
