import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createSolverComparisonArtifact,
  type SolverComparisonArtifact
} from "../../validation/solverContracts";
import type { MaxwellPolarization } from "../planarTmm";
import {
  formatRcwaExternalReferenceSourceProvenance,
  type RcwaExternalReferenceOrder,
  type RcwaExternalReferenceSource
} from "./rigorousRcwaExternalReference";
import {
  validateRcwaExternalReferenceOrderPowerTotals,
  parseRcwaExternalReferenceOrders,
  validateRcwaExternalReferenceOrdersWithinHarmonics
} from "./rcwaExternalReferenceOrders";
import {
  runRigorousRcwa1dStack,
  type RigorousRcwa1dStackComputedResult,
  type RigorousRcwa1dStackLayer,
  type RigorousRcwa1dStackSpec
} from "./rigorousRcwa1dStack";

export type RcwaExternalStackLayerReference =
  | {
    kind: "patterned-layer";
    id: string;
    dutyCycle: number;
    thicknessM: number;
    gratingMaterialId: string;
    backgroundMaterialId: string;
  }
  | {
    kind: "homogeneous-spacer";
    id: string;
    thicknessM: number;
    materialId: string;
  };

export type RcwaExternalStackReference = {
  schema: "emmicro.maxwell.rcwa.externalStackReference.v1";
  id: string;
  label: string;
  source: RcwaExternalReferenceSource;
  wavelengthM: number;
  periodM: number;
  angleRad: number;
  polarization: MaxwellPolarization;
  harmonicCount: number;
  superstrateMaterialId: string;
  substrateMaterialId: string;
  layers: RcwaExternalStackLayerReference[];
  observables: {
    reflectance: number;
    transmittance: number;
    absorbance?: number;
  };
  orders?: RcwaExternalReferenceOrder[];
  tolerance?: number;
  referenceHash: string;
};

export type RigorousRcwa1dStackExternalReferenceComparisonInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dStackSpec;
  reference: RcwaExternalStackReference | string;
  tolerance?: number;
};

export function parseRcwaExternalStackReference(value: RcwaExternalStackReference | string): RcwaExternalStackReference {
  const record = typeof value === "string" ? parseJsonObject(value, "external RCWA stack reference") : value;
  if (record.schema !== "emmicro.maxwell.rcwa.externalStackReference.v1") {
    throw new Error("external RCWA stack reference schema must be emmicro.maxwell.rcwa.externalStackReference.v1");
  }
  const source = parseSource(record.source);
  const layers = parseLayers(record.layers);
  const observables = parseObservables(record.observables);
  const orders = record.orders === undefined ? undefined : parseRcwaExternalReferenceOrders(record.orders);
  const draft = {
    schema: "emmicro.maxwell.rcwa.externalStackReference.v1" as const,
    id: requiredString(record.id, "reference.id"),
    label: requiredString(record.label, "reference.label"),
    source,
    wavelengthM: positiveNumber(record.wavelengthM, "reference.wavelengthM"),
    periodM: positiveNumber(record.periodM, "reference.periodM"),
    angleRad: finiteNumber(record.angleRad, "reference.angleRad"),
    polarization: parsePolarization(record.polarization),
    harmonicCount: positiveInteger(record.harmonicCount, "reference.harmonicCount"),
    superstrateMaterialId: requiredString(record.superstrateMaterialId, "reference.superstrateMaterialId"),
    substrateMaterialId: requiredString(record.substrateMaterialId, "reference.substrateMaterialId"),
    layers,
    observables,
    orders,
    tolerance: record.tolerance === undefined ? undefined : positiveNumber(record.tolerance, "reference.tolerance")
  };
  return {
    ...draft,
    referenceHash: typeof record.referenceHash === "string" && record.referenceHash.length > 0
      ? record.referenceHash
      : fnv1a64(stableStringify(draft))
  };
}

export function createRigorousRcwa1dStackExternalReferenceComparison(
  input: RigorousRcwa1dStackExternalReferenceComparisonInput
): SolverComparisonArtifact {
  const reference = parseRcwaExternalStackReference(input.reference);
  validateReferenceMatchesSpec(reference, input.spec);
  const stack = requireComputedStack(runRigorousRcwa1dStack(input.spec));
  const tolerance = input.tolerance ?? reference.tolerance ?? input.spec.tolerance ?? 1e-4;
  const metrics = [
    metric("reflectance", stack.totalReflectance, reference.observables.reflectance, tolerance),
    metric("transmittance", stack.totalTransmittance, reference.observables.transmittance, tolerance)
  ];
  if (reference.observables.absorbance !== undefined) metrics.push(metric("absorbance", stack.totalAbsorbance, reference.observables.absorbance, tolerance));
  for (const order of reference.orders ?? []) {
    const candidate = stack.orders.find((item) => item.order === order.order);
    if (order.reflectedPower !== undefined) metrics.push(metric(`reflected-order-${order.order}`, candidate?.reflectedPower ?? 0, order.reflectedPower, tolerance));
    if (order.transmittedPower !== undefined) metrics.push(metric(`transmitted-order-${order.order}`, candidate?.transmittedPower ?? 0, order.transmittedPower, tolerance));
  }
  return createSolverComparisonArtifact({
    id: input.id,
    label: input.label,
    candidateSolver: "rigorous-rcwa",
    referenceSolver: "published-reference",
    metrics,
    diagnostics: [diagnosticsFor(stack)],
    warnings: [
      `External RCWA stack reference source: ${formatRcwaExternalReferenceSourceProvenance(reference.source, reference.referenceHash)}.`,
      ...reference.source.notes ?? [],
      ...stack.warnings.map((warning) => `${warning.code}: ${warning.message}`)
    ]
  });
}

function validateReferenceMatchesSpec(reference: RcwaExternalStackReference, spec: RigorousRcwa1dStackSpec): void {
  if (reference.polarization !== spec.polarization) throw new Error("external RCWA stack reference polarization does not match candidate spec");
  assertClose(reference.wavelengthM, spec.wavelengthM, "wavelengthM", 1e-12);
  assertClose(reference.periodM, spec.periodM, "periodM", 1e-12);
  assertClose(reference.angleRad, spec.angleRad, "angleRad", 1e-12);
  if (reference.harmonicCount !== spec.harmonicCount) throw new Error("external RCWA stack reference harmonicCount does not match candidate spec");
  validateRcwaExternalReferenceOrdersWithinHarmonics(reference.orders, spec.harmonicCount, "external RCWA stack reference orders");
  validateRcwaExternalReferenceOrderPowerTotals(reference.orders, reference.observables, reference.tolerance ?? spec.tolerance ?? 1e-4, "external RCWA stack reference");
  if (reference.superstrateMaterialId !== spec.superstrate.id) throw new Error("external RCWA stack reference superstrateMaterialId does not match candidate spec");
  if (reference.substrateMaterialId !== spec.substrate.id) throw new Error("external RCWA stack reference substrateMaterialId does not match candidate spec");
  if (reference.layers.length !== spec.layers.length) throw new Error("external RCWA stack reference layer count does not match candidate spec");
  for (let index = 0; index < reference.layers.length; index += 1) validateLayer(reference.layers[index]!, spec.layers[index]!, index);
}

function validateLayer(reference: RcwaExternalStackLayerReference, candidate: RigorousRcwa1dStackLayer, index: number): void {
  if (reference.kind !== candidate.kind) throw new Error(`external RCWA stack reference layer ${index} kind does not match candidate spec`);
  if (reference.id !== candidate.id) throw new Error(`external RCWA stack reference layer ${index} id does not match candidate spec`);
  assertClose(reference.thicknessM, candidate.thicknessM, `layers[${index}].thicknessM`, 1e-12);
  if (reference.kind === "patterned-layer" && candidate.kind === "patterned-layer") {
    assertClose(reference.dutyCycle, candidate.dutyCycle, `layers[${index}].dutyCycle`, 1e-12);
    if (reference.gratingMaterialId !== candidate.gratingMaterial.id) throw new Error(`external RCWA stack reference layer ${index} gratingMaterialId does not match candidate spec`);
    if (reference.backgroundMaterialId !== candidate.backgroundMaterial.id) throw new Error(`external RCWA stack reference layer ${index} backgroundMaterialId does not match candidate spec`);
  }
  if (reference.kind === "homogeneous-spacer" && candidate.kind === "homogeneous-spacer" && reference.materialId !== candidate.material.id) {
    throw new Error(`external RCWA stack reference layer ${index} materialId does not match candidate spec`);
  }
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

function diagnosticsFor(stack: RigorousRcwa1dStackComputedResult) {
  const truncationOrder = Math.floor(stack.harmonicCount / 2);
  const boundaryResidual = boundaryResidualForStack(stack);
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: stack.solverVersion,
    energyResidual: stack.energyBalanceError,
    boundaryResidual,
    harmonicTruncation: [-truncationOrder, truncationOrder],
    warnings: stack.warnings.map((warning) => `${warning.code}: ${warning.message}`),
    approximationLabels: stack.limitations
  });
}

function boundaryResidualForStack(stack: RigorousRcwa1dStackComputedResult): number {
  if (stack.stackBoundaryResidual) return stack.stackBoundaryResidual.maxRelativeResidual;
  return stack.patternedLayerResults.reduce((max, layer) => Math.max(max, layer.boundaryResidual?.maxRelativeResidual ?? 0), 0);
}

function requireComputedStack(result: ReturnType<typeof runRigorousRcwa1dStack>): RigorousRcwa1dStackComputedResult {
  if (result.status === "blocked") throw new Error(`external RCWA stack reference comparison requires a computed stack: ${result.blockers.join("; ")}`);
  return result;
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

function parseLayers(value: unknown): RcwaExternalStackLayerReference[] {
  if (!Array.isArray(value)) throw new Error("reference.layers must be an array");
  return value.map((item, index) => {
    const record = objectRecord(item, `reference.layers[${index}]`);
    const kind = requiredString(record.kind, `layers[${index}].kind`);
    if (kind === "patterned-layer") {
      return {
        kind,
        id: requiredString(record.id, `layers[${index}].id`),
        dutyCycle: fraction(record.dutyCycle, `layers[${index}].dutyCycle`),
        thicknessM: positiveNumber(record.thicknessM, `layers[${index}].thicknessM`),
        gratingMaterialId: requiredString(record.gratingMaterialId, `layers[${index}].gratingMaterialId`),
        backgroundMaterialId: requiredString(record.backgroundMaterialId, `layers[${index}].backgroundMaterialId`)
      };
    }
    if (kind === "homogeneous-spacer") {
      return {
        kind,
        id: requiredString(record.id, `layers[${index}].id`),
        thicknessM: positiveNumber(record.thicknessM, `layers[${index}].thicknessM`),
        materialId: requiredString(record.materialId, `layers[${index}].materialId`)
      };
    }
    throw new Error(`layers[${index}].kind must be patterned-layer or homogeneous-spacer`);
  });
}

function parseObservables(value: unknown): RcwaExternalStackReference["observables"] {
  const record = objectRecord(value, "reference.observables");
  return {
    reflectance: fraction(record.reflectance, "observables.reflectance"),
    transmittance: fraction(record.transmittance, "observables.transmittance"),
    absorbance: record.absorbance === undefined ? undefined : fraction(record.absorbance, "observables.absorbance")
  };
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

function positiveInteger(value: unknown, label: string): number {
  const parsed = integer(value, label);
  if (parsed <= 0) throw new Error(`${label} must be positive`);
  return parsed;
}

function fraction(value: unknown, label: string): number {
  const parsed = finiteNumber(value, label);
  if (parsed < 0 || parsed > 1) throw new Error(`${label} must be between 0 and 1`);
  return parsed;
}

function integer(value: unknown, label: string): number {
  const parsed = finiteNumber(value, label);
  if (!Number.isInteger(parsed)) throw new Error(`${label} must be an integer`);
  return parsed;
}

function parsePolarization(value: unknown): MaxwellPolarization {
  if (value !== "TE" && value !== "TM") throw new Error("reference.polarization must be TE or TM");
  return value;
}

function assertClose(referenceValue: number, candidateValue: number, label: string, tolerance: number): void {
  if (Math.abs(referenceValue - candidateValue) > tolerance) throw new Error(`external RCWA stack reference ${label} does not match candidate spec`);
}
