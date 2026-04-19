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
- Single-user control (`ALLOWED_USER_ID`)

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
GUILD_ID=your_test_server_guild_id
ALLOWED_USER_ID=your_discord_user_id
```

## Register Slash Commands

Run once after editing commands:

```bash
npm run register
```

## Run the Bot

```bash
npm start
```

## Usage

- Join a voice channel as the allowed user.
- Use `/play` with:
  - a YouTube URL, or
  - a search query (first result is selected).
- Use `/queue` to view now-playing and upcoming songs.
- Use `/pause`, `/resume`, `/skip`, `/leave` to control playback.

## Notes

- Only `ALLOWED_USER_ID` can control the bot; other users are ignored.
- Queue is isolated per guild.
- When stream/playback errors happen, the bot attempts to continue with next song.
