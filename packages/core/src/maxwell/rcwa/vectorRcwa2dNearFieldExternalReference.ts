import { createSolverDiagnostics } from "../../physics/modes";
import { type PhysicsComplexVec3 } from "../../physics/fields";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createSolverComparisonArtifact,
  type SolverComparisonArtifact
} from "../../validation/solverContracts";
import { cabs, cabs2, csub, type Complex } from "../complex";
import {
  formatRcwaExternalReferenceSourceProvenance,
  type RcwaExternalReferenceSource
} from "./rigorousRcwaExternalReference";
import type { JonesVector2 } from "./vectorRcwa2dJonesPlanar";
import {
  diagnoseVectorRcwa2dNearField,
  type VectorRcwa2dNearFieldDiagnostic,
  type VectorRcwa2dNearFieldInput,
  type VectorRcwa2dNearFieldSpatialSample
} from "./vectorRcwa2dNearField";

export type VectorRcwa2dExternalNearFieldSample = {
  xM: number;
  yM: number;
  zM: number;
  electricField?: PhysicsComplexVec3;
  magneticField?: PhysicsComplexVec3;
  poyntingFluxZ?: number;
  electricIntensity?: number;
  magneticIntensity?: number;
};

export type VectorRcwa2dExternalNearFieldMedium = {
  id: string;
  thicknessM: number;
  superstrateMaterialId: string;
  inclusionMaterialId: string;
  backgroundMaterialId: string;
  fillFactorX: number;
  fillFactorY: number;
};

export type VectorRcwa2dExternalNearFieldReference = {
  schema: "emmicro.maxwell.rcwa.externalVector2dNearFieldReference.v1";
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
  totalThicknessM: number;
  incidentJones: JonesVector2;
  leftExterior: VectorRcwa2dExternalNearFieldMedium;
  layers: VectorRcwa2dExternalNearFieldMedium[];
  rightExterior: VectorRcwa2dExternalNearFieldMedium;
  zSamplesM: number[];
  xSampleCount: number;
  ySampleCount: number;
  coordinateToleranceM?: number;
  samples: VectorRcwa2dExternalNearFieldSample[];
  tolerance?: number;
  referenceHash: string;
};

export type VectorRcwa2dExternalNearFieldReferenceComparisonInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dNearFieldInput["spec"];
  reference: VectorRcwa2dExternalNearFieldReference | string;
  tolerance?: number;
  coordinateToleranceM?: number;
};

export function parseVectorRcwa2dExternalNearFieldReference(
  value: VectorRcwa2dExternalNearFieldReference | string
): VectorRcwa2dExternalNearFieldReference {
  const record = typeof value === "string" ? parseJsonObject(value, "external 2D vector near-field reference") : value;
  if (record.schema !== "emmicro.maxwell.rcwa.externalVector2dNearFieldReference.v1") {
    throw new Error("external 2D vector near-field reference schema must be emmicro.maxwell.rcwa.externalVector2dNearFieldReference.v1");
  }
  const source = parseSource(record.source);
  const zSamplesM = parseNumberArray(record.zSamplesM, "reference.zSamplesM");
  const samples = parseSamples(record.samples);
  const leftExterior = parseMedium(record.leftExterior, "reference.leftExterior");
  const layers = parseMedia(record.layers, "reference.layers");
  const rightExterior = parseMedium(record.rightExterior, "reference.rightExterior");
  const draft = {
    schema: "emmicro.maxwell.rcwa.externalVector2dNearFieldReference.v1" as const,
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
    totalThicknessM: nonnegativeNumber(record.totalThicknessM, "reference.totalThicknessM"),
    incidentJones: parseJones(record.incidentJones),
    leftExterior,
    layers,
    rightExterior,
    zSamplesM,
    xSampleCount: positiveInteger(record.xSampleCount, "reference.xSampleCount"),
    ySampleCount: positiveInteger(record.ySampleCount, "reference.ySampleCount"),
    coordinateToleranceM: record.coordinateToleranceM === undefined ? undefined : positiveNumber(record.coordinateToleranceM, "reference.coordinateToleranceM"),
    samples,
    tolerance: record.tolerance === undefined ? undefined : positiveNumber(record.tolerance, "reference.tolerance")
  };
  if (draft.zSamplesM.length === 0) throw new Error("reference.zSamplesM must contain at least one z sample");
  if (draft.samples.length === 0) throw new Error("reference.samples must contain at least one near-field sample");
  return {
    ...draft,
    referenceHash: typeof record.referenceHash === "string" && record.referenceHash.length > 0
      ? record.referenceHash
      : fnv1a64(stableStringify(draft))
  };
}

export function createVectorRcwa2dExternalNearFieldReferenceComparison(
  input: VectorRcwa2dExternalNearFieldReferenceComparisonInput
): SolverComparisonArtifact {
  const reference = parseVectorRcwa2dExternalNearFieldReference(input.reference);
  validateReferenceMatchesSpec(reference, input.spec);
  const diagnostic = diagnoseVectorRcwa2dNearField({
    id: `${input.id}-candidate-near-field`,
    label: `${input.label} candidate near field`,
    spec: input.spec,
    zSamplesM: reference.zSamplesM,
    xSampleCount: reference.xSampleCount,
    ySampleCount: reference.ySampleCount,
    tolerance: input.tolerance ?? reference.tolerance
  });
  validateReferenceMatchesDiagnosticGrid(reference, diagnostic);
  const tolerance = input.tolerance ?? reference.tolerance ?? input.spec.sourceDrivenOrderFieldTolerance ?? input.spec.tolerance ?? 1e-4;
  const coordinateToleranceM = input.coordinateToleranceM
    ?? reference.coordinateToleranceM
    ?? defaultCoordinateToleranceM(reference);
  const matchedSamples = matchReferenceSamplesToDiagnosticGrid(reference, diagnostic, coordinateToleranceM);
  const metrics = matchedSamples.flatMap(({ referenceSample, candidateSample }, index) => {
    const prefix = `vector-2d-near-field-reference-sample-${index}`;
    return [
      ...(referenceSample.electricField === undefined ? [] : fieldMetrics(`${prefix}-electric-field`, candidateSample.electricField, referenceSample.electricField, tolerance)),
      ...(referenceSample.magneticField === undefined ? [] : fieldMetrics(`${prefix}-magnetic-field`, candidateSample.magneticField, referenceSample.magneticField, tolerance)),
      ...(referenceSample.poyntingFluxZ === undefined ? [] : [scalarMetric(`${prefix}-poynting-flux-z`, candidateSample.poyntingFluxZ, referenceSample.poyntingFluxZ, tolerance)]),
      ...(referenceSample.electricIntensity === undefined ? [] : [scalarMetric(`${prefix}-electric-intensity`, electricIntensity(candidateSample), referenceSample.electricIntensity, tolerance)]),
      ...(referenceSample.magneticIntensity === undefined ? [] : [scalarMetric(`${prefix}-magnetic-intensity`, magneticIntensity(candidateSample), referenceSample.magneticIntensity, tolerance)])
    ];
  });
  metrics.push(...nearFieldDiagnosticResidualMetrics(diagnostic, tolerance));
  if (diagnostic.residuals.nonSelfStackProductionBlocker > 0) {
    metrics.push(scalarMetric("vector-2d-near-field-reference-nonself-stack-production-blocker", diagnostic.residuals.nonSelfStackProductionBlocker, 0, 0));
  }
  if (diagnostic.residuals.patternedProductionBlocker > 0) {
    metrics.push(scalarMetric("vector-2d-near-field-reference-patterned-production-blocker", diagnostic.residuals.patternedProductionBlocker, 0, 0));
  }
  return createSolverComparisonArtifact({
    id: input.id,
    label: input.label,
    candidateSolver: "rigorous-rcwa",
    referenceSolver: "published-reference",
    metrics,
    diagnostics: [diagnosticsFor(diagnostic)],
    warnings: [
      `External 2D vector near-field reference source: ${formatRcwaExternalReferenceSourceProvenance(reference.source, reference.referenceHash)}.`,
      `External 2D vector near-field sample grid: zSamples ${reference.zSamplesM.length}; xSampleCount ${reference.xSampleCount}; ySampleCount ${reference.ySampleCount}; samples ${reference.samples.length}.`,
      `External 2D vector near-field candidate stack kind: ${diagnostic.stackKind}.`,
      ...reference.source.notes ?? [],
      ...diagnostic.warnings
    ]
  });
}

function validateReferenceMatchesSpec(reference: VectorRcwa2dExternalNearFieldReference, spec: VectorRcwa2dNearFieldInput["spec"]): void {
  assertClose(reference.wavelengthM, spec.leftExterior.wavelengthM, "wavelengthM", 1e-12);
  assertClose(reference.periodXM, spec.leftExterior.periodXM, "periodXM", 1e-12);
  assertClose(reference.periodYM, spec.leftExterior.periodYM, "periodYM", 1e-12);
  assertClose(reference.thetaRad, spec.leftExterior.thetaRad, "thetaRad", 1e-12);
  assertClose(reference.phiRad, spec.leftExterior.phiRad, "phiRad", 1e-12);
  assertClose(reference.totalThicknessM, spec.layers.reduce((sum, layer) => sum + layer.thicknessM, 0), "totalThicknessM", 1e-15);
  if (reference.harmonicCountX !== spec.leftExterior.harmonicCountX) throw new Error("external 2D vector near-field reference harmonicCountX does not match candidate spec");
  if (reference.harmonicCountY !== (spec.leftExterior.harmonicCountY ?? spec.leftExterior.harmonicCountX)) throw new Error("external 2D vector near-field reference harmonicCountY does not match candidate spec");
  assertComplexClose(reference.incidentJones.s, spec.incidentJones.s, "incidentJones.s", 1e-12);
  assertComplexClose(reference.incidentJones.p, spec.incidentJones.p, "incidentJones.p", 1e-12);
  validateMedium(reference.leftExterior, spec.leftExterior, "leftExterior");
  if (reference.layers.length !== spec.layers.length) throw new Error("external 2D vector near-field reference layer count does not match candidate spec");
  for (let index = 0; index < reference.layers.length; index += 1) validateMedium(reference.layers[index]!, spec.layers[index]!, `layers[${index}]`);
  validateMedium(reference.rightExterior, spec.rightExterior, "rightExterior");
}

function validateReferenceMatchesDiagnosticGrid(
  reference: VectorRcwa2dExternalNearFieldReference,
  diagnostic: VectorRcwa2dNearFieldDiagnostic
): void {
  if (reference.xSampleCount !== diagnostic.xSampleCount) throw new Error("external 2D vector near-field reference xSampleCount does not match candidate grid");
  if (reference.ySampleCount !== diagnostic.ySampleCount) throw new Error("external 2D vector near-field reference ySampleCount does not match candidate grid");
  if (reference.zSamplesM.length !== diagnostic.zSamplesM.length) throw new Error("external 2D vector near-field reference zSamplesM length does not match candidate grid");
  reference.zSamplesM.forEach((zM, index) => assertClose(zM, diagnostic.zSamplesM[index] ?? Number.NaN, `zSamplesM[${index}]`, defaultCoordinateToleranceM(reference)));
  const expectedSampleCount = diagnostic.zSamplesM.length * diagnostic.xSampleCount * diagnostic.ySampleCount;
  if (reference.samples.length !== expectedSampleCount) {
    throw new Error(`external 2D vector near-field reference sample count ${reference.samples.length} does not cover the declared candidate grid of ${expectedSampleCount} samples`);
  }
}

function matchReferenceSamplesToDiagnosticGrid(
  reference: VectorRcwa2dExternalNearFieldReference,
  diagnostic: VectorRcwa2dNearFieldDiagnostic,
  coordinateToleranceM: number
): Array<{ referenceSample: VectorRcwa2dExternalNearFieldSample; candidateSample: VectorRcwa2dNearFieldSpatialSample }> {
  const matched = new Map<string, number>();
  return reference.samples.map((referenceSample, referenceIndex) => {
    const { sample, key } = findCandidateSample(diagnostic, referenceSample, coordinateToleranceM, referenceIndex);
    const duplicate = matched.get(key);
    if (duplicate !== undefined) {
      throw new Error(`external 2D vector near-field reference sample ${referenceIndex} duplicates candidate grid sample ${duplicate}`);
    }
    matched.set(key, referenceIndex);
    return { referenceSample, candidateSample: sample };
  });
}

function findCandidateSample(
  diagnostic: VectorRcwa2dNearFieldDiagnostic,
  referenceSample: VectorRcwa2dExternalNearFieldSample,
  coordinateToleranceM: number,
  referenceIndex: number
): { sample: VectorRcwa2dNearFieldSpatialSample; key: string } {
  for (const plane of diagnostic.planes) {
    for (let sampleIndex = 0; sampleIndex < plane.spatialSamples.length; sampleIndex += 1) {
      const sample = plane.spatialSamples[sampleIndex]!;
      if (
        Math.abs(sample.xM - referenceSample.xM) <= coordinateToleranceM
        && Math.abs(sample.yM - referenceSample.yM) <= coordinateToleranceM
        && Math.abs(sample.zM - referenceSample.zM) <= coordinateToleranceM
      ) {
        return { sample, key: `${plane.zM}:${sampleIndex}` };
      }
    }
  }
  throw new Error(`external 2D vector near-field reference sample ${referenceIndex} does not match the candidate sample grid`);
}

function scalarMetric(observableId: string, candidateValue: number, referenceValue: number, tolerance: number) {
  return {
    observableId,
    candidateValue,
    referenceValue,
    residual: Math.abs(candidateValue - referenceValue),
    tolerance
  };
}

function nearFieldDiagnosticResidualMetrics(diagnostic: VectorRcwa2dNearFieldDiagnostic, tolerance: number) {
  return [
    scalarMetric("vector-2d-near-field-reference-electric-transversality-residual", diagnostic.residuals.maxElectricTransversalityResidual, 0, tolerance),
    scalarMetric("vector-2d-near-field-reference-magnetic-transversality-residual", diagnostic.residuals.maxMagneticTransversalityResidual, 0, tolerance),
    scalarMetric("vector-2d-near-field-reference-finite-field-residual", diagnostic.residuals.maxFiniteFieldResidual, 0, tolerance),
    scalarMetric("vector-2d-near-field-reference-flux-consistency-residual", diagnostic.residuals.maxFluxConsistencyResidual, 0, tolerance),
    ...(diagnostic.residuals.outputOrderFieldResidual === null ? [] : [scalarMetric("vector-2d-near-field-reference-output-order-field-residual", diagnostic.residuals.outputOrderFieldResidual, 0, tolerance)])
  ];
}

function fieldMetric(observableId: string, candidateValue: PhysicsComplexVec3, referenceValue: PhysicsComplexVec3, tolerance: number) {
  return {
    observableId,
    candidateValue: complexVec3Magnitude(candidateValue),
    referenceValue: complexVec3Magnitude(referenceValue),
    residual: complexVec3Residual(candidateValue, referenceValue),
    tolerance
  };
}

function fieldMetrics(observableId: string, candidateValue: PhysicsComplexVec3, referenceValue: PhysicsComplexVec3, tolerance: number) {
  const metrics = [fieldMetric(observableId, candidateValue, referenceValue, tolerance)];
  for (const [component, index] of [["x", 0], ["y", 1], ["z", 2]] as const) {
    metrics.push(scalarMetric(`${observableId}-${component}-re`, candidateValue[index].re, referenceValue[index].re, tolerance));
    metrics.push(scalarMetric(`${observableId}-${component}-im`, candidateValue[index].im, referenceValue[index].im, tolerance));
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

function electricIntensity(sample: VectorRcwa2dNearFieldSpatialSample): number {
  return cabs2(sample.electricField[0]) + cabs2(sample.electricField[1]) + cabs2(sample.electricField[2]);
}

function magneticIntensity(sample: VectorRcwa2dNearFieldSpatialSample): number {
  return cabs2(sample.magneticField[0]) + cabs2(sample.magneticField[1]) + cabs2(sample.magneticField[2]);
}

function diagnosticsFor(diagnostic: VectorRcwa2dNearFieldDiagnostic) {
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    energyResidual: diagnostic.residuals.maxFluxConsistencyResidual,
    boundaryResidual: Math.max(
      diagnostic.residuals.maxElectricTransversalityResidual,
      diagnostic.residuals.maxMagneticTransversalityResidual,
      diagnostic.residuals.maxFiniteFieldResidual,
      diagnostic.residuals.outputOrderFieldResidual ?? 0
    ),
    harmonicTruncation: [diagnostic.harmonicCountX, diagnostic.harmonicCountY],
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

function parseSamples(value: unknown): VectorRcwa2dExternalNearFieldSample[] {
  if (!Array.isArray(value)) throw new Error("reference.samples must be an array");
  return value.map((item, index) => {
    const record = objectRecord(item, `reference.samples[${index}]`);
    const sample = {
      xM: finiteNumber(record.xM, `samples[${index}].xM`),
      yM: finiteNumber(record.yM, `samples[${index}].yM`),
      zM: finiteNumber(record.zM, `samples[${index}].zM`),
      electricField: record.electricField === undefined ? undefined : parseComplexVec3(record.electricField, `samples[${index}].electricField`),
      magneticField: record.magneticField === undefined ? undefined : parseComplexVec3(record.magneticField, `samples[${index}].magneticField`),
      poyntingFluxZ: record.poyntingFluxZ === undefined ? undefined : finiteNumber(record.poyntingFluxZ, `samples[${index}].poyntingFluxZ`),
      electricIntensity: record.electricIntensity === undefined ? undefined : nonnegativeNumber(record.electricIntensity, `samples[${index}].electricIntensity`),
      magneticIntensity: record.magneticIntensity === undefined ? undefined : nonnegativeNumber(record.magneticIntensity, `samples[${index}].magneticIntensity`)
    };
    if (
      sample.electricField === undefined
      && sample.magneticField === undefined
      && sample.poyntingFluxZ === undefined
      && sample.electricIntensity === undefined
      && sample.magneticIntensity === undefined
    ) {
      throw new Error(`reference.samples[${index}] must include at least one field, intensity, or flux observable`);
    }
    return sample;
  });
}

function parseMedia(value: unknown, label: string): VectorRcwa2dExternalNearFieldMedium[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  return value.map((item, index) => parseMedium(item, `${label}[${index}]`));
}

function parseMedium(value: unknown, label: string): VectorRcwa2dExternalNearFieldMedium {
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

function validateMedium(
  reference: VectorRcwa2dExternalNearFieldMedium,
  candidate: VectorRcwa2dNearFieldInput["spec"]["leftExterior"],
  label: string
): void {
  if (reference.id !== candidate.id) throw new Error(`external 2D vector near-field reference ${label}.id does not match candidate spec`);
  assertClose(reference.thicknessM, candidate.thicknessM, `${label}.thicknessM`, 1e-15);
  if (reference.superstrateMaterialId !== candidate.superstrate.id) throw new Error(`external 2D vector near-field reference ${label}.superstrateMaterialId does not match candidate spec`);
  if (reference.inclusionMaterialId !== candidate.inclusionMaterial.id) throw new Error(`external 2D vector near-field reference ${label}.inclusionMaterialId does not match candidate spec`);
  if (reference.backgroundMaterialId !== candidate.backgroundMaterial.id) throw new Error(`external 2D vector near-field reference ${label}.backgroundMaterialId does not match candidate spec`);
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

function parseNumberArray(value: unknown, label: string): number[] {
  if (!Array.isArray(value)) throw new Error(`${label} must be an array`);
  return value.map((item, index) => finiteNumber(item, `${label}[${index}]`));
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

function positiveInteger(value: unknown, label: string): number {
  const parsed = finiteNumber(value, label);
  if (!Number.isInteger(parsed) || parsed <= 0) throw new Error(`${label} must be a positive integer`);
  return parsed;
}

function assertClose(referenceValue: number, candidateValue: number, label: string, tolerance: number): void {
  if (Math.abs(referenceValue - candidateValue) > tolerance) throw new Error(`external 2D vector near-field reference ${label} does not match candidate spec`);
}

function assertComplexClose(referenceValue: Complex, candidateValue: Complex, label: string, tolerance: number): void {
  assertClose(referenceValue.re, candidateValue.re, `${label}.re`, tolerance);
  assertClose(referenceValue.im, candidateValue.im, `${label}.im`, tolerance);
}

function defaultCoordinateToleranceM(reference: VectorRcwa2dExternalNearFieldReference): number {
  return Math.max(reference.wavelengthM, reference.periodXM, reference.periodYM, reference.totalThicknessM, 1e-9) * 1e-9;
}
