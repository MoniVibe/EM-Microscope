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
  diagnoseRigorousRcwa1dStackNearField,
  type RigorousRcwa1dStackNearFieldDiagnostic,
  type RigorousRcwa1dStackNearFieldInput,
  type RigorousRcwa1dStackNearFieldMonitorPlane,
  type RigorousRcwa1dStackNearFieldSpatialSample
} from "./rigorousRcwa1dStackNearField";

export type RigorousRcwa1dStackNearFieldConvergenceInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dStackNearFieldInput["spec"];
  harmonicCounts?: number[];
  monitorPlanes?: RigorousRcwa1dStackNearFieldMonitorPlane[];
  xSampleCount?: number;
  tolerance?: number;
};

export type RigorousRcwa1dStackNearFieldConvergenceRun = {
  harmonicCount: number;
  nearFieldResultHash: string;
  layerCount: number;
  planeCount: number;
  xSampleCount: number;
  maxElectricIntensity: number;
  maxMagneticIntensity: number;
  meanPoyntingFluxZ: number;
  maxBoundaryResidual: number;
  maxInterfaceResidual: number;
  stackOrderAmplitudeResidual: number;
  maxFiniteFieldResidual: number;
};

export type RigorousRcwa1dStackNearFieldConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.stackNearFieldHarmonicConvergence.v1";
  id: string;
  label: string;
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  monitorPlanes: RigorousRcwa1dStackNearFieldMonitorPlane[];
  xSampleCount: number;
  tolerance: number;
  runs: RigorousRcwa1dStackNearFieldConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export const rigorousRcwa1dStackNearFieldConvergenceLimitations = [
  "This sweeps Fourier harmonic truncation for finite near-field monitor samples inside 1D stack layers, including adjacent/z-sliced and spacer-separated stacks.",
  "It tracks per-monitor electric intensity, magnetic intensity, z-directed Poynting flux, external-boundary residuals, and internal-interface residuals.",
  "Passing stack near-field convergence is internal stack monitor stability evidence; external sidewall references and 2D vector near-field validation remain gated separately."
] as const;

export function runRigorousRcwa1dStackNearFieldHarmonicConvergence(
  input: RigorousRcwa1dStackNearFieldConvergenceInput
): RigorousRcwa1dStackNearFieldConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.harmonicCount));
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-3;
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseRigorousRcwa1dStackNearField({
    id: `${input.id}-h${harmonicCount}`,
    label: `${input.label} H=${harmonicCount}`,
    spec: {
      ...input.spec,
      id: `${input.spec.id}-stack-near-field-h${harmonicCount}`,
      label: `${input.spec.label} stack near-field H=${harmonicCount}`,
      harmonicCount
    },
    monitorPlanes: input.monitorPlanes,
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
  const runs = diagnostics.map((diagnostic): RigorousRcwa1dStackNearFieldConvergenceRun => ({
    harmonicCount: diagnostic.harmonicCount,
    nearFieldResultHash: diagnostic.resultHash,
    layerCount: diagnostic.layerCount,
    planeCount: diagnostic.planes.length,
    xSampleCount: diagnostic.xSampleCount,
    maxElectricIntensity: maxSampleValue(diagnostic, electricIntensity),
    maxMagneticIntensity: maxSampleValue(diagnostic, magneticIntensity),
    meanPoyntingFluxZ: meanSampleValue(diagnostic, (sample) => sample.poyntingFluxZ),
    maxBoundaryResidual: maxBoundaryResidual(diagnostic),
    maxInterfaceResidual: maxInterfaceResidual(diagnostic),
    stackOrderAmplitudeResidual: diagnostic.residuals.stackOrderAmplitudeResidual,
    maxFiniteFieldResidual: diagnostic.residuals.maxFiniteFieldResidual
  }));
  const draft = {
    schema: "emmicro.maxwell.rcwa.stackNearFieldHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    status: report.status,
    harmonicCounts,
    monitorPlanes: diagnostics[diagnostics.length - 1]?.monitorPlanes ?? [],
    xSampleCount: diagnostics[diagnostics.length - 1]?.xSampleCount ?? input.xSampleCount ?? Math.max(3, input.spec.harmonicCount),
    tolerance,
    runs,
    report,
    limitations: [...rigorousRcwa1dStackNearFieldConvergenceLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

function convergenceRow(diagnostic: RigorousRcwa1dStackNearFieldDiagnostic): ConvergenceSweepRow {
  const truncationOrder = Math.floor(diagnostic.harmonicCount / 2);
  return {
    parameter: "harmonicCount",
    value: diagnostic.harmonicCount,
    observables: convergenceObservables(diagnostic),
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: diagnostic.solverVersion,
      energyResidual: diagnostic.residuals.sourceBoundaryResidual,
      boundaryResidual: Math.max(maxBoundaryResidual(diagnostic), maxInterfaceResidual(diagnostic), diagnostic.residuals.stackOrderAmplitudeResidual),
      harmonicTruncation: [-truncationOrder, truncationOrder],
      warnings: diagnostic.warnings,
      approximationLabels: diagnostic.limitations
    })
  };
}

function convergenceObservables(diagnostic: RigorousRcwa1dStackNearFieldDiagnostic): SolverObservable[] {
  const observables: SolverObservable[] = [
    observable("max-electric-intensity", "Maximum stack near-field electric intensity", "complex-field", maxSampleValue(diagnostic, electricIntensity), "a.u."),
    observable("max-magnetic-intensity", "Maximum stack near-field magnetic intensity", "complex-field", maxSampleValue(diagnostic, magneticIntensity), "a.u."),
    observable("mean-poynting-flux-z", "Mean stack near-field z Poynting flux", "poynting-flux", meanSampleValue(diagnostic, (sample) => sample.poyntingFluxZ), "a.u."),
    observable("stack-near-field-boundary-residual", "Stack near-field external boundary residual", "geometry-residual", maxBoundaryResidual(diagnostic), "normalized"),
    observable("stack-near-field-interface-residual", "Stack near-field internal interface residual", "geometry-residual", maxInterfaceResidual(diagnostic), "normalized"),
    observable("stack-near-field-order-amplitude-residual", "Stack near-field order amplitude residual", "geometry-residual", diagnostic.residuals.stackOrderAmplitudeResidual, "normalized"),
    observable("stack-near-field-finite-residual", "Stack near-field finite sample residual", "geometry-residual", diagnostic.residuals.maxFiniteFieldResidual, "normalized")
  ];
  for (let planeIndex = 0; planeIndex < diagnostic.planes.length; planeIndex += 1) {
    const plane = diagnostic.planes[planeIndex]!;
    for (let sampleIndex = 0; sampleIndex < plane.spatialSamples.length; sampleIndex += 1) {
      const sample = plane.spatialSamples[sampleIndex]!;
      const idSuffix = `l${plane.layerIndex}-z${planeIndex}-x${sampleIndex}`;
      observables.push(observable(`electric-intensity-${idSuffix}`, `Electric intensity ${idSuffix}`, "complex-field", electricIntensity(sample), "a.u."));
      observables.push(observable(`magnetic-intensity-${idSuffix}`, `Magnetic intensity ${idSuffix}`, "complex-field", magneticIntensity(sample), "a.u."));
      observables.push(observable(`poynting-flux-z-${idSuffix}`, `Poynting flux z ${idSuffix}`, "poynting-flux", sample.poyntingFluxZ, "a.u."));
    }
  }
  return observables;
}

function electricIntensity(sample: RigorousRcwa1dStackNearFieldSpatialSample): number {
  return sample.electricField.reduce((sum, value) => sum + cabs2(value), 0);
}

function magneticIntensity(sample: RigorousRcwa1dStackNearFieldSpatialSample): number {
  return sample.magneticField.reduce((sum, value) => sum + cabs2(value), 0);
}

function maxSampleValue(diagnostic: RigorousRcwa1dStackNearFieldDiagnostic, selector: (sample: RigorousRcwa1dStackNearFieldSpatialSample) => number): number {
  let max = 0;
  for (const plane of diagnostic.planes) {
    for (const sample of plane.spatialSamples) max = Math.max(max, Math.abs(selector(sample)));
  }
  return max;
}

function meanSampleValue(diagnostic: RigorousRcwa1dStackNearFieldDiagnostic, selector: (sample: RigorousRcwa1dStackNearFieldSpatialSample) => number): number {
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

function maxBoundaryResidual(diagnostic: RigorousRcwa1dStackNearFieldDiagnostic): number {
  return Math.max(
    diagnostic.residuals.leftBoundaryPrimaryResidual,
    diagnostic.residuals.rightBoundaryPrimaryResidual,
    diagnostic.residuals.leftBoundaryCompanionResidual,
    diagnostic.residuals.rightBoundaryCompanionResidual,
    diagnostic.residuals.sourceBoundaryResidual
  );
}

function maxInterfaceResidual(diagnostic: RigorousRcwa1dStackNearFieldDiagnostic): number {
  return Math.max(
    diagnostic.residuals.maxInterfacePrimaryResidual,
    diagnostic.residuals.maxInterfaceCompanionResidual
  );
}

function observable(id: string, label: string, kind: SolverObservable["kind"], value: number, unit: string): SolverObservable {
  return { id, label, kind, value, unit };
}

function normalizeHarmonicCounts(counts: readonly number[]): number[] {
  if (counts.length === 0) throw new Error("RCWA stack near-field convergence requires at least one harmonic count");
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

function convergenceWarnings(diagnostics: readonly RigorousRcwa1dStackNearFieldDiagnostic[], harmonicCounts: readonly number[]): string[] {
  const warnings: string[] = [];
  if (diagnostics.length < 2) warnings.push("RCWA stack near-field harmonic convergence needs at least two harmonic counts to estimate a trend.");
  if (diagnostics.some((diagnostic) => diagnostic.status === "warning")) warnings.push("At least one stack near-field diagnostic emitted residual warnings.");
  const duplicateInputCollapsed = harmonicCounts.length !== new Set(harmonicCounts).size;
  if (duplicateInputCollapsed) warnings.push("Duplicate harmonic counts were collapsed after odd-harmonic normalization.");
  return warnings;
}
