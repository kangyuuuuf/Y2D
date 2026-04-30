import { MessageFlags, SlashCommandBuilder } from "discord.js";
import { skipSong } from "../music/player.js";

export const data = new SlashCommandBuilder()
  .setName("skip")
  .setDescription("Skip current song");

export async function execute(interaction) {
  const memberChannel = interaction.member?.voice?.channel;
  if (!memberChannel) {
    await interaction.reply({
      content: "你需要先加入语音频道。",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const ok = skipSong(interaction.guildId);
  await interaction.reply(ok ? "已跳过当前歌曲。" : "当前没有可跳过的歌曲。");
}
