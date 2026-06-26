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
  diagnoseVectorRcwa2dBiorthogonalSourceDrivenOrderFields,
  type VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic
} from "./vectorRcwa2dBiorthogonalSourceDrivenOrderFields";
import {
  diagnoseVectorRcwa2dLiAdmittanceBasis,
  type VectorRcwa2dLiAdmittanceBasisDiagnostic,
  type VectorRcwa2dLiAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dLiAdmittanceBasis";
import {
  diagnoseVectorRcwa2dLiBiorthogonalStackSMatrix,
  type VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic,
  type VectorRcwa2dLiBiorthogonalStackSMatrixDiagnosticSpec
} from "./vectorRcwa2dLiBiorthogonalStackSMatrix";
import { diagnoseVectorRcwa2dLiPowerPortStackNormalization } from "./vectorRcwa2dPowerPortNormalization";
import type { JonesVector2 } from "./vectorRcwa2dJonesPlanar";
import type { VectorRcwa2dOrderField } from "./vectorRcwa2dOrderFields";
import {
  diagnoseVectorRcwa2dLiSourceProjection,
  type VectorRcwa2dLiSourceProjectionDiagnostic
} from "./vectorRcwa2dLiSourceProjection";

export type VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec = VectorRcwa2dLiBiorthogonalStackSMatrixDiagnosticSpec & {
  incidentJones: JonesVector2;
  incidentHarmonicM?: number;
  incidentHarmonicN?: number;
  liSourceDrivenOrderFieldTolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-li-biorthogonal-source-driven-order-fields-diagnostic.v0";
  method: "li-source-projection-li-biorthogonal-stack-smatrix-order-fields";
  liBiorthogonalStackSMatrixHash: string;
  referenceSourceDrivenOrderFieldsHash: string;
  liSourceProjectionHash: string;
  liPowerPortStackNormalizationHash: string;
  stackKind: VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic["stackKind"];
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
    liSourceProjectionResidual: number;
    liPowerPortAmplitudeResidual: number;
    referenceDirectPowerPortAmplitudeResidual: number;
    maxOrderTransversalityResidual: number;
    referenceOrderPowerResidual: number;
    referenceOrderFieldResidual: number;
    referencePlanarJonesPowerResidual: number | null;
    referencePlanarJonesFieldResidual: number | null;
    selfStackReflectedPowerResidual: number | null;
    selfStackTransmittedPowerResidual: number | null;
    selfStackEnergyResidual: number | null;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<
    "RCWA-237-li-factorized-mode-tracking"
    | "RCWA-238-physical-source-projection"
    | "RCWA-240-patterned-order-fields"
    | "RCWA-245-order-field-validation"
    | "RCWA-250-external-2d-benchmarks"
    | "RCWA-280-li-stack-validation"
    | "RCWA-290-li-source-to-order-validation"
  >;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsLimitations = [
  "This drives the Li-factorized dual-projected 2D vector stack S-matrix with a physical coherent Jones source projected into the Li modal basis.",
  "The homogeneous self-stack path validates physical reflected/transmitted order E/H fields, zero reflection, flux closure, E/H transversality, and agreement with the established source-driven order diagnostic.",
  "Direct source-to-stack power-port amplitude checks plus planar Jones/TMM power and phase-aligned complex E/H checks are inherited from the established source-driven reference chain when applicable.",
  "Patterned Li source-driven order fields remain diagnostic-only until external 2D benchmark evidence validates the Li source-to-order mapping for patterned media."
] as const;

export function diagnoseVectorRcwa2dLiBiorthogonalSourceDrivenOrderFields(
  spec: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec
): VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic {
  const tolerance = spec.liSourceDrivenOrderFieldTolerance
    ?? spec.liBiorthogonalStackTolerance
    ?? spec.leftExterior.admittanceTolerance
    ?? spec.leftExterior.liOperatorTolerance
    ?? spec.leftExterior.liFactorizationTolerance
    ?? spec.leftExterior.tolerance
    ?? 1e-9;
  const stack = diagnoseVectorRcwa2dLiBiorthogonalStackSMatrix({
    ...spec,
    liBiorthogonalStackTolerance: spec.liBiorthogonalStackTolerance ?? tolerance
  });
  const reference = diagnoseVectorRcwa2dBiorthogonalSourceDrivenOrderFields({
    ...spec,
    biorthogonalSourceDrivenOrderFieldTolerance: tolerance,
    biorthogonalStackTolerance: tolerance
  });
  const source = diagnoseVectorRcwa2dLiSourceProjection({
    ...spec.leftExterior,
    id: `${spec.id}-li-source-projection`,
    label: `${spec.label} Li source projection`,
    incidentJones: spec.incidentJones,
    incidentHarmonicM: spec.incidentHarmonicM,
    incidentHarmonicN: spec.incidentHarmonicN,
    sourceProjectionTolerance: tolerance
  });
  const powerPort = diagnoseVectorRcwa2dLiPowerPortStackNormalization({
    ...spec,
    liBiorthogonalStackTolerance: spec.liBiorthogonalStackTolerance ?? tolerance,
    powerTolerance: tolerance
  });
  const leftBasis = diagnoseVectorRcwa2dLiAdmittanceBasis(spec.leftExterior);
  const rightBasis = diagnoseVectorRcwa2dLiAdmittanceBasis(spec.rightExterior);
  validateCompatibleSize(stack.vectorBlockSize, source.vectorBlockSize, leftBasis.vectorBlockSize, rightBasis.vectorBlockSize);
  const reflectedAmplitudes = multiplyMatrixVector(stack.scattering.s11, source.modalAmplitudes);
  const transmittedAmplitudes = multiplyMatrixVector(stack.scattering.s21, source.modalAmplitudes);
  const normalizedSourceAmplitudes = multiplyMatrixVector(powerPort.matrices.inverseLeftBasisTransform, source.modalAmplitudes);
  const powerPortReflectedAmplitudes = multiplyMatrixVector(
    powerPort.matrices.leftBasisTransform,
    multiplyMatrixVector(powerPort.powerNormalizedScattering.s11, normalizedSourceAmplitudes)
  );
  const powerPortTransmittedAmplitudes = multiplyMatrixVector(
    powerPort.matrices.rightBasisTransform,
    multiplyMatrixVector(powerPort.powerNormalizedScattering.s21, normalizedSourceAmplitudes)
  );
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
    liSourceProjectionResidual: source.residuals.combinedBoundaryProjectionResidual,
    liPowerPortAmplitudeResidual: Math.max(
      complexVectorResidual(reflectedAmplitudes, powerPortReflectedAmplitudes),
      complexVectorResidual(transmittedAmplitudes, powerPortTransmittedAmplitudes)
    ),
    referenceDirectPowerPortAmplitudeResidual: reference.residuals.directPowerPortAmplitudeResidual,
    maxOrderTransversalityResidual,
    referenceOrderPowerResidual: orderPowerResidual({ totals, reflectedOrders, transmittedOrders }, reference),
    referenceOrderFieldResidual: orderFieldResidual({ reflectedOrders, transmittedOrders }, reference),
    referencePlanarJonesPowerResidual: reference.residuals.directPlanarJonesPowerResidual,
    referencePlanarJonesFieldResidual: reference.residuals.directPlanarJonesFieldResidual,
    selfStackReflectedPowerResidual: stack.stackKind === "homogeneous-self-stack" ? reflectedPower : null,
    selfStackTransmittedPowerResidual: stack.stackKind === "homogeneous-self-stack" ? Math.abs(transmittedPower - 1) : null,
    selfStackEnergyResidual: stack.stackKind === "homogeneous-self-stack" ? totals.energyBalanceResidual : null,
    patternedProductionBlocker: stack.stackKind === "patterned-or-truncated-stack" ? 1 : 0
  };
  const warnings = [
    ...stack.warnings,
    ...source.warnings.map((warning) => `li-source: ${warning}`),
    ...reference.warnings.map((warning) => `reference: ${warning}`),
    ...materialWarnings("left", leftMaterial),
    ...materialWarnings("right", rightMaterial),
    ...residualWarnings(residuals, tolerance),
    ...patternedWarnings(stack.stackKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-li-biorthogonal-source-driven-order-fields-diagnostic.v0" as const,
    method: "li-source-projection-li-biorthogonal-stack-smatrix-order-fields" as const,
    liBiorthogonalStackSMatrixHash: stack.resultHash,
    referenceSourceDrivenOrderFieldsHash: reference.resultHash,
    liSourceProjectionHash: source.resultHash,
    liPowerPortStackNormalizationHash: powerPort.resultHash,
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
      "RCWA-237-li-factorized-mode-tracking" as const,
      "RCWA-238-physical-source-projection" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-245-order-field-validation" as const,
      "RCWA-250-external-2d-benchmarks" as const,
      "RCWA-280-li-stack-validation" as const,
      "RCWA-290-li-source-to-order-validation" as const
    ],
    limitations: [...vectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsLimitations]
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
    throw new Error(`2D Li biorthogonal source-driven order fields require matching modal sizes, got ${source}, ${left}, ${stack}, ${right}`);
  }
}

function reconstructPhysicalTransverseFields(
  basis: VectorRcwa2dLiAdmittanceBasisDiagnostic,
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

function homogeneousMaterial(spec: VectorRcwa2dLiAdmittanceBasisDiagnosticSpec): MaxwellMaterialSample | null {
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

function complexVectorResidual(left: readonly Complex[], right: readonly Complex[]): number {
  if (left.length !== right.length) return Number.POSITIVE_INFINITY;
  return left.reduce((max, value, index) => Math.max(max, cabs(csub(value, right[index]!))), 0);
}

function orderPowerResidual(
  candidate: {
    totals: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic["totals"];
    reflectedOrders: readonly VectorRcwa2dOrderField[];
    transmittedOrders: readonly VectorRcwa2dOrderField[];
  },
  reference: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic
): number {
  return Math.max(
    Math.abs(candidate.totals.reflectedPower - reference.totals.reflectedPower),
    Math.abs(candidate.totals.transmittedPower - reference.totals.transmittedPower),
    Math.abs(candidate.totals.rawAbsorbance - reference.totals.rawAbsorbance),
    maxOrderPowerResidual(candidate.reflectedOrders, reference.reflectedOrders),
    maxOrderPowerResidual(candidate.transmittedOrders, reference.transmittedOrders)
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
  reference: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic
): number {
  return Math.max(
    maxOrderComplexFieldResidual(candidate.reflectedOrders, reference.reflectedOrders),
    maxOrderComplexFieldResidual(candidate.transmittedOrders, reference.transmittedOrders)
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
  return material ? [] : [`${side} exterior is patterned/truncated, so Li source-driven order kz values are diagnostic placeholders.`];
}

function residualWarnings(residuals: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.liSourceProjectionResidual > tolerance) warnings.push(`Li source-driven projection residual ${residuals.liSourceProjectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.liPowerPortAmplitudeResidual > tolerance) warnings.push(`Li source-driven power-port amplitude residual ${residuals.liPowerPortAmplitudeResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.referenceDirectPowerPortAmplitudeResidual > tolerance) warnings.push(`Li inherited reference direct source-driven power-port amplitude residual ${residuals.referenceDirectPowerPortAmplitudeResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.maxOrderTransversalityResidual > tolerance) warnings.push(`Li source-driven order transversality residual ${residuals.maxOrderTransversalityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.referenceOrderPowerResidual > tolerance) warnings.push(`Li/reference source-driven order-power residual ${residuals.referenceOrderPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.referenceOrderFieldResidual > tolerance) warnings.push(`Li/reference source-driven complex order-field residual ${residuals.referenceOrderFieldResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.referencePlanarJonesPowerResidual !== null && residuals.referencePlanarJonesPowerResidual > tolerance) warnings.push(`Li inherited planar Jones power residual ${residuals.referencePlanarJonesPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.referencePlanarJonesFieldResidual !== null && residuals.referencePlanarJonesFieldResidual > tolerance) warnings.push(`Li inherited planar Jones complex E/H field residual ${residuals.referencePlanarJonesFieldResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackReflectedPowerResidual !== null && residuals.selfStackReflectedPowerResidual > tolerance) warnings.push(`Li source-driven self-stack reflected power ${residuals.selfStackReflectedPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackTransmittedPowerResidual !== null && residuals.selfStackTransmittedPowerResidual > tolerance) warnings.push(`Li source-driven self-stack transmitted power residual ${residuals.selfStackTransmittedPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackEnergyResidual !== null && residuals.selfStackEnergyResidual > tolerance) warnings.push(`Li source-driven self-stack energy residual ${residuals.selfStackEnergyResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic["stackKind"]): string[] {
  if (kind !== "patterned-or-truncated-stack") return [];
  return ["Patterned Li source-driven 2D order fields remain diagnostic-only until external 2D benchmarks validate Li source-to-order mappings."];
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
  totals: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic["totals"]
): VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic["totals"] {
  return {
    reflectedPower: round(totals.reflectedPower),
    transmittedPower: round(totals.transmittedPower),
    rawAbsorbance: round(totals.rawAbsorbance),
    energyBalanceResidual: round(totals.energyBalanceResidual)
  };
}

function roundResiduals(
  residuals: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic["residuals"]
): VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic["residuals"] {
  return {
    liSourceProjectionResidual: round(residuals.liSourceProjectionResidual),
    liPowerPortAmplitudeResidual: round(residuals.liPowerPortAmplitudeResidual),
    referenceDirectPowerPortAmplitudeResidual: round(residuals.referenceDirectPowerPortAmplitudeResidual),
    maxOrderTransversalityResidual: round(residuals.maxOrderTransversalityResidual),
    referenceOrderPowerResidual: round(residuals.referenceOrderPowerResidual),
    referenceOrderFieldResidual: round(residuals.referenceOrderFieldResidual),
    referencePlanarJonesPowerResidual: residuals.referencePlanarJonesPowerResidual === null ? null : round(residuals.referencePlanarJonesPowerResidual),
    referencePlanarJonesFieldResidual: residuals.referencePlanarJonesFieldResidual === null ? null : round(residuals.referencePlanarJonesFieldResidual),
    selfStackReflectedPowerResidual: residuals.selfStackReflectedPowerResidual === null ? null : round(residuals.selfStackReflectedPowerResidual),
    selfStackTransmittedPowerResidual: residuals.selfStackTransmittedPowerResidual === null ? null : round(residuals.selfStackTransmittedPowerResidual),
    selfStackEnergyResidual: residuals.selfStackEnergyResidual === null ? null : round(residuals.selfStackEnergyResidual),
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
