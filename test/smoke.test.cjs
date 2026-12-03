const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = require("@modelcontextprotocol/sdk/client/stdio.js");
const path = require("node:path");

test("starts over stdio and presents setup without credentials", { timeout: 10000 }, async () => {
  const env = Object.fromEntries(Object.entries(process.env)
    .filter(([name]) => !name.startsWith("SNOWFLAKE_")));
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [path.join(__dirname, "../dist/index.js")],
    env,
    stderr: "pipe",
  });
  const client = new Client({ name: "smoke-test", version: "1.0.0" });
  const errors = [];
  client.onerror = (error) => errors.push(error);
  try {
    await client.connect(transport);
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map(({ name }) => name), ["snowflake_setup"]);
    const setup = await client.callTool({ name: "snowflake_setup", arguments: {} });
    assert.match(setup.content[0].text, /SNOWFLAKE_ACCOUNT/);
    assert.deepEqual(errors, []);
  } finally {
    await client.close();
  }
});
