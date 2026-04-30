import "dotenv/config";
import { REST, Routes } from "discord.js";
import * as playCommand from "./commands/play.js";
import * as pauseCommand from "./commands/pause.js";
import * as resumeCommand from "./commands/resume.js";
import * as skipCommand from "./commands/skip.js";
import * as leaveCommand from "./commands/leave.js";
import * as queueCommand from "./commands/queue.js";
import * as diagCommand from "./commands/diag.js";
import * as joinCommand from "./commands/join.js";

const { DISCORD_TOKEN, CLIENT_ID } = process.env;

if (!DISCORD_TOKEN || !CLIENT_ID) {
  throw new Error("Missing required env vars: DISCORD_TOKEN, CLIENT_ID");
}

const commands = [
  playCommand.data.toJSON(),
  pauseCommand.data.toJSON(),
  resumeCommand.data.toJSON(),
  skipCommand.data.toJSON(),
  leaveCommand.data.toJSON(),
  queueCommand.data.toJSON(),
  diagCommand.data.toJSON(),
  joinCommand.data.toJSON()
];

const rest = new REST({ version: "10" }).setToken(DISCORD_TOKEN);
const guildIds = (process.env.GUILD_IDS || process.env.GUILD_ID || "")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);

try {
  if (guildIds.length > 0) {
    for (const guildId of guildIds) {
      await rest.put(Routes.applicationGuildCommands(CLIENT_ID, guildId), {
        body: commands
      });
      console.log(`Guild commands registered: guildId=${guildId}`);
    }
  } else {
    await rest.put(Routes.applicationCommands(CLIENT_ID), {
      body: commands
    });
    console.log("Global commands registered successfully (may take time to propagate).");
  }
} catch (error) {
  console.error("Failed to register commands:", error);
  process.exitCode = 1;
}
