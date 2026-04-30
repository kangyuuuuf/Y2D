import ffmpegPath from "ffmpeg-static";
import {
  AudioPlayerStatus,
  StreamType,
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
const connectTimeoutMs = 20_000;
const playbackStartTimeoutMs = 8_000;

function describeError(error) {
  if (!error) return "Unknown error";
  const name = error.name || "Error";
  const code = error.code ? ` code=${error.code}` : "";
  const message = error.message || String(error);
  return `${name}${code}: ${message}`;
}

function toUserFriendlyError(error, fallbackMessage) {
  const message = error?.message || "";
  if (error?.code === "ABORT_ERR" || error?.name === "AbortError") {
    return new Error(
      "语音连接建立超时（AbortError）。请确认机器人有 Connect/Speak 权限，且当前频道未限制机器人加入。"
    );
  }

  if (message.includes("timed out") || message.includes("Timeout")) {
    return new Error(
      "语音连接超时。请确认机器人有 Connect/Speak 权限，且你所在语音频道允许机器人加入。"
    );
  }

  if (message) {
    return new Error(`${fallbackMessage}: ${message}`);
  }

  return new Error(fallbackMessage);
}

function createFfmpegTranscoder(stream) {
  if (!ffmpegPath) {
    throw new Error("ffmpeg-static binary path is unavailable.");
  }

  const ffmpeg = spawn(ffmpegPath, [
    "-i",
    "pipe:0",
    "-vn",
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

  ffmpeg.stdin.on("error", (error) => {
    // When upstream ends early, ffmpeg stdin can emit EPIPE; this is expected.
    if (error?.code === "EPIPE") return;
    console.warn(`[FFmpeg stdin error] ${describeError(error)}`);
  });

  stream.pipe(ffmpeg.stdin);
  return {
    stream: ffmpeg.stdout,
    process: ffmpeg,
  };
}

function installPlayerListeners(guildId, queue) {
  queue.player.on(AudioPlayerStatus.Idle, async () => {
    console.log(`[Player][${guildId}] status=Idle nowPlayingCleared=true`);
    queue.nowPlaying = null;
    await playNext(guildId);
  });

  queue.player.on("error", async (error) => {
    console.error(`[Player Error][${guildId}] ${describeError(error)}`);
    queue.nowPlaying = null;
    await playNext(guildId);
  });
}

function installConnectionListeners(guildId, queue) {
  queue.connection.on("stateChange", (oldState, newState) => {
    const oldStatus = oldState?.status ?? "unknown";
    const newStatus = newState?.status ?? "unknown";
    console.log(`[Voice State][${guildId}] ${oldStatus} -> ${newStatus}`);
  });

  queue.connection.on(VoiceConnectionStatus.Disconnected, async () => {
    console.warn(`[Voice Disconnected][${guildId}] attempting recovery`);
    try {
      await Promise.race([
        entersState(queue.connection, VoiceConnectionStatus.Signalling, reconnectMs),
        entersState(queue.connection, VoiceConnectionStatus.Connecting, reconnectMs)
      ]);
      console.log(`[Voice Recovered][${guildId}] signalling/connecting reached`);
    } catch {
      console.error(`[Voice Reconnect Failed][${guildId}] deleting queue`);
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
  console.log(`[PlayNext][${guildId}] title="${nextSong.title}" url=${nextSong.url}`);

  try {
    console.log(`[Stream][${guildId}] creating YouTube stream`);
    const streamData = await createYouTubeStream(nextSong.url);
    const transcoded = createFfmpegTranscoder(streamData.stream);
    console.log(`[Stream][${guildId}] stream ready source=yt-dlp transcoder=ffmpeg`);

    const resource = createAudioResource(transcoded.stream, {
      inputType: StreamType.Raw,
    });

    resource.playStream.once("close", () => {
      if (!streamData.process.killed) {
        streamData.process.kill("SIGKILL");
      }

      if (!transcoded.process.killed) {
        transcoded.process.kill("SIGKILL");
      }
    });

    console.log(`[Player][${guildId}] play() called`);
    queue.player.play(resource);
  } catch (error) {
    console.error(`[Stream Error][${guildId}] ${describeError(error)}`);
    queue.nowPlaying = null;
    await playNext(guildId);
  }
}

async function ensureConnection(guildId, voiceChannel) {
  const queue = ensureGuildQueue(guildId);

  const hasConnection = Boolean(queue.connection);
  const isSameChannel =
    hasConnection && queue.connection.joinConfig.channelId === voiceChannel.id;
  const isDestroyed =
    queue.connection?.state?.status === VoiceConnectionStatus.Destroyed;

  if (!hasConnection || !isSameChannel || isDestroyed) {
    console.log(
      `[Voice Connect][${guildId}] join channelId=${voiceChannel.id} channelName="${voiceChannel.name}" guildId=${voiceChannel.guild.id}`
    );
    queue.connection = joinVoiceChannel({
      channelId: voiceChannel.id,
      guildId: String(voiceChannel.guild.id),
      adapterCreator: voiceChannel.guild.voiceAdapterCreator,
      selfDeaf: true
    });
    installConnectionListeners(guildId, queue);
  }

  try {
    await entersState(queue.connection, VoiceConnectionStatus.Ready, connectTimeoutMs);
    console.log(`[Voice Ready][${guildId}] channelId=${voiceChannel.id}`);
    return queue;
  } catch (error) {
    const details = describeError(error);
    const prevStatus = queue.connection?.state?.status ?? "unknown";
    console.error(
      `[Voice Ready Timeout][${guildId}] channelId=${voiceChannel.id} channelName="${voiceChannel.name}" prevStatus=${prevStatus} timeoutMs=${connectTimeoutMs} error=${details}`
    );

    // A stale signalling/connecting connection can get stuck forever; recreate once.
    try {
      if (queue.connection) {
        queue.connection.destroy();
      }
    } catch (destroyError) {
      console.error(
        `[Voice Destroy Failed][${guildId}] ${describeError(destroyError)}`
      );
    }

    queue.connection = null;
    console.warn(`[Voice Retry][${guildId}] rebuilding voice connection once`);

    queue.connection = joinVoiceChannel({
      channelId: voiceChannel.id,
      guildId: String(voiceChannel.guild.id),
      adapterCreator: voiceChannel.guild.voiceAdapterCreator,
      selfDeaf: true
    });
    installConnectionListeners(guildId, queue);

    try {
      await entersState(queue.connection, VoiceConnectionStatus.Ready, connectTimeoutMs);
      console.log(`[Voice Ready After Retry][${guildId}] channelId=${voiceChannel.id}`);
      return queue;
    } catch (retryError) {
      const retryDetails = describeError(retryError);
      const retryStatus = queue.connection?.state?.status ?? "unknown";
      console.error(
        `[Voice Retry Failed][${guildId}] channelId=${voiceChannel.id} channelName="${voiceChannel.name}" status=${retryStatus} timeoutMs=${connectTimeoutMs} error=${retryDetails}`
      );
      throw toUserFriendlyError(retryError, "语音连接失败");
    }
  }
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

async function waitForPlaybackStart(player, guildId) {
  try {
    await entersState(player, AudioPlayerStatus.Playing, playbackStartTimeoutMs);
    console.log(`[Player Ready][${guildId}] status=Playing`);
    return true;
  } catch (error) {
    console.warn(
      `[Player Ready Timeout][${guildId}] timeoutMs=${playbackStartTimeoutMs} error=${describeError(error)}`
    );
    return false;
  }
}

export async function enqueueSong(guildId, voiceChannel, song) {
  const queue = await ensureConnection(guildId, voiceChannel);
  ensurePlayer(guildId);
  queue.songs.push(song);

  const isIdle = queue.player.state.status === AudioPlayerStatus.Idle;
  const shouldStartNow = !queue.nowPlaying && isIdle;
  let playbackStarted = false;

  if (!queue.nowPlaying && isIdle) {
    await playNext(guildId);
    playbackStarted = await waitForPlaybackStart(queue.player, guildId);
  }

  return {
    queue,
    startedNow: shouldStartNow,
    playbackStarted
  };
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
