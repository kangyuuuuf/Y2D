import { SlashCommandBuilder } from "discord.js";
import { enqueueSong } from "../music/player.js";
import { resolveSong } from "../utils/youtube.js";

export const data = new SlashCommandBuilder()
  .setName("play")
  .setDescription("Play YouTube audio by URL or search text")
  .addStringOption((option) =>
    option
      .setName("query")
      .setDescription("YouTube URL or search keywords")
      .setRequired(true)
  );

export async function execute(interaction) {
  const memberChannel = interaction.member?.voice?.channel;
  if (!memberChannel) {
    await interaction.reply({
      content: "你需要先加入一个语音频道。",
      ephemeral: true
    });
    return;
  }

  const query = interaction.options.getString("query", true);

  await interaction.deferReply();

  try {
    const song = await resolveSong(query);
    const queue = await enqueueSong(interaction.guildId, memberChannel, song);

    const isNowPlaying =
      queue.nowPlaying && queue.nowPlaying.url === song.url && queue.songs.length === 0;

    await interaction.editReply(
      isNowPlaying
        ? `正在播放: **${song.title}** (${song.duration})`
        : `已加入队列: **${song.title}** (${song.duration})\n当前队列长度: ${queue.songs.length}`
    );
  } catch (error) {
    await interaction.editReply(`播放失败: ${error.message}`);
  }
}
