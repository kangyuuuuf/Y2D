import "dotenv/config";
import { REST, Routes } from "discord.js";
import * as playCommand from "./commands/play.js";
import * as pauseCommand from "./commands/pause.js";
import * as resumeCommand from "./commands/resume.js";
import * as skipCommand from "./commands/skip.js";
import * as leaveCommand from "./commands/leave.js";
import * as queueCommand from "./commands/queue.js";

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;

if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) {
  throw new Error("Missing required env vars: DISCORD_TOKEN, CLIENT_ID, GUILD_ID");
}

const commands = [
  playCommand.data.toJSON(),
  pauseCommand.data.toJSON(),
  resumeCommand.data.toJSON(),
  skipCommand.data.toJSON(),
  leaveCommand.data.toJSON(),
  queueCommand.data.toJSON()
];

const rest = new REST({ version: "10" }).setToken(DISCORD_TOKEN);

try {
  await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), {
    body: commands
  });
  console.log("Slash commands registered successfully.");
} catch (error) {
  console.error("Failed to register commands:", error);
  process.exitCode = 1;
}
