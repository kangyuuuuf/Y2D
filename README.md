# Discord YouTube Music Bot

Minimal but production-quality Discord music bot using:
- `discord.js` v14
- `@discordjs/voice`
- `play-dl`
- `ffmpeg-static`
- `dotenv`

## Features

- Slash commands:
  - `/play <query or url>`
  - `/pause`
  - `/resume`
  - `/skip`
  - `/leave`
  - `/queue`
- Per-guild FIFO queue
- Auto play next song when current ends
- YouTube search or direct URL play
- Allowed-user control (`ALLOWED_USER_ID`, supports multiple IDs)

## Project Structure

```text
src/
  index.js
  register-commands.js
  commands/
    play.js
    pause.js
    resume.js
    skip.js
    leave.js
    queue.js
  music/
    player.js
    queue.js
  utils/
    youtube.js
```

## Setup

1. Install Node.js latest LTS (Node 20+ recommended).
2. Install dependencies:

```bash
npm install
```

3. Create your env file:

```bash
cp .env.example .env
```

4. Fill `.env`:

```env
DISCORD_TOKEN=your_bot_token
CLIENT_ID=your_application_client_id
# Optional: fast registration in one or multiple test guilds
GUILD_IDS=123456789012345678,987654321098765432
# Optional legacy single guild
# GUILD_ID=your_test_server_guild_id
# one or more IDs, separated by commas
ALLOWED_USER_ID=your_discord_user_id,another_discord_user_id
```

## Register Slash Commands

Run once after editing commands:

```bash
npm run register
```

If `GUILD_IDS`/`GUILD_ID` is set, commands are registered to those guilds (fast propagation).
If both are unset, commands are registered globally (slower propagation, available in all servers).

## Run the Bot

```bash
npm start
```

## Usage

- Join any voice channel where the bot has View/Connect/Speak permissions (as the allowed user).
- Use `/play` with:
  - a YouTube URL, or
  - a search query (first result is selected).
- Use `/queue` to view now-playing and upcoming songs.
- Use `/pause`, `/resume`, `/skip`, `/leave` to control playback.

## Notes

- Only users listed in `ALLOWED_USER_ID` can control the bot; other users are ignored.
- Multi-server registration is supported via `GUILD_IDS` (or `GUILD_ID`).
- Queue is isolated per guild.
- When stream/playback errors happen, the bot attempts to continue with next song.
