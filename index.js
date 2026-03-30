require('dotenv').config();
const fs = require('fs');
const { Client, GatewayIntentBits, Collection, EmbedBuilder } = require('discord.js');
const config = require('./config.json');
require('./keepAlive');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildMembers
    ]
});

client.commands = new Collection();
const data = require('./data.json');

// ================= LOAD COMMANDS =================
const commandFiles = fs.readdirSync('./commands', { recursive: true }).filter(f => f.endsWith('.js'));

for (const file of commandFiles) {
    const command = require(`./commands/${file}`);
    client.commands.set(command.name, command);
}

// ================= SAFE SAVE =================
function saveData() {
    fs.writeFileSync('./data.json', JSON.stringify(data, null, 2));
}

// ================= LEVELING =================
client.on('messageCreate', async (msg) => {
    if (msg.author.bot) return;

    const user = msg.author.id;

    if (!data.xp[user]) data.xp[user] = { xp: 0, level: 1 };

    data.xp[user].xp += Math.floor(Math.random() * 10) + 5;

    let needed = data.xp[user].level * 100;

    if (data.xp[user].xp >= needed) {
        data.xp[user].xp = 0;
        data.xp[user].level++;

        msg.channel.send(`🎉 ${msg.author} leveled up to ${data.xp[user].level}!`);
    }

    saveData();
});

// ================= ANTI RAID =================
let joins = [];

client.on('guildMemberAdd', async (member) => {
    const now = Date.now();
    joins.push(now);

    joins = joins.filter(t => now - t < 10000);

    // RAID DETECT
    if (joins.length > 5) {
        member.guild.systemChannel?.send("🚨 Possible raid detected!");
    }

    // ALT DETECTION
    const age = now - member.user.createdTimestamp;
    if (age < 1000 * 60 * 60 * 24 * 3) {
        member.guild.systemChannel?.send(`⚠️ ${member.user.tag} might be an alt account`);
    }
});

// ================= PREFIX COMMANDS =================
client.on('messageCreate', async (msg) => {
    if (!msg.content.startsWith(config.prefix) || msg.author.bot) return;

    const args = msg.content.slice(config.prefix.length).trim().split(/ +/);
    const cmdName = args.shift().toLowerCase();

    const cmd = client.commands.get(cmdName);
    if (!cmd) return;

    try {
        cmd.execute(msg, args, data, saveData, config);
    } catch (err) {
        console.error(err);
        msg.reply("❌ Error running command.");
    }
});

// ================= BOOSTER SYSTEM =================
client.on('messageCreate', async (msg) => {
    if (msg.content === '!booster') {
        if (!msg.member.premiumSince) return msg.reply("❌ You are not a booster!");

        const code = Math.random().toString(36).substring(2, 10).toUpperCase();

        msg.author.send(`🎁 Thanks for boosting!\nYour code: **${code}**`);
        msg.reply("📬 Check your DMs!");
    }
});

// ================= SLASH /LEAKS =================
client.on('interactionCreate', async (interaction) => {
    if (!interaction.isChatInputCommand()) return;

    if (interaction.commandName === 'leaks') {

        if (!interaction.member.roles.cache.some(r => r.name === config.roles.dev)) {
            return interaction.reply({ content: "❌ Devs only!", ephemeral: true });
        }

        const channel = interaction.options.getChannel('channel');
        const text = interaction.options.getString('text');
        const file = interaction.options.getAttachment('file');

        const embed = new EmbedBuilder()
            .setTitle("🚨 New Leak")
            .setDescription(text || "No text")
            .setColor("Purple");

        if (file) embed.setImage(file.url);

        channel.send({ embeds: [embed] });

        interaction.reply({ content: "✅ Leak sent!", ephemeral: true });
    }
});

client.once('ready', () => {
    console.log(`✅ Logged in as ${client.user.tag}`);
});

client.login(config.token);