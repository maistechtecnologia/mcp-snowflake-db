const READ_ONLY_PREFIXES = ["SELECT", "WITH", "EXPLAIN", "SHOW", "DESC", "DESCRIBE"];
const WRITE_PREFIXES = ["INSERT", "UPDATE", "DELETE", "MERGE", "COPY", "PUT", "GET", "REMOVE"];
const DDL_PREFIXES = [
  "CREATE",
  "ALTER",
  "DROP",
  "TRUNCATE",
  "RENAME",
  "COMMENT",
  "GRANT",
  "REVOKE",
  "USE",
];

function getFirstKeyword(sql: string): string {
  return sql.trimStart().split(/\s+/)[0]?.toUpperCase() ?? "";
}

export function isReadOnlySQL(sql: string): boolean {
  return READ_ONLY_PREFIXES.includes(getFirstKeyword(sql));
}

export function isWriteSQL(sql: string): boolean {
  return WRITE_PREFIXES.includes(getFirstKeyword(sql));
}

export function isDDL(sql: string): boolean {
  return DDL_PREFIXES.includes(getFirstKeyword(sql));
}

export function classifySQL(sql: string): "read" | "write" | "ddl" | "unknown" {
  if (isReadOnlySQL(sql)) return "read";
  if (isWriteSQL(sql)) return "write";
  if (isDDL(sql)) return "ddl";
  return "unknown";
}
