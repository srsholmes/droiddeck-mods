/**
 * Spirit shards. Numbers: the game's own list (build 5845748). Names: as the game shows them.
 * `does` is our own short wording, not the game's; checked against holdtoreset.com's list of all shards (December 2026).
 * No numbers in it: they change with the shard's level. `texture` is the game's picture in art.bin. Three names say
 * something else than the shard they are on; all were compared with the game's own shard screen.
 */
export const shards: Record<number, { name: string; does: string; texture: string }> = {
  1: { name: "Overcharge", does: "Half the energy, double the hurt", texture: "ShardReckless" },
  2: { name: "Triple Jump", does: "Jump again in the air", texture: "ShardTripleJump" },
  3: { name: "Wingclip", does: "Hits flying enemies harder", texture: "ShardAntiair" },
  4: { name: "Bounty", does: "Tougher enemies, more Spirit Light", texture: "shardFocus" },
  5: { name: "Swap", does: "Life and energy trade places", texture: "ShardSwap" },
  8: { name: "Magnet", does: "Pulls orbs towards you", texture: "ShardSpiritMagnet" },
  9: { name: "Splinter", does: "Arc splits into short shots", texture: "ShardArrowSplinter" },
  13: { name: "Reckless", does: "Deal more, take more", texture: "reckless" },
  14: { name: "Quickshot", does: "Arc fires faster", texture: "ShardFrenzy" },
  18: { name: "Resilience", does: "Take less damage", texture: "ShardBarrier" },
  19: { name: "Light Harvest", does: "Enemies drop more Spirit Light", texture: "ShardSpiritLuck" },
  22: { name: "Vitality", does: "More life", texture: "ShardVitality" },
  23: { name: "Life Harvest", does: "Enemies drop more life", texture: "ShardUntouchable" },
  25: { name: "Energy Harvest", does: "Enemies drop more energy", texture: "ShardEnergyLuck" },
  26: { name: "Energy", does: "More energy", texture: "ShardEnergy" },
  27: { name: "Life Pact", does: "Out of energy? Pays with life", texture: "ShardBloodPact" },
  28: { name: "Last Stand", does: "Stronger when nearly dead", texture: "ShardLastResort" },
  30: { name: "Secret", does: "Shows hidden walls", texture: "ShardSense" },
  32: { name: "Ultra Bash", does: "Bash does damage", texture: "ShardUltraBash" },
  33: { name: "Ultra Grapple", does: "Grapple onto enemies", texture: "ShardUltraLeash" },
  34: { name: "Overflow", does: "Spare life fills energy, and back", texture: "ShardRecycler" },
  35: { name: "Thorn", does: "Attackers get hurt too", texture: "ShardCounterStrike" },
  36: { name: "Catalyst", does: "Close hits refill energy", texture: "ShardHollowEnergy" },
  38: { name: "Turmoil", does: "Enemies come back sooner", texture: "ShardAggressor" },
  39: { name: "Sticky", does: "Cling to walls and climb", texture: "ShardGlue" },
  40: { name: "Finesse", does: "Now and then a harder hit", texture: "ShardCombatLuck" },
  41: { name: "Spirit Surge", does: "More Spirit Light, harder hits", texture: "ShardSpiritPower" },
  43: { name: "Lifeforce", does: "Stronger while healthy", texture: "ShardUntouchable2" },
  44: { name: "Deflector", does: "Strike shots back", texture: "ShardMirrorStrike" },
  46: { name: "Fracture", does: "Light Burst splits in three", texture: "ShardFracture" },
  47: { name: "Arcing", does: "Arc also hits those nearby", texture: "ShardChainLighting" },
};
