"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { IoMdAdd } from "react-icons/io";
import { MdFitnessCenter } from "react-icons/md";
import { FiSearch } from "react-icons/fi";
import { Library, PenLine, X, ArrowLeft, Plus, TrendingUp } from "lucide-react";
import { BiDumbbell } from "react-icons/bi";
import NumberStepper from "@/components/number-stepper";
import WeightModeToggle from "@/components/weight-mode-toggle";
import ExercisePicker, {
  type CatalogItem,
} from "@/app/exercises/exercise-picker";
import LoadSuggestion from "@/components/load-suggestion";
import {
  formatTarget,
  historyByKey,
  historyFor,
  type ExerciseHistory,
} from "@/lib/load-progression";
import {
  fieldToWeight,
  formatWeight,
  weightToField,
  weightUnit,
} from "@/lib/weight-mode";

interface LibraryExercise {
  id: number;
  name: string;
  sets: number;
  reps: number;
  /** Working weight in kg (the total), null for bodyweight exercises. */
  weight?: number | null;
  /** Weight is entered and shown per side rather than as the total. */
  weightPerSide?: boolean;
  catalog?: { images: string[] } | null;
}

interface AddExerciseDialogProps {
  sessionId: number;
  onAdded: () => void;
}

export default function AddExerciseDialog({
  sessionId,
  onAdded,
}: AddExerciseDialogProps) {
  const [open, setOpen] = useState(false);
  // "mine" logs an exercise already in My Exercises; "new" adds one to My
  // Exercises (from the catalog or custom) and logs it in one go.
  const [mode, setMode] = useState<"mine" | "new">("mine");
  const [newSource, setNewSource] = useState<"catalog" | "custom">("catalog");

  const [library, setLibrary] = useState<LibraryExercise[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  // Last logged performance per exercise, keyed by normalised name.
  const [history, setHistory] = useState<ExerciseHistory[]>([]);
  const [query, setQuery] = useState("");

  const [selected, setSelected] = useState<LibraryExercise | null>(null);
  const [name, setName] = useState("");
  const [catalogId, setCatalogId] = useState<string | null>(null);
  const [catalogImage, setCatalogImage] = useState<string | null>(null);

  const [sets, setSets] = useState("3");
  const [reps, setReps] = useState("10");
  const [weight, setWeight] = useState("");
  // How a brand-new exercise takes its weight; one from My Exercises brings
  // its own setting.
  const [newPerSide, setNewPerSide] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadLibrary = useCallback(async () => {
    try {
      setLibraryLoading(true);
      const res = await fetch("/api/exercise");
      if (!res.ok) return;
      const data = await res.json();
      setLibrary(Array.isArray(data.exercises) ? data.exercises : []);
    } catch {
      setLibrary([]);
    } finally {
      setLibraryLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/exercise/history");
      if (!res.ok) return;
      const data = await res.json();
      setHistory(Array.isArray(data.history) ? data.history : []);
    } catch {
      // A missing history just means no suggestions — never blocks logging.
      setHistory([]);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    loadLibrary();
    loadHistory();
  }, [open, loadLibrary, loadHistory]);

  // The weight field is in the exercise's own terms; it's stored as the total.
  const perSide = mode === "mine" ? !!selected?.weightPerSide : newPerSide;

  const byKey = useMemo(() => historyByKey(history), [history]);
  // Whatever exercise the dialog is currently pointed at, however it got there.
  const picked = historyFor(byKey, name);
  const suggestion = picked?.suggestion ?? null;
  const applied =
    suggestion != null &&
    (suggestion.kind === "weight"
      ? weight !== "" && fieldToWeight(weight, perSide) === suggestion.weight
      : reps !== "" && Number(reps) === suggestion.reps);

  const applySuggestion = () => {
    if (!suggestion) return;
    if (suggestion.kind === "weight")
      setWeight(weightToField(suggestion.weight, perSide));
    else setReps(String(suggestion.reps));
  };

  const reset = () => {
    setMode("mine");
    setNewSource("catalog");
    setQuery("");
    setSelected(null);
    setName("");
    setCatalogId(null);
    setCatalogImage(null);
    setSets("3");
    setReps("10");
    setWeight("");
    setNewPerSide(false);
    setError("");
  };

  const pickMine = (ex: LibraryExercise) => {
    setSelected(ex);
    setName(ex.name);
    setSets(String(ex.sets ?? ""));
    setReps(String(ex.reps ?? ""));
    // Start from the weight saved on the exercise; it's usually what you lift.
    setWeight(weightToField(ex.weight, !!ex.weightPerSide));
    setError("");
  };

  const clearSelected = () => {
    setSelected(null);
    setName("");
    setSets("3");
    setReps("10");
    setWeight("");
  };

  const pickCatalog = (item: CatalogItem) => {
    setName(item.name);
    setCatalogId(item.id);
    setCatalogImage(item.images?.[0] ?? null);
  };

  const clearCatalog = () => {
    setName("");
    setCatalogId(null);
    setCatalogImage(null);
  };

  const goToNew = () => {
    clearSelected();
    setMode("new");
    setNewSource("catalog");
    setError("");
  };

  const goToMine = () => {
    setMode("mine");
    clearCatalog();
    setError("");
  };

  const matches = query.trim()
    ? library.filter((e) =>
        e.name.toLowerCase().includes(query.trim().toLowerCase())
      )
    : library;

  const handleAdd = async () => {
    if (!name.trim()) {
      setError(
        mode === "mine"
          ? "Pick an exercise from My Exercises"
          : "Exercise name is required"
      );
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/session/${sessionId}/exercise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          exerciseId: mode === "mine" ? selected?.id ?? null : null,
          catalogId: mode === "new" ? catalogId : null,
          sets: sets === "" ? null : Number(sets),
          reps: reps === "" ? null : Number(reps),
          weight: fieldToWeight(weight, perSide),
          // A brand-new exercise always lands in My Exercises too.
          saveToLibrary: mode === "new",
          weightPerSide: mode === "new" ? newPerSide : undefined,
        }),
      });
      if (!res.ok) throw new Error("Failed to add exercise");
      reset();
      onAdded();
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const canSubmit = mode === "mine" ? selected != null : name.trim().length > 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button className="tap-scale flex h-14 flex-1 items-center justify-center gap-2 rounded-2xl bg-emerald-600 text-base font-semibold text-white hover:bg-emerald-500 md:h-12 md:flex-none md:px-5">
          <IoMdAdd className="text-xl" /> Add exercise
        </Button>
      </DialogTrigger>

      <DialogContent className="gap-0 border-neutral-800 bg-neutral-950 p-0 shadow-2xl sm:max-w-md">
        <div className="bg-black p-5 pt-[calc(1.25rem+env(safe-area-inset-top,0px))] sm:p-6 sm:pt-6">
          <DialogHeader>
            <div className="flex items-center gap-3">
              <div className="bg-neutral-800 p-3 rounded-2xl border border-neutral-900">
                <MdFitnessCenter className="text-2xl text-emerald-400" />
              </div>
              <DialogTitle className="text-2xl font-bold text-white">
                {mode === "mine" ? "Log an Exercise" : "Add a New Exercise"}
              </DialogTitle>
            </div>
          </DialogHeader>
        </div>

        <div className="space-y-4 bg-black p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] sm:p-6">
          {mode === "mine" ? (
            selected ? (
              // Selected exercise from My Exercises
              <div className="flex items-center gap-3 p-3 rounded-xl border border-emerald-800 bg-emerald-950/30">
                <div className="h-16 w-16 flex-shrink-0 rounded-lg overflow-hidden bg-neutral-800 flex items-center justify-center">
                  {selected.catalog?.images?.[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={selected.catalog.images[0]}
                      alt={selected.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <BiDumbbell className="text-neutral-500 text-2xl" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-emerald-400 font-semibold uppercase tracking-wide">
                    From My Exercises
                  </p>
                  <p className="text-white font-bold truncate">
                    {selected.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={clearSelected}
                  className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
                  aria-label="Clear selection"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-white">
                    My Exercises
                  </p>
                  <span className="text-xs text-neutral-500">
                    {library.length} saved
                  </span>
                </div>

                {library.length > 0 && (
                  <div className="relative">
                    <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-500" />
                    <Input
                      placeholder="Search My Exercises…"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      className="border-2 border-neutral-800 focus:border-emerald-600 rounded-xl text-white placeholder:text-neutral-500 bg-neutral-950 h-12 pl-11"
                    />
                  </div>
                )}

                <div className="scroll-area max-h-[45dvh] space-y-2 overflow-y-auto pr-1">
                  {libraryLoading && library.length === 0 ? (
                    <p className="text-center text-neutral-500 py-8 text-sm">
                      Loading your exercises…
                    </p>
                  ) : library.length === 0 ? (
                    <div className="text-center py-8 px-4 border border-dashed border-neutral-800 rounded-xl">
                      <BiDumbbell className="text-neutral-600 text-3xl mx-auto mb-3" />
                      <p className="text-white font-semibold">
                        No exercises yet
                      </p>
                      <p className="text-sm text-neutral-500 mt-1">
                        Add one to My Exercises to log it here.
                      </p>
                    </div>
                  ) : matches.length === 0 ? (
                    <div className="text-center py-8 px-4 text-sm text-neutral-500">
                      Nothing in My Exercises matches &ldquo;{query.trim()}
                      &rdquo;.
                    </div>
                  ) : (
                    matches.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => pickMine(ex)}
                        className="w-full flex items-center gap-3 p-2 rounded-xl border border-neutral-800 hover:border-emerald-700 hover:bg-neutral-900 text-left transition-all"
                      >
                        <div className="h-14 w-14 flex-shrink-0 rounded-lg overflow-hidden bg-neutral-800 flex items-center justify-center">
                          {ex.catalog?.images?.[0] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={ex.catalog.images[0]}
                              alt={ex.name}
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <BiDumbbell className="text-neutral-500 text-xl" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-white font-semibold truncate">
                            {ex.name}
                          </p>
                          <p className="text-xs text-neutral-500 mt-0.5">
                            {ex.sets} × {ex.reps}
                            {ex.weight != null
                              ? ` · ${formatWeight(ex.weight, !!ex.weightPerSide)}`
                              : ""}
                          </p>
                          {(() => {
                            // Done before? Say where to take it, right in the list.
                            const next = historyFor(byKey, ex.name)?.suggestion;
                            return next ? (
                              <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-emerald-400">
                                <TrendingUp className="h-3 w-3" />
                                Try {formatTarget(next, !!ex.weightPerSide)}
                              </p>
                            ) : null;
                          })()}
                        </div>
                      </button>
                    ))
                  )}
                </div>

                <button
                  type="button"
                  onClick={goToNew}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-dashed border-neutral-700 text-sm font-semibold text-neutral-300 hover:text-white hover:border-emerald-700 hover:bg-neutral-900 transition-all"
                >
                  <Plus className="h-4 w-4" />
                  Add a new exercise
                </button>
              </div>
            )
          ) : (
            <div className="space-y-4">
              <button
                type="button"
                onClick={goToMine}
                className="flex items-center gap-2 text-sm text-neutral-400 hover:text-white transition-colors"
              >
                <ArrowLeft className="h-4 w-4" /> Back to My Exercises
              </button>

              <p className="text-xs text-neutral-500">
                This is saved to My Exercises and logged in this session.
              </p>

              {/* Source for the new exercise: shared catalog or a custom name */}
              <div className="grid grid-cols-2 gap-2 p-1 bg-neutral-950 border border-neutral-800 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setNewSource("catalog");
                    clearCatalog();
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                    newSource === "catalog"
                      ? "bg-neutral-800 text-white"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  <Library className="h-4 w-4" />
                  From catalog
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewSource("custom");
                    clearCatalog();
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                    newSource === "custom"
                      ? "bg-neutral-800 text-white"
                      : "text-neutral-400 hover:text-white"
                  }`}
                >
                  <PenLine className="h-4 w-4" />
                  Custom
                </button>
              </div>

              {newSource === "catalog" ? (
                catalogId ? (
                  <div className="flex items-center gap-3 p-3 rounded-xl border border-emerald-800 bg-emerald-950/30">
                    <div className="h-16 w-16 flex-shrink-0 rounded-lg overflow-hidden bg-neutral-800 flex items-center justify-center">
                      {catalogImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={catalogImage}
                          alt={name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <BiDumbbell className="text-neutral-500 text-2xl" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-emerald-400 font-semibold uppercase tracking-wide">
                        Selected
                      </p>
                      <p className="text-white font-bold truncate">{name}</p>
                    </div>
                    <button
                      type="button"
                      onClick={clearCatalog}
                      className="p-2 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
                      aria-label="Clear selection"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                ) : (
                  <ExercisePicker onSelect={pickCatalog} selectedId={catalogId} />
                )
              ) : (
                <Input
                  placeholder="Exercise name (e.g. Bench Press)"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={loading}
                  autoFocus
                  className="border-2 border-neutral-800 focus:border-emerald-600 rounded-xl text-white placeholder:text-neutral-500 bg-neutral-950 h-12 px-4"
                />
              )}
            </div>
          )}

          {/* Sets / reps / weight for this log entry. Logging an exercise
              from My Exercises with new numbers updates it there too. The
              catalog picker is its own scroll area and fills a phone screen,
              so these only appear once there's an exercise to attach them to. */}
          {(selected ||
            (mode === "new" &&
              (newSource === "custom" || catalogId != null))) && (
            <div className="space-y-3">
              {picked && (
                <LoadSuggestion
                  history={picked}
                  applied={applied}
                  perSide={perSide}
                  onApply={applySuggestion}
                  disabled={loading}
                />
              )}
              {selected && (
                <p className="text-xs text-neutral-400">
                  These numbers are saved back to{" "}
                  <span className="font-semibold text-neutral-300">
                    {selected.name}
                  </span>{" "}
                  in My Exercises.
                </p>
              )}
              <NumberStepper
                label="Sets"
                value={sets}
                onChange={setSets}
                placeholder="3"
                disabled={loading}
              />
              <NumberStepper
                label="Reps"
                value={reps}
                onChange={setReps}
                placeholder="10"
                disabled={loading}
              />
              <NumberStepper
                label={`Weight (${weightUnit(perSide)})`}
                value={weight}
                onChange={setWeight}
                placeholder="0"
                decimal
                step={0.5}
                disabled={loading}
              />
              {/* A new exercise picks how its weight reads from now on; one
                  from My Exercises keeps the setting it was saved with. */}
              {mode === "new" && (
                <WeightModeToggle
                  perSide={newPerSide}
                  onChange={setNewPerSide}
                  disabled={loading}
                />
              )}
            </div>
          )}

          {error && <p className="text-sm text-red-400">{error}</p>}

          <div className="flex gap-3 pt-2">
            <Button
              onClick={() => setOpen(false)}
              disabled={loading}
              className="h-12 flex-1 rounded-xl border-2 border-neutral-800 bg-black font-semibold text-white hover:bg-neutral-900"
            >
              Cancel
            </Button>
            <Button
              onClick={handleAdd}
              disabled={loading || !canSubmit}
              className="h-12 flex-1 rounded-xl bg-emerald-600 font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              {loading ? "Adding…" : mode === "new" ? "Save & Add" : "Add"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
