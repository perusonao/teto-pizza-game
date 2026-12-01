/**
 * Dough Shaping 2.0: where the live particle dough of the current DOUGH step lives, and the read-out the dock shows.
 *
 * The game state only ever holds the shapes handed downstream (`pizza.doughShape` for a round dough, `pizza.squareDough` for a square
 * pan, Q8): the particles are not saved (Q10). So the particles live here, next to the shape they last committed (`key`). Whenever
 * the committed shape is not the one this session committed -- a new round, 「やり直す」 (RESET_PIZZA, Q2), a journal restore after an
 * interruption (Q10) -- the session starts again from a fresh ball. Identity, not value: the reducer stores the very object committed.
 *
 * The read-out is a tiny external store (the same pattern as ../pan/squareDoughGaugeStore.ts): the stage pushes what it shows, the
 * dock's gauge (a different part of the screen) redraws on its own.
 */
import { createBall, type Dough2, type DoughWalls } from "./doughModel";

interface Session {
  walls: DoughWalls;
  /** The committed shape object this session's particles stand for (`null`: none yet, the session is a fresh ball). */
  key: object | null;
  dough: Dough2;
  /** Q5: the 「生地の上から」 hint is shown once per dough. */
  offDoughHintShown: boolean;
}

let session: Session | null = null;

/**
 * The session for a committed shape. Returns `reset: true` when it had to start again from a fresh ball (the committed shape is
 * not one this session made). The first call for a fresh round's untouched initial shape adopts it as its key.
 */
export function dough2SessionFor(walls: DoughWalls, committed: object): { session: Session; reset: boolean } {
  if (session && session.walls === walls && session.key === committed) return { session, reset: false };
  session = { walls, key: committed, dough: createBall(walls), offDoughHintShown: false };
  return { session, reset: true };
}

/** Records the shape object just handed to the game state, so the next render recognises it as this session's own. */
export function dough2SessionCommitted(committed: object): void {
  if (session) session.key = committed;
}

// ------------------------------------------------------------------------------------------------------------- outline hand-off

/**
 * Finding a (2026-12-01): the later steps draw the player's own dough. The game state only carries the 8-point `DoughShape` (round) or
 * the 16 x 16 `SquareDough` (square pan) -- Q8, unchanged, and that is what sauce, scoring and the journal keep reading. Next to each
 * committed shape object this keeps the dough's full outline (72 rays, ../doughModel.ts `displayOutline`), for drawing only. Keyed by
 * identity (the reducer stores the very object committed), so a shape that did not come from this step -- legacy, a journal restore
 * after an interruption -- simply has none and is drawn from the 8 points as before.
 */
const committedOutlines = new WeakMap<object, readonly number[]>();

export function recordDough2Outline(committed: object, outline: readonly number[]): void {
  committedOutlines.set(committed, outline);
}

/** The full outline of a committed shape this step made, or null. */
export function dough2OutlineFor(committed: object | null | undefined): readonly number[] | null {
  return committed ? (committedOutlines.get(committed) ?? null) : null;
}

/** Test support: forget the session (a fresh ball next time). */
export function resetDough2SessionForTests(): void {
  session = null;
  readout = EMPTY_READOUT;
  emit();
}

// ------------------------------------------------------------------------------------------------------------- read-out store

export interface Dough2Readout {
  /** A shaping stage is mounted and reporting. */
  readonly active: boolean;
  readonly square: boolean;
  /** Round: mean outline radius / target. */
  readonly size: number;
  /** Round: 0..1. */
  readonly roundness: number;
  /** Square: corners reached (0..4) and their mean reach (0..1); the pan's covered share. */
  readonly cornersReached: number;
  readonly cornerReach: number;
  readonly coverage: number;
  /** Cells well inside the outline with no dough (the D1 「寄せなで」 hint). */
  readonly holeCells: number;
  /** Q5: 「生地の上から」 is on screen. */
  readonly offDoughHint: boolean;
  /** Finding c: a gather stroke is under the finger (the 丸さ gauge shows it is live). */
  readonly gathering: boolean;
  /** Finding c: the gather in progress (or just finished) has made the dough rounder. */
  readonly roundnessUp: boolean;
  /** Round 3: a finger is being held down (a long press is working). */
  readonly holding: boolean;
}

const EMPTY_READOUT: Dough2Readout = {
  active: false,
  square: false,
  size: 0,
  roundness: 0,
  cornersReached: 0,
  cornerReach: 0,
  coverage: 0,
  holeCells: 0,
  offDoughHint: false,
  gathering: false,
  roundnessUp: false,
  holding: false,
};

let readout: Dough2Readout = EMPTY_READOUT;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export const dough2ReadoutStore = {
  get(): Dough2Readout {
    return readout;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  set(next: Partial<Dough2Readout>): void {
    const merged = { ...readout, ...next };
    const changed = (Object.keys(merged) as (keyof Dough2Readout)[]).some((k) => merged[k] !== readout[k]);
    if (!changed) return;
    readout = merged;
    emit();
  },
  clear(): void {
    if (readout === EMPTY_READOUT) return;
    readout = EMPTY_READOUT;
    emit();
  },
};

/** Q5: marks the hint shown for this dough; true the first time only. */
export function takeOffDoughHint(): boolean {
  if (!session || session.offDoughHintShown) return false;
  session.offDoughHintShown = true;
  return true;
}
