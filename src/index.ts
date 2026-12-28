#!/usr/bin/env node
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createApp, VERSION } from "./server.ts";

if (process.argv.includes("--version")) {
  console.log(VERSION);
} else {
  serveStdio(createApp());
}
