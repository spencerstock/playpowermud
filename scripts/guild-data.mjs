/** @typedef {{ slug: string; name: string; help: string; races: string; stats: string; where: string; description: string; experienced?: boolean; closed?: boolean }} Guild */

/** @type {{ title: string; guilds: Guild[] }[]} */
export const GUILD_SECTIONS = [
  {
    title: "Fighters",
    guilds: [
      {
        slug: "threshold-militia",
        name: "Threshold Militia",
        help: "militia",
        races: "Human, Half-Elf, Half-Orc, Half-Ogre",
        stats: "Str 14, Con 13",
        where: "Threshold",
        description:
          "Town defenders with charging, dual wield and offhand. Members pay less for most Threshold services.",
      },
      {
        slug: "knights-of-nereka",
        name: "Knights of Nereka",
        help: "knights",
        races: "Human",
        stats: "Str 16, Con 15",
        where: "Castle Brightsword, Plains of Nereka",
        description:
          "Protectors of the Plains of Nereka: mounted knights with riding, lancing, shield bash, triple attack and advanced defense. The knighthood distrusts magic that isn't clerical.",
      },
      {
        slug: "elinost-elite",
        name: "Elinost Elite",
        help: "elite",
        races: "Elf",
        stats: "Str 15, Dex 15",
        where: "Elinost (the Merevia branch doesn't take joiners)",
        description:
          "Guards of the Speaker of the Moon. Advanced melee, dual and offhand, plus hide and sneak.",
      },
      {
        slug: "stronghold-honor-guard",
        name: "Stronghold Honor Guard",
        help: "honor",
        races: "Dwarf",
        stats: "Str 15, Con 14",
        where: "Kal-Thax Stronghold, or Kelton on Merevia",
        description: "Dwarven defenders with dual, triple, offhand and advanced melee.",
      },
      {
        slug: "dunkrist-homeguard",
        name: "Dunkrist Homeguard",
        help: "homeguard",
        races: "Duergar",
        stats: "Str 15, Con 13",
        where: "Dunkrist",
        description:
          "Ambush fighters: backstab, dual, unarmed dual and triple, and epic slash, blunt and unarmed.",
      },
      {
        slug: "melee-magthere",
        name: "Melee-Magthere",
        help: "melee",
        races: "Drow (males)",
        stats: "Dex 15, Str 14",
        where: "Nal Shaddar",
        description:
          "Drow warrior school: dual, advanced melee and unarmed, hide, sneak and backstab.",
      },
      {
        slug: "northmen",
        name: "Northmen",
        help: "northmen",
        races: "Human (males)",
        stats: "Str 17, Con 15, Dex 14",
        where: "Northwest of Cerene",
        description:
          "Barbarians of Bhalt with natural defense, unarmed up to quadruple and epic slash.",
        experienced: true,
      },
      {
        slug: "mariner",
        name: "Mariner",
        help: "mariner",
        races: "Minotaur",
        stats: "Str 16, Dex 15",
        where: "Minot",
        description:
          "Sailors and brawlers: sailing, fishing, unarmed up to quadruple, epic pierce. Bonus to sailing and resistance to water damage.",
        experienced: true,
      },
      {
        slug: "monks-of-aber",
        name: "Monks of Aber",
        help: "monks",
        races: "Human",
        stats: "Str 15, Wis 15, Dex 15, Con 11",
        where: "Absinthe Mountains, between Threshold and Kal-Thax",
        description:
          "Unarmed masters (up to quadruple), evasion, hide, sneak and natural defense. Very limited armour. Strongest when neutral; they regenerate without food or drink.",
      },
      {
        slug: "highlander-clan",
        name: "Highlander Clan",
        help: "highlander",
        races: "Human",
        stats: "Str 15, Con 15, Wis 12, Int 12",
        where: "Highlands, Plains of Nereka",
        description: "Immortal swordsmen. Help says the clan is closed to new members.",
        closed: true,
      },
    ],
  },
  {
    title: "Stealth",
    guilds: [
      {
        slug: "thieves-guild",
        name: "Thieves' Guild",
        help: "thief",
        races: "All 12 races",
        stats: "Dex 15",
        where: "Threshold; branches in Deepwater, Jaarmin Keep, Kalinport",
        description: "Pickpockets and backstabbers: larceny, extortion, spying, dirty fighting, backstab, hide, sneak.",
      },
      {
        slug: "assassins-guild",
        name: "Assassin's Guild",
        help: "assassin",
        races:
          "Human, Half-Elf, Half-Orc, Half-Ogre, Halfling, Drow, Duergar, Gnome, Minotaur, Svirfneblin",
        stats: "Dex 17, Str 15",
        where: "Kalinport (under the Dune Ave manhole); branch in Dunkrist",
        description:
          "The School of Stealth: hide, sneak, assassination, dodging, offhand. Dinien recruits and trains in Kalinport. Hide costs 750 and assassinate 2,000 drakaan to learn.",
        experienced: true,
      },
    ],
  },
  {
    title: "Hybrids",
    guilds: [
      {
        slug: "celtian-battlemages",
        name: "Celtian Battlemages",
        help: "battlemage",
        races: "Human, Half-Elf, Half-Orc, Minotaur",
        stats: "Int 15, Con 13, Str 11, Dex 11, Wis 10",
        where: "Gloriath Castle, north of Dunagin",
        description:
          "Fighter-wizards with slash, blunt, pierce and ranged plus Alteration, Conjuration, Divination and Evocation. Join by bringing the quill pen from the Receiving Clerk at the Dunagin docks. Spells include Burning Hands (10 SP), Shocking Grasp (15), Fireball (45) and Blade Circle (60).",
      },
      {
        slug: "rangers",
        name: "Rangers",
        help: "ranger",
        races: "Human, Half-Elf, Elf, Halfling",
        stats: "Dex 15, Wis 14, Con 13, Str 13",
        where: "Great Forest (west of Threshold, east of Elinost), southern Merevia",
        description:
          "Followers of Felli: ranged and two-weapon fighting without penalty, plus skinning, fishing, cooking, fire starting, riding and woodworking. No guild house; recruiters are Rexiate (woods west of Threshold), Lorn (forests east of Elinost) and Greeu (southern shore of Merevia).",
        experienced: true,
      },
    ],
  },
  {
    title: "Mages",
    guilds: [
      {
        slug: "bastion",
        name: "Bastion of High Sorcery",
        help: "bastion",
        races: "Human, Elf, Half-Elf",
        stats: "Int 15, Wis 13",
        where:
          "A moving tower; look for an Obsidian Mirror in the forests west of Threshold (a second is rumoured south of Elinost)",
        description:
          "General wizards, with seven schools including Enchantment and Illusion, plus scribing. Joining takes a small quest documented on this page.",
        page: "bastion.html",
      },
      {
        slug: "sorcere",
        name: "Sorcere",
        help: "sorcere",
        races: "Drow",
        stats: "Int 15, Wis 14, Dex 13",
        where: "Nal Shaddar",
        description: "Drow mage school with seven schools of magic.",
      },
      {
        slug: "illusionists",
        name: "Illusionists",
        help: "illusionist",
        races: "Gnome, Svirfneblin",
        stats: "Dex 15, Int 14",
        where: "Gnomish Citadel, Granei",
        description:
          "Tricksters: Illusion, Conjuration, Divination, Alteration and Enchantment, with dodging.",
      },
    ],
  },
  {
    title: "Clerics",
    guilds: [
      {
        slug: "church-of-kertaine",
        name: "Church of Kertaine",
        help: "kertaine",
        races: "Human, Half-Elf, Half-Orc, Halfling, Dwarf",
        stats: "Wis 14, Int 11",
        where: "Main church in Deepwater; also Threshold (Kalinport's doesn't take joiners)",
        description: "Clerics of Kertaine: faith, blunt, ranged; Necromancy, Abjuration, Conjuration, Divination.",
      },
      {
        slug: "cult-of-bejuak",
        name: "Cult of Be'juak",
        help: "bejuak",
        races: "Human, Half-Elf, Half-Orc, Half-Ogre",
        stats: "Wis 14, Dex 13, Int 12",
        where: "Kalinport Ruins, Threshold Catacombs",
        description: "Evil clerics whose patron grants spells of disease and destruction.",
      },
      {
        slug: "priests-of-eli",
        name: "Priests of Eli",
        help: "eli",
        races: "Elf",
        stats: "Wis 15, Dex 15, Int 13",
        where: "The Life Tree, south of Elinost",
        description: "Nature priests who fight evil in the forests; faith plus hide, slash and pierce.",
      },
      {
        slug: "arach-tillith",
        name: "Arach-Tillith",
        help: "arach",
        races: "Drow (females)",
        stats: "Wis 16, Int 13",
        where: "Nal Shaddar",
        description: "Priestesses of Loth, with dual wield and faith.",
      },
      {
        slug: "dark-trinity",
        name: "Dark Trinity",
        help: "trinity",
        races: "Duergar",
        stats: "Wis 14, Str 14",
        where: "Dunkrist",
        description: "Priests of Remoah with healing and cursing spells.",
      },
      {
        slug: "disciples-of-xenei",
        name: "Disciples of Xenei",
        help: "xenei",
        races: "Human, Half-Elf, Half-Orc, Half-Ogre",
        stats: "Wis 10, Int 10",
        where: "Jaarmin Keep",
        description: "A political order that governs Jaarmin Keep. Low stat bar.",
        experienced: true,
      },
    ],
  },
  {
    title: "Trade",
    guilds: [
      {
        slug: "merchants-guild",
        name: "Merchant's Guild",
        help: "merchant",
        races: "All",
        stats: "Cha 11, Int 10",
        where: "Kalinport, Deepwater, Kal-Thax, Nal Shaddar, Dunkrist, Granei, Dunagin, Kelton",
        description:
          "Haggling, appraising, brewing potions, alchemy and concoctions; sells at much better rates. The only guild you can join before 500 exp: you must have between 1 and 700 exp to join. Help advises maxing Int and Cha.",
        experienced: true,
      },
    ],
  },
];

/** @type {{ race: string; guilds: string }[]} */
export const RACE_GUILD_ROWS = [
  {
    race: "Human",
    guilds:
      "Militia, Thief, Knights of Nereka, Church of Kertaine, Bastion, Merchant, Assassin, Cult of Be'juak, Northmen, Monks of Aber, Rangers, Disciples of Xenei, Battlemages",
  },
  {
    race: "Half-Elf",
    guilds: "Militia, Thief, Bastion, Assassin, Church of Kertaine, Cult of Be'juak, Merchant, Rangers, Disciples of Xenei, Battlemages",
  },
  {
    race: "Half-Orc",
    guilds: "Militia, Thief, Church of Kertaine, Cult of Be'juak, Assassin, Merchant, Disciples of Xenei, Battlemages",
  },
  {
    race: "Half-Ogre",
    guilds: "Militia, Thief, Cult of Be'juak, Assassin, Merchant, Disciples of Xenei",
  },
  {
    race: "Elf",
    guilds: "Priests of Eli, Merchant, Thief, Elinost Elite, Bastion, Rangers",
  },
  {
    race: "Drow",
    guilds: "Sorcere, Merchant, Melee-Magthere (males), Arach-Tillith (females), Thief, Assassin",
  },
  {
    race: "Duergar",
    guilds: "Dunkrist Homeguard, Merchant, Assassin, Dark Trinity, Thief",
  },
  { race: "Dwarf", guilds: "Stronghold Honor Guard, Merchant, Thief, Church of Kertaine" },
  { race: "Gnome", guilds: "Illusionist, Merchant, Thief, Assassin" },
  { race: "Svirfneblin", guilds: "Merchant, Illusionist, Thief, Assassin" },
  { race: "Halfling", guilds: "Thief, Merchant, Assassin, Church of Kertaine, Rangers" },
  { race: "Minotaur", guilds: "Merchant, Thief, Assassin, Mariner, Battlemages" },
];

/** @param {Guild & { page?: string }} guild */
export function guildPageHref(guild) {
  const slug = guild.page?.replace(/\.html$/i, "") ?? guild.slug;
  return `/wiki/guilds/${slug}`;
}

/**
 * Per-guild detail from each guild's in-game help file (pulled 2026-11-27),
 * plus profession points from `help professions` and patrons from `help mythos`.
 * @typedef {{ skills: string; schools: string; patron?: string; points: number; lowerOnly?: boolean; bonuses?: string; notes?: string[] }} GuildDetail
 */
/** @type {Record<string, GuildDetail>} */
export const GUILD_DETAILS = {
  "threshold-militia": {
    skills:
      "Unarmed, Perception, Swim, Climb, Blunt, Disarm, Charging, Ranged, Offhand, Pierce, Slash, Dual, Dodging, Unarmed Dual, Unarmed Triple, Slash/Blunt/Unarmed Aversion, Epic Slash/Blunt",
    schools: "None",
    points: 6,
    notes: [
      "Members get most Threshold services at a lower rate.",
      "Charging is the guild's special attack (<code>help charge</code>).",
      "Six profession points, the most of any fighter guild except Highlanders.",
    ],
  },
  "knights-of-nereka": {
    skills:
      "Unarmed, Perception, Swim, Climb, Blunt, Riding, Disarm, Faith, Pierce, Slash, Advanced Melee, Offhand, Dual, Triple, Shield Bashing, Advanced Defense, Lancing, Unarmed Dual, Unarmed Triple, Epic Slash, Valor, Unarmed Quadruple, Slash/Blunt/Pierce/Ranged/Unarmed Aversion",
    schools: "Abjuration, Divination, Necromancy (only at high levels)",
    patron: "Kertaine",
    points: 4,
    notes: [
      "Three orders: the Circle (new knights fresh from squire), the Blade (proven in battle) and the Kingfisher (faith in Kertaine; gets basic clerical spells).",
      "<strong>Valor</strong>: experienced knights hit more often and harder with any melee attack. It gains exp through the <code>knight-salute</code> combat action.",
      "The Horseman profession gives a bonus to the <code>lance</code> command.",
      "Can't buy the neutral healing statue or the 4-location teleporter for a guildhouse.",
    ],
  },
  "elinost-elite": {
    skills:
      "Unarmed, Perception, Swim, Climb, Discipline, Blunt, Ranged, Advanced Melee, Pierce, Slash, Disarm, Dual, Offhand, Hide, Sneak, Dodging, Unarmed Dual, Slash/Ranged Aversion, Epic Slash",
    schools: "None",
    points: 5,
    notes: [
      "<strong>Feanaro</strong> (Spirit of the Lunar Flame): in battle the Elite wraps itself in moon-fire that boosts its attacks. It lasts while you can sustain it and ends with the fight, but it burns you more the longer it runs. Power comes from Wis, Dex, Con and the Discipline skill.",
      "Dual works with certain two-handed weapons.",
      "The Merevia branch is listed as 'no join'.",
    ],
  },
  "stronghold-honor-guard": {
    skills:
      "Unarmed, Perception, Swim, Climb, Blunt, Disarm, Pierce, Advanced Melee, Slash, Ranged, Dodging, Dual, Triple, Offhand, Unarmed Dual, Unarmed Triple, Slash/Unarmed Aversion, Epic Slash/Blunt/Unarmed",
    schools: "None",
    points: 5,
    notes: [
      "Founded by Breuner Battleclaw to defend the Stronghold. The guard also keeps order in Kelton, so young dwarves can join in either place.",
    ],
  },
  "dunkrist-homeguard": {
    skills:
      "Unarmed, Perception, Swim, Climb, Blunt, Disarm, Backstab, Advanced Melee, Pierce, Slash, Dual, Ranged, Dodging, Offhand, Unarmed Dual, Unarmed Triple, Slash/Unarmed Aversion, Epic Slash/Blunt/Unarmed",
    schools: "None",
    points: 5,
    notes: ["Defenders of Dunkrist, known for vanishing and setting ambushes."],
  },
  "melee-magthere": {
    skills:
      "Unarmed, Perception, Swim, Climb, Dual, Disarm, Riding, Ranged, Advanced Melee, Advanced Unarmed, Slash, Dodging, Blunt, Hide, Pierce, Sneak, Backstab, Unarmed Dual, Slash/Pierce Aversion, Epic Slash/Pierce",
    schools: "None",
    points: 4,
    notes: [
      "The only guild that can use Dual while wielding more than one weapon.",
      "Some professions (Doctor, Troubadour, Aristocrat, Bard, Outdoorsman) are open only to Drow Renegades.",
    ],
  },
  northmen: {
    skills:
      "Unarmed, Perception, Swim, Climb, Blunt, Disarm, Pierce, Slash, Ranged, Advanced Melee, Natural Defense, Unarmed Dual, Unarmed Triple, Unarmed Quadruple, Slash/Unarmed Aversion, Epic Slash/Unarmed",
    schools: "None",
    patron: "Bhalt",
    points: 5,
    notes: [
      "Big men from the frozen tundra who live for combat and never back down from a fight.",
      "Can use Dual with two-handed weapons.",
    ],
  },
  mariner: {
    skills:
      "Unarmed, Perception, Swim, Climb, Blunt, Sailing, Fishing, Ranged, Advanced Unarmed, Bellicose, Disarm, Pierce, Slash, Dodging, Dual, Offhand, Unarmed Dual, Unarmed Triple, Unarmed Quadruple, Pierce/Unarmed Aversion, Epic Pierce/Unarmed",
    schools: "None",
    patron: "Sargonas",
    points: 4,
    bonuses: "Sailing bonus; resistance to water damage",
    notes: ["Bellicose powers the <code>gore</code> attack (<code>help gore</code>)."],
  },
  "monks-of-aber": {
    skills:
      "Unarmed, Perception, Swim, Climb, Faith, Dual, Evasion, Sneak, Mental Calmness, Dodging, Hide, Triple, Natural Defense, Quadruple, Disarm, Slash/Blunt/Pierce/Ranged/Unarmed Aversion, Epic Unarmed",
    schools: "None",
    patron: "Aber",
    points: 2,
    lowerOnly: true,
    notes: [
      "Dual, Triple and Quadruple are unarmed attacks for monks.",
      "<strong>Mental Calmness</strong> raises the success of the Quivering Palm attack.",
      "<strong>Evasion</strong> makes an attack miss outright, and is tried before Dodging.",
      "Resistant to most psionics. Monks give nearly all their treasure to the monastery.",
      "Can't buy guildhouse items (statues, teleporters, scrying).",
    ],
  },
  "highlander-clan": {
    skills:
      "Unarmed, Perception, Swim, Climb, Disarm, Advanced Melee, Dual, Slash, Triple, Dodging, Advanced Defense",
    schools: "None",
    points: 10,
    notes: [
      "Born immortal: they only die for good if beheaded.",
      "Ten profession points, tied with Merchants for the most.",
    ],
  },
  "thieves-guild": {
    skills:
      "Unarmed, Perception, Swim, Climb, Slash, Disarm, Spying, Larceny, Extortion, Pierce, Blunt, Dodging, Dirty Fighting, Ranged, Offhand, Dual, Backstab, Sneak, Hide, Unarmed Dual, Pierce/Blunt Aversion",
    schools: "None",
    points: 5,
    notes: [
      "Help lists the guild in Deepwater (rumoured headquarters), Jaarmin Keep and Kalinport. The guild charges Deepwater merchants a 'protection' fee.",
      "Open to every profession on both tables.",
      "PK rule: if a thief PKer steals from you, you may take all of it back when you kill that thief.",
    ],
  },
  "assassins-guild": {
    skills:
      "Unarmed, Perception, Swim, Climb, Blunt, Disarm, Pierce, Slash, Assassination, Hide, Sneak, Dodging, Ranged, Offhand, Tracking, Unarmed Dual, Pierce/Ranged Aversion",
    schools: "None",
    patron: "Je T'nai",
    points: 5,
    notes: [
      "<strong>Every assassin is automatically a PKer</strong> (see <a href=\"/wiki/mechanics/pk\">player killing</a>).",
      "The guild's own help says 'All' races; <code>help guilds</code> leaves out Dwarf and Elf.",
      "On a contract kill for another player, an assassin may take any item, not just ones it can use.",
    ],
  },
  "celtian-battlemages": {
    skills:
      "Unarmed, Perception, Swim, Climb, Blunt, Pierce, Slash, Dodging, Ranged, Slash/Pierce/Blunt Aversion",
    schools: "Alteration, Conjuration, Divination, Evocation",
    points: 3,
    lowerOnly: true,
    notes: [
      "Help gives the location as Celtia, north of Dunagin.",
      "One of the four guilds that benefit from <a href=\"/wiki/mechanics/magic#boost\">magical boost</a> gear.",
    ],
  },
  rangers: {
    skills:
      "Unarmed, Perception, Swim, Climb, Blunt, Skinning, Ranged, Fishing, Pierce, Slash, Disarm, Hide, Sneak, Dodging, Cooking, Fire Starting, Riding, Lumberjacking, Woodworking, Advanced Melee, Tracking, Unarmed Dual, Epic Slash/Ranged, Slash/Ranged/Claws/Biting Aversion",
    schools: "None",
    patron: "Felli'",
    points: 4,
    notes: [
      "Fight with two weapons with no penalty.",
      "Can't buy guildhouse items (statues, teleporters, scrying).",
    ],
  },
  bastion: {
    skills: "Unarmed, Perception, Swim, Climb, Blunt, Pierce, Scribing",
    schools: "Alteration, Abjuration, Conjuration, Divination, Enchantment, Evocation, Illusion",
    points: 2,
    lowerOnly: true,
    notes: [
      "The only guild that can learn the Inditar profession (better scribing).",
      "Benefits from <a href=\"/wiki/mechanics/magic#boost\">magical boost</a> gear.",
    ],
  },
  sorcere: {
    skills: "Unarmed, Perception, Swim, Climb, Blunt, Pierce",
    schools: "Alteration, Abjuration, Divination, Evocation, Enchantment, Conjuration, Illusion",
    points: 2,
    lowerOnly: true,
    notes: [
      "The Drow centre of magical study: hard and sometimes deadly training for great power.",
      "Benefits from <a href=\"/wiki/mechanics/magic#boost\">magical boost</a> gear.",
      "Aristocrat, Bard and Tactician are open only to Drow Renegades.",
    ],
  },
  illusionists: {
    skills: "Unarmed, Perception, Swim, Climb, Blunt, Pierce, Dodging",
    schools: "Illusion, Enchantment, Conjuration, Divination, Alteration",
    points: 2,
    lowerOnly: true,
    notes: [
      "Benefits from <a href=\"/wiki/mechanics/magic#boost\">magical boost</a> gear.",
      "Only Svirfneblin Illusionists can take the Miner profession.",
    ],
  },
  "church-of-kertaine": {
    skills: "Unarmed, Perception, Swim, Climb, Blunt, Ranged, Faith, Blunt Aversion",
    schools: "Necromancy, Abjuration, Conjuration, Divination",
    patron: "Kertaine",
    points: 3,
    lowerOnly: true,
    notes: [
      "Founded about 300 years ago by fifteen of Kertaine's faithful. Smaller churches stand in most towns.",
      "Can learn <a href=\"/wiki/mechanics/magic#epic-faith\">Epic Faith</a>.",
    ],
  },
  "cult-of-bejuak": {
    skills: "Unarmed, Perception, Swim, Climb, Blunt, Faith, Pierce, Ranged, Pierce Aversion",
    schools: "Abjuration, Alteration, Divination, Necromancy",
    patron: "Be'juak",
    points: 3,
    lowerOnly: true,
    notes: ["Can learn <a href=\"/wiki/mechanics/magic#epic-faith\">Epic Faith</a>."],
  },
  "priests-of-eli": {
    skills: "Unarmed, Perception, Swim, Climb, Blunt, Ranged, Faith, Hide, Pierce, Slash, Pierce Aversion",
    schools: "Necromancy, Abjuration, Divination, Conjuration",
    patron: "Eli",
    points: 3,
    lowerOnly: true,
    notes: [
      "Join at the Life Tree south of Elinost.",
      "Can learn <a href=\"/wiki/mechanics/magic#epic-faith\">Epic Faith</a>.",
    ],
  },
  "arach-tillith": {
    skills: "Unarmed, Perception, Swim, Climb, Blunt, Pierce, Faith, Dual, Blunt Aversion",
    schools: "Necromancy, Divination, Conjuration, Abjuration",
    patron: "Loth",
    points: 2,
    lowerOnly: true,
    notes: [
      "Males aren't allowed: drow females are the ruling sex.",
      "Can learn <a href=\"/wiki/mechanics/magic#epic-faith\">Epic Faith</a>.",
    ],
  },
  "dark-trinity": {
    skills: "Unarmed, Perception, Swim, Climb, Blunt, Faith, Slash, Unarmed Dual, Slash/Blunt Aversion",
    schools: "Necromancy, Abjuration, Divination, Conjuration",
    patron: "Remoah",
    points: 3,
    lowerOnly: true,
    notes: ["Can learn <a href=\"/wiki/mechanics/magic#epic-faith\">Epic Faith</a>."],
  },
  "disciples-of-xenei": {
    skills: "Unarmed, Perception, Swim, Climb, Blunt, Ranged, Faith, Blunt Aversion",
    schools: "Necromancy, Abjuration, Conjuration, Divination",
    patron: "Xenei",
    points: 3,
    lowerOnly: true,
    notes: [
      "Long secret, now open: the Disciples run Jaarmin Keep through the Jaarmintrium and care most about power and politics.",
      "Can learn <a href=\"/wiki/mechanics/magic#epic-faith\">Epic Faith</a>.",
    ],
  },
  "merchants-guild": {
    skills:
      "Unarmed, Perception, Swim, Climb, Cavalcade, Trading, Retailer, Blunt, Ranged, Pierce, Slash, Mercantile",
    schools: "None",
    points: 10,
    notes: [
      "<strong>Mercantile</strong> rises as you sell and gets you more drakaan per sale. <strong>Cavalcade</strong> and <strong>Trading</strong> run caravans; <strong>Retailer</strong> runs a player shop.",
      "Ten profession points, and each new profession needs 30% less exp than for other guilds.",
      "The only guild that can learn Salesman. Alchemist adds extra potion doses and an alchemist cart.",
      "Help also calls it a guild for 'very experienced' players.",
    ],
  },
};
