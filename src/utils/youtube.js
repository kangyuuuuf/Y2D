import { spawn } from "node:child_process";

function isUrl(input) {
  try {
    new URL(input);
    return true;
  } catch {
    return false;
  }
}

export function isYouTubeUrl(input) {
  if (!isUrl(input)) return false;

  try {
    const url = new URL(input);
    const host = url.hostname.replace(/^www\./, "");

    return (
      host === "youtube.com" ||
      host === "youtu.be" ||
      host === "music.youtube.com" ||
      host === "m.youtube.com"
    );
  } catch {
    return false;
  }
}

function normalizeYouTubeUrl(input) {
  try {
    const url = new URL(input);
    const host = url.hostname.replace(/^www\./, "");

    // youtu.be/<id> -> youtube watch url
    if (host === "youtu.be") {
      const id = url.pathname.slice(1);
      if (id) {
        return `https://www.youtube.com/watch?v=${id}`;
      }
    }

    // youtube.com/watch?v=...
    if (
      host === "youtube.com" ||
      host === "music.youtube.com" ||
      host === "m.youtube.com"
    ) {
      const v = url.searchParams.get("v");
      if (v) {
        return `https://www.youtube.com/watch?v=${v}`;
      }
    }

    return input;
  } catch {
    console.error(`Failed to normalize YouTube URL: ${input}`);
    return input;
  }
}

function formatDuration(rawDuration) {
  if (typeof rawDuration === "string" && rawDuration.trim()) {
    return rawDuration;
  }

  if (typeof rawDuration !== "number" || Number.isNaN(rawDuration)) {
    return "Unknown";
  }

  const totalSeconds = Math.max(0, Math.floor(rawDuration));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const hh = String(hours).padStart(2, "0");
  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");

  return hours > 0 ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`;
}

function normalizeYtDlpEntry(payload) {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  if (Array.isArray(payload.entries) && payload.entries.length > 0) {
    return payload.entries[0] || null;
  }

  return payload;
}

function resolveYtDlpInvocation(args) {
  const preferredBinary = process.env.YTDLP_BIN?.trim();
  if (preferredBinary) {
    return {
      command: preferredBinary,
      args,
    };
  }

  // Use the current Python interpreter so conda env python is honored.
  return {
    command: "python",
    args: ["-m", "yt_dlp", ...args],
  };
}

function runYtDlpJson(args) {
  return new Promise((resolve, reject) => {
    const invocation = resolveYtDlpInvocation(args);
    const ytDlp = spawn(invocation.command, invocation.args, {
      stdio: ["ignore", "pipe", "pipe"],
    });
    const stdoutChunks = [];
    const stderrChunks = [];

    ytDlp.stdout.on("data", (chunk) => {
      stdoutChunks.push(chunk);
    });

    ytDlp.stderr.on("data", (chunk) => {
      stderrChunks.push(chunk);
    });

    ytDlp.once("error", (error) => {
      if (error?.code === "ENOENT") {
        reject(
          new Error(
            "找不到 yt-dlp。默认通过 `python -m yt_dlp` 调用，可通过环境变量 YTDLP_BIN 指定可执行文件路径。"
          )
        );
        return;
      }

      reject(new Error(`Failed to start yt-dlp: ${error.message}`));
    });

    ytDlp.once("close", (code) => {
      const stdout = Buffer.concat(stdoutChunks).toString("utf8").trim();
      const stderr = Buffer.concat(stderrChunks).toString("utf8").trim();

      if (code !== 0) {
        const detail = stderr || stdout || `exit code ${code}`;
        reject(new Error(`yt-dlp failed: ${detail}`));
        return;
      }

      if (!stdout) {
        reject(new Error("yt-dlp returned empty metadata output."));
        return;
      }

      try {
        resolve(JSON.parse(stdout));
      } catch (error) {
        reject(new Error(`Failed to parse yt-dlp JSON output: ${error.message}`));
      }
    });
  });
}

async function resolveSongInfo(input, isSearch = false) {
  const target = isSearch ? `ytsearch1:${input}` : input;
  const payload = await runYtDlpJson([
    "--no-playlist",
    "--skip-download",
    "--dump-single-json",
    target,
  ]);
  const entry = normalizeYtDlpEntry(payload);

  if (!entry?.title || !(entry?.webpage_url || entry?.url)) {
    throw new Error("yt-dlp did not return a playable YouTube entry.");
  }

  return {
    title: entry.title,
    url: entry.webpage_url || entry.url,
    duration: formatDuration(entry.duration),
  };
}

export async function resolveSong(queryOrUrl) {
  if (!queryOrUrl || typeof queryOrUrl !== "string") {
    throw new Error("Query or URL must be a non-empty string.");
  }

  const input = queryOrUrl.trim();

  // 如果是 YouTube URL，直接尝试解析
  if (isYouTubeUrl(input)) {
    const normalizedUrl = normalizeYouTubeUrl(input);

    try {
      const song = await resolveSongInfo(normalizedUrl);
      console.log(
        `[YouTube] resolved song title="${song.title}" url=${song.url} duration=${song.duration}`
      );
      return song;
    } catch (err) {
      throw new Error(`Failed to resolve YouTube URL: ${err.message}`);
    }
  }

  // 否则按关键词搜索
  return await resolveSongInfo(input, true);
}

export async function createYouTubeStream(url) {
  if (!url || typeof url !== "string") {
    throw new Error("Stream URL must be a non-empty string.");
  }

  const normalizedUrl = normalizeYouTubeUrl(url);
  console.log(`[YouTube] create stream from url=${normalizedUrl}`);

  return await new Promise((resolve, reject) => {
    const invocation = resolveYtDlpInvocation([
      "--no-playlist",
      "--no-warnings",
      "-f",
      "bestaudio[ext=webm]/bestaudio/best",
      "-o",
      "-",
      normalizedUrl,
    ]);
    const ytDlp = spawn(invocation.command, invocation.args, {
      stdio: ["ignore", "pipe", "pipe"],
    });

    ytDlp.once("error", (error) => {
      if (error?.code === "ENOENT") {
        reject(
          new Error(
            "找不到 yt-dlp。默认通过 `python -m yt_dlp` 调用，可通过环境变量 YTDLP_BIN 指定可执行文件路径。"
          )
        );
        return;
      }

      reject(new Error(`Failed to start yt-dlp stream: ${error.message}`));
    });

    ytDlp.stderr.once("data", (chunk) => {
      const message = String(chunk).trim();
      if (message) {
        console.warn(`[YouTube][yt-dlp] ${message}`);
      }
    });

    ytDlp.once("spawn", () => {
      resolve({
        stream: ytDlp.stdout,
        process: ytDlp,
      });
    });
  });
}