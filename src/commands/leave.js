import { MessageFlags, SlashCommandBuilder } from "discord.js";
import { leaveChannel } from "../music/player.js";

export const data = new SlashCommandBuilder()
  .setName("leave")
  .setDescription("Leave voice channel and clear queue");

export async function execute(interaction) {
  const memberChannel = interaction.member?.voice?.channel;
  if (!memberChannel) {
    await interaction.reply({
      content: "你需要先加入语音频道。",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const ok = leaveChannel(interaction.guildId);
  await interaction.reply(ok ? "已离开语音频道并清空队列。" : "机器人当前不在语音频道中。");
}
