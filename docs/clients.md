# Configure mcp-snowflake-db in your AI client

This server uses **local MCP over stdio**. Run it on the same machine as the
client (or its selected execution environment), with database network access.
These samples are not URLs you can paste into web-only clients that require
a remote MCP server. Do not expose a database or its keys to make these examples work.

## 1. Prepare the server and credentials

The desktop samples use **Node.js 22+** and Node's `--env-file` option. From
this repository root:

```sh
npm ci
npm run build
```

1. Copy [database.env.example](examples/database.env.example) to a private
   location **outside** the repository. On macOS/Linux, use `chmod 600` on
   the completed file; on Windows, restrict its file permissions to your user.
2. Replace the placeholders in the environment file and the chosen client
   example. Use absolute paths to Node, the private env file, and the built
   `dist/index.js`. Use `command -v node` (macOS/Linux) or `where.exe node`
   (Windows) to find Node. Escape backslashes in JSON on Windows.
3. Keep the database user/role read-only and start with `readonly`. The
   MCP's mode is not a substitute for database grants.

For JWT authentication, use the absolute path to the PKCS#8 PEM private key.
Set `SNOWFLAKE_PASSPHRASE` only if the key is encrypted. For password
authentication, remove the key-path entry and set `SNOWFLAKE_PASSWORD`.
Use a role with read-only grants; set the warehouse/database/schema only when
needed and allowed for that role.

The published npm package is [`@maistechtecnologia/mcp-snowflake-db`](https://www.npmjs.com/package/@maistechtecnologia/mcp-snowflake-db). Run `npx --yes @maistechtecnologia/mcp-snowflake-db@1.0.0` with the database variables already present in the client environment, or keep using the local launcher.

## 2. Add the server to the client

Merge only the new server entry into existing configuration; do not replace
other servers. Never put real passwords, passphrases or keys in these examples.

| Client | Starter file | Where to add the entry |
|---|---|---|
| [Codex CLI / app / IDE extension](https://developers.openai.com/codex/mcp) | [Local TOML](examples/codex-local.toml) or [npm TOML](examples/codex-npm.toml) | User `~/.codex/config.toml` or trusted project `.codex/config.toml`; use one example, not both. |
| [Claude Code](https://code.claude.com/docs/en/mcp) | [Desktop JSON](examples/desktop-clients.json) | Project-root `.mcp.json`; approve the server when asked. Use a private user-scope configuration if paths should not appear in the project. |
| [Claude Desktop](https://modelcontextprotocol.io/docs/develop/connect-local-servers) | [Desktop JSON](examples/desktop-clients.json) | Settings → Developer → Edit Config. Fully quit and reopen after editing. |
| [Cursor](https://cursor.com/docs/context/mcp) | [Desktop JSON](examples/desktop-clients.json) | Project `.cursor/mcp.json` or user `~/.cursor/mcp.json`. |
| [VS Code / GitHub Copilot](https://code.visualstudio.com/docs/agents/reference/mcp-configuration) | [VS Code JSON](examples/vscode-mcp.json) | Workspace `.vscode/mcp.json` or run **MCP: Open User Configuration**. This client uses `servers`, not `mcpServers`. |
| [Gemini CLI](https://geminicli.com/docs/tools/mcp-server/) | [Gemini JSON](examples/gemini-settings.json) | `~/.gemini/settings.json` or project `.gemini/settings.json`. Leave tool approval enabled. |
| [Windsurf / Cascade](https://docs.windsurf.com/windsurf/cascade/mcp) | [Desktop JSON](examples/desktop-clients.json) | Open MCP settings or merge into `~/.codeium/windsurf/mcp_config.json`. |
| [JetBrains AI Assistant](https://www.jetbrains.com/help/ai-assistant/mcp.html) | [Desktop JSON](examples/desktop-clients.json) | Settings → Tools → AI Assistant → Model Context Protocol (MCP) → Add. Select stdio if the IDE asks. |

For Codex's npm example, `env_vars` forwards names from the environment of
the running Codex process; it does not load your shell profile or private
env file. If a GUI launch does not inherit those variables, use the local
Node template. Set only the variables needed for your authentication mode.

## 3. Verify the connection

- Check that the server is listed: `codex mcp list`, `claude mcp list` or
  `gemini mcp list`, or the client's MCP panel.
- If the only tool available is `snowflake_setup`, fix missing configuration
  before testing. If the server does not start, check the absolute paths and
  Node version. If startup works but the query fails, check network access,
  credentials and database grants.
- Use `query` with `SELECT 1 AS MCP_OK`. Expect one row with
  `MCP_OK = 1`. This test does not read business tables or write data.

Use a separate, deliberately configured database account for any write
workflow. Do not auto-approve write tools in clients that allow it.
