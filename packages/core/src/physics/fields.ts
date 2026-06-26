import { cconj, cmul, complex, cscale, type Complex } from "../maxwell/complex";

export type PhysicsVec3 = readonly [number, number, number];
export type PhysicsComplex = Complex;
export type PhysicsComplexVec3 = readonly [PhysicsComplex, PhysicsComplex, PhysicsComplex];

export const zeroComplexVec3: PhysicsComplexVec3 = [complex(0), complex(0), complex(0)];

export function vec3(x: number, y: number, z: number): PhysicsVec3 {
  if (![x, y, z].every(Number.isFinite)) throw new Error("PhysicsVec3 components must be finite");
  return [x, y, z];
}

export function complexVec3(
  x: PhysicsComplex = complex(0),
  y: PhysicsComplex = complex(0),
  z: PhysicsComplex = complex(0)
): PhysicsComplexVec3 {
  if (![x, y, z].every(isFiniteComplex)) throw new Error("PhysicsComplexVec3 components must be finite");
  return [x, y, z];
}

export function normalizeVec3(input: PhysicsVec3, fallback: PhysicsVec3 = [0, 0, 1]): PhysicsVec3 {
  const length = Math.hypot(input[0], input[1], input[2]);
  if (length <= 0 || !Number.isFinite(length)) return fallback;
  return [input[0] / length, input[1] / length, input[2] / length];
}

export function dotVec3(a: PhysicsVec3, b: PhysicsVec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function crossVec3(a: PhysicsVec3, b: PhysicsVec3): PhysicsVec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

export function scaleComplexVec3(field: PhysicsComplexVec3, scale: number): PhysicsComplexVec3 {
  return [cscale(field[0], scale), cscale(field[1], scale), cscale(field[2], scale)];
}

export function realCrossComplexConjugate(a: PhysicsComplexVec3, b: PhysicsComplexVec3): PhysicsVec3 {
  const bx = cconj(b[0]);
  const by = cconj(b[1]);
  const bz = cconj(b[2]);
  return [
    cmul(a[1], bz).re - cmul(a[2], by).re,
    cmul(a[2], bx).re - cmul(a[0], bz).re,
    cmul(a[0], by).re - cmul(a[1], bx).re
  ];
}

export function timeAveragePoyntingVector(electricField: PhysicsComplexVec3, magneticField: PhysicsComplexVec3): PhysicsVec3 {
  const cross = realCrossComplexConjugate(electricField, magneticField);
  return [0.5 * cross[0], 0.5 * cross[1], 0.5 * cross[2]];
}

export function poyntingFluxThroughNormal(
  electricField: PhysicsComplexVec3,
  magneticField: PhysicsComplexVec3,
  normal: PhysicsVec3
): number {
  const poynting = timeAveragePoyntingVector(electricField, magneticField);
  const n = normalizeVec3(normal);
  return dotVec3(poynting, n);
}

export function realVectorToComplexVec3(input: PhysicsVec3): PhysicsComplexVec3 {
  return [complex(input[0]), complex(input[1]), complex(input[2])];
}

export function planeWaveMagneticField(
  kHat: PhysicsVec3,
  electricField: PhysicsComplexVec3,
  relativeAdmittance = 1
): PhysicsComplexVec3 {
  const k = normalizeVec3(kHat);
  return [
    cscale({ re: k[1] * electricField[2].re - k[2] * electricField[1].re, im: k[1] * electricField[2].im - k[2] * electricField[1].im }, relativeAdmittance),
    cscale({ re: k[2] * electricField[0].re - k[0] * electricField[2].re, im: k[2] * electricField[0].im - k[0] * electricField[2].im }, relativeAdmittance),
    cscale({ re: k[0] * electricField[1].re - k[1] * electricField[0].re, im: k[0] * electricField[1].im - k[1] * electricField[0].im }, relativeAdmittance)
  ];
}

export function isFiniteComplex(value: PhysicsComplex): boolean {
  return Number.isFinite(value.re) && Number.isFinite(value.im);
}

export function isFiniteComplexVec3(value: PhysicsComplexVec3): boolean {
  return value.every(isFiniteComplex);
}
