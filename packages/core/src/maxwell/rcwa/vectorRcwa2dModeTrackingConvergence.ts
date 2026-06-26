import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createConvergenceReport,
  type ConvergenceReport,
  type ConvergenceSweepRow,
  type SolverObservable
} from "../../validation/solverContracts";
import { createRectangularHarmonicLattice2D } from "./harmonics2d";
import {
  diagnoseVectorRcwa2dBiorthogonalModeTracking,
  type VectorRcwa2dBiorthogonalModeTrackingDiagnostic,
  type VectorRcwa2dBiorthogonalModeTrackingDiagnosticSpec
} from "./vectorRcwa2dBiorthogonalModeTracking";
import {
  diagnoseVectorRcwa2dLiBiorthogonalModeTracking,
  type VectorRcwa2dLiBiorthogonalModeTrackingDiagnostic,
  type VectorRcwa2dLiBiorthogonalModeTrackingDiagnosticSpec
} from "./vectorRcwa2dLiBiorthogonalModeTracking";
import {
  diagnoseVectorRcwa2dModeTracking,
  type VectorRcwa2dModeTrackingDiagnostic,
  type VectorRcwa2dModeTrackingDiagnosticSpec
} from "./vectorRcwa2dModeTracking";

export type VectorRcwa2dModeTrackingHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dModeTrackingDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dBiorthogonalModeTrackingHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dBiorthogonalModeTrackingDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalModeTrackingHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiBiorthogonalModeTrackingDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dModeTrackingHarmonicConvergenceRun = {
  harmonicCountX: number;
  harmonicCountY: number;
  resultHash: string;
  solverPath: "direct" | "biorthogonal" | "li-biorthogonal";
  method: ModeTrackingDiagnostic["method"];
  trackingKind: ModeTrackingDiagnostic["trackingKind"];
  vectorBlockSize: number;
  permutationResidual: number;
  selfIdentityPermutationResidual: number | null;
  minOverlapMagnitude: number;
  maxOverlapDeficit: number;
  lowOverlapPairCount: number;
  maxSelfOverlapIdentityResidual: number | null;
  patternedProductionBlocker: number;
};

export type VectorRcwa2dModeTrackingHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dModeTrackingHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "direct";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dModeTrackingHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export type VectorRcwa2dBiorthogonalModeTrackingHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalModeTrackingHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "biorthogonal";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dModeTrackingHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export type VectorRcwa2dLiBiorthogonalModeTrackingHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalModeTrackingHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "li-biorthogonal";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dModeTrackingHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

type ModeTrackingDiagnostic =
  | VectorRcwa2dModeTrackingDiagnostic
  | VectorRcwa2dBiorthogonalModeTrackingDiagnostic
  | VectorRcwa2dLiBiorthogonalModeTrackingDiagnostic;

export const vectorRcwa2dModeTrackingHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for direct electric/magnetic boundary-overlap mode tracking.",
  "It tracks permutation closure, identity self-tracking, minimum overlap magnitude, overlap deficit, low-overlap count, and patterned production blockers.",
  "Patterned direct mode-tracking convergence remains diagnostic-only until Li-factorized biorthogonal tracking, source-projected order fields, and external 2D benchmarks validate modal pairing."
] as const;

export const vectorRcwa2dBiorthogonalModeTrackingHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for dual-basis electric/magnetic mode tracking.",
  "It tracks permutation closure, identity self-tracking, electric/magnetic/combined self-overlap closure, minimum combined overlap, overlap deficit, low-overlap count, and patterned production blockers.",
  "Patterned biorthogonal mode-tracking convergence remains diagnostic-only until Li-factorized left/right eigenvector tracking, source-projected order fields, and external 2D benchmarks validate modal pairing."
] as const;

export const vectorRcwa2dLiBiorthogonalModeTrackingHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for Li-factorized dual-basis electric/magnetic mode tracking.",
  "It tracks permutation closure, identity self-tracking, Li electric/magnetic/combined self-overlap closure, minimum combined overlap, overlap deficit, low-overlap count, and patterned production blockers.",
  "Patterned Li mode-tracking convergence remains diagnostic-only until Li source-projected order fields and external 2D benchmarks validate modal pairing."
] as const;

export function runVectorRcwa2dModeTrackingHarmonicConvergence(
  input: VectorRcwa2dModeTrackingHarmonicConvergenceInput
): VectorRcwa2dModeTrackingHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.reference.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dModeTracking(withHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.trackingTolerance ?? 1e-6;
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows: diagnostics.map((diagnostic, index) => convergenceRow(diagnostic, "direct", harmonicCounts[index]!)),
    tolerance,
    warnings: convergenceWarnings(diagnostics, harmonicCounts, "direct")
  });
  const runs = diagnostics.map((diagnostic, index) => convergenceRun(diagnostic, "direct", harmonicCounts[index]!));
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dModeTrackingHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "direct" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dModeTrackingHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

export function runVectorRcwa2dBiorthogonalModeTrackingHarmonicConvergence(
  input: VectorRcwa2dBiorthogonalModeTrackingHarmonicConvergenceInput
): VectorRcwa2dBiorthogonalModeTrackingHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.reference.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dBiorthogonalModeTracking(withHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.biorthogonalTrackingTolerance ?? 1e-6;
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows: diagnostics.map((diagnostic, index) => convergenceRow(diagnostic, "biorthogonal", harmonicCounts[index]!)),
    tolerance,
    warnings: convergenceWarnings(diagnostics, harmonicCounts, "biorthogonal")
  });
  const runs = diagnostics.map((diagnostic, index) => convergenceRun(diagnostic, "biorthogonal", harmonicCounts[index]!));
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalModeTrackingHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "biorthogonal" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dBiorthogonalModeTrackingHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

export function runVectorRcwa2dLiBiorthogonalModeTrackingHarmonicConvergence(
  input: VectorRcwa2dLiBiorthogonalModeTrackingHarmonicConvergenceInput
): VectorRcwa2dLiBiorthogonalModeTrackingHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.reference.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dLiBiorthogonalModeTracking(withHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.biorthogonalTrackingTolerance ?? 1e-6;
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows: diagnostics.map((diagnostic, index) => convergenceRow(diagnostic, "li-biorthogonal", harmonicCounts[index]!)),
    tolerance,
    warnings: convergenceWarnings(diagnostics, harmonicCounts, "li-biorthogonal")
  });
  const runs = diagnostics.map((diagnostic, index) => convergenceRun(diagnostic, "li-biorthogonal", harmonicCounts[index]!));
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalModeTrackingHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "li-biorthogonal" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dLiBiorthogonalModeTrackingHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

function convergenceRun(
  diagnostic: ModeTrackingDiagnostic,
  solverPath: VectorRcwa2dModeTrackingHarmonicConvergenceRun["solverPath"],
  harmonicCount: number
): VectorRcwa2dModeTrackingHarmonicConvergenceRun {
  return {
    harmonicCountX: harmonicCount,
    harmonicCountY: harmonicCount,
    resultHash: diagnostic.resultHash,
    solverPath,
    method: diagnostic.method,
    trackingKind: diagnostic.trackingKind,
    vectorBlockSize: diagnostic.vectorBlockSize,
    permutationResidual: diagnostic.residuals.permutationResidual,
    selfIdentityPermutationResidual: diagnostic.residuals.selfIdentityPermutationResidual,
    minOverlapMagnitude: minOverlapMagnitude(diagnostic),
    maxOverlapDeficit: maxOverlapDeficit(diagnostic),
    lowOverlapPairCount: diagnostic.residuals.lowOverlapPairCount,
    maxSelfOverlapIdentityResidual: maxSelfOverlapIdentityResidual(diagnostic),
    patternedProductionBlocker: diagnostic.residuals.patternedProductionBlocker
  };
}

function convergenceRow(
  diagnostic: ModeTrackingDiagnostic,
  solverPath: VectorRcwa2dModeTrackingHarmonicConvergenceRun["solverPath"],
  harmonicCount: number
): ConvergenceSweepRow {
  const lattice = createRectangularHarmonicLattice2D({ countX: harmonicCount, countY: harmonicCount });
  return {
    parameter: "harmonicCountXY",
    value: lattice.countX,
    observables: convergenceObservables(diagnostic, solverPath),
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: diagnostic.solverVersion,
      boundaryResidual: maxTrackingResidual(diagnostic),
      harmonicTruncation: [lattice.truncationOrderX, lattice.truncationOrderY],
      warnings: diagnostic.warnings,
      approximationLabels: diagnostic.limitations
    })
  };
}

function convergenceObservables(
  diagnostic: ModeTrackingDiagnostic,
  solverPath: VectorRcwa2dModeTrackingHarmonicConvergenceRun["solverPath"]
): SolverObservable[] {
  const prefix = observablePrefix(solverPath);
  const observables = [
    observable(`${prefix}-permutation-residual`, `${labelPrefix(solverPath)} permutation residual`, "geometry-residual", diagnostic.residuals.permutationResidual, "normalized"),
    observable(`${prefix}-min-overlap-magnitude`, `${labelPrefix(solverPath)} minimum overlap magnitude`, "complex-field", minOverlapMagnitude(diagnostic), "normalized"),
    observable(`${prefix}-max-overlap-deficit`, `${labelPrefix(solverPath)} max overlap deficit`, "geometry-residual", maxOverlapDeficit(diagnostic), "normalized"),
    observable(`${prefix}-low-overlap-pair-count`, `${labelPrefix(solverPath)} low-overlap pair count`, "geometry-residual", diagnostic.residuals.lowOverlapPairCount, "count"),
    observable(`${prefix}-patterned-production-blocker`, `${labelPrefix(solverPath)} patterned production blocker`, "geometry-residual", diagnostic.residuals.patternedProductionBlocker, "boolean")
  ];
  if (diagnostic.residuals.selfIdentityPermutationResidual !== null) {
    observables.push(observable(`${prefix}-self-identity-permutation-residual`, `${labelPrefix(solverPath)} self identity permutation residual`, "geometry-residual", diagnostic.residuals.selfIdentityPermutationResidual, "normalized"));
  }
  const selfOverlapResidual = maxSelfOverlapIdentityResidual(diagnostic);
  if (selfOverlapResidual !== null) {
    observables.push(observable(`${prefix}-max-self-overlap-identity-residual`, `${labelPrefix(solverPath)} max self-overlap identity residual`, "geometry-residual", selfOverlapResidual, "normalized"));
  }
  return observables;
}

function withHarmonicCount<T extends {
  id: string;
  label: string;
  reference: HarmonicMediumSpec;
  candidate: HarmonicMediumSpec;
}>(spec: T, harmonicCount: number): T {
  return {
    ...spec,
    id: `${spec.id}-h${harmonicCount}`,
    label: `${spec.label} H=${harmonicCount}`,
    reference: mediumWithHarmonicCount(spec.reference, harmonicCount),
    candidate: mediumWithHarmonicCount(spec.candidate, harmonicCount)
  };
}

type HarmonicMediumSpec = {
  id: string;
  label: string;
  harmonicCountX: number;
  harmonicCountY?: number;
};

function mediumWithHarmonicCount<T extends HarmonicMediumSpec>(medium: T, harmonicCount: number): T {
  return {
    ...medium,
    id: `${medium.id}-h${harmonicCount}`,
    label: `${medium.label} H=${harmonicCount}`,
    harmonicCountX: harmonicCount,
    harmonicCountY: harmonicCount
  };
}

function normalizeHarmonicCounts(counts: readonly number[]): number[] {
  if (counts.length === 0) throw new Error("2D vector mode tracking convergence requires at least one harmonic count");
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

function minOverlapMagnitude(diagnostic: ModeTrackingDiagnostic): number {
  return "minOverlapMagnitude" in diagnostic.residuals
    ? diagnostic.residuals.minOverlapMagnitude
    : diagnostic.residuals.minCombinedOverlapMagnitude;
}

function maxOverlapDeficit(diagnostic: ModeTrackingDiagnostic): number {
  return "maxOverlapDeficit" in diagnostic.residuals
    ? diagnostic.residuals.maxOverlapDeficit
    : diagnostic.residuals.maxCombinedOverlapDeficit;
}

function maxSelfOverlapIdentityResidual(diagnostic: ModeTrackingDiagnostic): number | null {
  if (!("electricSelfOverlapIdentityResidual" in diagnostic.residuals)) return null;
  return Math.max(
    diagnostic.residuals.electricSelfOverlapIdentityResidual ?? 0,
    diagnostic.residuals.magneticSelfOverlapIdentityResidual ?? 0,
    diagnostic.residuals.combinedSelfOverlapIdentityResidual ?? 0
  );
}

function maxTrackingResidual(diagnostic: ModeTrackingDiagnostic): number {
  return Math.max(
    diagnostic.residuals.permutationResidual,
    diagnostic.residuals.selfIdentityPermutationResidual ?? 0,
    maxOverlapDeficit(diagnostic),
    maxSelfOverlapIdentityResidual(diagnostic) ?? 0,
    diagnostic.residuals.patternedProductionBlocker
  );
}

function convergenceWarnings(
  diagnostics: readonly ModeTrackingDiagnostic[],
  harmonicCounts: readonly number[],
  solverPath: VectorRcwa2dModeTrackingHarmonicConvergenceRun["solverPath"]
): string[] {
  const warnings: string[] = [];
  if (diagnostics.length < 2) warnings.push("2D vector mode-tracking harmonic convergence needs at least two harmonic counts to estimate a trend.");
  if (harmonicCounts.length !== new Set(harmonicCounts).size) warnings.push("Duplicate harmonic counts were collapsed after odd 2D harmonic normalization.");
  if (diagnostics.some((diagnostic) => diagnostic.status === "warning")) warnings.push("At least one 2D vector mode-tracking diagnostic emitted residual or production-readiness warnings.");
  if (diagnostics.some((diagnostic) => diagnostic.residuals.patternedProductionBlocker > 0)) {
    warnings.push(solverPath === "li-biorthogonal"
      ? "Patterned Li mode-tracking convergence is diagnostic-only until Li source-projected order fields and external 2D benchmarks validate modal pairing."
      : solverPath === "biorthogonal"
        ? "Patterned biorthogonal mode-tracking convergence is diagnostic-only until Li-factorized left/right eigenvectors, source-projected order fields, and external 2D benchmarks validate modal pairing."
        : "Patterned direct mode-tracking convergence is diagnostic-only until Li-factorized biorthogonal tracking, source-projected order fields, and external 2D benchmarks validate modal pairing.");
  }
  return warnings;
}

function observablePrefix(solverPath: VectorRcwa2dModeTrackingHarmonicConvergenceRun["solverPath"]): string {
  if (solverPath === "li-biorthogonal") return "vector-2d-li-biorthogonal-mode-tracking";
  if (solverPath === "biorthogonal") return "vector-2d-biorthogonal-mode-tracking";
  return "vector-2d-mode-tracking";
}

function labelPrefix(solverPath: VectorRcwa2dModeTrackingHarmonicConvergenceRun["solverPath"]): string {
  if (solverPath === "li-biorthogonal") return "Vector 2D Li biorthogonal mode tracking";
  if (solverPath === "biorthogonal") return "Vector 2D biorthogonal mode tracking";
  return "Vector 2D mode tracking";
}

function observable(id: string, label: string, kind: SolverObservable["kind"], value: number, unit: string): SolverObservable {
  return { id, label, kind, value, unit };
}
