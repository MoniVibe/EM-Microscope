import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createConvergenceReport,
  type ConvergenceReport,
  type ConvergenceSweepRow,
  type SolverObservable
} from "../../validation/solverContracts";
import { cabs2 } from "../complex";
import { createOddHarmonicSet } from "./harmonics";
import {
  diagnoseRigorousRcwa1dNearField,
  type RigorousRcwa1dNearFieldDiagnostic,
  type RigorousRcwa1dNearFieldInput,
  type RigorousRcwa1dNearFieldSpatialSample
} from "./rigorousRcwa1dNearField";

export type RigorousRcwa1dNearFieldConvergenceInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dNearFieldInput["spec"];
  harmonicCounts?: number[];
  zSamplesM?: number[];
  xSampleCount?: number;
  tolerance?: number;
};

export type RigorousRcwa1dNearFieldConvergenceRun = {
  harmonicCount: number;
  nearFieldResultHash: string;
  planeCount: number;
  xSampleCount: number;
  maxElectricIntensity: number;
  maxMagneticIntensity: number;
  meanPoyntingFluxZ: number;
  maxBoundaryResidual: number;
  maxFiniteFieldResidual: number;
};

export type RigorousRcwa1dNearFieldConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.nearFieldHarmonicConvergence.v1";
  id: string;
  label: string;
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  zSamplesM: number[];
  xSampleCount: number;
  tolerance: number;
  runs: RigorousRcwa1dNearFieldConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export const rigorousRcwa1dNearFieldConvergenceLimitations = [
  "This sweeps Fourier harmonic truncation for finite 1D near-field monitor samples inside the current single patterned layer.",
  "It tracks per-monitor electric intensity, magnetic intensity, z-directed Poynting flux, and near-field monitor residuals.",
  "Passing near-field convergence is internal monitor stability evidence; stack-internal monitors, 2D near fields, and external near-field references remain gated separately."
] as const;

export function runRigorousRcwa1dNearFieldHarmonicConvergence(
  input: RigorousRcwa1dNearFieldConvergenceInput
): RigorousRcwa1dNearFieldConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.harmonicCount));
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-3;
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseRigorousRcwa1dNearField({
    id: `${input.id}-h${harmonicCount}`,
    label: `${input.label} H=${harmonicCount}`,
    spec: {
      ...input.spec,
      id: `${input.spec.id}-near-field-h${harmonicCount}`,
      label: `${input.spec.label} near-field H=${harmonicCount}`,
      harmonicCount
    },
    zSamplesM: input.zSamplesM,
    xSampleCount: input.xSampleCount,
    tolerance
  }));
  const rows = diagnostics.map(convergenceRow);
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows,
    tolerance,
    warnings: convergenceWarnings(diagnostics, harmonicCounts)
  });
  const runs = diagnostics.map((diagnostic): RigorousRcwa1dNearFieldConvergenceRun => ({
    harmonicCount: diagnostic.harmonicCount,
    nearFieldResultHash: diagnostic.resultHash,
    planeCount: diagnostic.planes.length,
    xSampleCount: diagnostic.xSampleCount,
    maxElectricIntensity: maxSampleValue(diagnostic, electricIntensity),
    maxMagneticIntensity: maxSampleValue(diagnostic, magneticIntensity),
    meanPoyntingFluxZ: meanSampleValue(diagnostic, (sample) => sample.poyntingFluxZ),
    maxBoundaryResidual: maxBoundaryResidual(diagnostic),
    maxFiniteFieldResidual: diagnostic.residuals.maxFiniteFieldResidual
  }));
  const draft = {
    schema: "emmicro.maxwell.rcwa.nearFieldHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    status: report.status,
    harmonicCounts,
    zSamplesM: diagnostics[diagnostics.length - 1]?.zSamplesM ?? [],
    xSampleCount: diagnostics[diagnostics.length - 1]?.xSampleCount ?? input.xSampleCount ?? Math.max(3, input.spec.harmonicCount),
    tolerance,
    runs,
    report,
    limitations: [...rigorousRcwa1dNearFieldConvergenceLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

function convergenceRow(diagnostic: RigorousRcwa1dNearFieldDiagnostic): ConvergenceSweepRow {
  const truncationOrder = Math.floor(diagnostic.harmonicCount / 2);
  return {
    parameter: "harmonicCount",
    value: diagnostic.harmonicCount,
    observables: convergenceObservables(diagnostic),
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: diagnostic.solverVersion,
      energyResidual: diagnostic.residuals.sourceBoundaryResidual,
      boundaryResidual: maxBoundaryResidual(diagnostic),
      harmonicTruncation: [-truncationOrder, truncationOrder],
      warnings: diagnostic.warnings,
      approximationLabels: diagnostic.limitations
    })
  };
}

function convergenceObservables(diagnostic: RigorousRcwa1dNearFieldDiagnostic): SolverObservable[] {
  const observables: SolverObservable[] = [
    observable("max-electric-intensity", "Maximum near-field electric intensity", "complex-field", maxSampleValue(diagnostic, electricIntensity), "a.u."),
    observable("max-magnetic-intensity", "Maximum near-field magnetic intensity", "complex-field", maxSampleValue(diagnostic, magneticIntensity), "a.u."),
    observable("mean-poynting-flux-z", "Mean near-field z Poynting flux", "poynting-flux", meanSampleValue(diagnostic, (sample) => sample.poyntingFluxZ), "a.u."),
    observable("near-field-boundary-residual", "Near-field boundary residual", "geometry-residual", maxBoundaryResidual(diagnostic), "normalized"),
    observable("near-field-finite-residual", "Near-field finite sample residual", "geometry-residual", diagnostic.residuals.maxFiniteFieldResidual, "normalized")
  ];
  for (let planeIndex = 0; planeIndex < diagnostic.planes.length; planeIndex += 1) {
    const plane = diagnostic.planes[planeIndex]!;
    for (let sampleIndex = 0; sampleIndex < plane.spatialSamples.length; sampleIndex += 1) {
      const sample = plane.spatialSamples[sampleIndex]!;
      const idSuffix = `z${planeIndex}-x${sampleIndex}`;
      observables.push(observable(`electric-intensity-${idSuffix}`, `Electric intensity ${idSuffix}`, "complex-field", electricIntensity(sample), "a.u."));
      observables.push(observable(`magnetic-intensity-${idSuffix}`, `Magnetic intensity ${idSuffix}`, "complex-field", magneticIntensity(sample), "a.u."));
      observables.push(observable(`poynting-flux-z-${idSuffix}`, `Poynting flux z ${idSuffix}`, "poynting-flux", sample.poyntingFluxZ, "a.u."));
    }
  }
  return observables;
}

function electricIntensity(sample: RigorousRcwa1dNearFieldSpatialSample): number {
  return sample.electricField.reduce((sum, value) => sum + cabs2(value), 0);
}

function magneticIntensity(sample: RigorousRcwa1dNearFieldSpatialSample): number {
  return sample.magneticField.reduce((sum, value) => sum + cabs2(value), 0);
}

function maxSampleValue(diagnostic: RigorousRcwa1dNearFieldDiagnostic, selector: (sample: RigorousRcwa1dNearFieldSpatialSample) => number): number {
  let max = 0;
  for (const plane of diagnostic.planes) {
    for (const sample of plane.spatialSamples) max = Math.max(max, Math.abs(selector(sample)));
  }
  return max;
}

function meanSampleValue(diagnostic: RigorousRcwa1dNearFieldDiagnostic, selector: (sample: RigorousRcwa1dNearFieldSpatialSample) => number): number {
  let sum = 0;
  let count = 0;
  for (const plane of diagnostic.planes) {
    for (const sample of plane.spatialSamples) {
      sum += selector(sample);
      count += 1;
    }
  }
  return count === 0 ? 0 : sum / count;
}

function maxBoundaryResidual(diagnostic: RigorousRcwa1dNearFieldDiagnostic): number {
  return Math.max(
    diagnostic.residuals.leftBoundaryPrimaryResidual,
    diagnostic.residuals.rightBoundaryPrimaryResidual,
    diagnostic.residuals.leftBoundaryCompanionResidual,
    diagnostic.residuals.rightBoundaryCompanionResidual,
    diagnostic.residuals.sourceBoundaryResidual
  );
}

function observable(id: string, label: string, kind: SolverObservable["kind"], value: number, unit: string): SolverObservable {
  return { id, label, kind, value, unit };
}

function normalizeHarmonicCounts(counts: readonly number[]): number[] {
  if (counts.length === 0) throw new Error("RCWA near-field convergence requires at least one harmonic count");
  return [...new Set(counts.map((count) => createOddHarmonicSet(count).count))].sort((a, b) => a - b);
}

function defaultHarmonicCounts(requestedFinalCount: number): number[] {
  const finalCount = createOddHarmonicSet(requestedFinalCount).count;
  const counts = normalizeHarmonicCounts([
    Math.max(1, finalCount - 4),
    Math.max(1, finalCount - 2),
    finalCount
  ]);
  while (counts.length < 2) counts.push(counts[counts.length - 1]! + 2);
  return counts;
}

function convergenceWarnings(diagnostics: readonly RigorousRcwa1dNearFieldDiagnostic[], harmonicCounts: readonly number[]): string[] {
  const warnings: string[] = [];
  if (diagnostics.length < 2) warnings.push("RCWA near-field harmonic convergence needs at least two harmonic counts to estimate a trend.");
  if (diagnostics.some((diagnostic) => diagnostic.status === "warning")) warnings.push("At least one near-field diagnostic emitted residual warnings.");
  const duplicateInputCollapsed = harmonicCounts.length !== new Set(harmonicCounts).size;
  if (duplicateInputCollapsed) warnings.push("Duplicate harmonic counts were collapsed after odd-harmonic normalization.");
  return warnings;
}
