// ══════════════════════════════════════════════════════════
//   LegacyRP BOT — WERSJA FINALNA V5
//   Jeden plik, bez .env, token bezpośrednio w kodzie
// ══════════════════════════════════════════════════════════

const {
  Client, GatewayIntentBits, EmbedBuilder, Partials,
  ActionRowBuilder, ButtonBuilder, ButtonStyle,
  StringSelectMenuBuilder, ModalBuilder, TextInputBuilder,
  TextInputStyle, ChannelType, PermissionsBitField
} = require('discord.js');
const fs = require('fs');

// ──────────────────────────────────────────────────────────
//  KONFIGURACJA — wpisz swoje ID
// ──────────────────────────────────────────────────────────
const TOKEN = "MTQwNjc1NjA4NDcyNjg5MDU1OA.G3eXQX.zXkDjpquJQVn1qoZN1lO2MNZUN_ShNB6hA6ASM";

const CFG = {
  roles: {
    verify:  "1487875241731559680",
    staff:   "1487875241777827859",
    zarzad:  "1487875241777827859",
    policja: "1487875241744011372",
  },
  channels: {
    verify:     "1487875242608296014",
    tickety:    "1487875244856180757",
    przyloty:   "1487875242608296011",
    logDowody:  "1487875242608296012",
    logTickety: "1487875246068596889",
    logBot:     "1487875246387368056",
    logFrakcje: "1487875246068596889",
  }
};

// ──────────────────────────────────────────────────────────
//  BAZA DANYCH (data.json)
// ──────────────────────────────────────────────────────────
let db = { users: {} };
try { db = JSON.parse(fs.readFileSync('./data.json', 'utf8')); } catch {}
if (!db.users) db.users = {};

const saveDB = () => fs.writeFileSync('./data.json', JSON.stringify(db, null, 2));

function getUser(id) {
  if (!db.users[id]) db.users[id] = { dowod: null, mandaty: [], wyroki: [], aktywnosc: 0 };
  return db.users[id];
}

// ──────────────────────────────────────────────────────────
//  ROBLOX — avatar po nicku
// ──────────────────────────────────────────────────────────
async function getRobloxAvatar(nick) {
  if (!nick || nick.length < 2) return null;
  try {
    const r1 = await fetch('https://users.roblox.com/v1/usernames/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usernames: [nick], excludeBannedUsers: false })
    });
    const j1 = await r1.json();
    const uid = j1.data?.[0]?.id;
    if (!uid) return null;
    const r2 = await fetch(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${uid}&size=420x420&format=Png`);
    const j2 = await r2.json();
    return j2.data?.[0]?.imageUrl || null;
  } catch { return null; }
}

// ──────────────────────────────────────────────────────────
//  KLIENT
// ──────────────────────────────────────────────────────────
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildInvites,
  ],
  partials: [Partials.Channel, Partials.Message]
});

// Globalna obsługa błędów — bot nie pada przy każdym błędzie
client.on('error', err => console.error('[BOT ERROR]', err.message));
process.on('unhandledRejection', err => console.error('[UNHANDLED]', err?.message || err));

const inviteCache = new Map();

// ──────────────────────────────────────────────────────────
//  READY
// ──────────────────────────────────────────────────────────
client.once('ready', async () => {
  console.log(`✅  ${client.user.tag} | LegacyRP FINAL V5 ONLINE`);
  for (const g of client.guilds.cache.values()) {
    const gi = await g.invites.fetch().catch(() => null);
    if (gi) inviteCache.set(g.id, new Map(gi.map(i => [i.code, i.uses])));
  }
});

// ──────────────────────────────────────────────────────────
//  PRZYLOTY
// ──────────────────────────────────────────────────────────
client.on('guildMemberAdd', async member => {
  const ch = client.channels.cache.get(CFG.channels.przyloty);
  if (!ch) return;
  const newI = await member.guild.invites.fetch().catch(() => new Map());
  const oldI = inviteCache.get(member.guild.id) || new Map();
  const used = newI.find(i => i.uses > (oldI.get(i.code) ?? 0));
  inviteCache.set(member.guild.id, new Map(newI.map(i => [i.code, i.uses])));

  ch.send({ embeds: [new EmbedBuilder()
    .setColor(0x57F287)
    .setTitle('✈️  Nowy gracz wylądował na LegacyRP!')
    .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
    .addFields(
      { name: '👤  Gracz', value: `${member} \`(${member.user.tag})\``, inline: true },
      { name: '📨  Zaproszony przez', value: used?.inviter ? `<@${used.inviter.id}>` : '`Nieznane`', inline: true },
      { name: '📅  Dołączył', value: `<t:${Math.floor(Date.now()/1000)}:R>`, inline: true },
      { name: '📋  Pierwsze kroki', value: '> **1.** Przejdź na kanał weryfikacji i kliknij **Zweryfikuj się**\n> **2.** Wyrób dowód komendą `!wdowod`\n> **3.** Zapoznaj się z regulaminem i baw się dobrze!' }
    )
    .setFooter({ text: `LegacyRP • ID: ${member.id}` })
    .setTimestamp()
  ]});
});

// ──────────────────────────────────────────────────────────
//  HELPER — piękny log embed
// ──────────────────────────────────────────────────────────
function logEmbed(title, color, fields) {
  return new EmbedBuilder()
    .setColor(color)
    .setTitle(title)
    .addFields(fields)
    .setTimestamp()
    .setFooter({ text: 'LegacyRP • System Logów' });
}

// ──────────────────────────────────────────────────────────
//  HELPER — wyślij do kanału logu
// ──────────────────────────────────────────────────────────
function sendLog(channelId, embed) {
  const ch = client.channels.cache.get(channelId);
  if (ch) ch.send({ embeds: [embed] }).catch(() => {});
}

// ──────────────────────────────────────────────────────────
//  HELPER — DM jako embed
// ──────────────────────────────────────────────────────────
async function sendDM(user, embed) {
  return user.send({ embeds: [embed] }).catch(() => {});
}

// ──────────────────────────────────────────────────────────
//  HELPER — znajdź membera
// ──────────────────────────────────────────────────────────
function findMember(guild, query) {
  return guild.members.cache.find(m =>
    m.id === query ||
    m.user.username.toLowerCase() === query.toLowerCase() ||
    m.displayName.toLowerCase() === query.toLowerCase()
  ) || null;
}

// ══════════════════════════════════════════════════════════
//  KOMENDY PREFIXOWE
// ══════════════════════════════════════════════════════════
client.on('messageCreate', async msg => {
  if (msg.author.bot || !msg.content.startsWith('!')) return;
  const args = msg.content.slice(1).trim().split(/\s+/);
  const raw  = args[0];
  const cmd  = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

  // ╔══════════════╗
  // ║    !help     ║
  // ╚══════════════╝
  if (cmd === 'help') {
    return msg.reply({ embeds: [new EmbedBuilder()
      .setColor(0x5865F2)
      .setAuthor({ name: 'LegacyRP Bot — Centrum Pomocy', iconURL: client.user.displayAvatarURL() })
      .setTitle('📖  Lista wszystkich komend')
      .addFields(
        { name: '🎉  Eventy', value: '`!startevent`  `!planowanyevent`  `!koniecevent`' },
        { name: '🎭  Sesje RP', value: '`!rpstart`  `!rpplanowane`  `!rpkoniec`\n`!rpprzypomnienie`  `!rpankieta`' },
        { name: '🪪  Dowody / Identyfikacja', value: '`!wdowod` — panel (wyrób / pokaż / usuń)\n`!pdowod [@user]` — sprawdź dowód\n`!usundowod` — usuń własny dowód' },
        { name: '📜  Licencje', value: '`!licencjabronwyrob`  `!licencjarybywyrob`' },
        { name: '🚨  System 911', value: '`!911` — wyślij zgłoszenie do służb' },
        { name: '🚔  MDT *(staff)*', value: '`!mdt` — mandat / wyrok / faktura' },
        { name: '🏛️  Panele *(staff)*', value: '`!panelzarzad` — plus/minus/awans/degrad/nagana\n`!paneladm` — wypowiedzenie/urlop/usprawiedliwienie' },
        { name: '📊  Inne', value: '`!aktywnosc @user`  `!kartoteka @user`\n`!setup` *(tylko admin)* — wyślij panele' }
      )
      .setFooter({ text: 'LegacyRP • V5 FINAL | Prefiks: !' })
      .setTimestamp()
    ]});
  }

  // ╔══════════════╗
  // ║   !setup     ║
  // ╚══════════════╝
  if (cmd === 'setup') {
    if (!msg.member.permissions.has(PermissionsBitField.Flags.Administrator))
      return msg.reply('❌  Tylko administrator może użyć tej komendy!');
    await sendVerifyPanel(msg.guild);
    await sendTicketPanel(msg.guild);
    return msg.reply({ embeds: [new EmbedBuilder()
      .setColor(0x57F287)
      .setTitle('✅  Setup zakończony')
      .setDescription('Panele weryfikacji i ticketów zostały wysłane na skonfigurowane kanały.')
      .setTimestamp()
    ]});
  }

  // ╔══════════════════╗
  // ║  Eventy & RP     ║
  // ╚══════════════════╝
  const eventMap = {
    'startevent':      { id: 'btn_startevent',      color: 0xFF9900, label: '🎉  Start Eventu',     title: '🎉  Nowy Event na LegacyRP' },
    'planowanyevent':  { id: 'btn_planowanyevent',  color: 0xF39C12, label: '📅  Planowany Event',  title: '📅  Planowany Event' },
    'koniecevent':     { id: 'btn_koniecevent',     color: 0xE74C3C, label: '🏁  Koniec Eventu',    title: '🏁  Koniec Eventu' },
    'rpstart':         { id: 'btn_rpstart',         color: 0x2ECC71, label: '🎭  Start Sesji RP',   title: '🎭  Sesja RP Rozpoczęta' },
    'rpplanowane':     { id: 'btn_rpplanowane',     color: 0x27AE60, label: '📋  Planowane RP',     title: '📋  Planowane Wydarzenie RP' },
    'rpkoniec':        { id: 'btn_rpkoniec',        color: 0xE74C3C, label: '🏁  Koniec Sesji RP',  title: '🏁  Sesja RP Zakończona' },
    'rpprzypomnienie': { id: 'btn_rpprzypomnienie', color: 0xF1C40F, label: '⏰  Przypomnienie RP', title: '⏰  Przypomnienie o Sesji RP' },
    'rpankieta':       { id: 'btn_rpankieta',       color: 0x9B59B6, label: '📊  Ankieta RP',       title: '📊  Ankieta Sesji RP' },
  };

  if (eventMap[cmd]) {
    const e = eventMap[cmd];
    return msg.reply({ embeds: [new EmbedBuilder()
      .setColor(e.color)
      .setTitle(e.title)
      .setDescription('Kliknij przycisk poniżej aby wypełnić szczegóły i opublikować ogłoszenie.')
      .setFooter({ text: `Użył: ${msg.author.tag}` })
      .setTimestamp()
    ], components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(e.id).setLabel('✏️  Wypełnij formularz').setStyle(ButtonStyle.Primary)
    )]});
  }

  // ╔══════════════╗
  // ║  !wdowod     ║
  // ╚══════════════╝
  if (cmd === 'wdowod') {
    return msg.reply({ embeds: [new EmbedBuilder()
      .setColor(0x0033A0)
      .setAuthor({ name: 'System Identyfikacji — LegacyRP', iconURL: client.user.displayAvatarURL() })
      .setTitle('🪪  Panel Dowodów Identyfikacyjnych')
      .setDescription('Wybierz akcję z menu poniżej.\n\n> **Wyrób** — wypełnij wniosek i zarejestruj postać\n> **Pokaż** — wyświetl swój aktualny dowód\n> **Usuń** — usuń swój dowód z bazy')
      .setFooter({ text: 'LegacyRP • Identyfikacja ID V5' })
      .setTimestamp()
    ], components: [new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('dowod_menu')
        .setPlaceholder('🪪  Wybierz akcję...')
        .addOptions([
          { label: 'Wyrób Dowód ID', value: 'create', emoji: '🪪', description: 'Zarejestruj nową postać w systemie' },
          { label: 'Pokaż swój Dowód', value: 'show', emoji: '🔎', description: 'Wyświetl swój aktualny dowód ID' },
          { label: 'Usuń swój Dowód', value: 'delete', emoji: '🗑️', description: 'Usuń dowód ID z bazy danych' },
        ])
    )]});
  }

  // ╔══════════════╗
  // ║  !pdowod     ║
  // ╚══════════════╝
  if (cmd === 'pdowod') {
    const target = msg.mentions.users.first() || msg.author;
    return showDowod(msg.channel, target, null, false);
  }

  // ╔══════════════╗
  // ║ !usundowod   ║
  // ╚══════════════╝
  if (cmd === 'usundowod') {
    getUser(msg.author.id).dowod = null;
    saveDB();
    return msg.reply({ embeds: [new EmbedBuilder()
      .setColor(0xE74C3C)
      .setTitle('🗑️  Dowód usunięty')
      .setDescription(`Dowód identyfikacyjny <@${msg.author.id}> został usunięty z bazy danych.`)
      .setTimestamp()
    ]});
  }

  // ╔══════════════════════╗
  // ║  Licencje            ║
  // ╚══════════════════════╝
  if (cmd === 'licencjabronwyrob') {
    return msg.reply({ embeds: [new EmbedBuilder()
      .setColor(0xE67E22)
      .setTitle('🔫  Licencja na Broń Palną')
      .setDescription('Kliknij przycisk aby złożyć wniosek o licencję na broń.')
      .setFooter({ text: 'LegacyRP • System Licencji' })
    ], components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('btn_licbroni').setLabel('🔫  Wyrób licencję na broń').setStyle(ButtonStyle.Primary)
    )]});
  }

  if (cmd === 'licencjarybywyrob') {
    return msg.reply({ embeds: [new EmbedBuilder()
      .setColor(0x1ABC9C)
      .setTitle('🎣  Licencja Rybacka')
      .setDescription('Kliknij przycisk aby złożyć wniosek o licencję rybacką.')
      .setFooter({ text: 'LegacyRP • System Licencji' })
    ], components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('btn_licryby').setLabel('🎣  Wyrób licencję rybacką').setStyle(ButtonStyle.Primary)
    )]});
  }

  // ╔══════════════╗
  // ║   !911       ║
  // ╚══════════════╝
  if (raw === '911') {
    return msg.reply({ embeds: [new EmbedBuilder()
      .setColor(0xE74C3C)
      .setTitle('🚨  System Zgłoszeń 911')
      .setDescription('Kliknij przycisk aby wysłać zgłoszenie do służb ratowniczych.\n\n> Zostaniesz poproszony o podanie:\n> • Frakcji do której dzwonisz\n> • Lokalizacji zdarzenia\n> • Opisu sytuacji')
      .setFooter({ text: 'LegacyRP • System 911' })
    ], components: [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('btn_911').setLabel('🚨  Wezwij Służby').setStyle(ButtonStyle.Danger)
    )]});
  }

  // ╔══════════════╗
  // ║    !mdt      ║
  // ╚══════════════╝
  if (cmd === 'mdt') {
    if (!msg.member.roles.cache.has(CFG.roles.staff))
      return msg.reply('❌  Nie posiadasz uprawnień do tej komendy!');
    return msg.reply({ embeds: [new EmbedBuilder()
      .setColor(0x2C3E50)
      .setAuthor({ name: 'Mobile Data Terminal — LegacyRP', iconURL: client.user.displayAvatarURL() })
      .setTitle('🚔  MDT — Panel Służb')
      .setDescription('Wybierz akcję z menu poniżej.\n\n> **Mandat** — wystaw mandat finansowy\n> **Wyrok** — wystawianie wyroku sądowego\n> **Faktura** — wystaw fakturę/rachunek')
      .setFooter({ text: 'LegacyRP • MDT V5 | Dostęp: Staff' })
      .setTimestamp()
    ], components: [new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('mdt_menu')
        .setPlaceholder('🚔  Wybierz akcję MDT...')
        .addOptions([
          { label: 'Wystaw Mandat', value: 'mandat', emoji: '💸', description: 'Mandat finansowy za wykroczenie' },
          { label: 'Wystaw Wyrok', value: 'wyrok', emoji: '⚖️', description: 'Wyrok sądowy z aresztem' },
          { label: 'Wystaw Fakturę', value: 'faktura', emoji: '🧾', description: 'Faktura za usługę lub szkodę' },
        ])
    )]});
  }

  // ╔══════════════════╗
  // ║  !panelzarzad    ║
  // ╚══════════════════╝
  if (cmd === 'panelzarzad') {
    if (!msg.member.roles.cache.has(CFG.roles.zarzad))
      return msg.reply('❌  Nie posiadasz uprawnień Zarządu!');
    return msg.reply({ embeds: [new EmbedBuilder()
      .setColor(0x8E44AD)
      .setAuthor({ name: 'Panel Zarządu — LegacyRP', iconURL: client.user.displayAvatarURL() })
      .setTitle('🏛️  Zarząd — Panel Akcji')
      .setDescription('Wybierz akcję kadrową z menu poniżej.')
      .setFooter({ text: 'LegacyRP • Panel Zarząd V5 | Dostęp: Zarząd' })
      .setTimestamp()
    ], components: [new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('zarzad_menu')
        .setPlaceholder('🏛️  Wybierz akcję...')
        .addOptions([
          { label: 'Udziel Plusa', value: 'plus', emoji: '✅', description: 'Pochwała za dobre działanie' },
          { label: 'Udziel Minusa', value: 'minus', emoji: '❌', description: 'Upomnienie za złe zachowanie' },
          { label: 'Awans', value: 'awans', emoji: '⬆️', description: 'Awansuj pracownika' },
          { label: 'Degradacja', value: 'degrad', emoji: '⬇️', description: 'Zdegraduj pracownika' },
          { label: 'Nagana', value: 'nagana', emoji: '⚠️', description: 'Oficjalna nagana pisemna' },
        ])
    )]});
  }

  // ╔══════════════════╗
  // ║  !paneladm       ║
  // ╚══════════════════╝
  if (cmd === 'paneladm') {
    if (!msg.member.roles.cache.has(CFG.roles.staff))
      return msg.reply('❌  Nie posiadasz uprawnień do tej komendy!');
    return msg.reply({ embeds: [new EmbedBuilder()
      .setColor(0x2980B9)
      .setAuthor({ name: 'Panel Administracyjny — LegacyRP', iconURL: client.user.displayAvatarURL() })
      .setTitle('📋  ADM — Panel Spraw Pracowniczych')
      .setDescription('Wybierz kategorię sprawy z menu poniżej.')
      .setFooter({ text: 'LegacyRP • Panel ADM V5 | Dostęp: Staff' })
      .setTimestamp()
    ], components: [new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('adm_menu')
        .setPlaceholder('📋  Wybierz kategorię...')
        .addOptions([
          { label: 'Wypowiedzenie', value: 'wypowiedzenie', emoji: '📄', description: 'Złożenie wypowiedzenia' },
          { label: 'Usprawiedliwienie', value: 'usprawiedliwienie', emoji: '✅', description: 'Usprawiedliwienie nieobecności' },
          { label: 'Wniosek o urlop', value: 'urlop', emoji: '🏖️', description: 'Złożenie wniosku urlopowego' },
        ])
    )]});
  }

  // ╔══════════════════╗
  // ║  !aktywnosc      ║
  // ╚══════════════════╝
  if (cmd === 'aktywnosc') {
    const target = msg.mentions.users.first();
    if (!target) return msg.reply('❌  Podaj @użytkownika, np. `!aktywnosc @gracz`');
    const data = getUser(target.id);
    const sent = await msg.channel.send({ embeds: [new EmbedBuilder()
      .setColor(0x27AE60)
      .setAuthor({ name: 'Raport Aktywności', iconURL: client.user.displayAvatarURL() })
      .setTitle(`📊  Aktywność — ${target.username}`)
      .setThumbnail(target.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: '👤  Gracz', value: `<@${target.id}>`, inline: true },
        { name: '📈  Punkty aktywności', value: `**${data.aktywnosc}** pkt`, inline: true },
        { name: '\u200B', value: '\u200B', inline: true },
        { name: '💸  Liczba mandatów', value: `**${data.mandaty.length}**`, inline: true },
        { name: '⚖️  Liczba wyroków', value: `**${data.wyroki.length}**`, inline: true },
        { name: '🪪  Dowód ID', value: data.dowod ? '✅  Wyrobiony' : '❌  Brak', inline: true }
      )
      .setFooter({ text: 'LegacyRP • System Aktywności V5' })
      .setTimestamp()
    ]});
    await sent.react('✅').catch(() => {});
    return;
  }

  // ╔══════════════════╗
  // ║  !kartoteka      ║
  // ╚══════════════════╝
  if (cmd === 'kartoteka') {
    const target = msg.mentions.users.first();
    if (!target) return msg.reply('❌  Podaj @użytkownika, np. `!kartoteka @gracz`');
    const data = getUser(target.id);
    const mandaty = data.mandaty.length
      ? data.mandaty.map((m, i) => `\`${i+1}.\` **${m.powod}** • ${m.kwota} • *${m.data}*`).join('\n')
      : '*Brak wpisów*';
    const wyroki = data.wyroki.length
      ? data.wyroki.map((w, i) => `\`${i+1}.\` **${w.powod}** • ${w.kwota} • *${w.data}*`).join('\n')
      : '*Brak wpisów*';
    return msg.channel.send({ embeds: [new EmbedBuilder()
      .setColor(0x9B59B6)
      .setAuthor({ name: 'Kartoteka Policyjna — LegacyRP', iconURL: client.user.displayAvatarURL() })
      .setTitle(`📂  Kartoteka — ${target.username}`)
      .setThumbnail(target.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: `💸  Mandaty (${data.mandaty.length})`, value: mandaty.substring(0, 1024) },
        { name: `⚖️  Wyroki (${data.wyroki.length})`, value: wyroki.substring(0, 1
