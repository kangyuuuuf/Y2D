import "dotenv/config";
import { Client, Collection, Events, GatewayIntentBits } from "discord.js";
import * as playCommand from "./commands/play.js";
import * as pauseCommand from "./commands/pause.js";
import * as resumeCommand from "./commands/resume.js";
import * as skipCommand from "./commands/skip.js";
import * as leaveCommand from "./commands/leave.js";
import * as queueCommand from "./commands/queue.js";

const { DISCORD_TOKEN, ALLOWED_USER_ID } = process.env;

if (!DISCORD_TOKEN || !ALLOWED_USER_ID) {
  throw new Error("Missing required env vars: DISCORD_TOKEN, ALLOWED_USER_ID");
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates]
});

const commandModules = [
  playCommand,
  pauseCommand,
  resumeCommand,
  skipCommand,
  leaveCommand,
  queueCommand
];

client.commands = new Collection();
for (const command of commandModules) {
  client.commands.set(command.data.name, command);
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (interaction.user.id !== ALLOWED_USER_ID) {
    // Single-user mode: silently ignore all other users.
    return;
  }

  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(`[Command Error][${interaction.commandName}]`, error);

    const message = "命令执行失败，请稍后重试。";
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(message);
    } else {
      await interaction.reply({ content: message, ephemeral: true });
    }
  }
});

client.login(DISCORD_TOKEN);
