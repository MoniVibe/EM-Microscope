import type { PhysicsComplexVec3 } from "../../physics/fields";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cadd, cconj, cdiv, cmul, complex, cround, cscale, csqrt, csub, type Complex } from "../complex";
import { complexIndex, type MaxwellMaterialSample } from "../materials";
import {
  createRectangularHarmonicLattice2D,
  isPropagatingKz2D,
  normalizedTransverseWavevectors2D,
  type RcwaHarmonicLattice2D
} from "./harmonics2d";
import {
  maxComplexMatrixAbs,
  multiplyComplexMatrices,
  subtractComplexMatrices
} from "./scatteringMatrix";
import { type ComplexMatrix } from "./rcwaMath";
import {
  diagnoseVectorRcwa2dAdmittanceBasis,
  type VectorRcwa2dAdmittanceBasisDiagnostic,
  type VectorRcwa2dAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dAdmittanceBasis";
import {
  diagnoseVectorRcwa2dModeSorting,
  type VectorRcwa2dModeSortingDiagnostic
} from "./vectorRcwa2dModeSorting";
import {
  diagnoseVectorRcwa2dStackSMatrix,
  type VectorRcwa2dStackSMatrixDiagnostic,
  type VectorRcwa2dStackSMatrixDiagnosticSpec
} from "./vectorRcwa2dStackSMatrix";

export type VectorRcwa2dOrderFieldsDiagnosticSpec = VectorRcwa2dStackSMatrixDiagnosticSpec & {
  incidentSortedModeIndex?: number;
  orderFieldTolerance?: number;
};

export type VectorRcwa2dOrderField = {
  m: number;
  n: number;
  harmonicIndex: number;
  direction: "reflection" | "transmission";
  normalizedK: PhysicsComplexVec3;
  electricField: PhysicsComplexVec3;
  magneticField: PhysicsComplexVec3;
  powerFlux: number;
  powerFraction: number;
  propagating: boolean;
  transversalityResidual: number;
};

export type VectorRcwa2dOrderFieldsDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dOrderFieldsDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-order-fields-diagnostic.v0";
  method: "modal-smatrix-to-diffraction-order-field-reconstruction";
  stackSMatrixHash: string;
  leftModeSortingHash: string;
  rightModeSortingHash: string;
  stackKind: VectorRcwa2dStackSMatrixDiagnostic["stackKind"];
  vectorBlockSize: number;
  scalarHarmonicCount: number;
  lattice: RcwaHarmonicLattice2D;
  incidentSortedModeIndex: number;
  incidentOriginalModeIndex: number;
  incidentPowerFlux: number;
  reflectedOrders: VectorRcwa2dOrderField[];
  transmittedOrders: VectorRcwa2dOrderField[];
  totals: {
    reflectedPower: number;
    transmittedPower: number;
    rawAbsorbance: number;
    energyBalanceResidual: number;
  };
  residuals: {
    maxOrderTransversalityResidual: number;
    selfStackReflectedPowerResidual: number | null;
    selfStackTransmittedPowerResidual: number | null;
    selfStackEnergyResidual: number | null;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-240-patterned-order-fields" | "RCWA-245-order-field-validation" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dOrderFieldsLimitations = [
  "This reconstructs reflected and transmitted 2D complex order fields from modal S-matrix amplitudes and transverse E/H modal bases.",
  "The homogeneous self-stack path validates zero reflection, flux closure, and k dot E/k dot H transversality for a left-incident sorted mode.",
  "Patterned order fields remain diagnostic-only until incident physical source projection, Li-factorized mode tracking, and external 2D benchmarks validate the modal-to-order mapping."
] as const;

export function diagnoseVectorRcwa2dOrderFields(spec: VectorRcwa2dOrderFieldsDiagnosticSpec): VectorRcwa2dOrderFieldsDiagnostic {
  const stack = diagnoseVectorRcwa2dStackSMatrix({ ...spec, includeModeSortingEvidence: false });
  const leftBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.leftExterior);
  const rightBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.rightExterior);
  const leftSorting = diagnoseVectorRcwa2dModeSorting(spec.leftExterior);
  const rightSorting = diagnoseVectorRcwa2dModeSorting(spec.rightExterior);
  validateCompatibleSize(stack.vectorBlockSize, leftBasis.vectorBlockSize, rightBasis.vectorBlockSize);
  const orderFieldTolerance = spec.orderFieldTolerance ?? spec.tolerance ?? 1e-9;
  const incidentSortedModeIndex = spec.incidentSortedModeIndex ?? firstPropagatingSortedMode(leftSorting);
  const incidentMode = leftSorting.sortedModes[incidentSortedModeIndex];
  if (!incidentMode) throw new Error(`2D order-field diagnostic incidentSortedModeIndex ${incidentSortedModeIndex} is outside sorted mode range`);
  const incidentOriginalModeIndex = incidentMode.originalModeIndex;
  const incident = unitVector(stack.vectorBlockSize, incidentOriginalModeIndex);
  const reflectedAmplitudes = multiplyMatrixVector(stack.scattering.s11, incident);
  const transmittedAmplitudes = multiplyMatrixVector(stack.scattering.s21, incident);
  const reflectedTransverse = reconstructTransverseFields(leftBasis, reflectedAmplitudes, -1);
  const transmittedTransverse = reconstructTransverseFields(rightBasis, transmittedAmplitudes, 1);
  const lattice = createRectangularHarmonicLattice2D({
    countX: spec.leftExterior.harmonicCountX,
    countY: spec.leftExterior.harmonicCountY ?? spec.leftExterior.harmonicCountX
  });
  const transverse = normalizedTransverseWavevectors2D({
    lattice,
    wavelengthM: spec.leftExterior.wavelengthM,
    periodXM: spec.leftExterior.periodXM,
    periodYM: spec.leftExterior.periodYM,
    incidentIndex: spec.leftExterior.superstrate.refractiveIndex.n,
    thetaRad: spec.leftExterior.thetaRad,
    phiRad: spec.leftExterior.phiRad
  });
  const leftMaterial = homogeneousMaterial(spec.leftExterior);
  const rightMaterial = homogeneousMaterial(spec.rightExterior);
  const incidentPowerFlux = Math.max(orderFieldTolerance, Math.abs(incidentMode.signedPowerFlux));
  const reflectedOrders = lattice.harmonics.map((harmonic) => orderFieldFor({
    harmonic,
    transverseKx: transverse[harmonic.index]!.normalizedKx,
    transverseKy: transverse[harmonic.index]!.normalizedKy,
    direction: "reflection" as const,
    material: leftMaterial,
    transverseFields: reflectedTransverse,
    incidentPowerFlux
  }));
  const transmittedOrders = lattice.harmonics.map((harmonic) => orderFieldFor({
    harmonic,
    transverseKx: transverse[harmonic.index]!.normalizedKx,
    transverseKy: transverse[harmonic.index]!.normalizedKy,
    direction: "transmission" as const,
    material: rightMaterial,
    transverseFields: transmittedTransverse,
    incidentPowerFlux
  }));
  const reflectedPower = reflectedOrders.reduce((sum, order) => sum + order.powerFraction, 0);
  const transmittedPower = transmittedOrders.reduce((sum, order) => sum + order.powerFraction, 0);
  const rawAbsorbance = 1 - reflectedPower - transmittedPower;
  const totals = {
    reflectedPower,
    transmittedPower,
    rawAbsorbance,
    energyBalanceResidual: Math.abs(reflectedPower + transmittedPower + Math.max(0, rawAbsorbance) - 1)
  };
  const residuals = {
    maxOrderTransversalityResidual: Math.max(
      ...reflectedOrders.map((order) => order.transversalityResidual),
      ...transmittedOrders.map((order) => order.transversalityResidual)
    ),
    selfStackReflectedPowerResidual: stack.stackKind === "homogeneous-self-stack" ? reflectedPower : null,
    selfStackTransmittedPowerResidual: stack.stackKind === "homogeneous-self-stack" ? Math.abs(transmittedPower - 1) : null,
    selfStackEnergyResidual: stack.stackKind === "homogeneous-self-stack" ? totals.energyBalanceResidual : null,
    patternedProductionBlocker: stack.stackKind === "patterned-or-truncated-stack" ? 1 : 0
  };
  const warnings = [
    ...stack.warnings,
    ...leftSorting.warnings.map((warning) => `left-sorting: ${warning}`),
    ...rightSorting.warnings.map((warning) => `right-sorting: ${warning}`),
    ...materialWarnings("left", leftMaterial),
    ...materialWarnings("right", rightMaterial),
    ...residualWarnings(residuals, orderFieldTolerance),
    ...patternedWarnings(stack.stackKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dOrderFieldsDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-order-fields-diagnostic.v0" as const,
    method: "modal-smatrix-to-diffraction-order-field-reconstruction" as const,
    stackSMatrixHash: stack.resultHash,
    leftModeSortingHash: leftSorting.resultHash,
    rightModeSortingHash: rightSorting.resultHash,
    stackKind: stack.stackKind,
    vectorBlockSize: stack.vectorBlockSize,
    scalarHarmonicCount: lattice.count,
    lattice,
    incidentSortedModeIndex,
    incidentOriginalModeIndex,
    incidentPowerFlux,
    reflectedOrders,
    transmittedOrders,
    totals,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-245-order-field-validation" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dOrderFieldsLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      incidentPowerFlux: round(draft.incidentPowerFlux),
      reflectedOrders: draft.reflectedOrders.map(roundOrder),
      transmittedOrders: draft.transmittedOrders.map(roundOrder),
      totals: roundTotals(draft.totals),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function firstPropagatingSortedMode(sorting: VectorRcwa2dModeSortingDiagnostic): number {
  const index = sorting.sortedModes.findIndex((mode) => mode.class === "propagating-power");
  return index >= 0 ? index : 0;
}

function validateCompatibleSize(stack: number, left: number, right: number): void {
  if (stack !== left || stack !== right) throw new Error(`2D order-field reconstruction requires matching modal sizes, got ${left}, ${stack}, ${right}`);
}

function reconstructTransverseFields(
  basis: VectorRcwa2dAdmittanceBasisDiagnostic,
  amplitudes: readonly Complex[],
  directionZ: 1 | -1
): { electric: Complex[]; magnetic: Complex[] } {
  return {
    electric: multiplyMatrixVector(basis.matrices.electricBoundaryBasis, amplitudes),
    magnetic: multiplyMatrixVector(basis.matrices.magneticBoundaryBasis, amplitudes).map((value) => cscale(value, directionZ))
  };
}

function orderFieldFor(input: {
  harmonic: { mx: number; my: number; index: number };
  transverseKx: number;
  transverseKy: number;
  direction: "reflection" | "transmission";
  material: MaxwellMaterialSample | null;
  transverseFields: { electric: Complex[]; magnetic: Complex[] };
  incidentPowerFlux: number;
}): VectorRcwa2dOrderField {
  const scalarSize = input.transverseFields.electric.length / 2;
  const kzMagnitude = input.material
    ? normalizedKzForMaterial(input.material, input.transverseKx, input.transverseKy)
    : complex(0);
  const directionSign = input.direction === "reflection" ? -1 : 1;
  const signedKz = cscale(kzMagnitude, directionSign);
  const ex = input.transverseFields.electric[input.harmonic.index]!;
  const ey = input.transverseFields.electric[input.harmonic.index + scalarSize]!;
  const hx = input.transverseFields.magnetic[input.harmonic.index]!;
  const hy = input.transverseFields.magnetic[input.harmonic.index + scalarSize]!;
  const ez = longitudinalComponent(input.transverseKx, input.transverseKy, signedKz, ex, ey);
  const hz = longitudinalComponent(input.transverseKx, input.transverseKy, signedKz, hx, hy);
  const electricField: PhysicsComplexVec3 = [ex, ey, ez];
  const magneticField: PhysicsComplexVec3 = [hx, hy, hz];
  const powerFlux = poyntingFluxZ(ex, ey, hx, hy);
  return {
    m: input.harmonic.mx,
    n: input.harmonic.my,
    harmonicIndex: input.harmonic.index,
    direction: input.direction,
    normalizedK: [complex(input.transverseKx), complex(input.transverseKy), signedKz],
    electricField,
    magneticField,
    powerFlux,
    powerFraction: Math.abs(powerFlux) / input.incidentPowerFlux,
    propagating: isPropagatingKz2D(kzMagnitude),
    transversalityResidual: Math.max(
      transversalityResidual(input.transverseKx, input.transverseKy, signedKz, electricField),
      transversalityResidual(input.transverseKx, input.transverseKy, signedKz, magneticField)
    )
  };
}

function longitudinalComponent(kx: number, ky: number, kz: Complex, fx: Complex, fy: Complex): Complex {
  return cabs(kz) > 1e-14
    ? cscale(cdiv(cadd(cscale(fx, kx), cscale(fy, ky)), kz), -1)
    : complex(0);
}

function poyntingFluxZ(ex: Complex, ey: Complex, hx: Complex, hy: Complex): number {
  return cscale(csub(cmul(ex, cconj(hy)), cmul(ey, cconj(hx))), 0.5).re;
}

function transversalityResidual(kx: number, ky: number, kz: Complex, field: PhysicsComplexVec3): number {
  return cabs(cadd(cadd(cscale(field[0], kx), cscale(field[1], ky)), cmul(kz, field[2])));
}

function normalizedKzForMaterial(material: MaxwellMaterialSample, normalizedKx: number, normalizedKy: number): Complex {
  const index = complexIndex(material);
  const propagationIndex = complex(index.re, Math.abs(index.im));
  let value = csqrt(csub(cmul(propagationIndex, propagationIndex), complex(normalizedKx * normalizedKx + normalizedKy * normalizedKy)));
  if (value.re < 0 || (Math.abs(value.re) < 1e-14 && value.im < 0)) value = cscale(value, -1);
  return value;
}

function homogeneousMaterial(spec: VectorRcwa2dAdmittanceBasisDiagnosticSpec): MaxwellMaterialSample | null {
  if (sameMaterial(spec.inclusionMaterial, spec.backgroundMaterial)) return spec.inclusionMaterial;
  if (approximately(spec.fillFactorX, 1) && approximately(spec.fillFactorY, 1)) return spec.inclusionMaterial;
  if (approximately(spec.fillFactorX, 0) || approximately(spec.fillFactorY, 0)) return spec.backgroundMaterial;
  return null;
}

function sameMaterial(a: MaxwellMaterialSample, b: MaxwellMaterialSample): boolean {
  return Math.abs(a.refractiveIndex.n - b.refractiveIndex.n) < 1e-14
    && Math.abs(a.refractiveIndex.k - b.refractiveIndex.k) < 1e-14;
}

function approximately(value: number, target: number): boolean {
  return Math.abs(value - target) < 1e-14;
}

function multiplyMatrixVector(matrix: ComplexMatrix, vector: readonly Complex[]): Complex[] {
  return matrix.map((row) => row.reduce((sum, value, index) => cadd(sum, cmul(value, vector[index]!)), complex(0)));
}

function unitVector(size: number, activeIndex: number): Complex[] {
  return Array.from({ length: size }, (_, index) => complex(index === activeIndex ? 1 : 0));
}

function materialWarnings(side: "left" | "right", material: MaxwellMaterialSample | null): string[] {
  return material ? [] : [`${side} exterior is patterned/truncated, so order kz values are diagnostic placeholders.`];
}

function residualWarnings(residuals: VectorRcwa2dOrderFieldsDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.maxOrderTransversalityResidual > tolerance) warnings.push(`order-field transversality residual ${residuals.maxOrderTransversalityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackReflectedPowerResidual !== null && residuals.selfStackReflectedPowerResidual > tolerance) warnings.push(`self-stack reflected order power ${residuals.selfStackReflectedPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackTransmittedPowerResidual !== null && residuals.selfStackTransmittedPowerResidual > tolerance) warnings.push(`self-stack transmitted order power residual ${residuals.selfStackTransmittedPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackEnergyResidual !== null && residuals.selfStackEnergyResidual > tolerance) warnings.push(`self-stack order-field energy residual ${residuals.selfStackEnergyResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dStackSMatrixDiagnostic["stackKind"]): string[] {
  if (kind !== "patterned-or-truncated-stack") return [];
  return ["Patterned 2D order fields remain diagnostic-only until physical source projection, Li-factorized mode tracking, and external benchmarks are implemented."];
}

function roundOrder(order: VectorRcwa2dOrderField): VectorRcwa2dOrderField {
  return {
    ...order,
    normalizedK: roundComplexVec3(order.normalizedK),
    electricField: roundComplexVec3(order.electricField),
    magneticField: roundComplexVec3(order.magneticField),
    powerFlux: round(order.powerFlux),
    powerFraction: round(order.powerFraction),
    transversalityResidual: round(order.transversalityResidual)
  };
}

function roundComplexVec3(value: PhysicsComplexVec3): PhysicsComplexVec3 {
  return [cround(value[0]), cround(value[1]), cround(value[2])];
}

function roundTotals(totals: VectorRcwa2dOrderFieldsDiagnostic["totals"]): VectorRcwa2dOrderFieldsDiagnostic["totals"] {
  return {
    reflectedPower: round(totals.reflectedPower),
    transmittedPower: round(totals.transmittedPower),
    rawAbsorbance: round(totals.rawAbsorbance),
    energyBalanceResidual: round(totals.energyBalanceResidual)
  };
}

function roundResiduals(residuals: VectorRcwa2dOrderFieldsDiagnostic["residuals"]): VectorRcwa2dOrderFieldsDiagnostic["residuals"] {
  return {
    maxOrderTransversalityResidual: round(residuals.maxOrderTransversalityResidual),
    selfStackReflectedPowerResidual: residuals.selfStackReflectedPowerResidual === null ? null : round(residuals.selfStackReflectedPowerResidual),
    selfStackTransmittedPowerResidual: residuals.selfStackTransmittedPowerResidual === null ? null : round(residuals.selfStackTransmittedPowerResidual),
    selfStackEnergyResidual: residuals.selfStackEnergyResidual === null ? null : round(residuals.selfStackEnergyResidual),
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
