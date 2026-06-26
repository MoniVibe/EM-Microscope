import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createSolverComparisonArtifact,
  type SolverComparisonArtifact
} from "../../validation/solverContracts";
import { cabs, csub, type Complex } from "../complex";
import { zeroComplexVec3, type PhysicsComplexVec3 } from "../../physics/fields";
import type { JonesVector2 } from "./vectorRcwa2dJonesPlanar";
import {
  formatRcwaExternalReferenceSourceProvenance,
  type RcwaExternalReferenceSource
} from "./rigorousRcwaExternalReference";
import { validateRcwaExternalReferenceOrderPowerTotals } from "./rcwaExternalReferenceOrders";
import {
  createRectangularHarmonicLattice2D
} from "./harmonics2d";
import {
  diagnoseVectorRcwa2dBiorthogonalSourceDrivenOrderFields,
  type VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic,
  type VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec
} from "./vectorRcwa2dBiorthogonalSourceDrivenOrderFields";
import {
  diagnoseVectorRcwa2dLiBiorthogonalSourceDrivenOrderFields,
  type VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic,
  type VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec
} from "./vectorRcwa2dLiBiorthogonalSourceDrivenOrderFields";
import {
  diagnoseVectorRcwa2dSourceDrivenOrderFields,
  type VectorRcwa2dSourceDrivenOrderFieldsDiagnostic,
  type VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec
} from "./vectorRcwa2dSourceDrivenOrderFields";

export type VectorRcwa2dExternalReferenceOrder = {
  m: number;
  n: number;
  reflectedPower?: number;
  transmittedPower?: number;
  reflectedElectricField?: PhysicsComplexVec3;
  reflectedMagneticField?: PhysicsComplexVec3;
  transmittedElectricField?: PhysicsComplexVec3;
  transmittedMagneticField?: PhysicsComplexVec3;
};

export type VectorRcwa2dExternalReferenceMedium = {
  id: string;
  thicknessM: number;
  superstrateMaterialId: string;
  inclusionMaterialId: string;
  backgroundMaterialId: string;
  fillFactorX: number;
  fillFactorY: number;
};

export type VectorRcwa2dExternalOrderReference = {
  schema: "emmicro.maxwell.rcwa.externalVector2dOrderReference.v1";
  id: string;
  label: string;
  source: RcwaExternalReferenceSource;
  wavelengthM: number;
  periodXM: number;
  periodYM: number;
  thetaRad: number;
  phiRad: number;
  harmonicCountX: number;
  harmonicCountY: number;
  incidentJones: JonesVector2;
  leftExterior: VectorRcwa2dExternalReferenceMedium;
  layers: VectorRcwa2dExternalReferenceMedium[];
  rightExterior: VectorRcwa2dExternalReferenceMedium;
  observables: {
    reflectance: number;
    transmittance: number;
    absorbance?: number;
  };
  orders?: VectorRcwa2dExternalReferenceOrder[];
  tolerance?: number;
  referenceHash: string;
};

export type VectorRcwa2dExternalReferenceCandidateKind =
  | "direct-source-driven"
  | "biorthogonal-source-driven"
  | "li-biorthogonal-source-driven";

export type VectorRcwa2dExternalReferenceComparisonInput =
  | {
    id: string;
    label: string;
    candidateKind?: "direct-source-driven";
    spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec;
    reference: VectorRcwa2dExternalOrderReference | string;
    tolerance?: number;
  }
  | {
  id: string;
  label: string;
  candidateKind: "biorthogonal-source-driven";
  spec: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec;
  reference: VectorRcwa2dExternalOrderReference | string;
  tolerance?: number;
}
  | {
  id: string;
  label: string;
  candidateKind: "li-biorthogonal-source-driven";
  spec: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec;
  reference: VectorRcwa2dExternalOrderReference | string;
  tolerance?: number;
};

type VectorRcwa2dExternalReferenceCandidateSpec =
  | VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec
  | VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec
  | VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec;

type VectorRcwa2dExternalReferenceCandidateDiagnostic =
  | VectorRcwa2dSourceDrivenOrderFieldsDiagnostic
  | VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic
  | VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic;

export function parseVectorRcwa2dExternalOrderReference(value: VectorRcwa2dExternalOrderReference | string): VectorRcwa2dExternalOrderReference {
  const record = typeof value === "string" ? parseJsonObject(value, "external 2D vector RCWA reference") : value;
  if (record.schema !== "emmicro.maxwell.rcwa.externalVector2dOrderReference.v1") {
    throw new Error("external 2D vector RCWA reference schema must be emmicro.maxwell.rcwa.externalVector2dOrderReference.v1");
  }
  const source = parseSource(record.source);
  const observables = parseObservables(record.observables);
  const orders = record.orders === undefined ? undefined : parseOrders(record.orders);
  const leftExterior = parseMedium(record.leftExterior, "reference.leftExterior");
  const layers = parseMedia(record.layers, "reference.layers");
  const rightExterior = parseMedium(record.rightExterior, "reference.rightExterior");
  const draft = {
    schema: "emmicro.maxwell.rcwa.externalVector2dOrderReference.v1" as const,
    id: requiredString(record.id, "reference.id"),
    label: requiredString(record.label, "reference.label"),
    source,
    wavelengthM: positiveNumber(record.wavelengthM, "reference.wavelengthM"),
    periodXM: positiveNumber(record.periodXM, "reference.periodXM"),
    periodYM: positiveNumber(record.periodYM, "reference.periodYM"),
    thetaRad: finiteNumber(record.thetaRad, "reference.thetaRad"),
    phiRad: finiteNumber(record.phiRad, "reference.phiRad"),
    harmonicCountX: positiveInteger(record.harmonicCountX, "reference.harmonicCountX"),
    harmonicCountY: positiveInteger(record.harmonicCountY, "reference.harmonicCountY"),
    incidentJones: parseJones(record.incidentJones),
    leftExterior,
    layers,
    rightExterior,
    observables,
    orders,
    tolerance: record.tolerance === undefined ? undefined : positiveNumber(record.tolerance, "reference.tolerance")
  };
  validateOrdersWithinHarmonicLattice(draft.orders ?? [], draft.harmonicCountX, draft.harmonicCountY);
  validateRcwaExternalReferenceOrderPowerTotals(draft.orders, draft.observables, draft.tolerance ?? 1e-4, "external 2D vector RCWA reference");
  return {
    ...draft,
    referenceHash: typeof record.referenceHash === "string" && record.referenceHash.length > 0
      ? record.referenceHash
      : fnv1a64(stableStringify(draft))
  };
}

export function createVectorRcwa2dExternalOrderReferenceComparison(input: VectorRcwa2dExternalReferenceComparisonInput): SolverComparisonArtifact {
  const reference = parseVectorRcwa2dExternalOrderReference(input.reference);
  validateReferenceMatchesSpec(reference, input.spec);
  const diagnostic = diagnoseCandidate(input);
  const tolerance = comparisonTolerance(input, reference);
  const candidateAbsorbance = Math.max(0, diagnostic.totals.rawAbsorbance);
  const metrics = [
    metric("reflectance", diagnostic.totals.reflectedPower, reference.observables.reflectance, tolerance),
    metric("transmittance", diagnostic.totals.transmittedPower, reference.observables.transmittance, tolerance)
  ];
  if (reference.observables.absorbance !== undefined) {
    metrics.push(metric("absorbance", candidateAbsorbance, reference.observables.absorbance, tolerance));
  }
  for (const order of reference.orders ?? []) {
    const reflected = diagnostic.reflectedOrders.find((candidate) => candidate.m === order.m && candidate.n === order.n);
    const transmitted = diagnostic.transmittedOrders.find((candidate) => candidate.m === order.m && candidate.n === order.n);
    if (order.reflectedPower !== undefined) metrics.push(metric(`reflected-order-m${order.m}-n${order.n}`, reflected?.powerFraction ?? 0, order.reflectedPower, tolerance));
    if (order.transmittedPower !== undefined) metrics.push(metric(`transmitted-order-m${order.m}-n${order.n}`, transmitted?.powerFraction ?? 0, order.transmittedPower, tolerance));
    if (order.reflectedElectricField !== undefined) metrics.push(...fieldMetrics(`reflected-order-m${order.m}-n${order.n}-electric-field`, reflected?.electricField, order.reflectedElectricField, tolerance));
    if (order.reflectedMagneticField !== undefined) metrics.push(...fieldMetrics(`reflected-order-m${order.m}-n${order.n}-magnetic-field`, reflected?.magneticField, order.reflectedMagneticField, tolerance));
    if (order.transmittedElectricField !== undefined) metrics.push(...fieldMetrics(`transmitted-order-m${order.m}-n${order.n}-electric-field`, transmitted?.electricField, order.transmittedElectricField, tolerance));
    if (order.transmittedMagneticField !== undefined) metrics.push(...fieldMetrics(`transmitted-order-m${order.m}-n${order.n}-magnetic-field`, transmitted?.magneticField, order.transmittedMagneticField, tolerance));
  }
  metrics.push(...stackModeSortingMetrics(diagnostic, tolerance));
  metrics.push(...sourceChainResidualMetrics(diagnostic, tolerance));
  if (diagnostic.residuals.patternedProductionBlocker > 0) {
    metrics.push(metric("vector-2d-order-reference-patterned-production-blocker", diagnostic.residuals.patternedProductionBlocker, 0, 0));
  }
  return createSolverComparisonArtifact({
    id: input.id,
    label: input.label,
    candidateSolver: "rigorous-rcwa",
    referenceSolver: "published-reference",
    metrics,
    diagnostics: [diagnosticsFor(diagnostic)],
    warnings: [
      `External 2D vector RCWA reference source: ${formatRcwaExternalReferenceSourceProvenance(reference.source, reference.referenceHash)}.`,
      `External 2D vector RCWA candidate path: ${input.candidateKind ?? "direct-source-driven"}.`,
      `External 2D vector RCWA candidate stack kind: ${diagnostic.stackKind}.`,
      ...reference.source.notes ?? [],
      ...diagnostic.warnings
    ]
  });
}

function diagnoseCandidate(input: VectorRcwa2dExternalReferenceComparisonInput): VectorRcwa2dExternalReferenceCandidateDiagnostic {
  if (input.candidateKind === "li-biorthogonal-source-driven") return diagnoseVectorRcwa2dLiBiorthogonalSourceDrivenOrderFields(input.spec);
  if (input.candidateKind === "biorthogonal-source-driven") return diagnoseVectorRcwa2dBiorthogonalSourceDrivenOrderFields(input.spec);
  return diagnoseVectorRcwa2dSourceDrivenOrderFields(input.spec);
}

function comparisonTolerance(input: VectorRcwa2dExternalReferenceComparisonInput, reference: VectorRcwa2dExternalOrderReference): number {
  if (input.candidateKind === "li-biorthogonal-source-driven") {
    return input.tolerance
      ?? reference.tolerance
      ?? input.spec.liSourceDrivenOrderFieldTolerance
      ?? input.spec.liBiorthogonalStackTolerance
      ?? input.spec.leftExterior.admittanceTolerance
      ?? input.spec.leftExterior.liOperatorTolerance
      ?? input.spec.leftExterior.liFactorizationTolerance
      ?? input.spec.leftExterior.tolerance
      ?? 1e-4;
  }
  if (input.candidateKind === "biorthogonal-source-driven") {
    return input.tolerance
      ?? reference.tolerance
      ?? input.spec.biorthogonalSourceDrivenOrderFieldTolerance
      ?? input.spec.biorthogonalStackTolerance
      ?? input.spec.leftExterior.tolerance
      ?? 1e-4;
  }
  return input.tolerance ?? reference.tolerance ?? input.spec.sourceDrivenOrderFieldTolerance ?? input.spec.tolerance ?? 1e-4;
}

function validateReferenceMatchesSpec(reference: VectorRcwa2dExternalOrderReference, spec: VectorRcwa2dExternalReferenceCandidateSpec): void {
  assertClose(reference.wavelengthM, spec.leftExterior.wavelengthM, "wavelengthM", 1e-12);
  assertClose(reference.periodXM, spec.leftExterior.periodXM, "periodXM", 1e-12);
  assertClose(reference.periodYM, spec.leftExterior.periodYM, "periodYM", 1e-12);
  assertClose(reference.thetaRad, spec.leftExterior.thetaRad, "thetaRad", 1e-12);
  assertClose(reference.phiRad, spec.leftExterior.phiRad, "phiRad", 1e-12);
  if (reference.harmonicCountX !== spec.leftExterior.harmonicCountX) throw new Error("external 2D vector RCWA reference harmonicCountX does not match candidate spec");
  if (reference.harmonicCountY !== (spec.leftExterior.harmonicCountY ?? spec.leftExterior.harmonicCountX)) throw new Error("external 2D vector RCWA reference harmonicCountY does not match candidate spec");
  assertComplexClose(reference.incidentJones.s, spec.incidentJones.s, "incidentJones.s", 1e-12);
  assertComplexClose(reference.incidentJones.p, spec.incidentJones.p, "incidentJones.p", 1e-12);
  validateMedium(reference.leftExterior, spec.leftExterior, "leftExterior");
  if (reference.layers.length !== spec.layers.length) throw new Error("external 2D vector RCWA reference layer count does not match candidate spec");
  for (let index = 0; index < reference.layers.length; index += 1) validateMedium(reference.layers[index]!, spec.layers[index]!, `layers[${index}]`);
  validateMedium(reference.rightExterior, spec.rightExterior, "rightExterior");
}

function metric(observableId: string, candidateValue: number, referenceValue: number, tolerance: number) {
  return {
    observableId,
    candidateValue,
    referenceValue,
    residual: Math.abs(candidateValue - referenceValue),
    tolerance
  };
}

function stackModeSortingMetrics(diagnostic: VectorRcwa2dExternalReferenceCandidateDiagnostic, tolerance: number) {
  if (!("stackModeSortingPermutationResidual" in diagnostic.residuals)) return [];
  return [
    ...(diagnostic.residuals.stackModeSortingPermutationResidual === null ? [] : [metric("vector-2d-order-reference-stack-mode-sorting-permutation-residual", diagnostic.residuals.stackModeSortingPermutationResidual, 0, tolerance)]),
    ...(diagnostic.residuals.stackModeSortingEigenResidual === null ? [] : [metric("vector-2d-order-reference-stack-mode-sorting-eigen-residual", diagnostic.residuals.stackModeSortingEigenResidual, 0, tolerance)]),
    ...(diagnostic.residuals.stackModeSortingHomogeneousTwoModesResidual === null ? [] : [metric("vector-2d-order-reference-stack-mode-sorting-homogeneous-two-modes-residual", diagnostic.residuals.stackModeSortingHomogeneousTwoModesResidual, 0, tolerance)]),
    ...(diagnostic.residuals.stackModeSortingHomogeneousSpectrumMatchingResidual === null ? [] : [metric("vector-2d-order-reference-stack-mode-sorting-homogeneous-spectrum-matching-residual", diagnostic.residuals.stackModeSortingHomogeneousSpectrumMatchingResidual, 0, tolerance)])
  ];
}

function sourceChainResidualMetrics(diagnostic: VectorRcwa2dExternalReferenceCandidateDiagnostic, tolerance: number) {
  if ("powerPortAmplitudeResidual" in diagnostic.residuals) {
    return [
      metric("vector-2d-order-reference-direct-source-projection-residual", diagnostic.residuals.sourceProjectionResidual, 0, tolerance),
      metric("vector-2d-order-reference-direct-power-port-amplitude-residual", diagnostic.residuals.powerPortAmplitudeResidual, 0, tolerance),
      metric("vector-2d-order-reference-direct-transversality-residual", diagnostic.residuals.maxOrderTransversalityResidual, 0, tolerance),
      ...(diagnostic.residuals.planarJonesPowerResidual === null ? [] : [metric("vector-2d-order-reference-direct-planar-jones-power-residual", diagnostic.residuals.planarJonesPowerResidual, 0, tolerance)]),
      ...(diagnostic.residuals.planarJonesFieldResidual === null ? [] : [metric("vector-2d-order-reference-direct-planar-jones-field-residual", diagnostic.residuals.planarJonesFieldResidual, 0, tolerance)])
    ];
  }
  if ("directOrderPowerResidual" in diagnostic.residuals) {
    return [
      metric("vector-2d-order-reference-biorthogonal-source-projection-residual", diagnostic.residuals.sourceProjectionResidual, 0, tolerance),
      metric("vector-2d-order-reference-biorthogonal-transversality-residual", diagnostic.residuals.maxOrderTransversalityResidual, 0, tolerance),
      metric("vector-2d-order-reference-biorthogonal-direct-power-port-amplitude-residual", diagnostic.residuals.directPowerPortAmplitudeResidual, 0, tolerance),
      metric("vector-2d-order-reference-biorthogonal-direct-order-power-residual", diagnostic.residuals.directOrderPowerResidual, 0, tolerance),
      metric("vector-2d-order-reference-biorthogonal-direct-order-field-residual", diagnostic.residuals.directOrderFieldResidual, 0, tolerance),
      ...(diagnostic.residuals.directPlanarJonesPowerResidual === null ? [] : [metric("vector-2d-order-reference-biorthogonal-direct-planar-jones-power-residual", diagnostic.residuals.directPlanarJonesPowerResidual, 0, tolerance)]),
      ...(diagnostic.residuals.directPlanarJonesFieldResidual === null ? [] : [metric("vector-2d-order-reference-biorthogonal-direct-planar-jones-field-residual", diagnostic.residuals.directPlanarJonesFieldResidual, 0, tolerance)])
    ];
  }
  if ("liSourceProjectionResidual" in diagnostic.residuals) {
    return [
      metric("vector-2d-order-reference-li-source-projection-residual", diagnostic.residuals.liSourceProjectionResidual, 0, tolerance),
      metric("vector-2d-order-reference-li-power-port-amplitude-residual", diagnostic.residuals.liPowerPortAmplitudeResidual, 0, tolerance),
      metric("vector-2d-order-reference-li-reference-direct-power-port-amplitude-residual", diagnostic.residuals.referenceDirectPowerPortAmplitudeResidual, 0, tolerance),
      metric("vector-2d-order-reference-li-transversality-residual", diagnostic.residuals.maxOrderTransversalityResidual, 0, tolerance),
      metric("vector-2d-order-reference-li-reference-order-power-residual", diagnostic.residuals.referenceOrderPowerResidual, 0, tolerance),
      metric("vector-2d-order-reference-li-reference-order-field-residual", diagnostic.residuals.referenceOrderFieldResidual, 0, tolerance),
      ...(diagnostic.residuals.referencePlanarJonesPowerResidual === null ? [] : [metric("vector-2d-order-reference-li-reference-planar-jones-power-residual", diagnostic.residuals.referencePlanarJonesPowerResidual, 0, tolerance)]),
      ...(diagnostic.residuals.referencePlanarJonesFieldResidual === null ? [] : [metric("vector-2d-order-reference-li-reference-planar-jones-field-residual", diagnostic.residuals.referencePlanarJonesFieldResidual, 0, tolerance)])
    ];
  }
  return [];
}

function fieldMetric(observableId: string, candidateValue: PhysicsComplexVec3 | undefined, referenceValue: PhysicsComplexVec3, tolerance: number) {
  const candidate = candidateValue ?? zeroComplexVec3;
  return {
    observableId,
    candidateValue: complexVec3Magnitude(candidate),
    referenceValue: complexVec3Magnitude(referenceValue),
    residual: complexVec3Residual(candidate, referenceValue),
    tolerance
  };
}

function fieldMetrics(observableId: string, candidateValue: PhysicsComplexVec3 | undefined, referenceValue: PhysicsComplexVec3, tolerance: number) {
  const candidate = candidateValue ?? zeroComplexVec3;
  const metrics = [fieldMetric(observableId, candidate, referenceValue, tolerance)];
  for (const [component, index] of [["x", 0], ["y", 1], ["z", 2]] as const) {
    metrics.push(metric(`${observableId}-${component}-re`, candidate[index].re, referenceValue[index].re, tolerance));
    metrics.push(metric(`${observableId}-${component}-im`, candidate[index].im, referenceValue[index].im, tolerance));
  }
  return metrics;
}

function complexVec3Magnitude(value: PhysicsComplexVec3): number {
  return Math.max(cabs(value[0]), cabs(value[1]), cabs(value[2]));
}

function complexVec3Residual(left: PhysicsComplexVec3, right: PhysicsComplexVec3): number {
  return Math.max(
    cabs(csub(left[0], right[0])),
    cabs(csub(left[1], right[1])),
    cabs(csub(left[2], right[2]))
  );
}

function diagnosticsFor(diagnostic: VectorRcwa2dExternalReferenceCandidateDiagnostic) {
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    energyResidual: diagnostic.totals.energyBalanceResidual,
    harmonicTruncation: [diagnostic.lattice.truncationOrderX, diagnostic.lattice.truncationOrderY],
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function parseSource(value: unknown): RcwaExternalReferenceSource {
  const record = objectRecord(value, "reference.source");
  const kind = requiredString(record.kind, "source.kind");
  if (kind !== "s4" && kind !== "published-reference") throw new Error("source.kind must be s4 or published-reference");
  const notes = record.notes === undefined ? undefined : arrayOfStrings(record.notes, "source.notes");
  return {
    kind,
    label: requiredString(record.label, "source.label"),
    citation: record.citation === undefined ? undefined : requiredString(record.citation, "source.citation"),
    runId: record.runId === undefined ? undefined : requiredString(record.runId, "source.runId"),
    notes
  };
}

function parseObservables(value: unknown): VectorRcwa2dExternalOrderReference["observables"] {
  const record = objectRecord(value, "reference.observables");
  return {
    reflectance: fraction(record.reflectance, "observables.reflectance"),
    transmittance: fraction(record.transmittance, "observables.transmittance"),
    absorbance: record.absorbance === undefined ? undefined : fraction(record.absorbance, "observables.absorbance")
  };
}

function parseOrders(value: unknown): VectorRcwa2dExternalReferenceOrder[] {
  if (!Array.isArray(value)) throw new Error("reference.orders must be an array");
  return value.map((item, index) => {
    const record = objectRecord(item, `reference.orders[${index}]`);
    return {
      m: integer(record.m, `orders[${index}].m`),
      n: integer(record.n, `orders[${index}].n`),
      reflectedPower: record.reflectedPower === undefined ? undefined : fraction(record.reflectedPower, `orders[${index}].reflectedPower`),
      transmittedPower: record.transmittedPower === undefined ? undefined : fraction(record.transmittedPower, `orders[${index}].transmittedPower`),
      reflectedElectricField: record.reflectedElectricField === undefined ? undefined : parseComplexVec3(record.reflectedElectricField, `orders[${index}].reflectedElectricField`),
      reflectedMagneticField: record.reflectedMagneticField === undefined ? undefined : parseComplexVec3(record.reflectedMagneticField, `orders[${index}].reflectedMagneticField`),
      transmittedElectricField: record.transmittedElectricField === undefined ? undefined : parseComplexVec3(record.transmittedElectricField, `orders[${index}].transmittedElectricField`),
      transmittedMagneticField: record.transmittedMagneticField === undefined ? undefined : parseComplexVec3(record.transmittedMagneticField, `orders[${index}].transmittedMagneticField`)
    };
  });
}

function parseMedia(value: unknown, label: string): VectorRcwa2dExternalReferenceMedium[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  return value.map((item, index) => parseMedium(item, `${label}[${index}]`));
}

function parseMedium(value: unknown, label: string): VectorRcwa2dExternalReferenceMedium {
  const record = objectRecord(value, label);
  return {
    id: requiredString(record.id, `${label}.id`),
    thicknessM: nonnegativeNumber(record.thicknessM, `${label}.thicknessM`),
    superstrateMaterialId: requiredString(record.superstrateMaterialId, `${label}.superstrateMaterialId`),
    inclusionMaterialId: requiredString(record.inclusionMaterialId, `${label}.inclusionMaterialId`),
    backgroundMaterialId: requiredString(record.backgroundMaterialId, `${label}.backgroundMaterialId`),
    fillFactorX: fraction(record.fillFactorX, `${label}.fillFactorX`),
    fillFactorY: fraction(record.fillFactorY, `${label}.fillFactorY`)
  };
}

function validateOrdersWithinHarmonicLattice(
  orders: readonly VectorRcwa2dExternalReferenceOrder[],
  harmonicCountX: number,
  harmonicCountY: number
): void {
  const lattice = createRectangularHarmonicLattice2D({ countX: harmonicCountX, countY: harmonicCountY });
  const allowed = new Set(lattice.harmonics.map((harmonic) => `${harmonic.mx},${harmonic.my}`));
  const seen = new Set<string>();
  for (const order of orders) {
    const key = `${order.m},${order.n}`;
    if (!allowed.has(key)) {
      throw new Error(`external 2D vector RCWA reference order (${order.m}, ${order.n}) is outside the declared harmonic lattice`);
    }
    if (seen.has(key)) {
      throw new Error(`external 2D vector RCWA reference order (${order.m}, ${order.n}) is duplicated`);
    }
    seen.add(key);
  }
}

function validateMedium(
  reference: VectorRcwa2dExternalReferenceMedium,
  candidate: VectorRcwa2dExternalReferenceCandidateSpec["leftExterior"],
  label: string
): void {
  if (reference.id !== candidate.id) throw new Error(`external 2D vector RCWA reference ${label}.id does not match candidate spec`);
  assertClose(reference.thicknessM, candidate.thicknessM, `${label}.thicknessM`, 1e-15);
  if (reference.superstrateMaterialId !== candidate.superstrate.id) throw new Error(`external 2D vector RCWA reference ${label}.superstrateMaterialId does not match candidate spec`);
  if (reference.inclusionMaterialId !== candidate.inclusionMaterial.id) throw new Error(`external 2D vector RCWA reference ${label}.inclusionMaterialId does not match candidate spec`);
  if (reference.backgroundMaterialId !== candidate.backgroundMaterial.id) throw new Error(`external 2D vector RCWA reference ${label}.backgroundMaterialId does not match candidate spec`);
  assertClose(reference.fillFactorX, candidate.fillFactorX, `${label}.fillFactorX`, 1e-12);
  assertClose(reference.fillFactorY, candidate.fillFactorY, `${label}.fillFactorY`, 1e-12);
}

function parseJones(value: unknown): JonesVector2 {
  const record = objectRecord(value, "reference.incidentJones");
  return {
    s: parseComplex(record.s, "incidentJones.s"),
    p: parseComplex(record.p, "incidentJones.p")
  };
}

function parseComplex(value: unknown, label: string): Complex {
  const record = objectRecord(value, label);
  return {
    re: finiteNumber(record.re, `${label}.re`),
    im: finiteNumber(record.im, `${label}.im`)
  };
}

function parseComplexVec3(value: unknown, label: string): PhysicsComplexVec3 {
  if (!Array.isArray(value) || value.length !== 3) throw new Error(`${label} must be a length-3 complex vector`);
  return [
    parseComplex(value[0], `${label}[0]`),
    parseComplex(value[1], `${label}[1]`),
    parseComplex(value[2], `${label}[2]`)
  ];
}

function parseJsonObject(value: string, label: string): Record<string, unknown> {
  try {
    return objectRecord(JSON.parse(value) as unknown, label);
  } catch (error) {
    throw new Error(`${label} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function objectRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`${label} must be an object`);
  return value as Record<string, unknown>;
}

function requiredString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) throw new Error(`${label} must be a non-empty string`);
  return value;
}

function arrayOfStrings(value: unknown, label: string): string[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  return value.map((item, index) => requiredString(item, `${label}[${index}]`));
}

function finiteNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new Error(`${label} must be a finite number`);
  return value;
}

function positiveNumber(value: unknown, label: string): number {
  const parsed = finiteNumber(value, label);
  if (parsed <= 0) throw new Error(`${label} must be positive`);
  return parsed;
}

function nonnegativeNumber(value: unknown, label: string): number {
  const parsed = finiteNumber(value, label);
  if (parsed < 0) throw new Error(`${label} must be nonnegative`);
  return parsed;
}

function positiveInteger(value: unknown, label: string): number {
  const parsed = integer(value, label);
  if (parsed <= 0) throw new Error(`${label} must be positive`);
  return parsed;
}

function integer(value: unknown, label: string): number {
  const parsed = finiteNumber(value, label);
  if (!Number.isInteger(parsed)) throw new Error(`${label} must be an integer`);
  return parsed;
}

function fraction(value: unknown, label: string): number {
  const parsed = finiteNumber(value, label);
  if (parsed < 0 || parsed > 1) throw new Error(`${label} must be between 0 and 1`);
  return parsed;
}

function assertClose(referenceValue: number, candidateValue: number, label: string, tolerance: number): void {
  if (Math.abs(referenceValue - candidateValue) > tolerance) throw new Error(`external 2D vector RCWA reference ${label} does not match candidate spec`);
}

function assertComplexClose(referenceValue: Complex, candidateValue: Complex, label: string, tolerance: number): void {
  assertClose(referenceValue.re, candidateValue.re, `${label}.re`, tolerance);
  assertClose(referenceValue.im, candidateValue.im, `${label}.im`, tolerance);
}
