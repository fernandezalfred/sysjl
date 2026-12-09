import { useState } from "react";
import { formatGramsInput, gramsDigits, gramsToQuartillas, quartillasToGrams } from "@/lib/vehicle-grains";
import type { GrainProduct } from "@/types/admin";

export type GrainTexts = Record<GrainProduct, string>;

// Grams are kept as shown in their box: "13.173".
function shownGrams(quartillas: string): string {
  return formatGramsInput(quartillasToGrams(quartillas));
}

function gramsFor(quartillas: GrainTexts): GrainTexts {
  return {
    MAIZ_CASCARA: shownGrams(quartillas.MAIZ_CASCARA),
    MAIZ_PELADO: shownGrams(quartillas.MAIZ_PELADO),
    HABA: shownGrams(quartillas.HABA),
  };
}

// The quartillas and grams typed for each grain in a grain purchase form: typing in
// either box fills the other one (2700 g = 1 quartilla); grams show as "2.700".
export function useGrainQuantities(initial: GrainTexts) {
  const [quartillas, setQuartillas] = useState<GrainTexts>(initial);
  const [grams, setGrams] = useState<GrainTexts>(() => gramsFor(initial));

  function replaceAll(next: GrainTexts) {
    setQuartillas(next);
    setGrams(gramsFor(next));
  }

  function changeQuartillas(grain: GrainProduct, value: string) {
    setQuartillas((q) => ({ ...q, [grain]: value }));
    setGrams((g) => ({ ...g, [grain]: shownGrams(value) }));
  }

  function changeGrams(grain: GrainProduct, value: string) {
    setGrams((g) => ({ ...g, [grain]: formatGramsInput(value) }));
    setQuartillas((q) => ({ ...q, [grain]: gramsToQuartillas(gramsDigits(value)) }));
  }

  return { quartillas, grams, replaceAll, changeQuartillas, changeGrams };
}
