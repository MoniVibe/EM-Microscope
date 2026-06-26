import { complex, csqrt, type Complex } from "../complex";

export type RcwaHarmonic2D = {
  mx: number;
  my: number;
  index: number;
};

export type RcwaHarmonicLattice2D = {
  requestedCountX: number;
  requestedCountY: number;
  countX: number;
  countY: number;
  truncationOrderX: number;
  truncationOrderY: number;
  ordersX: number[];
  ordersY: number[];
  harmonics: RcwaHarmonic2D[];
  count: number;
  zeroOrderIndex: number;
};

export type RcwaNormalizedTransverseWavevector2D = {
  mx: number;
  my: number;
  normalizedKx: number;
  normalizedKy: number;
};

export function createRectangularHarmonicLattice2D(input: {
  countX: number;
  countY?: number;
}): RcwaHarmonicLattice2D {
  const countX = normalizeOddCount(input.countX, "countX");
  const countY = normalizeOddCount(input.countY ?? input.countX, "countY");
  const truncationOrderX = Math.floor(countX / 2);
  const truncationOrderY = Math.floor(countY / 2);
  const ordersX = Array.from({ length: countX }, (_, index) => index - truncationOrderX);
  const ordersY = Array.from({ length: countY }, (_, index) => index - truncationOrderY);
  const harmonics: RcwaHarmonic2D[] = [];
  for (const my of ordersY) {
    for (const mx of ordersX) {
      harmonics.push({ mx, my, index: harmonics.length });
    }
  }
  const zeroOrderIndex = harmonics.find((harmonic) => harmonic.mx === 0 && harmonic.my === 0)?.index;
  if (zeroOrderIndex === undefined) throw new Error("internal 2D harmonic lattice missing zero order");
  return {
    requestedCountX: input.countX,
    requestedCountY: input.countY ?? input.countX,
    countX,
    countY,
    truncationOrderX,
    truncationOrderY,
    ordersX,
    ordersY,
    harmonics,
    count: harmonics.length,
    zeroOrderIndex
  };
}

export function normalizedTransverseWavevectors2D(input: {
  lattice: RcwaHarmonicLattice2D;
  wavelengthM: number;
  periodXM: number;
  periodYM: number;
  incidentIndex: number;
  thetaRad: number;
  phiRad: number;
}): RcwaNormalizedTransverseWavevector2D[] {
  if (input.wavelengthM <= 0 || input.periodXM <= 0 || input.periodYM <= 0) {
    throw new Error("wavelengthM, periodXM, and periodYM must be positive");
  }
  if (!Number.isFinite(input.thetaRad) || Math.abs(input.thetaRad) >= Math.PI / 2) {
    throw new Error("thetaRad must be finite and below grazing");
  }
  if (!Number.isFinite(input.phiRad)) throw new Error("phiRad must be finite");
  const alpha0 = input.incidentIndex * Math.sin(input.thetaRad) * Math.cos(input.phiRad);
  const beta0 = input.incidentIndex * Math.sin(input.thetaRad) * Math.sin(input.phiRad);
  return input.lattice.harmonics.map((harmonic) => ({
    mx: harmonic.mx,
    my: harmonic.my,
    normalizedKx: alpha0 + harmonic.mx * (input.wavelengthM / input.periodXM),
    normalizedKy: beta0 + harmonic.my * (input.wavelengthM / input.periodYM)
  }));
}

export function normalizedKz2D(indexN: number, normalizedKx: number, normalizedKy: number): Complex {
  const value = csqrt(complex(indexN * indexN - normalizedKx * normalizedKx - normalizedKy * normalizedKy));
  if (value.re < 0 || (Math.abs(value.re) < 1e-14 && value.im < 0)) return complex(-value.re, -value.im);
  return value;
}

export function isPropagatingKz2D(q: Complex): boolean {
  return Math.abs(q.im) < Math.max(1e-12, Math.abs(q.re) * 1e-10) && q.re > 0;
}

function normalizeOddCount(value: number, label: string): number {
  if (!Number.isFinite(value) || value < 1) throw new Error(`2D RCWA harmonic ${label} must be positive`);
  let count = Math.max(1, Math.round(value));
  if (count % 2 === 0) count += 1;
  return count;
}
