import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createConvergenceReport,
  type ConvergenceReport,
  type ConvergenceSweepRow,
  type SolverObservable
} from "../../validation/solverContracts";
import { cabs, type Complex } from "../complex";
import { createRectangularHarmonicLattice2D } from "./harmonics2d";
import {
  diagnoseVectorRcwa2dOperatorEigensystem,
  type VectorRcwa2dEigensystemDiagnostic,
  type VectorRcwa2dEigensystemDiagnosticSpec,
  type VectorRcwa2dOperatorEigenmode
} from "./vectorRcwa2dEigensystem";
import {
  diagnoseVectorRcwa2dLiEigensystem,
  type VectorRcwa2dLiEigensystemDiagnostic,
  type VectorRcwa2dLiEigensystemDiagnosticSpec,
  type VectorRcwa2dLiOperatorEigenmode
} from "./vectorRcwa2dLiEigensystem";

export type VectorRcwa2dEigensystemHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dEigensystemDiagnosticSpec;
  harmonicCounts?: number[];
  trackedModeCount?: number;
  tolerance?: number;
};

export type VectorRcwa2dLiEigensystemHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiEigensystemDiagnosticSpec;
  harmonicCounts?: number[];
  trackedModeCount?: number;
  tolerance?: number;
};

export type VectorRcwa2dEigensystemHarmonicConvergenceRun = {
  harmonicCountX: number;
  harmonicCountY: number;
  resultHash: string;
  solverPath: "direct-pq" | "li-pq";
  method: VectorRcwa2dEigensystemDiagnostic["method"] | VectorRcwa2dLiEigensystemDiagnostic["method"];
  assemblyKind: VectorRcwa2dEigensystemDiagnostic["assemblyKind"];
  vectorBlockSize: number;
  trackedModeCount: number;
  maxEigenResidual: number;
  eigensolverOffDiagonalNorm: number;
  companionEigensolverOffDiagonalNorm: number;
  maxPqQpEigenvalueMatchingResidual: number;
  maxExpectedEigenvalueResidual: number | null;
  maxExpectedEigenvalueMatchingResidual: number | null;
  homogeneousOperatorResidual: number | null;
  liOperatorDirectResidual: number | null;
  patternedProductionBlocker: number;
};

export type VectorRcwa2dEigensystemHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dEigensystemHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "direct-pq";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  trackedModeCount: number;
  tolerance: number;
  runs: VectorRcwa2dEigensystemHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export type VectorRcwa2dLiEigensystemHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dLiEigensystemHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "li-pq";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  trackedModeCount: number;
  tolerance: number;
  runs: VectorRcwa2dEigensystemHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

type EigensystemDiagnostic = VectorRcwa2dEigensystemDiagnostic | VectorRcwa2dLiEigensystemDiagnostic;
type EigensystemMode = VectorRcwa2dOperatorEigenmode | VectorRcwa2dLiOperatorEigenmode;

export const vectorRcwa2dEigensystemHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for the direct 2D vector RCWA P/Q eigensystem diagnostic.",
  "It tracks eigenpair residuals, QR off-diagonal residuals, homogeneous analytic residuals when available, and a deterministic low-attenuation kz/eigenvalue spectrum signature.",
  "Patterned direct eigensystem convergence remains diagnostic-only until Li-factorized mode tracking, S-matrices, source/order fields, and external 2D benchmarks validate patterned modal mappings."
] as const;

export const vectorRcwa2dLiEigensystemHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for the Li-factorized 2D vector RCWA P/Q eigensystem diagnostic.",
  "It tracks eigenpair residuals, QR off-diagonal residuals, homogeneous analytic residuals, Li/direct operator agreement when available, and a deterministic low-attenuation kz/eigenvalue spectrum signature.",
  "Patterned Li eigensystem convergence remains diagnostic-only until biorthogonal mode tracking, S-matrices, source/order fields, and external 2D benchmarks validate patterned modal mappings."
] as const;

export function runVectorRcwa2dEigensystemHarmonicConvergence(
  input: VectorRcwa2dEigensystemHarmonicConvergenceInput
): VectorRcwa2dEigensystemHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dOperatorEigensystem(withDirectHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance ?? 1e-6;
  const trackedModeCount = resolvedTrackedModeCount(input.trackedModeCount, diagnostics);
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows: diagnostics.map((diagnostic, index) => convergenceRow(diagnostic, "direct-pq", harmonicCounts[index]!, trackedModeCount)),
    tolerance,
    warnings: convergenceWarnings(diagnostics, harmonicCounts, "direct-pq")
  });
  const runs = diagnostics.map((diagnostic, index) => convergenceRun(diagnostic, "direct-pq", harmonicCounts[index]!, trackedModeCount));
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dEigensystemHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "direct-pq" as const,
    status: report.status,
    harmonicCounts,
    trackedModeCount,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dEigensystemHarmonicConvergenceLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

export function runVectorRcwa2dLiEigensystemHarmonicConvergence(
  input: VectorRcwa2dLiEigensystemHarmonicConvergenceInput
): VectorRcwa2dLiEigensystemHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dLiEigensystem(withLiHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance
    ?? input.spec.eigensolverTolerance
    ?? input.spec.liOperatorTolerance
    ?? input.spec.liFactorizationTolerance
    ?? input.spec.tolerance
    ?? 1e-6;
  const trackedModeCount = resolvedTrackedModeCount(input.trackedModeCount, diagnostics);
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows: diagnostics.map((diagnostic, index) => convergenceRow(diagnostic, "li-pq", harmonicCounts[index]!, trackedModeCount)),
    tolerance,
    warnings: convergenceWarnings(diagnostics, harmonicCounts, "li-pq")
  });
  const runs = diagnostics.map((diagnostic, index) => convergenceRun(diagnostic, "li-pq", harmonicCounts[index]!, trackedModeCount));
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiEigensystemHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "li-pq" as const,
    status: report.status,
    harmonicCounts,
    trackedModeCount,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dLiEigensystemHarmonicConvergenceLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

function convergenceRun(
  diagnostic: EigensystemDiagnostic,
  solverPath: VectorRcwa2dEigensystemHarmonicConvergenceRun["solverPath"],
  harmonicCount: number,
  trackedModeCount: number
): VectorRcwa2dEigensystemHarmonicConvergenceRun {
  const lattice = createRectangularHarmonicLattice2D({ countX: harmonicCount, countY: harmonicCount });
  return {
    harmonicCountX: lattice.countX,
    harmonicCountY: lattice.countY,
    resultHash: diagnostic.resultHash,
    solverPath,
    method: diagnostic.method,
    assemblyKind: diagnostic.assemblyKind,
    vectorBlockSize: diagnostic.vectorBlockSize,
    trackedModeCount,
    maxEigenResidual: diagnostic.residuals.maxEigenResidual,
    eigensolverOffDiagonalNorm: diagnostic.eigensolver.offDiagonalNorm,
    companionEigensolverOffDiagonalNorm: diagnostic.companionEigensolver?.offDiagonalNorm ?? Number.POSITIVE_INFINITY,
    maxPqQpEigenvalueMatchingResidual: diagnostic.residuals.maxPqQpEigenvalueMatchingResidual ?? Number.POSITIVE_INFINITY,
    maxExpectedEigenvalueResidual: diagnostic.residuals.maxExpectedEigenvalueResidual,
    maxExpectedEigenvalueMatchingResidual: diagnostic.residuals.maxExpectedEigenvalueMatchingResidual,
    homogeneousOperatorResidual: homogeneousOperatorResidual(diagnostic),
    liOperatorDirectResidual: liOperatorDirectResidual(diagnostic),
    patternedProductionBlocker: diagnostic.assemblyKind === "patterned-or-truncated" ? 1 : 0
  };
}

function convergenceRow(
  diagnostic: EigensystemDiagnostic,
  solverPath: VectorRcwa2dEigensystemHarmonicConvergenceRun["solverPath"],
  harmonicCount: number,
  trackedModeCount: number
): ConvergenceSweepRow {
  const lattice = createRectangularHarmonicLattice2D({ countX: harmonicCount, countY: harmonicCount });
  return {
    parameter: "harmonicCountXY",
    value: lattice.countX,
    observables: convergenceObservables(diagnostic, solverPath, trackedModeCount),
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: diagnostic.solverVersion,
      energyResidual: diagnostic.eigensolver.offDiagonalNorm,
      boundaryResidual: diagnostic.residuals.maxEigenResidual,
      harmonicTruncation: [lattice.truncationOrderX, lattice.truncationOrderY],
      warnings: diagnostic.warnings,
      approximationLabels: diagnostic.limitations
    })
  };
}

function convergenceObservables(
  diagnostic: EigensystemDiagnostic,
  solverPath: VectorRcwa2dEigensystemHarmonicConvergenceRun["solverPath"],
  trackedModeCount: number
): SolverObservable[] {
  const prefix = solverPath === "li-pq" ? "vector-2d-li-eigensystem" : "vector-2d-eigensystem";
  const observables: SolverObservable[] = [
    observable(`${prefix}-eigenpair-residual`, `${labelPrefix(solverPath)} eigenpair residual`, "geometry-residual", diagnostic.residuals.maxEigenResidual, "normalized"),
    observable(`${prefix}-qr-off-diagonal-residual`, `${labelPrefix(solverPath)} QR off-diagonal residual`, "geometry-residual", diagnostic.eigensolver.offDiagonalNorm, "normalized"),
    observable(`${prefix}-companion-qr-off-diagonal-residual`, `${labelPrefix(solverPath)} companion QR off-diagonal residual`, "geometry-residual", diagnostic.companionEigensolver?.offDiagonalNorm ?? Number.POSITIVE_INFINITY, "normalized"),
    observable(`${prefix}-pq-qp-spectrum-matching-residual`, `${labelPrefix(solverPath)} P/Q companion spectrum matching residual`, "geometry-residual", diagnostic.residuals.maxPqQpEigenvalueMatchingResidual ?? Number.POSITIVE_INFINITY, "normalized")
  ];
  if (diagnostic.residuals.maxExpectedEigenvalueResidual !== null) {
    observables.push(observable(`${prefix}-homogeneous-eigenspectrum-residual`, `${labelPrefix(solverPath)} homogeneous eigenspectrum residual`, "geometry-residual", diagnostic.residuals.maxExpectedEigenvalueResidual, "normalized"));
  }
  if (diagnostic.residuals.maxExpectedEigenvalueMatchingResidual !== null) {
    observables.push(observable(`${prefix}-homogeneous-eigenspectrum-matching-residual`, `${labelPrefix(solverPath)} homogeneous eigenspectrum matching residual`, "geometry-residual", diagnostic.residuals.maxExpectedEigenvalueMatchingResidual, "normalized"));
  }
  const homogeneousResidual = homogeneousOperatorResidual(diagnostic);
  if (homogeneousResidual !== null) {
    observables.push(observable(`${prefix}-homogeneous-operator-residual`, `${labelPrefix(solverPath)} homogeneous operator residual`, "geometry-residual", homogeneousResidual, "normalized"));
  }
  const directResidual = liOperatorDirectResidual(diagnostic);
  if (directResidual !== null) {
    observables.push(observable(`${prefix}-direct-operator-residual`, `${labelPrefix(solverPath)} direct-operator agreement residual`, "geometry-residual", directResidual, "normalized"));
  }
  const modes = sortedSpectrumModes(diagnostic.modes).slice(0, trackedModeCount);
  for (let index = 0; index < modes.length; index += 1) {
    const mode = modes[index]!;
    observables.push(observable(`${prefix}-tracked-kz-real-${index}`, `${labelPrefix(solverPath)} tracked kz real ${index}`, "complex-field", mode.normalizedKz.re, "normalized"));
    observables.push(observable(`${prefix}-tracked-kz-imag-${index}`, `${labelPrefix(solverPath)} tracked kz imag ${index}`, "complex-field", mode.normalizedKz.im, "normalized"));
    observables.push(observable(`${prefix}-tracked-eigenvalue-real-${index}`, `${labelPrefix(solverPath)} tracked eigenvalue real ${index}`, "complex-field", mode.eigenvalue.re, "normalized"));
    observables.push(observable(`${prefix}-tracked-eigenvalue-imag-${index}`, `${labelPrefix(solverPath)} tracked eigenvalue imag ${index}`, "complex-field", mode.eigenvalue.im, "normalized"));
  }
  return observables;
}

function withDirectHarmonicCount(
  spec: VectorRcwa2dEigensystemDiagnosticSpec,
  harmonicCount: number
): VectorRcwa2dEigensystemDiagnosticSpec {
  return {
    ...spec,
    id: `${spec.id}-h${harmonicCount}`,
    label: `${spec.label} H=${harmonicCount}`,
    harmonicCountX: harmonicCount,
    harmonicCountY: harmonicCount
  };
}

function withLiHarmonicCount(
  spec: VectorRcwa2dLiEigensystemDiagnosticSpec,
  harmonicCount: number
): VectorRcwa2dLiEigensystemDiagnosticSpec {
  return {
    ...spec,
    id: `${spec.id}-h${harmonicCount}`,
    label: `${spec.label} H=${harmonicCount}`,
    harmonicCountX: harmonicCount,
    harmonicCountY: harmonicCount
  };
}

function normalizeHarmonicCounts(counts: readonly number[]): number[] {
  if (counts.length === 0) throw new Error("2D vector eigensystem convergence requires at least one harmonic count");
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

function resolvedTrackedModeCount(requestedCount: number | undefined, diagnostics: readonly EigensystemDiagnostic[]): number {
  const requested = Math.max(1, Math.floor(requestedCount ?? 4));
  return Math.max(1, Math.min(requested, ...diagnostics.map((diagnostic) => diagnostic.modes.length)));
}

function sortedSpectrumModes(modes: readonly EigensystemMode[]): EigensystemMode[] {
  return [...modes].sort(compareSpectrumModes);
}

function compareSpectrumModes(a: EigensystemMode, b: EigensystemMode): number {
  return compareNumbers(Math.abs(a.normalizedKz.im), Math.abs(b.normalizedKz.im))
    || compareNumbers(b.normalizedKz.re, a.normalizedKz.re)
    || compareNumbers(cabs(a.eigenvalue), cabs(b.eigenvalue))
    || compareComplex(a.normalizedKz, b.normalizedKz)
    || a.modeIndex - b.modeIndex;
}

function compareComplex(a: Complex, b: Complex): number {
  return compareNumbers(a.re, b.re) || compareNumbers(a.im, b.im);
}

function compareNumbers(a: number, b: number): number {
  const delta = a - b;
  return Math.abs(delta) < 1e-12 ? 0 : delta;
}

function convergenceWarnings(
  diagnostics: readonly EigensystemDiagnostic[],
  harmonicCounts: readonly number[],
  solverPath: VectorRcwa2dEigensystemHarmonicConvergenceRun["solverPath"]
): string[] {
  const warnings: string[] = [];
  if (diagnostics.length < 2) warnings.push("2D vector eigensystem harmonic convergence needs at least two harmonic counts to estimate a trend.");
  if (harmonicCounts.length !== new Set(harmonicCounts).size) warnings.push("Duplicate harmonic counts were collapsed after odd 2D harmonic normalization.");
  if (diagnostics.some((diagnostic) => diagnostic.status === "warning")) warnings.push("At least one 2D vector eigensystem diagnostic emitted residual or production-readiness warnings.");
  if (diagnostics.some((diagnostic) => diagnostic.assemblyKind === "patterned-or-truncated")) {
    warnings.push(solverPath === "li-pq"
      ? "Patterned Li eigensystem convergence is diagnostic-only until biorthogonal tracking, S-matrices, order fields, and external 2D benchmarks validate patterned modal mappings."
      : "Patterned direct eigensystem convergence is diagnostic-only until Li-factorized mode tracking, S-matrices, order fields, and external 2D benchmarks validate patterned modal mappings.");
  }
  return warnings;
}

function homogeneousOperatorResidual(diagnostic: EigensystemDiagnostic): number | null {
  return "operatorHomogeneousResidual" in diagnostic.residuals
    ? diagnostic.residuals.operatorHomogeneousResidual
    : diagnostic.residuals.liOperatorHomogeneousResidual;
}

function liOperatorDirectResidual(diagnostic: EigensystemDiagnostic): number | null {
  return "liOperatorDirectResidual" in diagnostic.residuals ? diagnostic.residuals.liOperatorDirectResidual : null;
}

function labelPrefix(solverPath: VectorRcwa2dEigensystemHarmonicConvergenceRun["solverPath"]): string {
  return solverPath === "li-pq" ? "Vector 2D Li eigensystem" : "Vector 2D eigensystem";
}

function observable(id: string, label: string, kind: SolverObservable["kind"], value: number, unit: string): SolverObservable {
  return { id, label, kind, value, unit };
}
