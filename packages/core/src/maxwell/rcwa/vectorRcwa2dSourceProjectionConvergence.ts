import type { PhysicsComplexVec3 } from "../../physics/fields";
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
  diagnoseVectorRcwa2dLiSourceProjection,
  type VectorRcwa2dLiSourceProjectionDiagnostic,
  type VectorRcwa2dLiSourceProjectionDiagnosticSpec
} from "./vectorRcwa2dLiSourceProjection";
import {
  diagnoseVectorRcwa2dSourceProjection,
  type VectorRcwa2dSourceProjectionDiagnostic,
  type VectorRcwa2dSourceProjectionDiagnosticSpec
} from "./vectorRcwa2dSourceProjection";

export type VectorRcwa2dSourceProjectionHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dSourceProjectionDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dLiSourceProjectionHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiSourceProjectionDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dSourceProjectionHarmonicConvergenceRun = {
  harmonicCountX: number;
  harmonicCountY: number;
  resultHash: string;
  solverPath: "direct" | "li";
  method: SourceProjectionDiagnostic["method"];
  assemblyKind: SourceProjectionDiagnostic["assemblyKind"];
  vectorBlockSize: number;
  scalarHarmonicCount: number;
  incidentHarmonic: { m: number; n: number };
  incidentPowerFlux: number;
  incidentJonesPower: number;
  maxModalAmplitudeMagnitude: number;
  electricProjectionResidual: number;
  magneticProjectionResidual: number;
  combinedBoundaryProjectionResidual: number;
  transversalityResidual: number;
  incidentPowerFluxPositiveResidual: number;
  patternedProductionBlocker: number;
};

export type VectorRcwa2dSourceProjectionHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dSourceProjectionHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "direct";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dSourceProjectionHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export type VectorRcwa2dLiSourceProjectionHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dLiSourceProjectionHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "li";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dSourceProjectionHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

type SourceProjectionDiagnostic =
  | VectorRcwa2dSourceProjectionDiagnostic
  | VectorRcwa2dLiSourceProjectionDiagnostic;

export const vectorRcwa2dSourceProjectionHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for physical Jones-source projection into the direct 2D vector RCWA modal basis.",
  "It tracks E/H reconstruction residuals, k dot E transversality, positive incident flux, incident flux magnitude, target source-field components, and modal-amplitude scale.",
  "Patterned direct source-projection convergence remains diagnostic-only until Li-factorized mode tracking, patterned order fields, and external 2D benchmarks validate patterned modal excitation."
] as const;

export const vectorRcwa2dLiSourceProjectionHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for physical Jones-source projection into the Li-factorized 2D vector RCWA modal basis.",
  "It tracks Li E/H reconstruction residuals, k dot E transversality, positive incident flux, incident flux magnitude, target source-field components, and modal-amplitude scale.",
  "Patterned Li source-projection convergence remains diagnostic-only until Li source-to-order fields and external 2D benchmarks validate patterned modal excitation."
] as const;

export function runVectorRcwa2dSourceProjectionHarmonicConvergence(
  input: VectorRcwa2dSourceProjectionHarmonicConvergenceInput
): VectorRcwa2dSourceProjectionHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dSourceProjection(withHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.sourceProjectionTolerance ?? input.spec.admittanceTolerance ?? input.spec.tolerance ?? 1e-6;
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows: diagnostics.map((diagnostic) => convergenceRow(diagnostic, "direct")),
    tolerance,
    warnings: convergenceWarnings(diagnostics, harmonicCounts, "direct")
  });
  const runs = diagnostics.map((diagnostic) => convergenceRun(diagnostic, "direct"));
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dSourceProjectionHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "direct" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dSourceProjectionHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

export function runVectorRcwa2dLiSourceProjectionHarmonicConvergence(
  input: VectorRcwa2dLiSourceProjectionHarmonicConvergenceInput
): VectorRcwa2dLiSourceProjectionHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dLiSourceProjection(withHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance
    ?? input.spec.sourceProjectionTolerance
    ?? input.spec.admittanceTolerance
    ?? input.spec.liOperatorTolerance
    ?? input.spec.liFactorizationTolerance
    ?? input.spec.tolerance
    ?? 1e-6;
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows: diagnostics.map((diagnostic) => convergenceRow(diagnostic, "li")),
    tolerance,
    warnings: convergenceWarnings(diagnostics, harmonicCounts, "li")
  });
  const runs = diagnostics.map((diagnostic) => convergenceRun(diagnostic, "li"));
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiSourceProjectionHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "li" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dLiSourceProjectionHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

function convergenceRun(
  diagnostic: SourceProjectionDiagnostic,
  solverPath: VectorRcwa2dSourceProjectionHarmonicConvergenceRun["solverPath"]
): VectorRcwa2dSourceProjectionHarmonicConvergenceRun {
  return {
    harmonicCountX: diagnostic.lattice.countX,
    harmonicCountY: diagnostic.lattice.countY,
    resultHash: diagnostic.resultHash,
    solverPath,
    method: diagnostic.method,
    assemblyKind: diagnostic.assemblyKind,
    vectorBlockSize: diagnostic.vectorBlockSize,
    scalarHarmonicCount: diagnostic.scalarHarmonicCount,
    incidentHarmonic: { m: diagnostic.incidentHarmonic.mx, n: diagnostic.incidentHarmonic.my },
    incidentPowerFlux: diagnostic.incidentPowerFlux,
    incidentJonesPower: diagnostic.incidentJonesPower,
    maxModalAmplitudeMagnitude: maxComplexVectorAbs(diagnostic.modalAmplitudes),
    electricProjectionResidual: diagnostic.residuals.electricProjectionResidual,
    magneticProjectionResidual: diagnostic.residuals.magneticProjectionResidual,
    combinedBoundaryProjectionResidual: diagnostic.residuals.combinedBoundaryProjectionResidual,
    transversalityResidual: diagnostic.residuals.transversalityResidual,
    incidentPowerFluxPositiveResidual: diagnostic.residuals.incidentPowerFluxPositiveResidual,
    patternedProductionBlocker: diagnostic.residuals.patternedProductionBlocker
  };
}

function convergenceRow(
  diagnostic: SourceProjectionDiagnostic,
  solverPath: VectorRcwa2dSourceProjectionHarmonicConvergenceRun["solverPath"]
): ConvergenceSweepRow {
  return {
    parameter: "harmonicCountXY",
    value: diagnostic.lattice.countX,
    observables: convergenceObservables(diagnostic, solverPath),
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: diagnostic.solverVersion,
      energyResidual: Math.max(diagnostic.residuals.incidentPowerFluxPositiveResidual, 0),
      boundaryResidual: Math.max(
        diagnostic.residuals.electricProjectionResidual,
        diagnostic.residuals.magneticProjectionResidual,
        diagnostic.residuals.transversalityResidual
      ),
      harmonicTruncation: [diagnostic.lattice.truncationOrderX, diagnostic.lattice.truncationOrderY],
      warnings: diagnostic.warnings,
      approximationLabels: diagnostic.limitations
    })
  };
}

function convergenceObservables(
  diagnostic: SourceProjectionDiagnostic,
  solverPath: VectorRcwa2dSourceProjectionHarmonicConvergenceRun["solverPath"]
): SolverObservable[] {
  const prefix = observablePrefix(solverPath);
  const observables = [
    observable(`${prefix}-electric-projection-residual`, `${labelPrefix(solverPath)} electric projection residual`, "complex-field", diagnostic.residuals.electricProjectionResidual, "field-amplitude"),
    observable(`${prefix}-magnetic-projection-residual`, `${labelPrefix(solverPath)} magnetic projection residual`, "complex-field", diagnostic.residuals.magneticProjectionResidual, "field-amplitude"),
    observable(`${prefix}-combined-boundary-projection-residual`, `${labelPrefix(solverPath)} combined boundary projection residual`, "complex-field", diagnostic.residuals.combinedBoundaryProjectionResidual, "field-amplitude"),
    observable(`${prefix}-transversality-residual`, `${labelPrefix(solverPath)} transversality residual`, "geometry-residual", diagnostic.residuals.transversalityResidual, "normalized"),
    observable(`${prefix}-incident-power-flux-positive-residual`, `${labelPrefix(solverPath)} incident power flux positive residual`, "poynting-flux", diagnostic.residuals.incidentPowerFluxPositiveResidual, "boolean"),
    observable(`${prefix}-incident-power-flux`, `${labelPrefix(solverPath)} incident power flux`, "poynting-flux", diagnostic.incidentPowerFlux, "normalized"),
    observable(`${prefix}-incident-jones-power`, `${labelPrefix(solverPath)} incident Jones power`, "poynting-flux", diagnostic.incidentJonesPower, "normalized"),
    observable(`${prefix}-max-modal-amplitude-magnitude`, `${labelPrefix(solverPath)} max modal amplitude magnitude`, "complex-field", maxComplexVectorAbs(diagnostic.modalAmplitudes), "field-amplitude"),
    observable(`${prefix}-patterned-production-blocker`, `${labelPrefix(solverPath)} patterned production blocker`, "geometry-residual", diagnostic.residuals.patternedProductionBlocker, "boolean")
  ];
  observables.push(...complexVec3Observables(`${prefix}-target-electric-field`, `${labelPrefix(solverPath)} target electric field`, diagnostic.targetElectricField));
  observables.push(...complexVec3Observables(`${prefix}-target-magnetic-field`, `${labelPrefix(solverPath)} target magnetic field`, diagnostic.targetMagneticField));
  return observables;
}

function withHarmonicCount<T extends {
  id: string;
  label: string;
  harmonicCountX: number;
  harmonicCountY?: number;
}>(spec: T, harmonicCount: number): T {
  return {
    ...spec,
    id: `${spec.id}-h${harmonicCount}`,
    label: `${spec.label} H=${harmonicCount}`,
    harmonicCountX: harmonicCount,
    harmonicCountY: harmonicCount
  };
}

function normalizeHarmonicCounts(counts: readonly number[]): number[] {
  if (counts.length === 0) throw new Error("2D vector source-projection convergence requires at least one harmonic count");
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

function convergenceWarnings(
  diagnostics: readonly SourceProjectionDiagnostic[],
  harmonicCounts: readonly number[],
  solverPath: VectorRcwa2dSourceProjectionHarmonicConvergenceRun["solverPath"]
): string[] {
  const warnings: string[] = [];
  if (diagnostics.length < 2) warnings.push("2D vector source-projection harmonic convergence needs at least two harmonic counts to estimate a trend.");
  if (harmonicCounts.length !== new Set(harmonicCounts).size) warnings.push("Duplicate harmonic counts were collapsed after odd 2D harmonic normalization.");
  if (diagnostics.some((diagnostic) => diagnostic.status === "warning")) warnings.push("At least one 2D vector source-projection diagnostic emitted residual or production-readiness warnings.");
  if (diagnostics.some((diagnostic) => diagnostic.residuals.patternedProductionBlocker > 0)) {
    warnings.push(solverPath === "li"
      ? "Patterned Li source-projection convergence is diagnostic-only until Li source-to-order fields and external 2D benchmarks validate patterned modal excitation."
      : "Patterned direct source-projection convergence is diagnostic-only until Li-factorized mode tracking, patterned order fields, and external 2D benchmarks validate patterned modal excitation.");
  }
  return warnings;
}

function complexVec3Observables(prefix: string, label: string, vector: PhysicsComplexVec3): SolverObservable[] {
  const names = ["x", "y", "z"] as const;
  return vector.flatMap((value, index) => [
    observable(`${prefix}-${names[index]}-re`, `${label} ${names[index]} real`, "complex-field", value.re, "field-amplitude"),
    observable(`${prefix}-${names[index]}-im`, `${label} ${names[index]} imag`, "complex-field", value.im, "field-amplitude"),
    observable(`${prefix}-${names[index]}-magnitude`, `${label} ${names[index]} magnitude`, "complex-field", cabs(value), "field-amplitude")
  ]);
}

function maxComplexVectorAbs(vector: readonly Complex[]): number {
  return vector.reduce((max, value) => Math.max(max, cabs(value)), 0);
}

function observablePrefix(solverPath: VectorRcwa2dSourceProjectionHarmonicConvergenceRun["solverPath"]): string {
  return solverPath === "li" ? "vector-2d-li-source-projection" : "vector-2d-source-projection";
}

function labelPrefix(solverPath: VectorRcwa2dSourceProjectionHarmonicConvergenceRun["solverPath"]): string {
  return solverPath === "li" ? "Vector 2D Li source projection" : "Vector 2D source projection";
}

function observable(id: string, label: string, kind: SolverObservable["kind"], value: number, unit: string): SolverObservable {
  return { id, label, kind, value, unit };
}
