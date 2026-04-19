import play from "play-dl";

export function isYouTubeUrl(input) {
  return play.yt_validate(input) === "video";
}

function formatDuration(rawDuration) {
  return rawDuration || "Unknown";
}

export async function resolveSong(queryOrUrl) {
  if (isYouTubeUrl(queryOrUrl)) {
    const info = await play.video_info(queryOrUrl);
    const details = info.video_details;
    return {
      title: details.title,
      url: details.url,
      duration: formatDuration(details.durationRaw)
    };
  }

  const results = await play.search(queryOrUrl, {
    limit: 1,
    source: { youtube: "video" }
  });

  if (!results.length) {
    throw new Error("No YouTube results found.");
  }

  const first = results[0];
  return {
    title: first.title,
    url: first.url,
    duration: formatDuration(first.durationRaw)
  };
}

export async function createYouTubeStream(url) {
  return play.stream(url, {
    quality: 2,
    discordPlayerCompatibility: true
  });
}
