/*
 * Shared landmark positions, so the parts that build a landmark and the camera that visits it agree.
 * Scene metres: x grows to the WEST, z grows to the NORTH, y up (see plan.ts).
 */

/**
 * The red EPFL letters on their concrete plinth, on the lawn west of the Rolex Learning Center,
 * across the path from the west arch, facing the plaza to the north-west. As in the photograph:
 * seen from the plaza, the west arch rises to the left, the facade runs on behind them to the
 * south end of the building, and the Alps stand beyond it.
 */
export const EPFL_LETTERS = {
  x: 127,
  z: 2,
  /** Rotation about y (radians); 0 = the letters read for someone standing to their north, looking south */
  rot: 0.836,
  /** Height of the letters in metres */
  h: 2.6,
};

/**
 * Street view, as in the photograph: standing on the plaza north-west of the letters, looking
 * south-east over them to the building, the west arch to the left and the Alps behind
 */
export const STREET_VIEW = {
  eye: [158, 1.65, 30] as [number, number, number],
  look: [119.7, 4, -16.2] as [number, number, number],
};

/** Letters' own (u, w) → scene (x, z): u runs along the letters as they read, w out of their face, towards the reader */
export function fromLetters(u: number, w: number): [number, number] {
  const c = Math.cos(EPFL_LETTERS.rot);
  const s = Math.sin(EPFL_LETTERS.rot);
  return [EPFL_LETTERS.x + u * c + w * s, EPFL_LETTERS.z - u * s + w * c];
}

/** Scene (x, z) → the letters' own (u, w) */
export function toLetters(x: number, z: number) {
  const c = Math.cos(EPFL_LETTERS.rot);
  const s = Math.sin(EPFL_LETTERS.rot);
  const dx = x - EPFL_LETTERS.x;
  const dz = z - EPFL_LETTERS.z;
  return { u: dx * c - dz * s, w: dx * s + dz * c };
}

/** Is (x, z) on the letters and their plinth (where nobody can stand)? */
export function onLetters(x: number, z: number) {
  const { u, w } = toLetters(x, z);
  return Math.abs(u) < 7 && Math.abs(w) < 2.2;
}

/** An ellipse in the letters' own frame (centre and radii along u and w), as a scene polygon */
export function lettersEllipse(cu: number, cw: number, ru: number, rw: number, n = 48): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push(fromLetters(cu + ru * Math.cos(a), cw + rw * Math.sin(a)));
  }
  return pts;
}
