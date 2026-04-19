import { SlashCommandBuilder } from "discord.js";
import { listGuildQueue } from "../music/queue.js";

export const data = new SlashCommandBuilder()
  .setName("queue")
  .setDescription("Show now playing and queued songs");

export async function execute(interaction) {
  const queue = listGuildQueue(interaction.guildId);
  if (!queue || (!queue.nowPlaying && queue.songs.length === 0)) {
    await interaction.reply("当前队列为空。");
    return;
  }

  const lines = [];

  if (queue.nowPlaying) {
    lines.push(`正在播放: **${queue.nowPlaying.title}** (${queue.nowPlaying.duration})`);
  }

  if (queue.songs.length) {
    const queueLines = queue.songs
      .slice(0, 10)
      .map((song, idx) => `${idx + 1}. ${song.title} (${song.duration})`);
    lines.push("待播列表:");
    lines.push(...queueLines);

    if (queue.songs.length > 10) {
      lines.push(`... 还有 ${queue.songs.length - 10} 首`);
    }
  }

  await interaction.reply(lines.join("\n"));
}
