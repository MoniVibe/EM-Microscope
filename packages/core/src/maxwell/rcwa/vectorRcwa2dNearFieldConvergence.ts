import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createConvergenceReport,
  type ConvergenceReport,
  type ConvergenceSweepRow,
  type SolverObservable
} from "../../validation/solverContracts";
import { cabs2 } from "../complex";
import { createRectangularHarmonicLattice2D } from "./harmonics2d";
import {
  diagnoseVectorRcwa2dNearField,
  type VectorRcwa2dNearFieldDiagnostic,
  type VectorRcwa2dNearFieldInput,
  type VectorRcwa2dNearFieldSpatialSample
} from "./vectorRcwa2dNearField";

export type VectorRcwa2dNearFieldHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dNearFieldInput["spec"];
  harmonicCounts?: number[];
  zSamplesM?: number[];
  xSampleCount?: number;
  ySampleCount?: number;
  tolerance?: number;
};

export type VectorRcwa2dNearFieldHarmonicConvergenceRun = {
  harmonicCountX: number;
  harmonicCountY: number;
  nearFieldResultHash: string;
  method: VectorRcwa2dNearFieldDiagnostic["method"];
  planarTmmReferenceHashes: VectorRcwa2dNearFieldDiagnostic["planarTmmReferenceHashes"];
  stackKind: VectorRcwa2dNearFieldDiagnostic["stackKind"];
  planeCount: number;
  sampleCount: number;
  maxElectricIntensity: number;
  maxMagneticIntensity: number;
  meanPoyntingFluxZ: number;
  maxElectricTransversalityResidual: number;
  maxMagneticTransversalityResidual: number;
  maxFluxConsistencyResidual: number;
  outputOrderFieldResidual: number | null;
  nonSelfStackProductionBlocker: number;
  patternedProductionBlocker: number;
};

export type VectorRcwa2dNearFieldHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dNearFieldHarmonicConvergence.v1";
  id: string;
  label: string;
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  zSamplesM: number[];
  xSampleCount: number;
  ySampleCount: number;
  tolerance: number;
  runs: VectorRcwa2dNearFieldHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dNearFieldHarmonicConvergenceLimitations = [
  "This sweeps square 2D Fourier harmonic truncation for homogeneous 2D vector near-field monitor samples.",
  "It tracks per-monitor electric intensity, magnetic intensity, z-directed Poynting flux, E/H transversality, flux consistency, and output order-field agreement.",
  "Patterned 2D vector near-field convergence remains diagnostic-only until modal near-field reconstruction and external 2D benchmark evidence validate patterned fields."
] as const;

export function runVectorRcwa2dNearFieldHarmonicConvergence(
  input: VectorRcwa2dNearFieldHarmonicConvergenceInput
): VectorRcwa2dNearFieldHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.leftExterior.harmonicCountX));
  const tolerance = input.tolerance ?? input.spec.sourceDrivenOrderFieldTolerance ?? input.spec.tolerance ?? 1e-3;
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dNearField({
    id: `${input.id}-h${harmonicCount}`,
    label: `${input.label} H=${harmonicCount}`,
    spec: withHarmonicCount(input.spec, harmonicCount),
    zSamplesM: input.zSamplesM,
    xSampleCount: input.xSampleCount,
    ySampleCount: input.ySampleCount,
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
  const runs = diagnostics.map((diagnostic): VectorRcwa2dNearFieldHarmonicConvergenceRun => ({
    harmonicCountX: diagnostic.harmonicCountX,
    harmonicCountY: diagnostic.harmonicCountY,
    nearFieldResultHash: diagnostic.resultHash,
    method: diagnostic.method,
    planarTmmReferenceHashes: diagnostic.planarTmmReferenceHashes,
    stackKind: diagnostic.stackKind,
    planeCount: diagnostic.planes.length,
    sampleCount: diagnostic.planes.reduce((sum, plane) => sum + plane.spatialSamples.length, 0),
    maxElectricIntensity: maxSampleValue(diagnostic, electricIntensity),
    maxMagneticIntensity: maxSampleValue(diagnostic, magneticIntensity),
    meanPoyntingFluxZ: meanSampleValue(diagnostic, (sample) => sample.poyntingFluxZ),
    maxElectricTransversalityResidual: diagnostic.residuals.maxElectricTransversalityResidual,
    maxMagneticTransversalityResidual: diagnostic.residuals.maxMagneticTransversalityResidual,
    maxFluxConsistencyResidual: diagnostic.residuals.maxFluxConsistencyResidual,
    outputOrderFieldResidual: diagnostic.residuals.outputOrderFieldResidual,
    nonSelfStackProductionBlocker: diagnostic.residuals.nonSelfStackProductionBlocker,
    patternedProductionBlocker: diagnostic.residuals.patternedProductionBlocker
  }));
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dNearFieldHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    status: report.status,
    harmonicCounts,
    zSamplesM: diagnostics[diagnostics.length - 1]?.zSamplesM ?? [],
    xSampleCount: diagnostics[diagnostics.length - 1]?.xSampleCount ?? input.xSampleCount ?? 2,
    ySampleCount: diagnostics[diagnostics.length - 1]?.ySampleCount ?? input.ySampleCount ?? 2,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dNearFieldHarmonicConvergenceLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

function convergenceRow(diagnostic: VectorRcwa2dNearFieldDiagnostic): ConvergenceSweepRow {
  return {
    parameter: "harmonicCountXY",
    value: diagnostic.harmonicCountX,
    observables: convergenceObservables(diagnostic),
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: diagnostic.solverVersion,
      energyResidual: diagnostic.residuals.maxFluxConsistencyResidual,
      boundaryResidual: Math.max(
        diagnostic.residuals.maxElectricTransversalityResidual,
        diagnostic.residuals.maxMagneticTransversalityResidual,
        diagnostic.residuals.outputOrderFieldResidual ?? 0
      ),
      harmonicTruncation: [diagnostic.harmonicCountX, diagnostic.harmonicCountY],
      warnings: diagnostic.warnings,
      approximationLabels: diagnostic.limitations
    })
  };
}

function convergenceObservables(diagnostic: VectorRcwa2dNearFieldDiagnostic): SolverObservable[] {
  const observables: SolverObservable[] = [
    observable("vector-2d-near-field-electric-intensity", "Maximum 2D vector near-field electric intensity", "complex-field", maxSampleValue(diagnostic, electricIntensity), "a.u."),
    observable("vector-2d-near-field-magnetic-intensity", "Maximum 2D vector near-field magnetic intensity", "complex-field", maxSampleValue(diagnostic, magneticIntensity), "a.u."),
    observable("vector-2d-near-field-poynting-flux-z", "Mean 2D vector near-field z Poynting flux", "poynting-flux", meanSampleValue(diagnostic, (sample) => sample.poyntingFluxZ), "a.u."),
    observable("vector-2d-near-field-electric-transversality-residual", "2D vector near-field electric transversality residual", "geometry-residual", diagnostic.residuals.maxElectricTransversalityResidual, "normalized"),
    observable("vector-2d-near-field-magnetic-transversality-residual", "2D vector near-field magnetic transversality residual", "geometry-residual", diagnostic.residuals.maxMagneticTransversalityResidual, "normalized"),
    observable("vector-2d-near-field-flux-consistency-residual", "2D vector near-field flux consistency residual", "poynting-flux", diagnostic.residuals.maxFluxConsistencyResidual, "normalized")
  ];
  if (diagnostic.residuals.outputOrderFieldResidual !== null) {
    observables.push(observable("vector-2d-near-field-output-order-field-residual", "2D vector near-field output order-field residual", "complex-field", diagnostic.residuals.outputOrderFieldResidual, "field-amplitude"));
  }
  for (let planeIndex = 0; planeIndex < diagnostic.planes.length; planeIndex += 1) {
    const plane = diagnostic.planes[planeIndex]!;
    for (let sampleIndex = 0; sampleIndex < plane.spatialSamples.length; sampleIndex += 1) {
      const sample = plane.spatialSamples[sampleIndex]!;
      const idSuffix = `z${planeIndex}-s${sampleIndex}`;
      observables.push(observable(`vector-2d-near-field-electric-intensity-${idSuffix}`, `2D vector near-field electric intensity ${idSuffix}`, "complex-field", electricIntensity(sample), "a.u."));
      observables.push(observable(`vector-2d-near-field-magnetic-intensity-${idSuffix}`, `2D vector near-field magnetic intensity ${idSuffix}`, "complex-field", magneticIntensity(sample), "a.u."));
      observables.push(observable(`vector-2d-near-field-poynting-flux-z-${idSuffix}`, `2D vector near-field Poynting flux ${idSuffix}`, "poynting-flux", sample.poyntingFluxZ, "a.u."));
    }
  }
  return observables;
}

function withHarmonicCount(
  spec: VectorRcwa2dNearFieldHarmonicConvergenceInput["spec"],
  harmonicCount: number
): VectorRcwa2dNearFieldHarmonicConvergenceInput["spec"] {
  return {
    ...spec,
    id: `${spec.id}-h${harmonicCount}`,
    label: `${spec.label} H=${harmonicCount}`,
    leftExterior: mediumWithHarmonicCount(spec.leftExterior, harmonicCount),
    layers: spec.layers.map((layer) => mediumWithHarmonicCount(layer, harmonicCount)),
    rightExterior: mediumWithHarmonicCount(spec.rightExterior, harmonicCount)
  };
}

function mediumWithHarmonicCount(
  medium: VectorRcwa2dNearFieldHarmonicConvergenceInput["spec"]["leftExterior"],
  harmonicCount: number
): VectorRcwa2dNearFieldHarmonicConvergenceInput["spec"]["leftExterior"] {
  return {
    ...medium,
    id: `${medium.id}-h${harmonicCount}`,
    label: `${medium.label} H=${harmonicCount}`,
    harmonicCountX: harmonicCount,
    harmonicCountY: harmonicCount
  };
}

function electricIntensity(sample: VectorRcwa2dNearFieldSpatialSample): number {
  return sample.electricField.reduce((sum, value) => sum + cabs2(value), 0);
}

function magneticIntensity(sample: VectorRcwa2dNearFieldSpatialSample): number {
  return sample.magneticField.reduce((sum, value) => sum + cabs2(value), 0);
}

function maxSampleValue(diagnostic: VectorRcwa2dNearFieldDiagnostic, selector: (sample: VectorRcwa2dNearFieldSpatialSample) => number): number {
  let max = 0;
  for (const plane of diagnostic.planes) {
    for (const sample of plane.spatialSamples) max = Math.max(max, Math.abs(selector(sample)));
  }
  return max;
}

function meanSampleValue(diagnostic: VectorRcwa2dNearFieldDiagnostic, selector: (sample: VectorRcwa2dNearFieldSpatialSample) => number): number {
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

function observable(id: string, label: string, kind: SolverObservable["kind"], value: number, unit: string): SolverObservable {
  return { id, label, kind, value, unit };
}

function normalizeHarmonicCounts(counts: readonly number[]): number[] {
  if (counts.length === 0) throw new Error("2D vector near-field convergence requires at least one harmonic count");
  return [...new Set(counts.map((count) => createRectangularHarmonicLattice2D({ countX: count, countY: count }).countX))].sort((a, b) => a - b);
}

function defaultHarmonicCounts(requestedFinalCount: number): number[] {
  const finalCount = createRectangularHarmonicLattice2D({ countX: requestedFinalCount, countY: requestedFinalCount }).countX;
  const counts = normalizeHarmonicCounts([
    Math.max(1, finalCount - 4),
    Math.max(1, finalCount - 2),
    finalCount
  ]);
  while (counts.length < 2) counts.push(counts[counts.length - 1]! + 2);
  return counts;
}

function convergenceWarnings(diagnostics: readonly VectorRcwa2dNearFieldDiagnostic[], harmonicCounts: readonly number[]): string[] {
  const warnings: string[] = [];
  if (diagnostics.length < 2) warnings.push("2D vector near-field harmonic convergence needs at least two harmonic counts to estimate a trend.");
  if (diagnostics.some((diagnostic) => diagnostic.status === "warning")) warnings.push("At least one 2D vector near-field diagnostic emitted residual warnings.");
  if (harmonicCounts.length !== new Set(harmonicCounts).size) warnings.push("Duplicate harmonic counts were collapsed after odd 2D harmonic normalization.");
  if (diagnostics.some((diagnostic) => diagnostic.residuals.patternedProductionBlocker > 0)) {
    warnings.push("Patterned 2D vector near-field convergence is diagnostic-only until modal near-field reconstruction and external 2D benchmarks validate patterned fields.");
  }
  return warnings;
}
