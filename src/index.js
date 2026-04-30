import dotenv from "dotenv";
import {
  Client,
  Collection,
  Events,
  GatewayIntentBits,
  MessageFlags
} from "discord.js";
import * as playCommand from "./commands/play.js";
import * as pauseCommand from "./commands/pause.js";
import * as resumeCommand from "./commands/resume.js";
import * as skipCommand from "./commands/skip.js";
import * as leaveCommand from "./commands/leave.js";
import * as queueCommand from "./commands/queue.js";
import * as diagCommand from "./commands/diag.js";
import * as joinCommand from "./commands/join.js";

dotenv.config({ override: true });

const { DISCORD_TOKEN, ALLOWED_USER_ID } = process.env;
const allowedUserIds = new Set(
  String(ALLOWED_USER_ID || "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
);

if (!DISCORD_TOKEN || allowedUserIds.size === 0) {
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
  queueCommand,
  diagCommand,
  joinCommand
];

function isUnknownInteractionError(error) {
  return error?.code === 10062 || String(error?.message || "").includes("Unknown interaction");
}

async function replyCommandFailure(interaction, message) {
  try {
    if (interaction.deferred || interaction.replied) {
      await interaction.editReply(message);
    } else {
      await interaction.reply({
        content: message,
        flags: MessageFlags.Ephemeral
      });
    }
  } catch (replyError) {
    if (isUnknownInteractionError(replyError)) {
      console.warn(
        `[Interaction Expired][${interaction.commandName}] failed to send error reply: ${replyError.message}`
      );
      return;
    }

    console.error(
      `[Interaction Reply Error][${interaction.commandName}]`,
      replyError
    );
  }
}

client.commands = new Collection();
for (const command of commandModules) {
  client.commands.set(command.data.name, command);
}

client.once(Events.ClientReady, (readyClient) => {
  console.log(`Logged in as ${readyClient.user.tag}`);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (!allowedUserIds.has(interaction.user.id)) {
    // Allow-list mode: silently ignore users outside ALLOWED_USER_ID.
    return;
  }

  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(`[Command Error][${interaction.commandName}]`, error);
    await replyCommandFailure(interaction, "命令执行失败，请稍后重试。");
  }
});
client.on("voiceStateUpdate", (oldState, newState) => {
  console.log("[voiceStateUpdate]", {
    userId: newState.id,
    guildId: newState.guild?.id,
    channelId: newState.channelId,
    member: newState.member?.user?.tag,
  });
});

client.ws.on("VOICE_SERVER_UPDATE", (data) => {
  console.log("[VOICE_SERVER_UPDATE]", data);
});

client.login(DISCORD_TOKEN);
