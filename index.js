require('dotenv').config();
const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const fs = require('fs');
const path = require('path');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessageReactions,
    ],
});

const configPath = path.join(__dirname, 'configs.json');

// Global user data storage
let globalUserData = {};

// Load configurations
let configs = {};
if (fs.existsSync(configPath)) {
    configs = JSON.parse(fs.readFileSync(configPath, 'utf8'));
    // Extract global user data
    for (const guildId in configs) {
        if (configs[guildId].userData) {
            globalUserData[guildId] = configs[guildId].userData;
            delete configs[guildId].userData;
        }
    }
}

// Save configurations
function saveConfigs() {
    const dataToSave = { ...configs };
    // Merge global user data back into configs for saving
    for (const guildId in globalUserData) {
        if (!dataToSave[guildId]) dataToSave[guildId] = getDefaultConfig(guildId);
        dataToSave[guildId].userData = globalUserData[guildId];
    }
    fs.writeFileSync(configPath, JSON.stringify(dataToSave, null, 2));
}

// Default config
function getDefaultConfig(guildId) {
    return {
        selfRolesChannelId: null,
        selfRolesMessageId: null,
        selfRoles: [],
        rulesMessageId: null,
        rulesRoleId: null,
        rulesEmoji: '✅',
    };
}

client.once('ready', async () => {
    console.log(`Logged in as ${client.user.tag}!`);

    // Register slash commands globally
    const commands = [
        // Bot config command removed - no welcome messages or auto-roles
        new SlashCommandBuilder()
            .setName('self-roles')
            .setDescription('Set up self-assignable roles in a channel')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
            .addChannelOption(option =>
                option.setName('channel')
                    .setDescription('Channel to send the self-roles message')
                    .setRequired(true))
            .addRoleOption(option =>
                option.setName('role1')
                    .setDescription('First self-assignable role')
                    .setRequired(true))
            .addRoleOption(option =>
                option.setName('role2')
                    .setDescription('Second self-assignable role')
                    .setRequired(false))
            .addRoleOption(option =>
                option.setName('role3')
                    .setDescription('Third self-assignable role')
                    .setRequired(false))
            .addRoleOption(option =>
                option.setName('role4')
                    .setDescription('Fourth self-assignable role')
                    .setRequired(false))
            .addRoleOption(option =>
                option.setName('role5')
                    .setDescription('Fifth self-assignable role')
                    .setRequired(false)),
        new SlashCommandBuilder()
            .setName('level')
            .setDescription('View a user\'s level')
            .addUserOption(option =>
                option.setName('user')
                    .setDescription('User to check level for (defaults to yourself)')
                    .setRequired(false)),
        new SlashCommandBuilder()
            .setName('coins')
            .setDescription('View your Death Points')
            .addUserOption(option =>
                option.setName('user')
                    .setDescription('User to check Death Points for (defaults to yourself)')
                    .setRequired(false)),
        new SlashCommandBuilder()
            .setName('set-level')
            .setDescription('Set a user\'s level (Admin only)')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
            .addUserOption(option =>
                option.setName('user')
                    .setDescription('User to set level for')
                    .setRequired(true))
            .addIntegerOption(option =>
                option.setName('level')
                    .setDescription('Level to set')
                    .setRequired(true)),
        new SlashCommandBuilder()
            .setName('set-coins')
            .setDescription('Set a user\'s Death Points (Admin only)')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
            .addUserOption(option =>
                option.setName('user')
                    .setDescription('User to set Death Points for')
                    .setRequired(true))
            .addIntegerOption(option =>
                option.setName('amount')
                    .setDescription('Amount of Death Points to set')
                    .setRequired(true)),
        new SlashCommandBuilder()
            .setName('resend-roles')
            .setDescription('Resend all self-roles messages with updated formatting')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
        new SlashCommandBuilder()
            .setName('remove-roles')
            .setDescription('Remove the self-roles message')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
        new SlashCommandBuilder()
            .setName('remove-rules')
            .setDescription('Remove the rules message')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
        new SlashCommandBuilder()
            .setName('rules-message')
            .setDescription('Send a rules message that users can react to for a role')
            .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
            .addChannelOption(option =>
                option.setName('channel')
                    .setDescription('Channel to send the rules message')
                    .setRequired(true))
            .addStringOption(option =>
                option.setName('message')
                    .setDescription('The rules message content')
                    .setRequired(true))
            .addRoleOption(option =>
                option.setName('role')
                    .setDescription('Role to give when users react')
                    .setRequired(true))
            .addStringOption(option =>
                option.setName('emoji')
                    .setDescription('Emoji for the reaction (default: ✅)')
                    .setRequired(false)),
    ];

    const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

    try {
        console.log('Started refreshing application (/) commands.');

        // Clear global commands first
        await rest.put(
            Routes.applicationCommands(client.user.id),
            { body: [] },
        );

        // Register guild-specific commands
        await rest.put(
            Routes.applicationGuildCommands(client.user.id, '1436712605162016890'),
            { body: commands },
        );

        console.log('Successfully reloaded application (/) commands.');
    } catch (error) {
        console.error(error);
    }
});

// Welcome message functionality removed

// XP and Level System
const XP_PER_MESSAGE = 5;
const XP_PER_VOICE_MINUTE = 10;
const DEATH_POINTS_PER_MESSAGE = 1;
const DEATH_POINTS_PER_VOICE_MINUTE = 2;

function calculateLevel(xp) {
    let level = 1;
    let requiredXp = 100;
    while (xp >= requiredXp) {
        xp -= requiredXp;
        level++;
        requiredXp = Math.floor(requiredXp * 1.5);
    }
    return level;
}

function getXpForLevel(level) {
    let totalXp = 0;
    let requiredXp = 100;
    for (let i = 1; i < level; i++) {
        totalXp += requiredXp;
        requiredXp = Math.floor(requiredXp * 1.5);
    }
    return totalXp;
}

function getUserData(guildId, userId) {
    if (!globalUserData[guildId]) globalUserData[guildId] = {};
    if (!globalUserData[guildId][userId]) {
        globalUserData[guildId][userId] = {
            xp: 0,
            deathPoints: 0,
            voiceStartTime: null,
            lastMessageTime: Date.now(),
        };
    }
    return globalUserData[guildId][userId];
}

client.on('messageCreate', async (message) => {
    if (message.author.bot) return;

    const guildId = message.guild.id;
    const userId = message.author.id;
    const userData = getUserData(guildId, userId);

    // Check if enough time has passed since last message (to prevent spam)
    const now = Date.now();
    if (now - userData.lastMessageTime > 60000) { // 1 minute cooldown
        userData.xp += XP_PER_MESSAGE;
        userData.deathPoints += DEATH_POINTS_PER_MESSAGE;
        userData.lastMessageTime = now;
        console.log(`User ${message.author.username} earned ${DEATH_POINTS_PER_MESSAGE} Death Points for messaging. Total: ${userData.deathPoints}`);
        saveConfigs();
    }
});

client.on('voiceStateUpdate', async (oldState, newState) => {
    const guildId = newState.guild.id;
    const userId = newState.member.id;
    const userData = getUserData(guildId, userId);

    if (!oldState.channel && newState.channel) {
        // User joined voice channel
        userData.voiceStartTime = Date.now();
    } else if (oldState.channel && !newState.channel) {
        // User left voice channel
        if (userData.voiceStartTime) {
            const timeInVoice = Math.floor((Date.now() - userData.voiceStartTime) / 60000); // minutes
            userData.xp += timeInVoice * XP_PER_VOICE_MINUTE;
            userData.deathPoints += timeInVoice * DEATH_POINTS_PER_VOICE_MINUTE;
            userData.voiceStartTime = null;
            saveConfigs();
        }
    }
});

client.on('interactionCreate', async (interaction) => {
    if (!interaction.isCommand()) return;

    const guildId = interaction.guild.id;
    const config = configs[guildId] || getDefaultConfig(guildId);

    if (interaction.commandName === 'self-roles') {
        const channel = interaction.options.getChannel('channel');
        const roles = [];
        for (let i = 1; i <= 5; i++) {
            const role = interaction.options.getRole(`role${i}`);
            if (role) roles.push(role);
        }

        if (roles.length === 0) {
            return await interaction.reply({
                content: 'At least one role must be specified.',
                ephemeral: true,
            });
        }

        config.selfRolesChannelId = channel.id;
        config.selfRoles = roles.map(r => r.id);

        const buttons = roles.map((role, index) => ({
            type: 2,
            style: 1,
            label: role.name,
            custom_id: `self_role_${role.id}`,
        }));

        const message = await channel.send({
            content: '**GAMES:**',
            components: [{ type: 1, components: buttons }],
        });

        config.selfRolesMessageId = message.id;
        saveConfigs();

        await interaction.reply({
            content: 'Self-roles message sent!',
            ephemeral: true,
        });
    } else if (interaction.commandName === 'level') {
        const user = interaction.options.getUser('user') || interaction.user;
        const userData = getUserData(guildId, user.id);
        const level = calculateLevel(userData.xp);
        const currentXp = userData.xp - getXpForLevel(level);
        const requiredXp = getXpForLevel(level + 1) - getXpForLevel(level);

        await interaction.reply({
            content: `${user.username}'s Level: ${level}\nXP: ${currentXp}/${requiredXp}`,
            ephemeral: true,
        });
    } else if (interaction.commandName === 'coins') {
        const user = interaction.options.getUser('user') || interaction.user;
        const userData = getUserData(guildId, user.id);

        await interaction.reply({
            content: `${user.username}'s Death Points: ${userData.deathPoints}`,
            ephemeral: true,
        });
    } else if (interaction.commandName === 'set-level') {
        const user = interaction.options.getUser('user');
        const level = interaction.options.getInteger('level');
        const userData = getUserData(guildId, user.id);

        userData.xp = getXpForLevel(level);
        saveConfigs();

        await interaction.reply({
            content: `Set ${user.username}'s level to ${level}.`,
            ephemeral: true,
        });
    } else if (interaction.commandName === 'set-coins') {
        const user = interaction.options.getUser('user');
        const amount = interaction.options.getInteger('amount');
        const userData = getUserData(guildId, user.id);

        userData.deathPoints = amount;
        saveConfigs();

        await interaction.reply({
            content: `Set ${user.username}'s Death Points to ${amount}.`,
            ephemeral: true,
        });
    } else if (interaction.commandName === 'resend-roles') {
        if (!config.selfRolesChannelId || !config.selfRoles || config.selfRoles.length === 0) {
            return await interaction.reply({
                content: 'No self-roles have been set up yet. Use /self-roles first.',
                ephemeral: true,
            });
        }

        const channel = interaction.guild.channels.cache.get(config.selfRolesChannelId);
        if (!channel) {
            return await interaction.reply({
                content: 'Self-roles channel not found.',
                ephemeral: true,
            });
        }

        // Delete old message if it exists
        if (config.selfRolesMessageId) {
            try {
                const oldMessage = await channel.messages.fetch(config.selfRolesMessageId);
                await oldMessage.delete();
            } catch (error) {
                console.log('Old message not found or already deleted');
            }
        }

        const roles = config.selfRoles.map(roleId => interaction.guild.roles.cache.get(roleId)).filter(role => role);

        const buttons = roles.map((role, index) => ({
            type: 2,
            style: 1,
            label: role.name,
            custom_id: `self_role_${role.id}`,
        }));

        const message = await channel.send({
            content: '**GAMES:**',
            components: [{ type: 1, components: buttons }],
        });

        config.selfRolesMessageId = message.id;
        saveConfigs();

        await interaction.reply({
            content: 'Self-roles message resent with updated formatting!',
            ephemeral: true,
        });
    } else if (interaction.commandName === 'rules-message') {
        const channel = interaction.options.getChannel('channel');
        const messageContent = interaction.options.getString('message');
        const role = interaction.options.getRole('role');
        const emoji = interaction.options.getString('emoji') || '✅';

        // Delete old rules message if it exists
        if (config.rulesMessageId) {
            try {
                const oldChannel = interaction.guild.channels.cache.find(c => {
                    // Find channel containing the old message
                    return c.messages.cache.has(config.rulesMessageId) || true; // We'll check in the fetch
                });
                if (oldChannel) {
                    const oldMessage = await oldChannel.messages.fetch(config.rulesMessageId);
                    await oldMessage.delete();
                }
            } catch (error) {
                console.log('Old rules message not found or already deleted');
            }
        }

        const message = await channel.send(messageContent);
        await message.react(emoji);

        config.rulesMessageId = message.id;
        config.rulesRoleId = role.id;
        config.rulesEmoji = emoji;
        saveConfigs();

        await interaction.reply({
            content: `Rules message sent! Users who react with ${emoji} will get the ${role.name} role.`,
            ephemeral: true,
        });
    } else if (interaction.commandName === 'remove-roles') {
        if (!config.selfRolesMessageId) {
            return await interaction.reply({
                content: 'No self-roles message is currently set up.',
                ephemeral: true,
            });
        }

        try {
            const channel = interaction.guild.channels.cache.get(config.selfRolesChannelId);
            if (channel) {
                const message = await channel.messages.fetch(config.selfRolesMessageId);
                await message.delete();
            }
        } catch (error) {
            console.log('Self-roles message not found or already deleted');
        }

        // Clear the configuration
        config.selfRolesChannelId = null;
        config.selfRolesMessageId = null;
        config.selfRoles = [];
        saveConfigs();

        await interaction.reply({
            content: 'Self-roles message has been removed!',
            ephemeral: true,
        });
    } else if (interaction.commandName === 'remove-rules') {
        if (!config.rulesMessageId) {
            return await interaction.reply({
                content: 'No rules message is currently set up.',
                ephemeral: true,
            });
        }

        try {
            // Find the channel containing the rules message
            const channels = interaction.guild.channels.cache;
            for (const channel of channels.values()) {
                if (channel.type === 0) { // TEXT CHANNEL
                    try {
                        const message = await channel.messages.fetch(config.rulesMessageId);
                        await message.delete();
                        break;
                    } catch (error) {
                        // Message not in this channel, continue searching
                    }
                }
            }
        } catch (error) {
            console.log('Rules message not found or already deleted');
        }

        // Clear the configuration
        config.rulesMessageId = null;
        config.rulesRoleId = null;
        config.rulesEmoji = '✅';
        saveConfigs();

        await interaction.reply({
            content: 'Rules message has been removed!',
            ephemeral: true,
        });
    }
});

client.on('interactionCreate', async (interaction) => {
    if (!interaction.isButton()) return;

    const guildId = interaction.guild.id;
    const config = configs[guildId] || getDefaultConfig(guildId);

    if (interaction.customId.startsWith('self_role_')) {
        const roleId = interaction.customId.split('_')[2];
        const member = interaction.member;
        const role = interaction.guild.roles.cache.get(roleId);

        if (!role) {
            return await interaction.reply({
                content: 'Role not found.',
                ephemeral: true,
            });
        }

        if (member.roles.cache.has(roleId)) {
            await member.roles.remove(role);
            await interaction.reply({
                content: `Removed role ${role.name}.`,
                ephemeral: true,
            });
        } else {
            await member.roles.add(role);
            await interaction.reply({
                content: `Added role ${role.name}.`,
                ephemeral: true,
            });
        }
    }
});

client.on('messageReactionAdd', async (reaction, user) => {
    // Ignore bot reactions
    if (user.bot) return;

    const guildId = reaction.message.guild.id;
    const config = configs[guildId] || getDefaultConfig(guildId);

    // Check if this is the rules message
    if (config.rulesMessageId && reaction.message.id === config.rulesMessageId) {
        // Check if it's the correct emoji
        if (reaction.emoji.name === config.rulesEmoji) {
            const member = reaction.message.guild.members.cache.get(user.id);
            const role = reaction.message.guild.roles.cache.get(config.rulesRoleId);

            if (member && role) {
                try {
                    await member.roles.add(role);
                    console.log(`Added ${role.name} role to ${user.username} for reacting to rules`);
                } catch (error) {
                    console.error('Error adding role:', error);
                }
            }
        }
    }
});

client.on('messageReactionRemove', async (reaction, user) => {
    // Ignore bot reactions
    if (user.bot) return;

    const guildId = reaction.message.guild.id;
    const config = configs[guildId] || getDefaultConfig(guildId);

    // Check if this is the rules message
    if (config.rulesMessageId && reaction.message.id === config.rulesMessageId) {
        // Check if it's the correct emoji
        if (reaction.emoji.name === config.rulesEmoji) {
            const member = reaction.message.guild.members.cache.get(user.id);
            const role = reaction.message.guild.roles.cache.get(config.rulesRoleId);

            if (member && role) {
                try {
                    await member.roles.remove(role);
                    console.log(`Removed ${role.name} role from ${user.username} for removing reaction from rules`);
                } catch (error) {
                    console.error('Error removing role:', error);
                }
            }
        }
    }
});

client.login(process.env.DISCORD_TOKEN);