export function caloriesFromMacros(
  proteinG: number,
  carbsG: number,
  fatG: number,
): number {
  return Math.max(0, Math.round(proteinG * 4 + carbsG * 4 + fatG * 9));
}

function grams(value: number): number {
  return Math.max(0, Math.round(value * 10) / 10);
}

/** Label numbers are per one printed serving. The app multiplies by servings. */
export function resolveLoggedNutrition(input: {
  proteinG: number;
  carbsG: number;
  fatG: number;
  fromLabel: boolean;
  labelProteinG: number;
  labelCarbsG: number;
  labelFatG: number;
  labelCalories: number;
  servings: number;
}): {
  proteinG: number;
  carbsG: number;
  fatG: number;
  calories: number;
  usedLabel: boolean;
} {
  const labelHasNumbers =
    input.labelProteinG > 0 ||
    input.labelCarbsG > 0 ||
    input.labelFatG > 0 ||
    input.labelCalories > 0;
  const estimateIsEmpty =
    input.proteinG <= 0 && input.carbsG <= 0 && input.fatG <= 0;
  if (labelHasNumbers || (input.fromLabel && estimateIsEmpty)) {
    const scale = input.servings > 0 ? input.servings : 1;
    const proteinG = grams(input.labelProteinG * scale);
    const carbsG = grams(input.labelCarbsG * scale);
    const fatG = grams(input.labelFatG * scale);
    const calories =
      input.labelCalories > 0
        ? Math.max(0, Math.round(input.labelCalories * scale))
        : caloriesFromMacros(proteinG, carbsG, fatG);
    return { proteinG, carbsG, fatG, calories, usedLabel: true };
  }
  const proteinG = grams(input.proteinG);
  const carbsG = grams(input.carbsG);
  const fatG = grams(input.fatG);
  return {
    proteinG,
    carbsG,
    fatG,
    calories: caloriesFromMacros(proteinG, carbsG, fatG),
    usedLabel: false,
  };
}
