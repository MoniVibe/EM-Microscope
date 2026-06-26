import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createConvergenceReport,
  type ConvergenceReport,
  type ConvergenceSweepRow,
  type SolverObservable
} from "../../validation/solverContracts";
import { cabs } from "../complex";
import { createRectangularHarmonicLattice2D } from "./harmonics2d";
import type { ComplexMatrix } from "./rcwaMath";
import { maxComplexMatrixAbs } from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dBiorthogonalInterfaceMatching,
  type VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic,
  type VectorRcwa2dBiorthogonalInterfaceMatchingSpec
} from "./vectorRcwa2dBiorthogonalInterfaceMatching";
import {
  diagnoseVectorRcwa2dInterfaceMatching,
  type VectorRcwa2dInterfaceMatchingDiagnostic,
  type VectorRcwa2dInterfaceMatchingSpec,
  type VectorRcwa2dInterfaceScatteringBlocks
} from "./vectorRcwa2dInterfaceMatching";
import {
  diagnoseVectorRcwa2dLiBiorthogonalInterfaceMatching,
  type VectorRcwa2dLiBiorthogonalInterfaceMatchingDiagnostic,
  type VectorRcwa2dLiBiorthogonalInterfaceMatchingSpec
} from "./vectorRcwa2dLiBiorthogonalInterfaceMatching";

export type VectorRcwa2dInterfaceMatchingHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dInterfaceMatchingSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dBiorthogonalInterfaceMatchingHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dBiorthogonalInterfaceMatchingSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalInterfaceMatchingHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiBiorthogonalInterfaceMatchingSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dInterfaceMatchingHarmonicConvergenceRun = {
  harmonicCountX: number;
  harmonicCountY: number;
  resultHash: string;
  solverPath: "direct" | "biorthogonal" | "li-biorthogonal";
  method: InterfaceDiagnostic["method"];
  assemblyKind: InterfaceDiagnostic["assemblyKind"];
  vectorBlockSize: number;
  zeroOrderChannelIndices: [number, number];
  maxEquationResidual: number;
  maxSystemConditionNumber: number;
  maxScatteringMagnitude: number;
  directReferenceResidual: number | null;
  directReferenceSystemConditionNumber: number | null;
  leftProjectedSystemConditionNumber: number | null;
  rightProjectedSystemConditionNumber: number | null;
  selfInterfaceReflectionResidual: number | null;
  selfInterfaceTransmissionResidual: number | null;
  patternedProductionBlocker: number;
};

export type VectorRcwa2dInterfaceMatchingHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dInterfaceMatchingHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "direct";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dInterfaceMatchingHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export type VectorRcwa2dBiorthogonalInterfaceMatchingHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalInterfaceMatchingHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "biorthogonal";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dInterfaceMatchingHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export type VectorRcwa2dLiBiorthogonalInterfaceMatchingHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalInterfaceMatchingHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "li-biorthogonal";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dInterfaceMatchingHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

type InterfaceDiagnostic =
  | VectorRcwa2dInterfaceMatchingDiagnostic
  | VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic
  | VectorRcwa2dLiBiorthogonalInterfaceMatchingDiagnostic;

export const vectorRcwa2dInterfaceMatchingHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for the direct modal electric/magnetic interface-continuity solve.",
  "It tracks interface equation residuals, interface-system condition estimates, self-interface residuals, scattering-block magnitudes, and zero-order x/y scattering entries.",
  "Patterned direct interface convergence remains diagnostic-only until mode sorting, port normalization, source-projected order fields, and external 2D benchmarks validate patterned interfaces."
] as const;

export const vectorRcwa2dBiorthogonalInterfaceMatchingHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for the dual-projected electric/magnetic interface-continuity solve.",
  "It tracks projected equation residuals, direct-reference agreement, projected-system condition estimates, self-interface residuals, scattering-block magnitudes, and zero-order x/y scattering entries.",
  "Patterned biorthogonal interface convergence remains diagnostic-only until Li-factorized mode tracking, source-projected order fields, and external 2D benchmarks validate patterned interfaces."
] as const;

export const vectorRcwa2dLiBiorthogonalInterfaceMatchingHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for the Li-factorized dual-projected electric/magnetic interface-continuity solve.",
  "It tracks direct Li reference residuals, projected equation residuals, reference agreement, direct-reference and projected-system condition estimates, self-interface residuals, scattering-block magnitudes, and zero-order x/y scattering entries.",
  "Patterned Li interface convergence remains diagnostic-only until Li source-projected order fields, stack validation, and external 2D benchmarks validate patterned interfaces."
] as const;

export function runVectorRcwa2dInterfaceMatchingHarmonicConvergence(
  input: VectorRcwa2dInterfaceMatchingHarmonicConvergenceInput
): VectorRcwa2dInterfaceMatchingHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.left.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dInterfaceMatching(withHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-6;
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
    schema: "emmicro.maxwell.rcwa.vector2dInterfaceMatchingHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "direct" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dInterfaceMatchingHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

export function runVectorRcwa2dBiorthogonalInterfaceMatchingHarmonicConvergence(
  input: VectorRcwa2dBiorthogonalInterfaceMatchingHarmonicConvergenceInput
): VectorRcwa2dBiorthogonalInterfaceMatchingHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.left.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dBiorthogonalInterfaceMatching(withHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.biorthogonalInterfaceTolerance ?? 1e-6;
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
    schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalInterfaceMatchingHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "biorthogonal" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dBiorthogonalInterfaceMatchingHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

export function runVectorRcwa2dLiBiorthogonalInterfaceMatchingHarmonicConvergence(
  input: VectorRcwa2dLiBiorthogonalInterfaceMatchingHarmonicConvergenceInput
): VectorRcwa2dLiBiorthogonalInterfaceMatchingHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.left.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dLiBiorthogonalInterfaceMatching(withHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.biorthogonalInterfaceTolerance ?? 1e-6;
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
    schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalInterfaceMatchingHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "li-biorthogonal" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dLiBiorthogonalInterfaceMatchingHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

function convergenceRun(
  diagnostic: InterfaceDiagnostic,
  solverPath: VectorRcwa2dInterfaceMatchingHarmonicConvergenceRun["solverPath"],
  harmonicCount: number
): VectorRcwa2dInterfaceMatchingHarmonicConvergenceRun {
  const conditions = systemConditionNumbers(diagnostic);
  return {
    harmonicCountX: harmonicCount,
    harmonicCountY: harmonicCount,
    resultHash: diagnostic.resultHash,
    solverPath,
    method: diagnostic.method,
    assemblyKind: diagnostic.assemblyKind,
    vectorBlockSize: diagnostic.vectorBlockSize,
    zeroOrderChannelIndices: zeroOrderChannelIndices(harmonicCount),
    maxEquationResidual: maxEquationResidual(diagnostic),
    maxSystemConditionNumber: conditions.maxSystemConditionNumber,
    maxScatteringMagnitude: maxScatteringMagnitude(diagnostic.scattering),
    directReferenceResidual: directReferenceResidual(diagnostic),
    directReferenceSystemConditionNumber: conditions.directReferenceSystemConditionNumber,
    leftProjectedSystemConditionNumber: conditions.leftProjectedSystemConditionNumber,
    rightProjectedSystemConditionNumber: conditions.rightProjectedSystemConditionNumber,
    selfInterfaceReflectionResidual: diagnostic.residuals.selfInterfaceReflectionResidual,
    selfInterfaceTransmissionResidual: diagnostic.residuals.selfInterfaceTransmissionResidual,
    patternedProductionBlocker: patternedProductionBlocker(diagnostic)
  };
}

function convergenceRow(
  diagnostic: InterfaceDiagnostic,
  solverPath: VectorRcwa2dInterfaceMatchingHarmonicConvergenceRun["solverPath"],
  harmonicCount: number
): ConvergenceSweepRow {
  const lattice = createRectangularHarmonicLattice2D({ countX: harmonicCount, countY: harmonicCount });
  return {
    parameter: "harmonicCountXY",
    value: lattice.countX,
    observables: convergenceObservables(diagnostic, solverPath, harmonicCount),
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: diagnostic.solverVersion,
      boundaryResidual: Math.max(
        maxEquationResidual(diagnostic),
        directReferenceResidual(diagnostic) ?? 0,
        diagnostic.residuals.selfInterfaceReflectionResidual ?? 0,
        diagnostic.residuals.selfInterfaceTransmissionResidual ?? 0
      ),
      harmonicTruncation: [lattice.truncationOrderX, lattice.truncationOrderY],
      warnings: diagnostic.warnings,
      approximationLabels: diagnostic.limitations
    })
  };
}

function convergenceObservables(
  diagnostic: InterfaceDiagnostic,
  solverPath: VectorRcwa2dInterfaceMatchingHarmonicConvergenceRun["solverPath"],
  harmonicCount: number
): SolverObservable[] {
  const prefix = observablePrefix(solverPath);
  const conditions = systemConditionNumbers(diagnostic);
  const conditionThreshold = interfaceConditionThreshold(diagnostic);
  const observables = [
    observable(`${prefix}-max-equation-residual`, `${labelPrefix(solverPath)} max equation residual`, "geometry-residual", maxEquationResidual(diagnostic), "normalized"),
    observable(`${prefix}-max-system-condition-excess`, `${labelPrefix(solverPath)} max system condition excess`, "geometry-residual", conditionExcess(conditions.maxSystemConditionNumber, conditionThreshold), "condition-number"),
    observable(`${prefix}-max-scattering-magnitude`, `${labelPrefix(solverPath)} max scattering magnitude`, "complex-field", maxScatteringMagnitude(diagnostic.scattering), "field-amplitude"),
    observable(`${prefix}-patterned-production-blocker`, `${labelPrefix(solverPath)} patterned production blocker`, "geometry-residual", patternedProductionBlocker(diagnostic), "boolean")
  ];
  const referenceResidual = directReferenceResidual(diagnostic);
  if (referenceResidual !== null) {
    observables.push(observable(`${prefix}-direct-reference-residual`, `${labelPrefix(solverPath)} direct reference residual`, "geometry-residual", referenceResidual, "normalized"));
  }
  if (conditions.directReferenceSystemConditionNumber !== null) {
    observables.push(observable(`${prefix}-direct-reference-system-condition-excess`, `${labelPrefix(solverPath)} direct reference system condition excess`, "geometry-residual", conditionExcess(conditions.directReferenceSystemConditionNumber, conditionThreshold), "condition-number"));
  }
  if (conditions.leftProjectedSystemConditionNumber !== null) {
    observables.push(observable(`${prefix}-left-projected-system-condition-excess`, `${labelPrefix(solverPath)} left projected system condition excess`, "geometry-residual", conditionExcess(conditions.leftProjectedSystemConditionNumber, conditionThreshold), "condition-number"));
  }
  if (conditions.rightProjectedSystemConditionNumber !== null) {
    observables.push(observable(`${prefix}-right-projected-system-condition-excess`, `${labelPrefix(solverPath)} right projected system condition excess`, "geometry-residual", conditionExcess(conditions.rightProjectedSystemConditionNumber, conditionThreshold), "condition-number"));
  }
  if (diagnostic.residuals.selfInterfaceReflectionResidual !== null) {
    observables.push(observable(`${prefix}-self-interface-reflection-residual`, `${labelPrefix(solverPath)} self-interface reflection residual`, "reflectance", diagnostic.residuals.selfInterfaceReflectionResidual, "normalized"));
  }
  if (diagnostic.residuals.selfInterfaceTransmissionResidual !== null) {
    observables.push(observable(`${prefix}-self-interface-transmission-residual`, `${labelPrefix(solverPath)} self-interface transmission residual`, "transmittance", diagnostic.residuals.selfInterfaceTransmissionResidual, "normalized"));
  }
  observables.push(...zeroOrderScatteringObservables(diagnostic.scattering, solverPath, harmonicCount));
  return observables;
}

function zeroOrderScatteringObservables(
  scattering: VectorRcwa2dInterfaceScatteringBlocks,
  solverPath: VectorRcwa2dInterfaceMatchingHarmonicConvergenceRun["solverPath"],
  harmonicCount: number
): SolverObservable[] {
  const prefix = observablePrefix(solverPath);
  const [xIndex, yIndex] = zeroOrderChannelIndices(harmonicCount);
  const observables: SolverObservable[] = [];
  for (const [polarization, channelIndex] of [["x", xIndex], ["y", yIndex]] as const) {
    for (const [blockName, block] of scatteringBlocks(scattering)) {
      const value = block[channelIndex]?.[channelIndex] ?? { re: 0, im: 0 };
      observables.push(observable(`${prefix}-zero-order-${polarization}-${blockName}-real`, `${labelPrefix(solverPath)} zero-order ${polarization} ${blockName} real`, "complex-field", value.re, "field-amplitude"));
      observables.push(observable(`${prefix}-zero-order-${polarization}-${blockName}-imag`, `${labelPrefix(solverPath)} zero-order ${polarization} ${blockName} imag`, "complex-field", value.im, "field-amplitude"));
      observables.push(observable(`${prefix}-zero-order-${polarization}-${blockName}-magnitude`, `${labelPrefix(solverPath)} zero-order ${polarization} ${blockName} magnitude`, "complex-field", cabs(value), "field-amplitude"));
    }
  }
  return observables;
}

function withHarmonicCount<T extends {
  id: string;
  label: string;
  left: HarmonicMediumSpec;
  right: HarmonicMediumSpec;
}>(spec: T, harmonicCount: number): T {
  return {
    ...spec,
    id: `${spec.id}-h${harmonicCount}`,
    label: `${spec.label} H=${harmonicCount}`,
    left: mediumWithHarmonicCount(spec.left, harmonicCount),
    right: mediumWithHarmonicCount(spec.right, harmonicCount)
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
  if (counts.length === 0) throw new Error("2D vector interface matching convergence requires at least one harmonic count");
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

function zeroOrderChannelIndices(harmonicCount: number): [number, number] {
  const lattice = createRectangularHarmonicLattice2D({ countX: harmonicCount, countY: harmonicCount });
  return [lattice.zeroOrderIndex, lattice.zeroOrderIndex + lattice.count];
}

function maxScatteringMagnitude(scattering: VectorRcwa2dInterfaceScatteringBlocks): number {
  return Math.max(...scatteringBlocks(scattering).map(([, block]) => maxComplexMatrixAbs(block)));
}

function scatteringBlocks(scattering: VectorRcwa2dInterfaceScatteringBlocks): Array<[string, ComplexMatrix]> {
  return [
    ["s11", scattering.s11],
    ["s12", scattering.s12],
    ["s21", scattering.s21],
    ["s22", scattering.s22]
  ];
}

function maxEquationResidual(diagnostic: InterfaceDiagnostic): number {
  if ("interfaceEquationResidual" in diagnostic.residuals) return diagnostic.residuals.interfaceEquationResidual;
  return Math.max(
    "directReferenceEquationResidual" in diagnostic.residuals ? diagnostic.residuals.directReferenceEquationResidual : 0,
    diagnostic.residuals.leftProjectedEquationResidual,
    diagnostic.residuals.rightProjectedEquationResidual,
    diagnostic.residuals.dualProjectionAgreementResidual,
    diagnostic.residuals.referenceScatteringResidual
  );
}

function directReferenceResidual(diagnostic: InterfaceDiagnostic): number | null {
  if (!("referenceScatteringResidual" in diagnostic.residuals)) return null;
  return diagnostic.residuals.referenceScatteringResidual;
}

function systemConditionNumbers(diagnostic: InterfaceDiagnostic): {
  maxSystemConditionNumber: number;
  directReferenceSystemConditionNumber: number | null;
  leftProjectedSystemConditionNumber: number | null;
  rightProjectedSystemConditionNumber: number | null;
} {
  if ("interfaceSystemConditionNumber" in diagnostic.residuals) {
    return {
      maxSystemConditionNumber: diagnostic.residuals.interfaceSystemConditionNumber,
      directReferenceSystemConditionNumber: null,
      leftProjectedSystemConditionNumber: null,
      rightProjectedSystemConditionNumber: null
    };
  }
  return {
    maxSystemConditionNumber: Math.max(
      diagnostic.residuals.directReferenceSystemConditionNumber,
      diagnostic.residuals.leftProjectedSystemConditionNumber,
      diagnostic.residuals.rightProjectedSystemConditionNumber
    ),
    directReferenceSystemConditionNumber: diagnostic.residuals.directReferenceSystemConditionNumber,
    leftProjectedSystemConditionNumber: diagnostic.residuals.leftProjectedSystemConditionNumber,
    rightProjectedSystemConditionNumber: diagnostic.residuals.rightProjectedSystemConditionNumber
  };
}

function interfaceConditionThreshold(diagnostic: InterfaceDiagnostic): number {
  const tolerance = "biorthogonalInterfaceTolerance" in diagnostic
    ? diagnostic.biorthogonalInterfaceTolerance
    : diagnostic.tolerance;
  return 1 / Math.sqrt(Math.max(tolerance, 1e-15));
}

function conditionExcess(conditionNumber: number, threshold: number): number {
  return Number.isFinite(conditionNumber) ? Math.max(0, conditionNumber - threshold) : Number.POSITIVE_INFINITY;
}

function patternedProductionBlocker(diagnostic: InterfaceDiagnostic): number {
  if ("patternedProductionBlocker" in diagnostic.residuals) return diagnostic.residuals.patternedProductionBlocker;
  return diagnostic.assemblyKind === "patterned-or-truncated-interface" ? 1 : 0;
}

function convergenceWarnings(
  diagnostics: readonly InterfaceDiagnostic[],
  harmonicCounts: readonly number[],
  solverPath: VectorRcwa2dInterfaceMatchingHarmonicConvergenceRun["solverPath"]
): string[] {
  const warnings: string[] = [];
  if (diagnostics.length < 2) warnings.push("2D vector interface matching harmonic convergence needs at least two harmonic counts to estimate a trend.");
  if (harmonicCounts.length !== new Set(harmonicCounts).size) warnings.push("Duplicate harmonic counts were collapsed after odd 2D harmonic normalization.");
  if (diagnostics.some((diagnostic) => diagnostic.status === "warning")) warnings.push("At least one 2D vector interface matching diagnostic emitted residual or production-readiness warnings.");
  if (diagnostics.some((diagnostic) => patternedProductionBlocker(diagnostic) > 0)) {
    warnings.push(solverPath === "li-biorthogonal"
      ? "Patterned Li interface matching convergence is diagnostic-only until Li source-projected order fields, stack validation, and external 2D benchmarks validate patterned interfaces."
      : solverPath === "biorthogonal"
        ? "Patterned biorthogonal interface matching convergence is diagnostic-only until Li-factorized mode tracking, source-projected order fields, and external 2D benchmarks validate patterned interfaces."
        : "Patterned direct interface matching convergence is diagnostic-only until mode sorting, port normalization, source-projected order fields, and external 2D benchmarks validate patterned interfaces.");
  }
  return warnings;
}

function observablePrefix(solverPath: VectorRcwa2dInterfaceMatchingHarmonicConvergenceRun["solverPath"]): string {
  if (solverPath === "li-biorthogonal") return "vector-2d-li-biorthogonal-interface-matching";
  if (solverPath === "biorthogonal") return "vector-2d-biorthogonal-interface-matching";
  return "vector-2d-interface-matching";
}

function labelPrefix(solverPath: VectorRcwa2dInterfaceMatchingHarmonicConvergenceRun["solverPath"]): string {
  if (solverPath === "li-biorthogonal") return "Vector 2D Li biorthogonal interface matching";
  if (solverPath === "biorthogonal") return "Vector 2D biorthogonal interface matching";
  return "Vector 2D interface matching";
}

function observable(id: string, label: string, kind: SolverObservable["kind"], value: number, unit: string): SolverObservable {
  return { id, label, kind, value, unit };
}
