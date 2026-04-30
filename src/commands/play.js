import { MessageFlags, SlashCommandBuilder } from "discord.js";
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
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const query = interaction.options.getString("query", true);
  console.log(`[/play] query="${query}" guildId=${interaction.guildId} userId=${interaction.user.id}`);
  console.log(`[/play] memberChannel id=${memberChannel.id} name="${memberChannel.name}"`);

  await interaction.deferReply();

  try {
    const song = await resolveSong(query);
    console.log(`[/play] resolved song title="${song.title}" url=${song.url} duration=${song.duration}`);
    const { queue, startedNow, playbackStarted } = await enqueueSong(
      interaction.guildId,
      memberChannel,
      song
    );

    const isNowPlaying =
      queue.nowPlaying && queue.nowPlaying.url === song.url && queue.songs.length === 0;

    if (isNowPlaying && startedNow) {
      if (playbackStarted) {
        await interaction.editReply(`正在播放: **${song.title}** (${song.duration})`);
      } else {
        await interaction.editReply(
          `已开始连接语音与缓冲音频: **${song.title}** (${song.duration})\n如果 5-10 秒仍无声音，请检查频道权限（Connect/Speak）。`
        );
      }
      return;
    }

    await interaction.editReply(
      `已加入队列: **${song.title}** (${song.duration})\n当前队列长度: ${queue.songs.length}`
    );
  } catch (error) {
    const name = error?.name || "Error";
    const code = error?.code ? ` code=${error.code}` : "";
    const message = error?.message || String(error);
    const stackFirstLine = error?.stack?.split("\n")?.[0] || "No stack";
    console.error(`[/play] failed ${name}${code}: ${message}`);
    console.error(`[/play] stack: ${stackFirstLine}`);
    await interaction.editReply(`播放失败: ${error.message}`);
  }
}
