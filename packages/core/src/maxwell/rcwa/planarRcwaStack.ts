import { fnv1a64, stableStringify } from "../../scene/hashScene";
import type { SolverWarning } from "../../solvers/Solver";
import { cabs2, cadd, cdiv, cmul, complex, cround, cscale, csqrt, csub, type Complex } from "../complex";
import { complexIndex, type MaxwellMaterialSample } from "../materials";
import { runPlanarTmm, type MaxwellPolarization, type PlanarTmmLayer } from "../planarTmm";
import { createOddHarmonicSet, isPropagatingKz, normalizedKxForOrders } from "./harmonics";
import { complexExpI, type ComplexMatrix } from "./rcwaMath";
import {
  createDiagonalScatteringMatrix,
  createTransparentScatteringMatrix,
  redhefferStarProduct,
  type RcwaScatteringMatrix
} from "./scatteringMatrix";

export type RigorousPlanarRcwaStackSpec = {
  id: string;
  label: string;
  wavelengthM: number;
  periodM: number;
  angleRad: number;
  polarization: MaxwellPolarization;
  harmonicCount: number;
  incidentMedium: MaxwellMaterialSample;
  substrateMedium: MaxwellMaterialSample;
  layers: PlanarTmmLayer[];
  tolerance?: number;
};

export type RigorousPlanarRcwaStackOrder = {
  order: number;
  normalizedKx: number;
  reflectedAmplitude: Complex;
  transmittedAmplitude: Complex;
  reflectedPower: number;
  transmittedPower: number;
  reflectedPropagating: boolean;
  transmittedPropagating: boolean;
};

export type RigorousPlanarRcwaStackResult = {
  schema: "emmicro.maxwell.rcwa.planarStack.v1";
  id: string;
  label: string;
  status: "computed";
  solverVersion: "emmicro.rcwa.planar-stack.smatrix.v0";
  polarization: MaxwellPolarization;
  wavelengthM: number;
  periodM: number;
  harmonicCount: number;
  layerCount: number;
  orders: RigorousPlanarRcwaStackOrder[];
  totalReflectance: number;
  totalTransmittance: number;
  totalAbsorbance: number;
  rawAbsorbance: number;
  energyBalanceError: number;
  scattering: {
    method: "redheffer-star-product";
    channelCount: number;
    cascadeStageCount: number;
    globalScatteringMatrix: RcwaScatteringMatrix;
  };
  planarLimit: {
    applicable: true;
    reflectanceResidual: number;
    transmittanceResidual: number;
    tmmResultHash: string;
  };
  warnings: SolverWarning[];
  limitations: string[];
  resultHash: string;
};

export const rigorousPlanarRcwaStackLimitations = [
  "This is a rigorous planar homogeneous multilayer RCWA/S-matrix special case.",
  "Diffraction orders are present as RCWA channels, but planar layers are diagonal and do not couple lateral harmonics.",
  "Only a unit zero-order incident plane wave is injected; patterned 1D/2D layer S-matrices and near-field reconstruction remain gated.",
  "This module provides the Redheffer cascade and planar-limit validation target needed before patterned multilayer RCWA production claims."
] as const;

export function runRigorousPlanarRcwaStack(spec: RigorousPlanarRcwaStackSpec): RigorousPlanarRcwaStackResult {
  const warnings = validateRigorousPlanarRcwaStackSpec(spec);
  const harmonics = createOddHarmonicSet(spec.harmonicCount);
  const normalizedKx = normalizedKxForOrders({
    orders: harmonics.orders,
    wavelengthM: spec.wavelengthM,
    periodM: spec.periodM,
    incidentIndex: spec.incidentMedium.refractiveIndex.n,
    angleRad: spec.angleRad
  });
  const media = [
    spec.incidentMedium,
    ...spec.layers.map((layer) => layer.material),
    spec.substrateMedium
  ];
  const indices = media.map((material) => propagationIndex(material));
  const kzByMedium = indices.map((index) => normalizedKx.map((alpha) => normalizedComplexKz(index, alpha)));
  const admittanceByMedium = kzByMedium.map((kz, mediumIndex) => kz.map((q) => waveAdmittance(q, indices[mediumIndex]!, spec.polarization)));

  let cascade = createTransparentScatteringMatrix(harmonics.count);
  let cascadeStageCount = 0;
  for (let interfaceIndex = 0; interfaceIndex < media.length - 1; interfaceIndex += 1) {
    cascade = redhefferStarProduct(cascade, interfaceScatteringMatrix(admittanceByMedium[interfaceIndex]!, admittanceByMedium[interfaceIndex + 1]!));
    cascadeStageCount += 1;
    if (interfaceIndex < spec.layers.length) {
      cascade = redhefferStarProduct(cascade, propagationScatteringMatrix(kzByMedium[interfaceIndex + 1]!, spec.layers[interfaceIndex]!.thicknessM, spec.wavelengthM));
      cascadeStageCount += 1;
    }
  }

  const incidentOrderIndex = harmonics.truncationOrder;
  const incidentPowerAdmittance = admittanceByMedium[0]![incidentOrderIndex]!;
  const orders = harmonics.orders.map((order, index) => {
    const reflectedAmplitude = cascade.s11[index]![incidentOrderIndex]!;
    const transmittedAmplitude = cascade.s21[index]![incidentOrderIndex]!;
    const reflectedPropagating = isPropagatingKz(kzByMedium[0]![index]!);
    const transmittedPropagating = isPropagatingKz(kzByMedium[kzByMedium.length - 1]![index]!);
    return {
      order,
      normalizedKx: normalizedKx[index]!,
      reflectedAmplitude,
      transmittedAmplitude,
      reflectedPower: reflectedPropagating ? powerRatio(reflectedAmplitude, admittanceByMedium[0]![index]!, incidentPowerAdmittance) : 0,
      transmittedPower: transmittedPropagating ? powerRatio(transmittedAmplitude, admittanceByMedium[admittanceByMedium.length - 1]![index]!, incidentPowerAdmittance) : 0,
      reflectedPropagating,
      transmittedPropagating
    };
  });
  const totalReflectance = orders.reduce((sum, order) => sum + order.reflectedPower, 0);
  const totalTransmittance = orders.reduce((sum, order) => sum + order.transmittedPower, 0);
  const rawAbsorbance = 1 - totalReflectance - totalTransmittance;
  const totalAbsorbance = Math.max(0, rawAbsorbance);
  const energyBalanceError = Math.abs(totalReflectance + totalTransmittance + totalAbsorbance - 1);
  const tolerance = spec.tolerance ?? 1e-6;
  if (!hasLoss(spec) && Math.abs(rawAbsorbance) > tolerance) {
    warnings.push({
      code: "maxwell.rcwa.planarStack.energyBalance",
      message: `Lossless planar RCWA S-matrix energy residual ${Math.abs(rawAbsorbance).toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`
    });
  } else if (hasLoss(spec) && rawAbsorbance < -tolerance) {
    warnings.push({
      code: "maxwell.rcwa.planarStack.negativeAbsorbance",
      message: `Lossy planar RCWA S-matrix produced negative absorbance ${rawAbsorbance.toExponential(3)} beyond tolerance.`
    });
  }

  const tmm = runPlanarTmm({
    id: `${spec.id}-planar-tmm-reference`,
    label: `${spec.label} planar TMM reference`,
    wavelengthM: spec.wavelengthM,
    angleRad: spec.angleRad,
    polarization: spec.polarization,
    incidentMedium: spec.incidentMedium,
    substrateMedium: spec.substrateMedium,
    layers: spec.layers,
    tolerance
  });
  const planarLimit = {
    applicable: true as const,
    reflectanceResidual: Math.abs(totalReflectance - tmm.reflectance),
    transmittanceResidual: Math.abs(totalTransmittance - tmm.transmittance),
    tmmResultHash: tmm.resultHash
  };
  if (Math.max(planarLimit.reflectanceResidual, planarLimit.transmittanceResidual) > tolerance) {
    warnings.push({
      code: "maxwell.rcwa.planarStack.planarLimitResidual",
      message: `Planar RCWA S-matrix residual exceeds TMM tolerance: R ${planarLimit.reflectanceResidual.toExponential(3)}, T ${planarLimit.transmittanceResidual.toExponential(3)}.`
    });
  }

  const draft = {
    schema: "emmicro.maxwell.rcwa.planarStack.v1" as const,
    id: spec.id,
    label: spec.label,
    status: "computed" as const,
    solverVersion: "emmicro.rcwa.planar-stack.smatrix.v0" as const,
    polarization: spec.polarization,
    wavelengthM: spec.wavelengthM,
    periodM: spec.periodM,
    harmonicCount: harmonics.count,
    layerCount: spec.layers.length,
    orders,
    totalReflectance,
    totalTransmittance,
    totalAbsorbance,
    rawAbsorbance,
    energyBalanceError,
    scattering: {
      method: "redheffer-star-product" as const,
      channelCount: harmonics.count,
      cascadeStageCount,
      globalScatteringMatrix: cascade
    },
    planarLimit,
    warnings: uniqueWarnings(warnings),
    limitations: [...rigorousPlanarRcwaStackLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      orders: draft.orders.map((order) => ({
        ...order,
        reflectedAmplitude: cround(order.reflectedAmplitude),
        transmittedAmplitude: cround(order.transmittedAmplitude),
        reflectedPower: round(order.reflectedPower),
        transmittedPower: round(order.transmittedPower)
      })),
      scattering: {
        ...draft.scattering,
        globalScatteringMatrix: roundScatteringMatrix(draft.scattering.globalScatteringMatrix)
      },
      totalReflectance: round(totalReflectance),
      totalTransmittance: round(totalTransmittance),
      totalAbsorbance: round(totalAbsorbance),
      rawAbsorbance: round(rawAbsorbance)
    }))
  };
}

function interfaceScatteringMatrix(leftAdmittance: readonly Complex[], rightAdmittance: readonly Complex[]): RcwaScatteringMatrix {
  if (leftAdmittance.length !== rightAdmittance.length) throw new Error("interface scattering requires matching channel counts");
  const s11: Complex[] = [];
  const s12: Complex[] = [];
  const s21: Complex[] = [];
  const s22: Complex[] = [];
  for (let index = 0; index < leftAdmittance.length; index += 1) {
    const yl = leftAdmittance[index]!;
    const yr = rightAdmittance[index]!;
    const denominator = cadd(yl, yr);
    s11.push(cdiv(csub(yl, yr), denominator));
    s21.push(cdiv(cscale(yl, 2), denominator));
    s12.push(cdiv(cscale(yr, 2), denominator));
    s22.push(cdiv(csub(yr, yl), denominator));
  }
  return createDiagonalScatteringMatrix({ size: leftAdmittance.length, s11, s12, s21, s22 });
}

function propagationScatteringMatrix(q: readonly Complex[], thicknessM: number, wavelengthM: number): RcwaScatteringMatrix {
  const k0d = (2 * Math.PI * thicknessM) / wavelengthM;
  const phase = q.map((value) => complexExpI(cscale(value, k0d)));
  return createDiagonalScatteringMatrix({ size: q.length, s12: phase, s21: phase });
}

function propagationIndex(material: MaxwellMaterialSample): Complex {
  const index = complexIndex(material);
  return complex(index.re, Math.abs(index.im));
}

function normalizedComplexKz(index: Complex, normalizedKx: number): Complex {
  let value = csqrt(csub(cmul(index, index), complex(normalizedKx * normalizedKx)));
  if (value.re < 0 || (Math.abs(value.re) < 1e-14 && value.im < 0)) value = cscale(value, -1);
  return value;
}

function waveAdmittance(q: Complex, index: Complex, polarization: MaxwellPolarization): Complex {
  return polarization === "TE" ? q : cdiv(q, cmul(index, index));
}

function powerRatio(amplitude: Complex, orderAdmittance: Complex, incidentAdmittance: Complex): number {
  return Math.max(0, (orderAdmittance.re / Math.max(1e-15, incidentAdmittance.re)) * cabs2(amplitude));
}

function validateRigorousPlanarRcwaStackSpec(spec: RigorousPlanarRcwaStackSpec): SolverWarning[] {
  if (spec.wavelengthM <= 0 || !Number.isFinite(spec.wavelengthM)) throw new Error("planar RCWA stack wavelengthM must be positive");
  if (spec.periodM <= 0 || !Number.isFinite(spec.periodM)) throw new Error("planar RCWA stack periodM must be positive");
  if (!Number.isFinite(spec.angleRad) || Math.abs(spec.angleRad) >= Math.PI / 2) throw new Error("planar RCWA stack angleRad must be finite and below grazing");
  if (!Number.isFinite(spec.harmonicCount) || spec.harmonicCount < 1) throw new Error("planar RCWA stack harmonicCount must be positive");
  for (const layer of spec.layers) {
    if (layer.thicknessM <= 0 || !Number.isFinite(layer.thicknessM)) throw new Error(`planar RCWA layer ${layer.id} thickness must be positive`);
  }
  for (const material of [spec.incidentMedium, ...spec.layers.map((layer) => layer.material), spec.substrateMedium]) {
    if (material.refractiveIndex.k < -1e-14) throw new Error("negative extinction coefficients are not supported");
  }
  return [
    {
      code: "maxwell.rcwa.planarStack.scope",
      message: "Planar RCWA stack v0 uses diagonal harmonic channels and Redheffer S-matrix cascading; patterned multilayer coupling remains gated."
    }
  ];
}

function hasLoss(spec: RigorousPlanarRcwaStackSpec): boolean {
  return [spec.incidentMedium, ...spec.layers.map((layer) => layer.material), spec.substrateMedium].some((material) => material.refractiveIndex.k > 1e-14);
}

function roundScatteringMatrix(matrix: RcwaScatteringMatrix): RcwaScatteringMatrix {
  return {
    size: matrix.size,
    s11: roundComplexMatrix(matrix.s11),
    s12: roundComplexMatrix(matrix.s12),
    s21: roundComplexMatrix(matrix.s21),
    s22: roundComplexMatrix(matrix.s22)
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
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
