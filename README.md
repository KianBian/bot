# Discord Welcome Bot

A Discord bot that assigns roles and sends welcome messages when members join a server. Configurable per server using slash commands.

## Features

- Assigns a role to new members upon joining
- Sends customizable welcome messages to a specified channel
- Per-server configuration using `/bot-config` command
- Stores configurations in a JSON file

## Setup

1. Clone this repository
2. Install dependencies: `npm install`
3. Copy `.env.example` to `.env` and add your bot token
4. Run the bot: `node index.js`

## Configuration

Use the `/bot-config` slash command in your server to configure:

- **welcome_channel**: Channel where welcome messages are sent
- **welcome_message**: Message template (use `{user}` for the new member's mention)
- **role**: Role to assign to new members

## Permissions

The bot needs the following permissions:
- View Channels
- Send Messages
- Manage Roles (to assign roles)
- Use Slash Commands

The `/bot-config` command is restricted to administrators only.

## Environment Variables

- `DISCORD_TOKEN`: Your Discord bot token