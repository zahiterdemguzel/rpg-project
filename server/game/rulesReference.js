export const rulesReference = {
  tableLoop: [
    "The host frames the scene and stakes.",
    "The active hero chooses one server-approved option.",
    "The server rolls dice and applies consequences.",
    "The host refreshes the scene for the next active hero."
  ],
  dice: [
    {
      die: "d4",
      use: "Small hazards, weak damage, short timers, and minor complications."
    },
    {
      die: "d6",
      use: "Common hazard damage, simple weapon damage, and resource swings."
    },
    {
      die: "d8",
      use: "Field-kit healing, sturdy weapons, and dangerous terrain."
    },
    {
      die: "d10",
      use: "High-impact attacks, volatile relic effects, and major discoveries."
    },
    {
      die: "d12",
      use: "Rare heavy damage, siege-scale threats, and dramatic random events."
    },
    {
      die: "d20",
      use: "Main resolution die for checks, attacks, saves, and uncertain outcomes."
    },
    {
      die: "d100",
      use: "Broad tables such as strange shardfall omens, treasure categories, or travel twists."
    }
  ],
  checks: [
    "Ability checks roll d20 plus the relevant ability modifier and proficiency bonus if trained.",
    "If the total meets or beats the difficulty class, the action succeeds.",
    "Heroic actions are character-specific d20 checks with cooldowns and server-owned effects.",
    "The server decides rolls and consequences; players never type custom actions in this prototype."
  ],
  combat: [
    "Attacks roll d20 plus the attack ability modifier and proficiency bonus against armor class.",
    "Hits roll weapon damage; a natural 20 doubles the damage dice.",
    "Standing threats can counterattack after misses or partial victories."
  ],
  hostContract: [
    "The AI host narrates, explains stakes, and rephrases legal choices.",
    "The AI host cannot invent action IDs, change stats, roll dice, or ask for free text.",
    "The server owns map generation, hero state, resources, enemies, objectives, and dice."
  ]
};
