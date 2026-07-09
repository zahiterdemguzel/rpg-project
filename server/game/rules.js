export const diceTypes = [4, 6, 8, 10, 12, 20, 100];

export const difficultyClasses = {
  veryEasy: 5,
  easy: 10,
  medium: 15,
  hard: 20,
  veryHard: 25,
  nearlyImpossible: 30
};

export function calculateAbilityModifier(abilityScore) {
  return Math.floor((abilityScore - 10) / 2);
}

export function rollSingleDie(sides, randomSource = Math.random) {
  if (!diceTypes.includes(sides)) {
    throw new Error(`Unsupported die type d${sides}.`);
  }

  return Math.floor(randomSource() * sides) + 1;
}

export function rollDice({ diceCount, sides, bonus = 0, randomSource = Math.random }) {
  const rolls = [];

  for (let rollIndex = 0; rollIndex < diceCount; rollIndex += 1) {
    rolls.push(rollSingleDie(sides, randomSource));
  }

  return {
    diceCount,
    sides,
    bonus,
    rolls,
    total: rolls.reduce((sum, roll) => sum + roll, 0) + bonus
  };
}

export function resolveD20Check({ hero, ability, proficiency, difficultyClass, advantageMode = "normal" }) {
  const firstRoll = rollSingleDie(20);
  const secondRoll = advantageMode === "normal" ? null : rollSingleDie(20);
  const naturalRoll = chooseD20Roll(firstRoll, secondRoll, advantageMode);
  const abilityModifier = calculateAbilityModifier(hero.abilityScores[ability]);
  const proficiencyBonus = proficiency && hero.proficiencies.includes(proficiency) ? hero.proficiencyBonus : 0;
  const total = naturalRoll + abilityModifier + proficiencyBonus;

  return {
    type: "check",
    ability,
    proficiency,
    difficultyClass,
    advantageMode,
    d20Rolls: secondRoll ? [firstRoll, secondRoll] : [firstRoll],
    naturalRoll,
    abilityModifier,
    proficiencyBonus,
    total,
    success: total >= difficultyClass,
    criticalSuccess: naturalRoll === 20,
    criticalFailure: naturalRoll === 1
  };
}

export function resolveAttackRoll({ attacker, target, weapon }) {
  const naturalRoll = rollSingleDie(20);
  const abilityModifier = calculateAbilityModifier(attacker.abilityScores[weapon.ability]);
  const attackTotal = naturalRoll + abilityModifier + attacker.proficiencyBonus;
  const hit = naturalRoll === 20 || attackTotal >= target.armorClass;
  const criticalHit = naturalRoll === 20;
  const damageRoll = hit
    ? rollDice({
        diceCount: criticalHit ? weapon.damageDice.count * 2 : weapon.damageDice.count,
        sides: weapon.damageDice.sides,
        bonus: calculateAbilityModifier(attacker.abilityScores[weapon.damageBonusAbility])
      })
    : null;

  return {
    type: "attack",
    targetArmorClass: target.armorClass,
    naturalRoll,
    abilityModifier,
    proficiencyBonus: attacker.proficiencyBonus,
    attackTotal,
    hit,
    criticalHit,
    damageRoll
  };
}

function chooseD20Roll(firstRoll, secondRoll, advantageMode) {
  if (advantageMode === "advantage") {
    return Math.max(firstRoll, secondRoll);
  }

  if (advantageMode === "disadvantage") {
    return Math.min(firstRoll, secondRoll);
  }

  return firstRoll;
}
