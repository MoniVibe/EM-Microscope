import { fnv1a64, stableStringify } from "../../scene/hashScene";
import type { PhysicsComplexVec3 } from "../../physics/fields";
import type { SolverWarning } from "../../solvers/Solver";
import { cabs2, cadd, cmul, complex, cround, cscale, type Complex } from "../complex";
import type { MaxwellMaterialSample } from "../materials";
import type { PlanarTmmLayer } from "../planarTmm";
import type { RcwaHarmonicLattice2D } from "./harmonics2d";
import { runVectorRcwa2dPlanar, type VectorRcwa2dPlanarOrder } from "./vectorRcwa2dPlanar";

export type JonesVector2 = {
  s: Complex;
  p: Complex;
};

export type RcwaJonesMatrix2 = readonly [
  readonly [Complex, Complex],
  readonly [Complex, Complex]
];

export type VectorRcwa2dJonesPlanarSpec = {
  id: string;
  label: string;
  wavelengthM: number;
  periodXM: number;
  periodYM: number;
  thetaRad: number;
  phiRad: number;
  harmonicCountX: number;
  harmonicCountY?: number;
  superstrate: MaxwellMaterialSample;
  substrate: MaxwellMaterialSample;
  layers: PlanarTmmLayer[];
  incidentJones: JonesVector2;
  tolerance?: number;
};

export type VectorRcwa2dJonesPlanarOrder = {
  m: number;
  n: number;
  normalizedKx: number;
  normalizedKy: number;
  reflectionJones: RcwaJonesMatrix2;
  transmissionJones: RcwaJonesMatrix2;
  reflectedElectricField: PhysicsComplexVec3;
  reflectedMagneticField: PhysicsComplexVec3;
  transmittedElectricField: PhysicsComplexVec3;
  transmittedMagneticField: PhysicsComplexVec3;
  reflectedPower: number;
  transmittedPower: number;
  reflectedPropagating: boolean;
  transmittedPropagating: boolean;
};

export type VectorRcwa2dJonesPlanarResult = {
  schema: "emmicro.maxwell.rcwa.vector2dJonesPlanar.v1";
  id: string;
  label: string;
  status: "computed";
  solverVersion: "emmicro.rcwa-2d.planar-jones-smatrix.v0";
  wavelengthM: number;
  periodXM: number;
  periodYM: number;
  thetaRad: number;
  phiRad: number;
  incidentJones: JonesVector2;
  incidentJonesPower: number;
  lattice: RcwaHarmonicLattice2D;
  orders: VectorRcwa2dJonesPlanarOrder[];
  totalReflectance: number;
  totalTransmittance: number;
  totalAbsorbance: number;
  rawAbsorbance: number;
  energyBalanceError: number;
  polarizationScattering: {
    basis: "s-p";
    zeroOrderReflectionJones: RcwaJonesMatrix2;
    zeroOrderTransmissionJones: RcwaJonesMatrix2;
    crossPolarizationLeakage: number;
    teResultHash: string;
    tmResultHash: string;
  };
  warnings: SolverWarning[];
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dJonesPlanarLimitations = [
  "This is the coherent Jones-matrix planar limit for the 2D vector RCWA order contract.",
  "Planar isotropic stacks have diagonal s/p scattering and zero cross-polarization leakage.",
  "Patterned 2D vector eigensolving, cross-polarized patterned S-matrices, anisotropy, and external crossed-grating benchmarks remain gated."
] as const;

export function runVectorRcwa2dJonesPlanar(spec: VectorRcwa2dJonesPlanarSpec): VectorRcwa2dJonesPlanarResult {
  validateSpec(spec);
  const incidentJonesPower = cabs2(spec.incidentJones.s) + cabs2(spec.incidentJones.p);
  if (incidentJonesPower <= 0) throw new Error("2D Jones planar RCWA incidentJones must have nonzero power");
  const te = runVectorRcwa2dPlanar({
    ...spec,
    polarization: "TE"
  });
  const tm = runVectorRcwa2dPlanar({
    ...spec,
    polarization: "TM"
  });
  const orders = te.orders.map((teOrder, index) => {
    const tmOrder = tm.orders[index]!;
    const reflectionJones = diagonalJones(teOrder.reflectedAmplitude, tmOrder.reflectedAmplitude);
    const transmissionJones = diagonalJones(teOrder.transmittedAmplitude, tmOrder.transmittedAmplitude);
    return {
      m: teOrder.m,
      n: teOrder.n,
      normalizedKx: teOrder.normalizedKx,
      normalizedKy: teOrder.normalizedKy,
      reflectionJones,
      transmissionJones,
      reflectedElectricField: combineJonesFields(spec.incidentJones, teOrder.reflectedElectricField, tmOrder.reflectedElectricField),
      reflectedMagneticField: combineJonesFields(spec.incidentJones, teOrder.reflectedMagneticField, tmOrder.reflectedMagneticField),
      transmittedElectricField: combineJonesFields(spec.incidentJones, teOrder.transmittedElectricField, tmOrder.transmittedElectricField),
      transmittedMagneticField: combineJonesFields(spec.incidentJones, teOrder.transmittedMagneticField, tmOrder.transmittedMagneticField),
      reflectedPower: weightedOrderPower(spec.incidentJones, teOrder.reflectedPower, tmOrder.reflectedPower, incidentJonesPower),
      transmittedPower: weightedOrderPower(spec.incidentJones, teOrder.transmittedPower, tmOrder.transmittedPower, incidentJonesPower),
      reflectedPropagating: teOrder.reflectedPropagating || tmOrder.reflectedPropagating,
      transmittedPropagating: teOrder.transmittedPropagating || tmOrder.transmittedPropagating
    };
  });
  const totalReflectance = orders.reduce((sum, order) => sum + order.reflectedPower, 0);
  const totalTransmittance = orders.reduce((sum, order) => sum + order.transmittedPower, 0);
  const rawAbsorbance = 1 - totalReflectance - totalTransmittance;
  const totalAbsorbance = Math.max(0, rawAbsorbance);
  const zeroOrder = orders[te.lattice.zeroOrderIndex]!;
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dJonesPlanar.v1" as const,
    id: spec.id,
    label: spec.label,
    status: "computed" as const,
    solverVersion: "emmicro.rcwa-2d.planar-jones-smatrix.v0" as const,
    wavelengthM: spec.wavelengthM,
    periodXM: spec.periodXM,
    periodYM: spec.periodYM,
    thetaRad: spec.thetaRad,
    phiRad: spec.phiRad,
    incidentJones: spec.incidentJones,
    incidentJonesPower,
    lattice: te.lattice,
    orders,
    totalReflectance,
    totalTransmittance,
    totalAbsorbance,
    rawAbsorbance,
    energyBalanceError: Math.abs(totalReflectance + totalTransmittance + totalAbsorbance - 1),
    polarizationScattering: {
      basis: "s-p" as const,
      zeroOrderReflectionJones: zeroOrder.reflectionJones,
      zeroOrderTransmissionJones: zeroOrder.transmissionJones,
      crossPolarizationLeakage: crossPolarizationLeakage(orders),
      teResultHash: te.resultHash,
      tmResultHash: tm.resultHash
    },
    warnings: uniqueWarnings([...te.warnings, ...tm.warnings]),
    limitations: [...vectorRcwa2dJonesPlanarLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      incidentJones: roundJonesVector(draft.incidentJones),
      incidentJonesPower: round(draft.incidentJonesPower),
      orders: draft.orders.map(roundOrder),
      totalReflectance: round(draft.totalReflectance),
      totalTransmittance: round(draft.totalTransmittance),
      totalAbsorbance: round(draft.totalAbsorbance),
      rawAbsorbance: round(draft.rawAbsorbance),
      energyBalanceError: round(draft.energyBalanceError),
      polarizationScattering: {
        ...draft.polarizationScattering,
        zeroOrderReflectionJones: roundJonesMatrix(draft.polarizationScattering.zeroOrderReflectionJones),
        zeroOrderTransmissionJones: roundJonesMatrix(draft.polarizationScattering.zeroOrderTransmissionJones),
        crossPolarizationLeakage: round(draft.polarizationScattering.crossPolarizationLeakage)
      }
    }))
  };
}

function combineJonesFields(jones: JonesVector2, sField: PhysicsComplexVec3, pField: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [
    cadd(cmul(jones.s, sField[0]), cmul(jones.p, pField[0])),
    cadd(cmul(jones.s, sField[1]), cmul(jones.p, pField[1])),
    cadd(cmul(jones.s, sField[2]), cmul(jones.p, pField[2]))
  ];
}

function weightedOrderPower(jones: JonesVector2, sPower: number, pPower: number, incidentJonesPower: number): number {
  return (cabs2(jones.s) * sPower + cabs2(jones.p) * pPower) / incidentJonesPower;
}

function diagonalJones(s: Complex, p: Complex): RcwaJonesMatrix2 {
  return [
    [s, complex(0)],
    [complex(0), p]
  ];
}

function crossPolarizationLeakage(orders: readonly VectorRcwa2dJonesPlanarOrder[]): number {
  return orders.reduce((sum, order) => (
    sum
    + cabs2(order.reflectionJones[0][1])
    + cabs2(order.reflectionJones[1][0])
    + cabs2(order.transmissionJones[0][1])
    + cabs2(order.transmissionJones[1][0])
  ), 0);
}

function validateSpec(spec: VectorRcwa2dJonesPlanarSpec): void {
  if (!Number.isFinite(spec.incidentJones.s.re) || !Number.isFinite(spec.incidentJones.s.im)) throw new Error("incidentJones.s must be finite");
  if (!Number.isFinite(spec.incidentJones.p.re) || !Number.isFinite(spec.incidentJones.p.im)) throw new Error("incidentJones.p must be finite");
}

function roundOrder(order: VectorRcwa2dJonesPlanarOrder): VectorRcwa2dJonesPlanarOrder {
  return {
    ...order,
    normalizedKx: round(order.normalizedKx),
    normalizedKy: round(order.normalizedKy),
    reflectionJones: roundJonesMatrix(order.reflectionJones),
    transmissionJones: roundJonesMatrix(order.transmissionJones),
    reflectedElectricField: roundComplexVec3(order.reflectedElectricField),
    reflectedMagneticField: roundComplexVec3(order.reflectedMagneticField),
    transmittedElectricField: roundComplexVec3(order.transmittedElectricField),
    transmittedMagneticField: roundComplexVec3(order.transmittedMagneticField),
    reflectedPower: round(order.reflectedPower),
    transmittedPower: round(order.transmittedPower)
  };
}

function roundJonesVector(input: JonesVector2): JonesVector2 {
  return { s: cround(input.s), p: cround(input.p) };
}

function roundJonesMatrix(input: RcwaJonesMatrix2): RcwaJonesMatrix2 {
  return [
    [cround(input[0][0]), cround(input[0][1])],
    [cround(input[1][0]), cround(input[1][1])]
  ];
}

function roundComplexVec3(value: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [cround(value[0]), cround(value[1]), cround(value[2])];
}

function round(value: number): number {
  return Number(value.toFixed(12));
}

function uniqueWarnings(warnings: SolverWarning[]): SolverWarning[] {
  const seen = new Set<string>();
  const output: SolverWarning[] = [];
  for (const warning of warnings) {
    const key = `${warning.code}:${warning.elementId ?? ""}:${warning.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    output.push(warning);
  }
  return output;
}
