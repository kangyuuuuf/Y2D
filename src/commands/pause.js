import { MessageFlags, SlashCommandBuilder } from "discord.js";
import { pauseSong } from "../music/player.js";

export const data = new SlashCommandBuilder()
  .setName("pause")
  .setDescription("Pause current playback");

export async function execute(interaction) {
  const memberChannel = interaction.member?.voice?.channel;
  if (!memberChannel) {
    await interaction.reply({
      content: "你需要先加入语音频道。",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const ok = pauseSong(interaction.guildId);
  await interaction.reply(ok ? "已暂停。" : "当前没有可暂停的音频。");
}
