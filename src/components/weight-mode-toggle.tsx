"use client";

/**
 * Total vs per side, for how an exercise's weight is entered and shown.
 * Flipping it keeps the same load — 40 kg total simply reads as 20 kg / side.
 */
export default function WeightModeToggle({
  perSide,
  onChange,
  disabled,
}: {
  perSide: boolean;
  onChange: (perSide: boolean) => void;
  disabled?: boolean;
}) {
  const option = (value: boolean, label: string) => (
    <button
      type="button"
      onClick={() => onChange(value)}
      disabled={disabled}
      aria-pressed={perSide === value}
      className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
        perSide === value
          ? "bg-neutral-800 text-white"
          : "text-neutral-400 hover:text-white"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div
      role="group"
      aria-label="Enter weight as"
      className="flex gap-1 rounded-xl border border-neutral-800 bg-neutral-950 p-1"
    >
      {option(false, "Total weight")}
      {option(true, "Per side")}
    </div>
  );
}
