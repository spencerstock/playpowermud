/**
 * In-game help topic prefix per wiki guild slug (`help guilds` list + aliases).
 * Subtopics: .info, .spells, .cmds where the game defines them.
 * @type {Record<string, string>}
 */
export const GUILD_HELP_TOPIC = {
  "threshold-militia": "militia",
  "knights-of-nereka": "knight",
  "elinost-elite": "elite",
  "stronghold-honor-guard": "honor guard",
  "dunkrist-homeguard": "homeguard",
  "melee-magthere": "melee-magthere",
  northmen: "northmen",
  mariner: "mariner",
  "monks-of-aber": "monk",
  "highlander-clan": "highlander",
  "thieves-guild": "thief",
  "assassins-guild": "assassin",
  "celtian-battlemages": "battlemage",
  rangers: "ranger",
  bastion: "bastion",
  sorcere: "sorcere",
  illusionists: "illusionist",
  "church-of-kertaine": "church",
  "cult-of-bejuak": "cult",
  "priests-of-eli": "priest",
  "arach-tillith": "arach-tillith",
  "dark-trinity": "trinity",
  "disciples-of-xenei": "disciple",
  "merchants-guild": "merchant",
};

/** @param {string} slug */
export function helpTopicForSlug(slug) {
  return GUILD_HELP_TOPIC[slug] ?? null;
}