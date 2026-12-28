import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { Client as OldClient } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport as OldTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const command = { command: process.execPath, args: ["src/index.ts"] };
const names = ["find_photos", "more_photos", "get_photos"];

test("works with a current MCP client", async () => {
  const client = new Client({ name: "new", version: "1" });
  await client.connect(new StdioClientTransport(command));
  assert.deepEqual(
    (await client.listTools()).tools.map((t) => t.name),
    names,
  );
  assert.equal((await client.callTool({ name: "get_photos", arguments: { photos: ["A1"] } })).isError, true);
  await client.close();
});

test("works with an older MCP client", async () => {
  const client = new OldClient({ name: "old", version: "1" });
  await client.connect(new OldTransport(command));
  assert.deepEqual(
    (await client.listTools()).tools.map((t) => t.name),
    names,
  );
  assert.match(client.getInstructions() ?? "", /numbered picture/);
  assert.equal((await client.callTool({ name: "get_photos", arguments: { photos: ["A1"] } })).isError, true);
  await client.close();
});

test("stops when the agent disconnects, and prints nothing of its own", { timeout: 10_000 }, async () => {
  const child = spawn(command.command, command.args, { stdio: ["pipe", "pipe", "inherit"] });
  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stdin.end();
  const [code] = await once(child, "exit");
  assert.deepEqual([code, output], [0, ""]);
});
