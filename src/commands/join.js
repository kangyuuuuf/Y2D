import {
  MessageFlags,
  PermissionsBitField,
  SlashCommandBuilder
} from "discord.js";
import {
  joinVoiceChannel,
  entersState,
  VoiceConnectionStatus,
} from "@discordjs/voice";

export const data = new SlashCommandBuilder()
  .setName("join")
  .setDescription("Test joining your current voice channel");

export async function execute(interaction) {
  const channel = interaction.member?.voice?.channel;
  if (!channel) {
    await interaction.reply({
      content: "先加入语音频道。",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const me = interaction.guild?.members?.me;
  if (!me) {
    await interaction.reply({
      content: "无法读取机器人成员信息，请稍后重试。",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const perms = channel.permissionsFor(me);
  const canView = perms?.has(PermissionsBitField.Flags.ViewChannel) ?? false;
  const canConnect = perms?.has(PermissionsBitField.Flags.Connect) ?? false;
  const canSpeak = perms?.has(PermissionsBitField.Flags.Speak) ?? false;

  if (!canView || !canConnect || !canSpeak) {
    await interaction.reply({
      content: [
        "机器人在该频道权限不足，无法加入。",
        `- ViewChannel: ${canView ? "✅" : "❌"}`,
        `- Connect: ${canConnect ? "✅" : "❌"}`,
        `- Speak: ${canSpeak ? "✅" : "❌"}`
      ].join("\n"),
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  await interaction.deferReply();

  try {
    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guild.id,
      adapterCreator: channel.guild.voiceAdapterCreator,
      selfDeaf: true,
    });

    connection.on("stateChange", (oldState, newState) => {
      console.log(`[JOIN TEST] ${oldState.status} -> ${newState.status}`);
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 20_000);

    await interaction.editReply(
      `成功加入语音频道并进入 Ready。\nchannel=${channel.name} (${channel.id})`
    );
  } catch (error) {
    console.error("[JOIN TEST ERROR]", error);
    await interaction.editReply(`加入失败: ${error.message}`);
  }
}