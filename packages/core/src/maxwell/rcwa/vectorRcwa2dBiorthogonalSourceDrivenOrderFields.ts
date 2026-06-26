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
import type { ComplexMatrix } from "./rcwaMath";
import { multiplyComplexMatrices } from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dAdmittanceBasis,
  type VectorRcwa2dAdmittanceBasisDiagnostic,
  type VectorRcwa2dAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dAdmittanceBasis";
import {
  diagnoseVectorRcwa2dBiorthogonalStackSMatrix,
  type VectorRcwa2dBiorthogonalStackSMatrixDiagnostic,
  type VectorRcwa2dBiorthogonalStackSMatrixDiagnosticSpec
} from "./vectorRcwa2dBiorthogonalStackSMatrix";
import type { JonesVector2 } from "./vectorRcwa2dJonesPlanar";
import type { VectorRcwa2dOrderField } from "./vectorRcwa2dOrderFields";
import {
  diagnoseVectorRcwa2dSourceDrivenOrderFields,
  type VectorRcwa2dSourceDrivenOrderFieldsDiagnostic
} from "./vectorRcwa2dSourceDrivenOrderFields";
import {
  diagnoseVectorRcwa2dSourceProjection,
  type VectorRcwa2dSourceProjectionDiagnostic
} from "./vectorRcwa2dSourceProjection";

export type VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec = VectorRcwa2dBiorthogonalStackSMatrixDiagnosticSpec & {
  incidentJones: JonesVector2;
  incidentHarmonicM?: number;
  incidentHarmonicN?: number;
  biorthogonalSourceDrivenOrderFieldTolerance?: number;
};

export type VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalSourceDrivenOrderFieldsDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-biorthogonal-source-driven-order-fields-diagnostic.v0";
  method: "physical-source-projection-biorthogonal-stack-smatrix-order-fields";
  biorthogonalStackSMatrixHash: string;
  directSourceDrivenOrderFieldsHash: string;
  sourceProjectionHash: string;
  stackKind: VectorRcwa2dBiorthogonalStackSMatrixDiagnostic["stackKind"];
  vectorBlockSize: number;
  scalarHarmonicCount: number;
  lattice: RcwaHarmonicLattice2D;
  incidentJones: JonesVector2;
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
    sourceProjectionResidual: number;
    maxOrderTransversalityResidual: number;
    directPowerPortAmplitudeResidual: number;
    directOrderPowerResidual: number;
    directOrderFieldResidual: number;
    directPlanarJonesPowerResidual: number | null;
    directPlanarJonesFieldResidual: number | null;
    selfStackReflectedPowerResidual: number | null;
    selfStackTransmittedPowerResidual: number | null;
    selfStackEnergyResidual: number | null;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<
    "RCWA-231-biorthogonal-stack-validation"
    | "RCWA-237-li-factorized-mode-tracking"
    | "RCWA-238-physical-source-projection"
    | "RCWA-240-patterned-order-fields"
    | "RCWA-245-order-field-validation"
    | "RCWA-250-external-2d-benchmarks"
  >;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dBiorthogonalSourceDrivenOrderFieldsLimitations = [
  "This drives the dual-projected 2D vector stack S-matrix with a physical coherent Jones source projected into the modal basis.",
  "The homogeneous self-stack path validates physical reflected/transmitted order E/H fields, zero reflection, flux closure, E/H transversality, and agreement with the direct source-driven order diagnostic including its power-normalized source-to-stack amplitude closure.",
  "Planar Jones/TMM power and phase-aligned complex E/H checks are inherited from the direct source-driven reference when that reference is applicable.",
  "Patterned use remains diagnostic-only until Li-factorized mode tracking and external 2D benchmark evidence validate the dual-basis patterned source-to-order mapping."
] as const;

export function diagnoseVectorRcwa2dBiorthogonalSourceDrivenOrderFields(
  spec: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec
): VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic {
  const tolerance = spec.biorthogonalSourceDrivenOrderFieldTolerance
    ?? spec.biorthogonalStackTolerance
    ?? spec.leftExterior.admittanceTolerance
    ?? spec.leftExterior.tolerance
    ?? 1e-9;
  const stack = diagnoseVectorRcwa2dBiorthogonalStackSMatrix({
    ...spec,
    biorthogonalStackTolerance: spec.biorthogonalStackTolerance ?? tolerance
  });
  const direct = diagnoseVectorRcwa2dSourceDrivenOrderFields({
    ...spec,
    tolerance,
    sourceDrivenOrderFieldTolerance: tolerance,
    includeModeSortingEvidence: false
  });
  const source = diagnoseVectorRcwa2dSourceProjection({
    ...spec.leftExterior,
    id: `${spec.id}-source-projection`,
    label: `${spec.label} source projection`,
    incidentJones: spec.incidentJones,
    incidentHarmonicM: spec.incidentHarmonicM,
    incidentHarmonicN: spec.incidentHarmonicN,
    sourceProjectionTolerance: tolerance
  });
  const leftBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.leftExterior);
  const rightBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.rightExterior);
  validateCompatibleSize(stack.vectorBlockSize, source.vectorBlockSize, leftBasis.vectorBlockSize, rightBasis.vectorBlockSize);
  const reflectedAmplitudes = multiplyMatrixVector(stack.scattering.s11, source.modalAmplitudes);
  const transmittedAmplitudes = multiplyMatrixVector(stack.scattering.s21, source.modalAmplitudes);
  const reflectedTransverse = reconstructPhysicalTransverseFields(leftBasis, reflectedAmplitudes, "reflection");
  const transmittedTransverse = reconstructPhysicalTransverseFields(rightBasis, transmittedAmplitudes, "transmission");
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
  const incidentPowerFlux = Math.max(tolerance, source.incidentPowerFlux);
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
  const maxOrderTransversalityResidual = Math.max(
    ...reflectedOrders.map((order) => order.transversalityResidual),
    ...transmittedOrders.map((order) => order.transversalityResidual)
  );
  const residuals = {
    sourceProjectionResidual: source.residuals.combinedBoundaryProjectionResidual,
    maxOrderTransversalityResidual,
    directPowerPortAmplitudeResidual: direct.residuals.powerPortAmplitudeResidual,
    directOrderPowerResidual: orderPowerResidual({ totals, reflectedOrders, transmittedOrders }, direct),
    directOrderFieldResidual: orderFieldResidual({ reflectedOrders, transmittedOrders }, direct),
    directPlanarJonesPowerResidual: direct.residuals.planarJonesPowerResidual,
    directPlanarJonesFieldResidual: direct.residuals.planarJonesFieldResidual,
    selfStackReflectedPowerResidual: stack.stackKind === "homogeneous-self-stack" ? reflectedPower : null,
    selfStackTransmittedPowerResidual: stack.stackKind === "homogeneous-self-stack" ? Math.abs(transmittedPower - 1) : null,
    selfStackEnergyResidual: stack.stackKind === "homogeneous-self-stack" ? totals.energyBalanceResidual : null,
    patternedProductionBlocker: stack.stackKind === "patterned-or-truncated-stack" ? 1 : 0
  };
  const warnings = [
    ...stack.warnings,
    ...source.warnings.map((warning) => `source: ${warning}`),
    ...direct.warnings.map((warning) => `direct-reference: ${warning}`),
    ...materialWarnings("left", leftMaterial),
    ...materialWarnings("right", rightMaterial),
    ...residualWarnings(residuals, tolerance),
    ...patternedWarnings(stack.stackKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalSourceDrivenOrderFieldsDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-biorthogonal-source-driven-order-fields-diagnostic.v0" as const,
    method: "physical-source-projection-biorthogonal-stack-smatrix-order-fields" as const,
    biorthogonalStackSMatrixHash: stack.resultHash,
    directSourceDrivenOrderFieldsHash: direct.resultHash,
    sourceProjectionHash: source.resultHash,
    stackKind: stack.stackKind,
    vectorBlockSize: stack.vectorBlockSize,
    scalarHarmonicCount: lattice.count,
    lattice,
    incidentJones: spec.incidentJones,
    incidentPowerFlux,
    reflectedOrders,
    transmittedOrders,
    totals,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-231-biorthogonal-stack-validation" as const,
      "RCWA-237-li-factorized-mode-tracking" as const,
      "RCWA-238-physical-source-projection" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-245-order-field-validation" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dBiorthogonalSourceDrivenOrderFieldsLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      incidentJones: roundJones(draft.incidentJones),
      incidentPowerFlux: round(draft.incidentPowerFlux),
      reflectedOrders: draft.reflectedOrders.map(roundOrder),
      transmittedOrders: draft.transmittedOrders.map(roundOrder),
      totals: roundTotals(draft.totals),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function validateCompatibleSize(stack: number, source: number, left: number, right: number): void {
  if (stack !== source || stack !== left || stack !== right) {
    throw new Error(`2D biorthogonal source-driven order fields require matching modal sizes, got ${source}, ${left}, ${stack}, ${right}`);
  }
}

function reconstructPhysicalTransverseFields(
  basis: VectorRcwa2dAdmittanceBasisDiagnostic,
  amplitudes: readonly Complex[],
  direction: "reflection" | "transmission"
): { electric: Complex[]; magnetic: Complex[] } {
  const magneticSign = direction === "reflection" ? 1 : -1;
  return {
    electric: multiplyMatrixVector(basis.matrices.electricBoundaryBasis, amplitudes),
    magnetic: multiplyMatrixVector(basis.matrices.magneticBoundaryBasis, amplitudes).map((value) => cscale(value, magneticSign))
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
  const column = vector.map((value) => [value]);
  return multiplyComplexMatrices(matrix, column).map((row) => row[0]!);
}

function orderPowerResidual(
  candidate: {
    totals: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic["totals"];
    reflectedOrders: readonly VectorRcwa2dOrderField[];
    transmittedOrders: readonly VectorRcwa2dOrderField[];
  },
  direct: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic
): number {
  return Math.max(
    Math.abs(candidate.totals.reflectedPower - direct.totals.reflectedPower),
    Math.abs(candidate.totals.transmittedPower - direct.totals.transmittedPower),
    Math.abs(candidate.totals.rawAbsorbance - direct.totals.rawAbsorbance),
    maxOrderPowerResidual(candidate.reflectedOrders, direct.reflectedOrders),
    maxOrderPowerResidual(candidate.transmittedOrders, direct.transmittedOrders)
  );
}

function maxOrderPowerResidual(left: readonly VectorRcwa2dOrderField[], right: readonly VectorRcwa2dOrderField[]): number {
  if (left.length !== right.length) return Number.POSITIVE_INFINITY;
  return left.reduce((max, order, index) => Math.max(max, Math.abs(order.powerFraction - right[index]!.powerFraction)), 0);
}

function orderFieldResidual(
  candidate: {
    reflectedOrders: readonly VectorRcwa2dOrderField[];
    transmittedOrders: readonly VectorRcwa2dOrderField[];
  },
  direct: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic
): number {
  return Math.max(
    maxOrderComplexFieldResidual(candidate.reflectedOrders, direct.reflectedOrders),
    maxOrderComplexFieldResidual(candidate.transmittedOrders, direct.transmittedOrders)
  );
}

function maxOrderComplexFieldResidual(left: readonly VectorRcwa2dOrderField[], right: readonly VectorRcwa2dOrderField[]): number {
  if (left.length !== right.length) return Number.POSITIVE_INFINITY;
  let max = 0;
  for (const order of left) {
    const reference = right.find((candidate) => candidate.m === order.m && candidate.n === order.n);
    if (!reference) return Number.POSITIVE_INFINITY;
    max = Math.max(
      max,
      complexVec3Residual(order.electricField, reference.electricField),
      complexVec3Residual(order.magneticField, reference.magneticField)
    );
  }
  return max;
}

function complexVec3Residual(left: PhysicsComplexVec3, right: PhysicsComplexVec3): number {
  return Math.max(
    cabs(csub(left[0], right[0])),
    cabs(csub(left[1], right[1])),
    cabs(csub(left[2], right[2]))
  );
}

function materialWarnings(side: "left" | "right", material: MaxwellMaterialSample | null): string[] {
  return material ? [] : [`${side} exterior is patterned/truncated, so biorthogonal source-driven order kz values are diagnostic placeholders.`];
}

function residualWarnings(residuals: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.sourceProjectionResidual > tolerance) warnings.push(`biorthogonal source-driven projection residual ${residuals.sourceProjectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.maxOrderTransversalityResidual > tolerance) warnings.push(`biorthogonal source-driven order transversality residual ${residuals.maxOrderTransversalityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.directPowerPortAmplitudeResidual > tolerance) warnings.push(`biorthogonal inherited direct source-driven power-port amplitude residual ${residuals.directPowerPortAmplitudeResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.directOrderPowerResidual > tolerance) warnings.push(`biorthogonal/direct source-driven order-power residual ${residuals.directOrderPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.directOrderFieldResidual > tolerance) warnings.push(`biorthogonal/direct source-driven complex order-field residual ${residuals.directOrderFieldResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.directPlanarJonesPowerResidual !== null && residuals.directPlanarJonesPowerResidual > tolerance) warnings.push(`biorthogonal inherited planar Jones power residual ${residuals.directPlanarJonesPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.directPlanarJonesFieldResidual !== null && residuals.directPlanarJonesFieldResidual > tolerance) warnings.push(`biorthogonal inherited planar Jones complex E/H field residual ${residuals.directPlanarJonesFieldResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackReflectedPowerResidual !== null && residuals.selfStackReflectedPowerResidual > tolerance) warnings.push(`biorthogonal source-driven self-stack reflected power ${residuals.selfStackReflectedPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackTransmittedPowerResidual !== null && residuals.selfStackTransmittedPowerResidual > tolerance) warnings.push(`biorthogonal source-driven self-stack transmitted power residual ${residuals.selfStackTransmittedPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackEnergyResidual !== null && residuals.selfStackEnergyResidual > tolerance) warnings.push(`biorthogonal source-driven self-stack energy residual ${residuals.selfStackEnergyResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dBiorthogonalStackSMatrixDiagnostic["stackKind"]): string[] {
  if (kind !== "patterned-or-truncated-stack") return [];
  return ["Patterned biorthogonal source-driven 2D order fields remain diagnostic-only until Li-factorized mode tracking and external 2D benchmarks validate source-to-order mappings."];
}

function roundJones(jones: JonesVector2): JonesVector2 {
  return {
    s: cround(jones.s),
    p: cround(jones.p)
  };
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

function roundTotals(
  totals: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic["totals"]
): VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic["totals"] {
  return {
    reflectedPower: round(totals.reflectedPower),
    transmittedPower: round(totals.transmittedPower),
    rawAbsorbance: round(totals.rawAbsorbance),
    energyBalanceResidual: round(totals.energyBalanceResidual)
  };
}

function roundResiduals(
  residuals: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic["residuals"]
): VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic["residuals"] {
  return {
    sourceProjectionResidual: round(residuals.sourceProjectionResidual),
    maxOrderTransversalityResidual: round(residuals.maxOrderTransversalityResidual),
    directPowerPortAmplitudeResidual: round(residuals.directPowerPortAmplitudeResidual),
    directOrderPowerResidual: round(residuals.directOrderPowerResidual),
    directOrderFieldResidual: round(residuals.directOrderFieldResidual),
    directPlanarJonesPowerResidual: residuals.directPlanarJonesPowerResidual === null ? null : round(residuals.directPlanarJonesPowerResidual),
    directPlanarJonesFieldResidual: residuals.directPlanarJonesFieldResidual === null ? null : round(residuals.directPlanarJonesFieldResidual),
    selfStackReflectedPowerResidual: residuals.selfStackReflectedPowerResidual === null ? null : round(residuals.selfStackReflectedPowerResidual),
    selfStackTransmittedPowerResidual: residuals.selfStackTransmittedPowerResidual === null ? null : round(residuals.selfStackTransmittedPowerResidual),
    selfStackEnergyResidual: residuals.selfStackEnergyResidual === null ? null : round(residuals.selfStackEnergyResidual),
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
