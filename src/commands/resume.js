import { MessageFlags, SlashCommandBuilder } from "discord.js";
import { resumeSong } from "../music/player.js";

export const data = new SlashCommandBuilder()
  .setName("resume")
  .setDescription("Resume paused playback");

export async function execute(interaction) {
  const memberChannel = interaction.member?.voice?.channel;
  if (!memberChannel) {
    await interaction.reply({
      content: "你需要先加入语音频道。",
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  const ok = resumeSong(interaction.guildId);
  await interaction.reply(ok ? "已继续播放。" : "当前没有可继续的音频。");
}
