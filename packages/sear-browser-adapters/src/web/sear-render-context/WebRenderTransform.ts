export type Matrix = readonly [number, number, number, number, number, number];

const LARGE_TRANSLATION_THRESHOLD = 1_000_000;

/** Folds large translations into local drawing coordinates to preserve raster precision. */
export function getLargeTranslationNormalization(
  transform: Matrix,
): { offsetX: number; offsetY: number; transform: Matrix } | null {
  const [a, b, c, d, e, f] = transform;
  if (Math.abs(e) < LARGE_TRANSLATION_THRESHOLD && Math.abs(f) < LARGE_TRANSLATION_THRESHOLD) return null;

  const determinant = a * d - b * c;
  if (!Number.isFinite(determinant) || determinant === 0) return null;

  const offsetX = (d * e - c * f) / determinant;
  const offsetY = (-b * e + a * f) / determinant;
  if (!Number.isFinite(offsetX) || !Number.isFinite(offsetY)) return null;

  return { offsetX, offsetY, transform: [a, b, c, d, 0, 0] };
}

/** Returns the identity affine transform. */
export function identityTransform(): Matrix {
  return [1, 0, 0, 1, 0, 0];
}

/** Composes two affine transforms in drawing order. */
export function multiplyTransform(left: Matrix, right: Matrix): Matrix {
  const [a, b, c, d, e, f] = left;
  const [na, nb, nc, nd, ne, nf] = right;
  return [a * na + c * nb, b * na + d * nb, a * nc + c * nd, b * nc + d * nd, a * ne + c * nf + e, b * ne + d * nf + f];
}
