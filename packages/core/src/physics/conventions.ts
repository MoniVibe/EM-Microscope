import { cmul, complex, csqrt, type Complex } from "../maxwell/complex";
import { normalizeVec3, crossVec3, type PhysicsComplexVec3, type PhysicsVec3 } from "./fields";

export type PhysicsPhasorConvention = "exp(-i omega t)";
export type PhysicsInternalUnits = "SI";
export type PhysicsCoordinateSystem = "right-handed-x-y-z";
export type PhysicsOpticalAxis = "+z";
export type PhysicsFieldNormalization = "unit-power" | "power-per-unit-cell" | "absolute-power-w";

export type PhysicsConventions = {
  schema: "emmicro.physics.conventions.v1";
  internalUnits: PhysicsInternalUnits;
  coordinateSystem: PhysicsCoordinateSystem;
  opticalAxis: PhysicsOpticalAxis;
  phasorConvention: PhysicsPhasorConvention;
  materialIndexConvention: "public-n-plus-i-k";
  propagationIndexConvention: "solver-selects-loss-sign-for-phasor";
  fourierTransformConvention: "forward-exp-minus-i-k-dot-r";
  fieldNormalization: PhysicsFieldNormalization;
  poyntingFluxConvention: "0.5-real-E-cross-H-conj-dot-normal";
  evanescentKzBranch: "outgoing-or-decaying";
  zernikeNormalization: "osa-ansi-indexed-explicit";
};

export const canonicalPhysicsConventions: PhysicsConventions = {
  schema: "emmicro.physics.conventions.v1",
  internalUnits: "SI",
  coordinateSystem: "right-handed-x-y-z",
  opticalAxis: "+z",
  phasorConvention: "exp(-i omega t)",
  materialIndexConvention: "public-n-plus-i-k",
  propagationIndexConvention: "solver-selects-loss-sign-for-phasor",
  fourierTransformConvention: "forward-exp-minus-i-k-dot-r",
  fieldNormalization: "unit-power",
  poyntingFluxConvention: "0.5-real-E-cross-H-conj-dot-normal",
  evanescentKzBranch: "outgoing-or-decaying",
  zernikeNormalization: "osa-ansi-indexed-explicit"
};

export type ComplexRefractiveIndexLike = {
  n: number;
  k: number;
};

export type DiffractionOrderWavevectorInput = {
  wavelengthM: number;
  refractiveIndex: ComplexRefractiveIndexLike;
  incidentKParallel: readonly [number, number];
  reciprocalLattice1: readonly [number, number];
  reciprocalLattice2: readonly [number, number];
  order: readonly [number, number];
  direction: "reflection" | "transmission";
};

export type DiffractionOrderWavevector = {
  order: readonly [number, number];
  k: PhysicsComplexVec3;
  kParallel: readonly [number, number];
  propagating: boolean;
  cutoffMargin: number;
};

export function assertCanonicalPhysicsConventions(input: PhysicsConventions): void {
  const expected = canonicalPhysicsConventions;
  for (const key of Object.keys(expected) as Array<keyof PhysicsConventions>) {
    if (input[key] !== expected[key]) {
      throw new Error(`physics convention mismatch for ${key}: expected ${expected[key]}, got ${input[key]}`);
    }
  }
}

export function relativePermittivityFromNPlusIK(index: ComplexRefractiveIndexLike): Complex {
  if (!Number.isFinite(index.n) || !Number.isFinite(index.k)) throw new Error("refractive index components must be finite");
  return cmul(complex(index.n, index.k), complex(index.n, index.k));
}

export function diffractionOrderWavevector(input: DiffractionOrderWavevectorInput): DiffractionOrderWavevector {
  if (!Number.isFinite(input.wavelengthM) || input.wavelengthM <= 0) throw new Error("wavelengthM must be positive");
  const [m, n] = input.order;
  const k0 = (2 * Math.PI) / input.wavelengthM;
  const kx = input.incidentKParallel[0] + m * input.reciprocalLattice1[0] + n * input.reciprocalLattice2[0];
  const ky = input.incidentKParallel[1] + m * input.reciprocalLattice1[1] + n * input.reciprocalLattice2[1];
  const nComplex = complex(input.refractiveIndex.n, input.refractiveIndex.k);
  const mediumK2 = cmul(complex(k0 * k0), cmul(nComplex, nComplex));
  const kzSquared = { re: mediumK2.re - kx * kx - ky * ky, im: mediumK2.im };
  let kz = csqrt(kzSquared);
  const forward = input.direction === "transmission";
  if (!forward) kz = { re: -kz.re, im: -kz.im };
  const propagating = Math.abs(kz.im) < Math.max(1e-9, Math.abs(kz.re) * 1e-9) && Math.abs(kz.re) > 0;
  const cutoffMargin = Math.abs(kzSquared.re) / Math.max(1e-30, Math.abs(mediumK2.re) + Math.abs(mediumK2.im));
  return {
    order: [m, n],
    k: [complex(kx), complex(ky), kz],
    kParallel: [kx, ky],
    propagating,
    cutoffMargin
  };
}

export function polarizationBasisForK(kHat: PhysicsVec3): { sHat: PhysicsVec3; pHat: PhysicsVec3; kHat: PhysicsVec3 } {
  const k = normalizeVec3(kHat);
  const opticalAxis: PhysicsVec3 = [0, 0, 1];
  let sHat = normalizeVec3(crossVec3(opticalAxis, k), [0, 1, 0]);
  if (Math.abs(sHat[0]) + Math.abs(sHat[1]) + Math.abs(sHat[2]) < 1e-12) {
    sHat = [0, 1, 0];
  }
  const pHat = normalizeVec3(crossVec3(sHat, k), [1, 0, 0]);
  return { sHat, pHat, kHat: k };
}

export function diffractionOrderId(m: number, n: number): string {
  return `${m},${n}`;
}
