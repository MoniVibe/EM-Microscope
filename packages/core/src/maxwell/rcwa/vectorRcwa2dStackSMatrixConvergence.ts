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
  diagnoseVectorRcwa2dBiorthogonalStackSMatrix,
  type VectorRcwa2dBiorthogonalStackSMatrixDiagnostic,
  type VectorRcwa2dBiorthogonalStackSMatrixDiagnosticSpec
} from "./vectorRcwa2dBiorthogonalStackSMatrix";
import type { VectorRcwa2dInterfaceScatteringBlocks } from "./vectorRcwa2dInterfaceMatching";
import {
  diagnoseVectorRcwa2dLiBiorthogonalStackSMatrix,
  type VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic,
  type VectorRcwa2dLiBiorthogonalStackSMatrixDiagnosticSpec
} from "./vectorRcwa2dLiBiorthogonalStackSMatrix";
import {
  diagnoseVectorRcwa2dStackSMatrix,
  type VectorRcwa2dStackSMatrixDiagnostic,
  type VectorRcwa2dStackSMatrixDiagnosticSpec
} from "./vectorRcwa2dStackSMatrix";

export type VectorRcwa2dStackSMatrixHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dStackSMatrixDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dBiorthogonalStackSMatrixHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dBiorthogonalStackSMatrixDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalStackSMatrixHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiBiorthogonalStackSMatrixDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dStackSMatrixHarmonicConvergenceRun = {
  harmonicCountX: number;
  harmonicCountY: number;
  resultHash: string;
  solverPath: "direct" | "biorthogonal" | "li-biorthogonal";
  method: StackDiagnostic["method"];
  stackKind: StackDiagnostic["stackKind"];
  layerCount: number;
  vectorBlockSize: number;
  zeroOrderChannelIndices: [number, number];
  maxScatteringMagnitude: number;
  maxInterfaceResidual: number;
  maxInterfaceSystemConditionNumber: number;
  directReferenceInterfaceConditionNumber: number | null;
  projectedInterfaceConditionNumber: number | null;
  maxRedhefferDenominatorConditionNumber: number;
  maxModeSortingPermutationResidual: number | null;
  maxModeSortingEigenResidual: number | null;
  cascadeAssociativityResidual: number;
  directAgreementResidual: number | null;
  selfStackReflectionResidual: number | null;
  selfStackTransmissionResidual: number | null;
  propagationPassivityExcess: number;
  patternedProductionBlocker: number;
};

export type VectorRcwa2dStackSMatrixHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dStackSMatrixHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "direct";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dStackSMatrixHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export type VectorRcwa2dBiorthogonalStackSMatrixHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalStackSMatrixHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "biorthogonal";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dStackSMatrixHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export type VectorRcwa2dLiBiorthogonalStackSMatrixHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalStackSMatrixHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "li-biorthogonal";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dStackSMatrixHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

type StackDiagnostic =
  | VectorRcwa2dStackSMatrixDiagnostic
  | VectorRcwa2dBiorthogonalStackSMatrixDiagnostic
  | VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic;

export const vectorRcwa2dStackSMatrixHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for the direct 2D vector stack S-matrix diagnostic.",
  "It tracks interface residuals, interface-system condition estimates, mode-sorting residuals, Redheffer denominator condition estimates, Redheffer associativity, self-stack residuals, propagation passivity, scattering-block magnitudes, and zero-order x/y scattering entries.",
  "Patterned direct stack S-matrix convergence remains diagnostic-only until source-projected order fields, near-field reconstruction, and external 2D benchmarks validate the sorted patterned stack cascade."
] as const;

export const vectorRcwa2dBiorthogonalStackSMatrixHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for the dual-projected 2D vector stack S-matrix diagnostic.",
  "It tracks projected interface residuals, direct-stack agreement, direct-reference/projected interface condition estimates, Redheffer denominator condition estimates, Redheffer associativity, self-stack residuals, propagation passivity, scattering-block magnitudes, and zero-order x/y scattering entries.",
  "Patterned biorthogonal stack S-matrix convergence remains diagnostic-only until Li-factorized mode tracking, source-projected order fields, near-field reconstruction, and external 2D benchmarks validate patterned stacks."
] as const;

export const vectorRcwa2dLiBiorthogonalStackSMatrixHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for the Li-factorized dual-projected 2D vector stack S-matrix diagnostic.",
  "It tracks Li projected interface residuals, direct-interface agreement, direct-reference/projected interface condition estimates, Redheffer denominator condition estimates, Redheffer associativity, self-stack residuals, propagation passivity, scattering-block magnitudes, and zero-order x/y scattering entries.",
  "Patterned Li stack S-matrix convergence remains diagnostic-only until source-projected order fields, near-field reconstruction, and external 2D benchmarks validate patterned stacks."
] as const;

export function runVectorRcwa2dStackSMatrixHarmonicConvergence(
  input: VectorRcwa2dStackSMatrixHarmonicConvergenceInput
): VectorRcwa2dStackSMatrixHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.leftExterior.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dStackSMatrix(withHarmonicCount(input.spec, harmonicCount)));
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
    schema: "emmicro.maxwell.rcwa.vector2dStackSMatrixHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "direct" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dStackSMatrixHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

export function runVectorRcwa2dBiorthogonalStackSMatrixHarmonicConvergence(
  input: VectorRcwa2dBiorthogonalStackSMatrixHarmonicConvergenceInput
): VectorRcwa2dBiorthogonalStackSMatrixHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.leftExterior.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dBiorthogonalStackSMatrix(withHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.biorthogonalStackTolerance ?? 1e-6;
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
    schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalStackSMatrixHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "biorthogonal" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dBiorthogonalStackSMatrixHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

export function runVectorRcwa2dLiBiorthogonalStackSMatrixHarmonicConvergence(
  input: VectorRcwa2dLiBiorthogonalStackSMatrixHarmonicConvergenceInput
): VectorRcwa2dLiBiorthogonalStackSMatrixHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.leftExterior.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dLiBiorthogonalStackSMatrix(withHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.liBiorthogonalStackTolerance ?? 1e-6;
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
    schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalStackSMatrixHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "li-biorthogonal" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dLiBiorthogonalStackSMatrixHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

function convergenceRun(
  diagnostic: StackDiagnostic,
  solverPath: VectorRcwa2dStackSMatrixHarmonicConvergenceRun["solverPath"],
  harmonicCount: number
): VectorRcwa2dStackSMatrixHarmonicConvergenceRun {
  const channelIndices = zeroOrderChannelIndices(harmonicCount);
  const conditions = interfaceConditionSummary(diagnostic);
  const sorting = modeSortingSummary(diagnostic);
  return {
    harmonicCountX: harmonicCount,
    harmonicCountY: harmonicCount,
    resultHash: diagnostic.resultHash,
    solverPath,
    method: diagnostic.method,
    stackKind: diagnostic.stackKind,
    layerCount: diagnostic.layerCount,
    vectorBlockSize: diagnostic.vectorBlockSize,
    zeroOrderChannelIndices: channelIndices,
    maxScatteringMagnitude: maxScatteringMagnitude(diagnostic.scattering),
    maxInterfaceResidual: maxInterfaceResidual(diagnostic),
    maxInterfaceSystemConditionNumber: conditions.maxInterfaceSystemConditionNumber,
    directReferenceInterfaceConditionNumber: conditions.directReferenceInterfaceConditionNumber,
    projectedInterfaceConditionNumber: conditions.projectedInterfaceConditionNumber,
    maxRedhefferDenominatorConditionNumber: diagnostic.residuals.maxRedhefferDenominatorConditionNumber,
    maxModeSortingPermutationResidual: sorting.maxModeSortingPermutationResidual,
    maxModeSortingEigenResidual: sorting.maxModeSortingEigenResidual,
    cascadeAssociativityResidual: diagnostic.residuals.cascadeAssociativityResidual,
    directAgreementResidual: directAgreementResidual(diagnostic),
    selfStackReflectionResidual: diagnostic.residuals.selfStackReflectionResidual,
    selfStackTransmissionResidual: diagnostic.residuals.selfStackTransmissionResidual,
    propagationPassivityExcess: diagnostic.residuals.propagationPassivityExcess,
    patternedProductionBlocker: patternedProductionBlocker(diagnostic)
  };
}

function convergenceRow(
  diagnostic: StackDiagnostic,
  solverPath: VectorRcwa2dStackSMatrixHarmonicConvergenceRun["solverPath"],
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
      energyResidual: diagnostic.residuals.propagationPassivityExcess,
      boundaryResidual: Math.max(
        maxInterfaceResidual(diagnostic),
        diagnostic.residuals.cascadeAssociativityResidual,
        directAgreementResidual(diagnostic) ?? 0
      ),
      harmonicTruncation: [lattice.truncationOrderX, lattice.truncationOrderY],
      warnings: diagnostic.warnings,
      approximationLabels: diagnostic.limitations
    })
  };
}

function convergenceObservables(
  diagnostic: StackDiagnostic,
  solverPath: VectorRcwa2dStackSMatrixHarmonicConvergenceRun["solverPath"],
  harmonicCount: number
): SolverObservable[] {
  const prefix = observablePrefix(solverPath);
  const conditions = interfaceConditionSummary(diagnostic);
  const sorting = modeSortingSummary(diagnostic);
  const conditionThreshold = interfaceConditionThreshold(diagnostic);
  const observables = [
    observable(`${prefix}-max-interface-residual`, `${labelPrefix(solverPath)} max interface residual`, "geometry-residual", maxInterfaceResidual(diagnostic), "normalized"),
    observable(`${prefix}-max-interface-condition-excess`, `${labelPrefix(solverPath)} max interface condition excess`, "geometry-residual", conditionExcess(conditions.maxInterfaceSystemConditionNumber, conditionThreshold), "condition-number"),
    observable(`${prefix}-redheffer-denominator-condition-excess`, `${labelPrefix(solverPath)} Redheffer denominator condition excess`, "geometry-residual", conditionExcess(diagnostic.residuals.maxRedhefferDenominatorConditionNumber, conditionThreshold), "condition-number"),
    observable(`${prefix}-cascade-associativity-residual`, `${labelPrefix(solverPath)} Redheffer associativity residual`, "geometry-residual", diagnostic.residuals.cascadeAssociativityResidual, "normalized"),
    observable(`${prefix}-max-scattering-magnitude`, `${labelPrefix(solverPath)} max scattering magnitude`, "complex-field", maxScatteringMagnitude(diagnostic.scattering), "field-amplitude"),
    observable(`${prefix}-propagation-passivity-excess`, `${labelPrefix(solverPath)} propagation passivity excess`, "poynting-flux", diagnostic.residuals.propagationPassivityExcess, "normalized")
  ];
  const directResidual = directAgreementResidual(diagnostic);
  if (directResidual !== null) {
    observables.push(observable(`${prefix}-direct-agreement-residual`, `${labelPrefix(solverPath)} direct agreement residual`, "geometry-residual", directResidual, "normalized"));
  }
  if (conditions.directReferenceInterfaceConditionNumber !== null) {
    observables.push(observable(`${prefix}-direct-reference-interface-condition-excess`, `${labelPrefix(solverPath)} direct-reference interface condition excess`, "geometry-residual", conditionExcess(conditions.directReferenceInterfaceConditionNumber, conditionThreshold), "condition-number"));
  }
  if (conditions.projectedInterfaceConditionNumber !== null) {
    observables.push(observable(`${prefix}-projected-interface-condition-excess`, `${labelPrefix(solverPath)} projected interface condition excess`, "geometry-residual", conditionExcess(conditions.projectedInterfaceConditionNumber, conditionThreshold), "condition-number"));
  }
  if (sorting.maxModeSortingPermutationResidual !== null) {
    observables.push(observable(`${prefix}-mode-sorting-permutation-residual`, `${labelPrefix(solverPath)} mode-sorting permutation residual`, "geometry-residual", sorting.maxModeSortingPermutationResidual, "permutation"));
  }
  if (sorting.maxModeSortingEigenResidual !== null) {
    observables.push(observable(`${prefix}-mode-sorting-eigen-residual`, `${labelPrefix(solverPath)} mode-sorting inherited eigen residual`, "geometry-residual", sorting.maxModeSortingEigenResidual, "normalized"));
  }
  if (diagnostic.residuals.selfStackReflectionResidual !== null) {
    observables.push(observable(`${prefix}-self-stack-reflection-residual`, `${labelPrefix(solverPath)} self-stack reflection residual`, "reflectance", diagnostic.residuals.selfStackReflectionResidual, "normalized"));
  }
  if (diagnostic.residuals.selfStackTransmissionResidual !== null) {
    observables.push(observable(`${prefix}-self-stack-transmission-residual`, `${labelPrefix(solverPath)} self-stack transmission residual`, "transmittance", diagnostic.residuals.selfStackTransmissionResidual, "normalized"));
  }
  observables.push(...zeroOrderScatteringObservables(diagnostic.scattering, solverPath, harmonicCount));
  return observables;
}

function zeroOrderScatteringObservables(
  scattering: VectorRcwa2dInterfaceScatteringBlocks,
  solverPath: VectorRcwa2dStackSMatrixHarmonicConvergenceRun["solverPath"],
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
  leftExterior: HarmonicMediumSpec;
  layers: HarmonicMediumSpec[];
  rightExterior: HarmonicMediumSpec;
}>(spec: T, harmonicCount: number): T {
  return {
    ...spec,
    id: `${spec.id}-h${harmonicCount}`,
    label: `${spec.label} H=${harmonicCount}`,
    leftExterior: mediumWithHarmonicCount(spec.leftExterior, harmonicCount),
    layers: spec.layers.map((layer) => mediumWithHarmonicCount(layer, harmonicCount)),
    rightExterior: mediumWithHarmonicCount(spec.rightExterior, harmonicCount)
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
  if (counts.length === 0) throw new Error("2D vector stack S-matrix convergence requires at least one harmonic count");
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

function maxInterfaceResidual(diagnostic: StackDiagnostic): number {
  return "maxInterfaceResidual" in diagnostic.residuals
    ? diagnostic.residuals.maxInterfaceResidual
    : diagnostic.residuals.maxProjectedInterfaceResidual;
}

function directAgreementResidual(diagnostic: StackDiagnostic): number | null {
  if (!("maxInterfaceDirectAgreementResidual" in diagnostic.residuals)) return null;
  return Math.max(
    diagnostic.residuals.maxInterfaceDirectAgreementResidual,
    "directStackScatteringResidual" in diagnostic.residuals ? diagnostic.residuals.directStackScatteringResidual : 0
  );
}

function modeSortingSummary(diagnostic: StackDiagnostic): {
  maxModeSortingPermutationResidual: number | null;
  maxModeSortingEigenResidual: number | null;
} {
  if (!("maxModeSortingPermutationResidual" in diagnostic.residuals)) {
    return {
      maxModeSortingPermutationResidual: null,
      maxModeSortingEigenResidual: null
    };
  }
  return {
    maxModeSortingPermutationResidual: diagnostic.residuals.maxModeSortingPermutationResidual,
    maxModeSortingEigenResidual: diagnostic.residuals.maxModeSortingEigenResidual
  };
}

function interfaceConditionSummary(diagnostic: StackDiagnostic): {
  maxInterfaceSystemConditionNumber: number;
  directReferenceInterfaceConditionNumber: number | null;
  projectedInterfaceConditionNumber: number | null;
} {
  if ("maxInterfaceSystemConditionNumber" in diagnostic.residuals) {
    return {
      maxInterfaceSystemConditionNumber: diagnostic.residuals.maxInterfaceSystemConditionNumber,
      directReferenceInterfaceConditionNumber: null,
      projectedInterfaceConditionNumber: null
    };
  }
  return {
    maxInterfaceSystemConditionNumber: Math.max(
      diagnostic.residuals.maxDirectReferenceInterfaceConditionNumber,
      diagnostic.residuals.maxProjectedInterfaceConditionNumber
    ),
    directReferenceInterfaceConditionNumber: diagnostic.residuals.maxDirectReferenceInterfaceConditionNumber,
    projectedInterfaceConditionNumber: diagnostic.residuals.maxProjectedInterfaceConditionNumber
  };
}

function interfaceConditionThreshold(diagnostic: StackDiagnostic): number {
  const tolerance = "biorthogonalStackTolerance" in diagnostic
    ? diagnostic.biorthogonalStackTolerance
    : "liBiorthogonalStackTolerance" in diagnostic
      ? diagnostic.liBiorthogonalStackTolerance
      : diagnostic.tolerance;
  return 1 / Math.sqrt(Math.max(tolerance, 1e-15));
}

function conditionExcess(conditionNumber: number, threshold: number): number {
  return Number.isFinite(conditionNumber) ? Math.max(0, conditionNumber - threshold) : Number.POSITIVE_INFINITY;
}

function patternedProductionBlocker(diagnostic: StackDiagnostic): number {
  return "patternedProductionBlocker" in diagnostic.residuals
    ? diagnostic.residuals.patternedProductionBlocker
    : diagnostic.stackKind === "patterned-or-truncated-stack" ? 1 : 0;
}

function convergenceWarnings(
  diagnostics: readonly StackDiagnostic[],
  harmonicCounts: readonly number[],
  solverPath: VectorRcwa2dStackSMatrixHarmonicConvergenceRun["solverPath"]
): string[] {
  const warnings: string[] = [];
  if (diagnostics.length < 2) warnings.push("2D vector stack S-matrix harmonic convergence needs at least two harmonic counts to estimate a trend.");
  if (harmonicCounts.length !== new Set(harmonicCounts).size) warnings.push("Duplicate harmonic counts were collapsed after odd 2D harmonic normalization.");
  if (diagnostics.some((diagnostic) => diagnostic.status === "warning")) warnings.push("At least one 2D vector stack S-matrix diagnostic emitted residual or production-readiness warnings.");
  if (diagnostics.some((diagnostic) => diagnostic.stackKind === "patterned-or-truncated-stack")) {
    warnings.push(solverPath === "li-biorthogonal"
      ? "Patterned Li stack S-matrix convergence is diagnostic-only until source-projected order fields, near-field reconstruction, and external 2D benchmarks validate patterned stacks."
      : solverPath === "biorthogonal"
        ? "Patterned biorthogonal stack S-matrix convergence is diagnostic-only until Li-factorized mode tracking, source-projected order fields, near-field reconstruction, and external 2D benchmarks validate patterned stacks."
        : "Patterned direct stack S-matrix convergence uses mode-sorting diagnostics but remains diagnostic-only until source-projected order fields, near-field reconstruction, and external 2D benchmarks validate patterned stacks.");
  }
  return warnings;
}

function observablePrefix(solverPath: VectorRcwa2dStackSMatrixHarmonicConvergenceRun["solverPath"]): string {
  if (solverPath === "li-biorthogonal") return "vector-2d-li-biorthogonal-stack-smatrix";
  if (solverPath === "biorthogonal") return "vector-2d-biorthogonal-stack-smatrix";
  return "vector-2d-stack-smatrix";
}

function labelPrefix(solverPath: VectorRcwa2dStackSMatrixHarmonicConvergenceRun["solverPath"]): string {
  if (solverPath === "li-biorthogonal") return "Vector 2D Li biorthogonal stack S-matrix";
  if (solverPath === "biorthogonal") return "Vector 2D biorthogonal stack S-matrix";
  return "Vector 2D stack S-matrix";
}

function observable(id: string, label: string, kind: SolverObservable["kind"], value: number, unit: string): SolverObservable {
  return { id, label, kind, value, unit };
}
