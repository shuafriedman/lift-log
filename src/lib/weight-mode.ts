/**
 * Per-side weights: the bar (or pair of dumbbells) reads easier as what's on
 * each side — "20 kg / side" rather than "40 kg" you have to halve at the rack.
 *
 * It's a per-exercise display choice only. Weights are stored as the total
 * load everywhere, so volume, 1RM and progress charts never mix the two; these
 * helpers convert at the edges, where a number is typed in or shown.
 */

const round2 = (n: number) => Math.round(n * 100) / 100;

/** The number to show for a stored total, in the exercise's own terms. */
export function displayWeight(total: number, perSide: boolean): number {
  return perSide ? round2(total / 2) : total;
}

/** The total to store for a number typed in the exercise's own terms. */
export function totalWeight(entered: number, perSide: boolean): number {
  return perSide ? round2(entered * 2) : entered;
}

/** "kg / side" or "kg" — the unit next to a weight. */
export function weightUnit(perSide: boolean): string {
  return perSide ? "kg / side" : "kg";
}

/** "20 kg / side" / "40 kg" for a stored total. */
export function formatWeight(total: number, perSide: boolean): string {
  return `${displayWeight(total, perSide)} ${weightUnit(perSide)}`;
}

/** Stored total → stepper string ("" stays bodyweight). */
export function weightToField(total: number | null | undefined, perSide: boolean): string {
  return total != null ? String(displayWeight(total, perSide)) : "";
}

/** Stepper string → stored total (empty is bodyweight, i.e. null). */
export function fieldToWeight(field: string, perSide: boolean): number | null {
  return field === "" ? null : totalWeight(Number(field), perSide);
}
