import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createSolverComparisonArtifact,
  type SolverComparisonArtifact
} from "../../validation/solverContracts";
import {
  validateRcwaExternalReferenceOrderPowerTotals,
  parseRcwaExternalReferenceOrders,
  validateRcwaExternalReferenceOrdersWithinHarmonics
} from "./rcwaExternalReferenceOrders";
import { runRigorousRcwa1d, type RigorousRcwa1dResult, type RigorousRcwa1dSpec } from "./rigorousRcwa1d";

export type RcwaExternalReferenceSource = {
  kind: "s4" | "published-reference";
  label: string;
  citation?: string;
  runId?: string;
  notes?: string[];
};

export function formatRcwaExternalReferenceSourceProvenance(
  source: RcwaExternalReferenceSource,
  referenceHash: string
): string {
  const parts = [`hash ${referenceHash}`];
  if (source.citation !== undefined) parts.push(`citation ${source.citation}`);
  if (source.runId !== undefined) parts.push(`runId ${source.runId}`);
  return `${source.kind} (${source.label}); ${parts.join("; ")}`;
}

export type RcwaExternalReferenceOrder = {
  order: number;
  reflectedPower?: number;
  transmittedPower?: number;
};

export type RcwaExternalBinaryGratingReference = {
  schema: "emmicro.maxwell.rcwa.externalBinaryGratingReference.v1";
  id: string;
  label: string;
  source: RcwaExternalReferenceSource;
  wavelengthM: number;
  periodM: number;
  dutyCycle: number;
  thicknessM: number;
  angleRad: number;
  polarization: RigorousRcwa1dSpec["polarization"];
  observables: {
    reflectance: number;
    transmittance: number;
    absorbance?: number;
  };
  orders?: RcwaExternalReferenceOrder[];
  tolerance?: number;
  referenceHash: string;
};

export type RigorousRcwaExternalReferenceComparisonInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dSpec;
  reference: RcwaExternalBinaryGratingReference | string;
  tolerance?: number;
};

export function parseRcwaExternalBinaryGratingReference(value: RcwaExternalBinaryGratingReference | string): RcwaExternalBinaryGratingReference {
  const record = typeof value === "string" ? parseJsonObject(value, "external RCWA reference") : value;
  if (record.schema !== "emmicro.maxwell.rcwa.externalBinaryGratingReference.v1") {
    throw new Error("external RCWA reference schema must be emmicro.maxwell.rcwa.externalBinaryGratingReference.v1");
  }
  const source = parseSource(record.source);
  const observables = parseObservables(record.observables);
  const orders = record.orders === undefined ? undefined : parseRcwaExternalReferenceOrders(record.orders);
  const draft = {
    schema: "emmicro.maxwell.rcwa.externalBinaryGratingReference.v1" as const,
    id: requiredString(record.id, "reference.id"),
    label: requiredString(record.label, "reference.label"),
    source,
    wavelengthM: positiveNumber(record.wavelengthM, "reference.wavelengthM"),
    periodM: positiveNumber(record.periodM, "reference.periodM"),
    dutyCycle: fraction(record.dutyCycle, "reference.dutyCycle"),
    thicknessM: nonnegativeNumber(record.thicknessM, "reference.thicknessM"),
    angleRad: finiteNumber(record.angleRad, "reference.angleRad"),
    polarization: parsePolarization(record.polarization),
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

export function createRigorousRcwa1dExternalBinaryGratingComparison(input: RigorousRcwaExternalReferenceComparisonInput): SolverComparisonArtifact {
  const reference = parseRcwaExternalBinaryGratingReference(input.reference);
  validateReferenceMatchesSpec(reference, input.spec);
  const rcwa = runRigorousRcwa1d(input.spec);
  const tolerance = input.tolerance ?? reference.tolerance ?? input.spec.tolerance ?? 1e-4;
  const metrics = [
    metric("reflectance", rcwa.totalReflectance, reference.observables.reflectance, tolerance),
    metric("transmittance", rcwa.totalTransmittance, reference.observables.transmittance, tolerance)
  ];
  if (reference.observables.absorbance !== undefined) metrics.push(metric("absorbance", rcwa.totalAbsorbance, reference.observables.absorbance, tolerance));
  for (const order of reference.orders ?? []) {
    const candidate = rcwa.orders.find((item) => item.order === order.order);
    if (order.reflectedPower !== undefined) metrics.push(metric(`reflected-order-${order.order}`, candidate?.reflectedPower ?? 0, order.reflectedPower, tolerance));
    if (order.transmittedPower !== undefined) metrics.push(metric(`transmitted-order-${order.order}`, candidate?.transmittedPower ?? 0, order.transmittedPower, tolerance));
  }
  return createSolverComparisonArtifact({
    id: input.id,
    label: input.label,
    candidateSolver: "rigorous-rcwa",
    referenceSolver: "published-reference",
    metrics,
    diagnostics: [diagnosticsFor(rcwa)],
    warnings: [
      `External RCWA reference source: ${formatRcwaExternalReferenceSourceProvenance(reference.source, reference.referenceHash)}.`,
      `External RCWA binary grating candidate metadata: polarization ${input.spec.polarization}; dutyCycle ${input.spec.dutyCycle}; gratingMaterial ${input.spec.gratingMaterial.id}; backgroundMaterial ${input.spec.backgroundMaterial.id}; gratingLossy ${isLossyMaterial(input.spec.gratingMaterial)}; backgroundLossy ${isLossyMaterial(input.spec.backgroundMaterial)}.`,
      ...lossyTmReferenceWarnings(input.spec),
      ...reference.source.notes ?? [],
      ...rcwa.warnings.map((warning) => `${warning.code}: ${warning.message}`)
    ]
  });
}

function validateReferenceMatchesSpec(reference: RcwaExternalBinaryGratingReference, spec: RigorousRcwa1dSpec): void {
  if (reference.polarization !== spec.polarization) throw new Error("external RCWA reference polarization does not match candidate spec");
  assertClose(reference.wavelengthM, spec.wavelengthM, "wavelengthM", 1e-12);
  assertClose(reference.periodM, spec.periodM, "periodM", 1e-12);
  assertClose(reference.dutyCycle, spec.dutyCycle, "dutyCycle", 1e-12);
  assertClose(reference.thicknessM, spec.thicknessM, "thicknessM", 1e-12);
  assertClose(reference.angleRad, spec.angleRad, "angleRad", 1e-12);
  validateRcwaExternalReferenceOrdersWithinHarmonics(reference.orders, spec.harmonicCount);
  validateRcwaExternalReferenceOrderPowerTotals(reference.orders, reference.observables, reference.tolerance ?? spec.tolerance ?? 1e-4);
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

function diagnosticsFor(rcwa: RigorousRcwa1dResult) {
  const truncationOrder = Math.floor(rcwa.harmonicCount / 2);
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: rcwa.solverVersion,
    energyResidual: rcwa.energyBalanceError,
    boundaryResidual: rcwa.boundaryResidual.maxRelativeResidual,
    harmonicTruncation: [-truncationOrder, truncationOrder],
    warnings: rcwa.warnings.map((warning) => `${warning.code}: ${warning.message}`),
    approximationLabels: rcwa.limitations
  });
}

function lossyTmReferenceWarnings(spec: RigorousRcwa1dSpec): string[] {
  if (!isLossyTmNontrivialGrating(spec)) return [];
  return ["External RCWA lossy TM grating reference: polarization TM; nontrivial dutyCycle; lossy material present."];
}

function isLossyTmNontrivialGrating(spec: RigorousRcwa1dSpec): boolean {
  return spec.polarization === "TM"
    && spec.dutyCycle > 0
    && spec.dutyCycle < 1
    && !sameMaterial(spec.gratingMaterial, spec.backgroundMaterial)
    && (isLossyMaterial(spec.gratingMaterial) || isLossyMaterial(spec.backgroundMaterial));
}

function sameMaterial(a: RigorousRcwa1dSpec["gratingMaterial"], b: RigorousRcwa1dSpec["backgroundMaterial"]): boolean {
  return a.id === b.id
    && a.refractiveIndex.n === b.refractiveIndex.n
    && a.refractiveIndex.k === b.refractiveIndex.k;
}

function isLossyMaterial(material: RigorousRcwa1dSpec["gratingMaterial"]): boolean {
  return material.refractiveIndex.k > 0;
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

function parseObservables(value: unknown): RcwaExternalBinaryGratingReference["observables"] {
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

function nonnegativeNumber(value: unknown, label: string): number {
  const parsed = finiteNumber(value, label);
  if (parsed < 0) throw new Error(`${label} must be nonnegative`);
  return parsed;
}

function fraction(value: unknown, label: string): number {
  const parsed = finiteNumber(value, label);
  if (parsed < 0 || parsed > 1) throw new Error(`${label} must be between 0 and 1`);
  return parsed;
}

function parsePolarization(value: unknown): RigorousRcwa1dSpec["polarization"] {
  if (value !== "TE" && value !== "TM") throw new Error("reference.polarization must be TE or TM");
  return value;
}

function assertClose(referenceValue: number, candidateValue: number, label: string, tolerance: number): void {
  if (Math.abs(referenceValue - candidateValue) > tolerance) throw new Error(`external RCWA reference ${label} does not match candidate spec`);
}
