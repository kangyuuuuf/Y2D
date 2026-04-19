const guildQueues = new Map();

export function getGuildQueue(guildId) {
  return guildQueues.get(guildId);
}

export function ensureGuildQueue(guildId) {
  if (!guildQueues.has(guildId)) {
    guildQueues.set(guildId, {
      songs: [],
      nowPlaying: null,
      connection: null,
      player: null
    });
  }

  return guildQueues.get(guildId);
}

export function deleteGuildQueue(guildId) {
  const queue = guildQueues.get(guildId);
  if (!queue) return;

  try {
    if (queue.player) queue.player.stop(true);
  } catch {
    // Ignore stop errors during cleanup.
  }

  try {
    if (queue.connection) queue.connection.destroy();
  } catch {
    // Ignore destroy errors during cleanup.
  }

  guildQueues.delete(guildId);
}

export function listGuildQueue(guildId) {
  const queue = guildQueues.get(guildId);
  if (!queue) return null;
  return queue;
}
