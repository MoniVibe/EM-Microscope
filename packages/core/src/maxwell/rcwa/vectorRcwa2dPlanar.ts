import { fnv1a64, stableStringify } from "../../scene/hashScene";
import type { PhysicsComplexVec3, PhysicsVec3 } from "../../physics/fields";
import type { SolverWarning } from "../../solvers/Solver";
import { cmul, complex, cround, cscale, csqrt, csub, type Complex } from "../complex";
import { complexIndex, type MaxwellMaterialSample } from "../materials";
import { runPlanarTmm, type MaxwellPolarization, type PlanarTmmLayer } from "../planarTmm";
import { createRectangularHarmonicLattice2D, isPropagatingKz2D, normalizedKz2D, normalizedTransverseWavevectors2D, type RcwaHarmonicLattice2D } from "./harmonics2d";

export type VectorRcwa2dPlanarSpec = {
  id: string;
  label: string;
  wavelengthM: number;
  periodXM: number;
  periodYM: number;
  thetaRad: number;
  phiRad: number;
  polarization: MaxwellPolarization;
  harmonicCountX: number;
  harmonicCountY?: number;
  superstrate: MaxwellMaterialSample;
  substrate: MaxwellMaterialSample;
  layers: PlanarTmmLayer[];
  tolerance?: number;
};

export type VectorRcwa2dPlanarOrder = {
  m: number;
  n: number;
  normalizedKx: number;
  normalizedKy: number;
  reflectedNormalizedKz: Complex;
  transmittedNormalizedKz: Complex;
  reflectedAmplitude: Complex;
  transmittedAmplitude: Complex;
  reflectedElectricField: PhysicsComplexVec3;
  reflectedMagneticField: PhysicsComplexVec3;
  transmittedElectricField: PhysicsComplexVec3;
  transmittedMagneticField: PhysicsComplexVec3;
  reflectedPower: number;
  transmittedPower: number;
  reflectedPropagating: boolean;
  transmittedPropagating: boolean;
};

export type VectorRcwa2dPlanarResult = {
  schema: "emmicro.maxwell.rcwa.vector2dPlanar.v1";
  id: string;
  label: string;
  status: "computed";
  solverVersion: "emmicro.rcwa-2d.planar-order-contract.v0";
  wavelengthM: number;
  periodXM: number;
  periodYM: number;
  thetaRad: number;
  phiRad: number;
  polarization: MaxwellPolarization;
  lattice: RcwaHarmonicLattice2D;
  orders: VectorRcwa2dPlanarOrder[];
  totalReflectance: number;
  totalTransmittance: number;
  totalAbsorbance: number;
  rawAbsorbance: number;
  energyBalanceError: number;
  planarLimit: {
    applicable: true;
    reflectanceResidual: number;
    transmittanceResidual: number;
    absorbanceResidual: number;
    tmmResultHash: string;
  };
  warnings: SolverWarning[];
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dPlanarLimitations = [
  "This is the 2D vector diffraction-order output contract for the homogeneous planar RCWA limit.",
  "It emits complex E/H fields per 2D order, but only the zero order carries nonzero planar TMM amplitudes.",
  "Patterned 2D vector eigensolving, cross-polarized scattering matrices, anisotropy, and external crossed-grating benchmarks remain gated."
] as const;

export function runVectorRcwa2dPlanar(spec: VectorRcwa2dPlanarSpec): VectorRcwa2dPlanarResult {
  validateSpec(spec);
  const lattice = createRectangularHarmonicLattice2D({
    countX: spec.harmonicCountX,
    countY: spec.harmonicCountY ?? spec.harmonicCountX
  });
  const transverse = normalizedTransverseWavevectors2D({
    lattice,
    wavelengthM: spec.wavelengthM,
    periodXM: spec.periodXM,
    periodYM: spec.periodYM,
    incidentIndex: spec.superstrate.refractiveIndex.n,
    thetaRad: spec.thetaRad,
    phiRad: spec.phiRad
  });
  const tmm = runPlanarTmm({
    id: `${spec.id}-tmm`,
    label: `${spec.label} planar TMM oracle`,
    wavelengthM: spec.wavelengthM,
    angleRad: spec.thetaRad,
    polarization: spec.polarization,
    incidentMedium: spec.superstrate,
    substrateMedium: spec.substrate,
    layers: spec.layers,
    tolerance: spec.tolerance
  });
  const orders = lattice.harmonics.map((harmonic) => {
    const vector = transverse[harmonic.index]!;
    const reflectedKz = normalizedKzForMaterial2D(spec.superstrate, vector.normalizedKx, vector.normalizedKy);
    const transmittedKz = normalizedKzForMaterial2D(spec.substrate, vector.normalizedKx, vector.normalizedKy);
    const reflectedAmplitude = harmonic.index === lattice.zeroOrderIndex ? tmm.amplitudeReflection : complex(0);
    const transmittedAmplitude = harmonic.index === lattice.zeroOrderIndex ? tmm.amplitudeTransmission : complex(0);
    const reflectedFields = planeWaveFields({
      amplitude: reflectedAmplitude,
      normalizedKx: vector.normalizedKx,
      normalizedKy: vector.normalizedKy,
      normalizedKz: reflectedKz,
      directionZ: -1,
      polarization: spec.polarization
    });
    const transmittedFields = planeWaveFields({
      amplitude: transmittedAmplitude,
      normalizedKx: vector.normalizedKx,
      normalizedKy: vector.normalizedKy,
      normalizedKz: transmittedKz,
      directionZ: 1,
      polarization: spec.polarization
    });
    return {
      m: harmonic.mx,
      n: harmonic.my,
      normalizedKx: vector.normalizedKx,
      normalizedKy: vector.normalizedKy,
      reflectedNormalizedKz: reflectedKz,
      transmittedNormalizedKz: transmittedKz,
      reflectedAmplitude,
      transmittedAmplitude,
      reflectedElectricField: reflectedFields.electricField,
      reflectedMagneticField: reflectedFields.magneticField,
      transmittedElectricField: transmittedFields.electricField,
      transmittedMagneticField: transmittedFields.magneticField,
      reflectedPower: harmonic.index === lattice.zeroOrderIndex && isPropagatingKz2D(reflectedKz) ? tmm.reflectance : 0,
      transmittedPower: harmonic.index === lattice.zeroOrderIndex && isPropagatingKz2D(transmittedKz) ? tmm.transmittance : 0,
      reflectedPropagating: isPropagatingKz2D(reflectedKz),
      transmittedPropagating: isPropagatingKz2D(transmittedKz)
    };
  });
  const totalReflectance = orders.reduce((sum, order) => sum + order.reflectedPower, 0);
  const totalTransmittance = orders.reduce((sum, order) => sum + order.transmittedPower, 0);
  const rawAbsorbance = 1 - totalReflectance - totalTransmittance;
  const totalAbsorbance = Math.max(0, rawAbsorbance);
  const planarLimit = {
    applicable: true as const,
    reflectanceResidual: Math.abs(totalReflectance - tmm.reflectance),
    transmittanceResidual: Math.abs(totalTransmittance - tmm.transmittance),
    absorbanceResidual: Math.abs(totalAbsorbance - tmm.absorbance),
    tmmResultHash: tmm.resultHash
  };
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dPlanar.v1" as const,
    id: spec.id,
    label: spec.label,
    status: "computed" as const,
    solverVersion: "emmicro.rcwa-2d.planar-order-contract.v0" as const,
    wavelengthM: spec.wavelengthM,
    periodXM: spec.periodXM,
    periodYM: spec.periodYM,
    thetaRad: spec.thetaRad,
    phiRad: spec.phiRad,
    polarization: spec.polarization,
    lattice,
    orders,
    totalReflectance,
    totalTransmittance,
    totalAbsorbance,
    rawAbsorbance,
    energyBalanceError: Math.abs(totalReflectance + totalTransmittance + totalAbsorbance - 1),
    planarLimit,
    warnings: tmm.warnings,
    limitations: [...vectorRcwa2dPlanarLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      orders: draft.orders.map(roundOrder)
    }))
  };
}

function planeWaveFields(input: {
  amplitude: Complex;
  normalizedKx: number;
  normalizedKy: number;
  normalizedKz: Complex;
  directionZ: 1 | -1;
  polarization: MaxwellPolarization;
}): { electricField: PhysicsComplexVec3; magneticField: PhysicsComplexVec3 } {
  if (input.amplitude.re === 0 && input.amplitude.im === 0) {
    return { electricField: zeroComplexVec3(), magneticField: zeroComplexVec3() };
  }
  const signedKz = cscale(input.normalizedKz, input.directionZ);
  const kHat = realKHat(input.normalizedKx, input.normalizedKy, signedKz.re);
  const sBasis = transverseSBasis(input.normalizedKx, input.normalizedKy);
  const electricBasis = input.polarization === "TE" ? sBasis : normalizeRealVec3(crossReal(sBasis, kHat), [1, 0, 0]);
  const electricField = scaleRealVec3ByComplex(electricBasis, input.amplitude);
  const magneticField = crossComplexVec3([complex(input.normalizedKx), complex(input.normalizedKy), signedKz], electricField);
  return { electricField, magneticField };
}

function normalizedKzForMaterial2D(material: MaxwellMaterialSample, normalizedKx: number, normalizedKy: number): Complex {
  if (material.refractiveIndex.k <= 1e-14) return normalizedKz2D(material.refractiveIndex.n, normalizedKx, normalizedKy);
  const index = complexIndex(material);
  const propagationIndex = complex(index.re, Math.abs(index.im));
  let value = csqrt(csub(cmul(propagationIndex, propagationIndex), complex(normalizedKx * normalizedKx + normalizedKy * normalizedKy)));
  if (value.re < 0 || (Math.abs(value.re) < 1e-14 && value.im < 0)) value = cscale(value, -1);
  return value;
}

function transverseSBasis(normalizedKx: number, normalizedKy: number): PhysicsVec3 {
  const transverse = Math.hypot(normalizedKx, normalizedKy);
  if (transverse <= 1e-14) return [0, 1, 0];
  return [-normalizedKy / transverse, normalizedKx / transverse, 0];
}

function realKHat(normalizedKx: number, normalizedKy: number, normalizedKz: number): PhysicsVec3 {
  return normalizeRealVec3([normalizedKx, normalizedKy, normalizedKz], [0, 0, normalizedKz < 0 ? -1 : 1]);
}

function crossReal(a: PhysicsVec3, b: PhysicsVec3): PhysicsVec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

function crossComplexVec3(a: PhysicsComplexVec3, b: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [
    csub(cmul(a[1], b[2]), cmul(a[2], b[1])),
    csub(cmul(a[2], b[0]), cmul(a[0], b[2])),
    csub(cmul(a[0], b[1]), cmul(a[1], b[0]))
  ];
}

function normalizeRealVec3(input: PhysicsVec3, fallback: PhysicsVec3): PhysicsVec3 {
  const norm = Math.hypot(input[0], input[1], input[2]);
  if (norm <= 0 || !Number.isFinite(norm)) return fallback;
  return [input[0] / norm, input[1] / norm, input[2] / norm];
}

function scaleRealVec3ByComplex(basis: PhysicsVec3, scale: Complex): PhysicsComplexVec3 {
  return [
    cscale(scale, basis[0]),
    cscale(scale, basis[1]),
    cscale(scale, basis[2])
  ];
}

function zeroComplexVec3(): PhysicsComplexVec3 {
  return [complex(0), complex(0), complex(0)];
}

function validateSpec(spec: VectorRcwa2dPlanarSpec): void {
  if (spec.wavelengthM <= 0 || !Number.isFinite(spec.wavelengthM)) throw new Error("2D planar RCWA wavelengthM must be positive");
  if (spec.periodXM <= 0 || !Number.isFinite(spec.periodXM)) throw new Error("2D planar RCWA periodXM must be positive");
  if (spec.periodYM <= 0 || !Number.isFinite(spec.periodYM)) throw new Error("2D planar RCWA periodYM must be positive");
  if (!Number.isFinite(spec.thetaRad) || Math.abs(spec.thetaRad) >= Math.PI / 2) throw new Error("2D planar RCWA thetaRad must be finite and below grazing");
  if (!Number.isFinite(spec.phiRad)) throw new Error("2D planar RCWA phiRad must be finite");
  for (const layer of spec.layers) {
    if (layer.thicknessM <= 0 || !Number.isFinite(layer.thicknessM)) throw new Error(`2D planar RCWA layer ${layer.id} thicknessM must be positive`);
  }
}

function roundOrder(order: VectorRcwa2dPlanarOrder): VectorRcwa2dPlanarOrder {
  return {
    ...order,
    normalizedKx: round(order.normalizedKx),
    normalizedKy: round(order.normalizedKy),
    reflectedNormalizedKz: cround(order.reflectedNormalizedKz),
    transmittedNormalizedKz: cround(order.transmittedNormalizedKz),
    reflectedAmplitude: cround(order.reflectedAmplitude),
    transmittedAmplitude: cround(order.transmittedAmplitude),
    reflectedElectricField: roundComplexVec3(order.reflectedElectricField),
    reflectedMagneticField: roundComplexVec3(order.reflectedMagneticField),
    transmittedElectricField: roundComplexVec3(order.transmittedElectricField),
    transmittedMagneticField: roundComplexVec3(order.transmittedMagneticField),
    reflectedPower: round(order.reflectedPower),
    transmittedPower: round(order.transmittedPower)
  };
}

function roundComplexVec3(value: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [cround(value[0]), cround(value[1]), cround(value[2])];
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
