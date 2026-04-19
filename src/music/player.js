import ffmpegPath from "ffmpeg-static";
import {
  AudioPlayerStatus,
  VoiceConnectionStatus,
  createAudioPlayer,
  createAudioResource,
  entersState,
  joinVoiceChannel
} from "@discordjs/voice";
import { spawn } from "node:child_process";
import { createYouTubeStream } from "../utils/youtube.js";
import { deleteGuildQueue, ensureGuildQueue, getGuildQueue } from "./queue.js";

const reconnectMs = 5_000;

function createFfmpegTranscoder(stream) {
  if (!ffmpegPath) {
    throw new Error("ffmpeg-static binary path is unavailable.");
  }

  const ffmpeg = spawn(ffmpegPath, [
    "-i",
    "pipe:0",
    "-analyzeduration",
    "0",
    "-loglevel",
    "0",
    "-f",
    "s16le",
    "-ar",
    "48000",
    "-ac",
    "2",
    "pipe:1"
  ], { stdio: ["pipe", "pipe", "ignore"] });

  stream.on("error", () => {
    ffmpeg.kill("SIGKILL");
  });

  stream.pipe(ffmpeg.stdin);
  return ffmpeg.stdout;
}

function installPlayerListeners(guildId, queue) {
  queue.player.on(AudioPlayerStatus.Idle, async () => {
    queue.nowPlaying = null;
    await playNext(guildId);
  });

  queue.player.on("error", async (error) => {
    console.error(`[Player Error][${guildId}]`, error.message);
    queue.nowPlaying = null;
    await playNext(guildId);
  });
}

function installConnectionListeners(guildId, queue) {
  queue.connection.on(VoiceConnectionStatus.Disconnected, async () => {
    try {
      await Promise.race([
        entersState(queue.connection, VoiceConnectionStatus.Signalling, reconnectMs),
        entersState(queue.connection, VoiceConnectionStatus.Connecting, reconnectMs)
      ]);
    } catch {
      deleteGuildQueue(guildId);
    }
  });
}

async function playNext(guildId) {
  const queue = getGuildQueue(guildId);
  if (!queue) return;

  const nextSong = queue.songs.shift();
  if (!nextSong) {
    queue.nowPlaying = null;
    return;
  }

  queue.nowPlaying = nextSong;

  try {
    const streamData = await createYouTubeStream(nextSong.url);
    const transcoded = createFfmpegTranscoder(streamData.stream);
    const resource = createAudioResource(transcoded);
    queue.player.play(resource);
  } catch (error) {
    console.error(`[Stream Error][${guildId}]`, error.message);
    queue.nowPlaying = null;
    await playNext(guildId);
  }
}

async function ensureConnection(guildId, voiceChannel) {
  const queue = ensureGuildQueue(guildId);

  if (!queue.connection || queue.connection.joinConfig.channelId !== voiceChannel.id) {
    queue.connection = joinVoiceChannel({
      channelId: voiceChannel.id,
      guildId: voiceChannel.guild.id,
      adapterCreator: voiceChannel.guild.voiceAdapterCreator,
      selfDeaf: true
    });
    installConnectionListeners(guildId, queue);
  }

  await entersState(queue.connection, VoiceConnectionStatus.Ready, 20_000);
  return queue;
}

function ensurePlayer(guildId) {
  const queue = ensureGuildQueue(guildId);

  if (!queue.player) {
    queue.player = createAudioPlayer();
    installPlayerListeners(guildId, queue);
  }

  if (queue.connection) {
    queue.connection.subscribe(queue.player);
  }

  return queue;
}

export async function enqueueSong(guildId, voiceChannel, song) {
  const queue = await ensureConnection(guildId, voiceChannel);
  ensurePlayer(guildId);
  queue.songs.push(song);

  const isIdle = queue.player.state.status === AudioPlayerStatus.Idle;
  if (!queue.nowPlaying && isIdle) {
    await playNext(guildId);
  }

  return queue;
}

export function pauseSong(guildId) {
  const queue = getGuildQueue(guildId);
  if (!queue || !queue.player) return false;
  return queue.player.pause();
}

export function resumeSong(guildId) {
  const queue = getGuildQueue(guildId);
  if (!queue || !queue.player) return false;
  return queue.player.unpause();
}

export function skipSong(guildId) {
  const queue = getGuildQueue(guildId);
  if (!queue || !queue.player) return false;
  return queue.player.stop();
}

export function leaveChannel(guildId) {
  const queue = getGuildQueue(guildId);
  if (!queue) return false;
  deleteGuildQueue(guildId);
  return true;
}
