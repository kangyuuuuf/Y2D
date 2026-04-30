import { MessageFlags, PermissionsBitField, SlashCommandBuilder } from "discord.js";
import { getGuildQueue } from "../music/queue.js";

function boolIcon(value) {
  return value ? "✅" : "❌";
}

export const data = new SlashCommandBuilder()
  .setName("diag")
  .setDescription("诊断当前语音频道权限与连接状态");

export async function execute(interaction) {
  const memberChannel = interaction.member?.voice?.channel;
  if (!memberChannel) {
    await interaction.reply({
      content: "你需要先加入一个语音频道，再执行 /diag。",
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

  const perms = memberChannel.permissionsFor(me);
  const canView = perms?.has(PermissionsBitField.Flags.ViewChannel) ?? false;
  const canConnect = perms?.has(PermissionsBitField.Flags.Connect) ?? false;
  const canSpeak = perms?.has(PermissionsBitField.Flags.Speak) ?? false;

  const queue = getGuildQueue(interaction.guildId);
  const queueChannelId = queue?.connection?.joinConfig?.channelId ?? "none";
  const voiceStatus = queue?.connection?.state?.status ?? "none";
  const playerStatus = queue?.player?.state?.status ?? "none";
  const isInSameChannel = queueChannelId === memberChannel.id;

  const nowPlayingTitle = queue?.nowPlaying?.title ?? "none";
  const queuedCount = queue?.songs?.length ?? 0;

  const lines = [
    `频道: **${memberChannel.name}** (${memberChannel.id})`,
    "",
    "权限检查",
    `- ViewChannel: ${boolIcon(canView)}`,
    `- Connect: ${boolIcon(canConnect)}`,
    `- Speak: ${boolIcon(canSpeak)}`,
    "",
    "连接检查",
    `- queue 存在: ${boolIcon(Boolean(queue))}`,
    `- connection.status: \`${voiceStatus}\``,
    `- player.status: \`${playerStatus}\``,
    `- bot 在同一频道: ${boolIcon(isInSameChannel)}`,
    "",
    "播放检查",
    `- nowPlaying: ${nowPlayingTitle}`,
    `- queued songs: ${queuedCount}`
  ];

  await interaction.reply({
    content: lines.join("\n"),
    flags: MessageFlags.Ephemeral
  });
}
