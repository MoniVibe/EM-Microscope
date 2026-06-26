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
import type { ComplexMatrix } from "./rcwaMath";
import { maxComplexMatrixAbs } from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dBiorthogonalLayerSMatrix,
  type VectorRcwa2dBiorthogonalLayerSMatrixDiagnostic,
  type VectorRcwa2dBiorthogonalLayerSMatrixDiagnosticSpec
} from "./vectorRcwa2dBiorthogonalLayerSMatrix";
import {
  diagnoseVectorRcwa2dLayerSMatrix,
  type VectorRcwa2dLayerSMatrixDiagnostic,
  type VectorRcwa2dLayerSMatrixDiagnosticSpec
} from "./vectorRcwa2dLayerSMatrix";
import {
  diagnoseVectorRcwa2dLiBiorthogonalLayerSMatrix,
  type VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnostic,
  type VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnosticSpec
} from "./vectorRcwa2dLiBiorthogonalLayerSMatrix";

export type VectorRcwa2dLayerSMatrixHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLayerSMatrixDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dBiorthogonalLayerSMatrixHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dBiorthogonalLayerSMatrixDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalLayerSMatrixHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dLayerSMatrixHarmonicConvergenceRun = {
  harmonicCountX: number;
  harmonicCountY: number;
  resultHash: string;
  solverPath: "direct" | "biorthogonal" | "li-biorthogonal";
  method: LayerDiagnostic["method"];
  assemblyKind: LayerDiagnostic["assemblyKind"];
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
  directAgreementResidual: number | null;
  selfLayerReflectionResidual: number | null;
  selfLayerTransmissionResidual: number | null;
  propagationPassivityExcess: number;
  patternedProductionBlocker: number;
};

export type VectorRcwa2dLayerSMatrixHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dLayerSMatrixHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "direct";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dLayerSMatrixHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export type VectorRcwa2dBiorthogonalLayerSMatrixHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalLayerSMatrixHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "biorthogonal";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dLayerSMatrixHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export type VectorRcwa2dLiBiorthogonalLayerSMatrixHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalLayerSMatrixHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "li-biorthogonal";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dLayerSMatrixHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

type LayerDiagnostic =
  | VectorRcwa2dLayerSMatrixDiagnostic
  | VectorRcwa2dBiorthogonalLayerSMatrixDiagnostic
  | VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnostic;

export const vectorRcwa2dLayerSMatrixHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for the direct 2D vector finite-layer S-matrix diagnostic.",
  "It tracks mode-sorting residuals, interface residuals, interface-system condition estimates, Redheffer denominator condition estimates, self-layer residuals, propagation passivity, scattering-block magnitudes, and zero-order x/y scattering entries.",
  "Patterned direct layer S-matrix convergence uses mode-sorting diagnostics but remains diagnostic-only until port normalization, source-projected order fields, stack validation, and external 2D benchmarks validate patterned layer solves."
] as const;

export const vectorRcwa2dBiorthogonalLayerSMatrixHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for the dual-projected 2D vector finite-layer S-matrix diagnostic.",
  "It tracks projected interface residuals, direct-layer agreement, direct-reference/projected interface condition estimates, Redheffer denominator condition estimates, self-layer residuals, propagation passivity, scattering-block magnitudes, and zero-order x/y scattering entries.",
  "Patterned biorthogonal layer S-matrix convergence remains diagnostic-only until Li-factorized mode tracking, source-projected order fields, stack validation, and external 2D benchmarks validate patterned layer solves."
] as const;

export const vectorRcwa2dLiBiorthogonalLayerSMatrixHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for the Li-factorized dual-projected 2D vector finite-layer S-matrix diagnostic.",
  "It tracks Li projected interface residuals, direct-interface agreement, direct-reference/projected interface condition estimates, Redheffer denominator condition estimates, self-layer residuals, propagation passivity, scattering-block magnitudes, and zero-order x/y scattering entries.",
  "Patterned Li layer S-matrix convergence remains diagnostic-only until source-projected order fields, stack validation, and external 2D benchmarks validate patterned layer solves."
] as const;

export function runVectorRcwa2dLayerSMatrixHarmonicConvergence(
  input: VectorRcwa2dLayerSMatrixHarmonicConvergenceInput
): VectorRcwa2dLayerSMatrixHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.layer.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dLayerSMatrix(withHarmonicCount(input.spec, harmonicCount)));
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
    schema: "emmicro.maxwell.rcwa.vector2dLayerSMatrixHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "direct" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dLayerSMatrixHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

export function runVectorRcwa2dBiorthogonalLayerSMatrixHarmonicConvergence(
  input: VectorRcwa2dBiorthogonalLayerSMatrixHarmonicConvergenceInput
): VectorRcwa2dBiorthogonalLayerSMatrixHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.layer.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dBiorthogonalLayerSMatrix(withHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.biorthogonalLayerTolerance ?? 1e-6;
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
    schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalLayerSMatrixHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "biorthogonal" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dBiorthogonalLayerSMatrixHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

export function runVectorRcwa2dLiBiorthogonalLayerSMatrixHarmonicConvergence(
  input: VectorRcwa2dLiBiorthogonalLayerSMatrixHarmonicConvergenceInput
): VectorRcwa2dLiBiorthogonalLayerSMatrixHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.layer.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dLiBiorthogonalLayerSMatrix(withHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.liBiorthogonalLayerTolerance ?? 1e-6;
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
    schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalLayerSMatrixHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "li-biorthogonal" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dLiBiorthogonalLayerSMatrixHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

function convergenceRun(
  diagnostic: LayerDiagnostic,
  solverPath: VectorRcwa2dLayerSMatrixHarmonicConvergenceRun["solverPath"],
  harmonicCount: number
): VectorRcwa2dLayerSMatrixHarmonicConvergenceRun {
  const channelIndices = zeroOrderChannelIndices(harmonicCount);
  const conditions = interfaceConditionSummary(diagnostic);
  const modeSorting = modeSortingSummary(diagnostic);
  return {
    harmonicCountX: harmonicCount,
    harmonicCountY: harmonicCount,
    resultHash: diagnostic.resultHash,
    solverPath,
    method: diagnostic.method,
    assemblyKind: diagnostic.assemblyKind,
    vectorBlockSize: diagnostic.vectorBlockSize,
    zeroOrderChannelIndices: channelIndices,
    maxScatteringMagnitude: maxScatteringMagnitude(diagnostic),
    maxInterfaceResidual: maxInterfaceResidual(diagnostic),
    maxInterfaceSystemConditionNumber: conditions.maxInterfaceSystemConditionNumber,
    directReferenceInterfaceConditionNumber: conditions.directReferenceInterfaceConditionNumber,
    projectedInterfaceConditionNumber: conditions.projectedInterfaceConditionNumber,
    maxRedhefferDenominatorConditionNumber: diagnostic.residuals.maxRedhefferDenominatorConditionNumber,
    maxModeSortingPermutationResidual: modeSorting.maxModeSortingPermutationResidual,
    maxModeSortingEigenResidual: modeSorting.maxModeSortingEigenResidual,
    directAgreementResidual: directAgreementResidual(diagnostic),
    selfLayerReflectionResidual: diagnostic.residuals.selfLayerReflectionResidual,
    selfLayerTransmissionResidual: diagnostic.residuals.selfLayerTransmissionResidual,
    propagationPassivityExcess: diagnostic.residuals.propagationPassivityExcess,
    patternedProductionBlocker: patternedProductionBlocker(diagnostic)
  };
}

function convergenceRow(
  diagnostic: LayerDiagnostic,
  solverPath: VectorRcwa2dLayerSMatrixHarmonicConvergenceRun["solverPath"],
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
      boundaryResidual: Math.max(maxInterfaceResidual(diagnostic), directAgreementResidual(diagnostic) ?? 0),
      harmonicTruncation: [lattice.truncationOrderX, lattice.truncationOrderY],
      warnings: diagnostic.warnings,
      approximationLabels: diagnostic.limitations
    })
  };
}

function convergenceObservables(
  diagnostic: LayerDiagnostic,
  solverPath: VectorRcwa2dLayerSMatrixHarmonicConvergenceRun["solverPath"],
  harmonicCount: number
): SolverObservable[] {
  const prefix = observablePrefix(solverPath);
  const conditions = interfaceConditionSummary(diagnostic);
  const modeSorting = modeSortingSummary(diagnostic);
  const conditionThreshold = interfaceConditionThreshold(diagnostic);
  const observables = [
    observable(`${prefix}-max-interface-residual`, `${labelPrefix(solverPath)} max interface residual`, "geometry-residual", maxInterfaceResidual(diagnostic), "normalized"),
    observable(`${prefix}-max-interface-condition-excess`, `${labelPrefix(solverPath)} max interface condition excess`, "geometry-residual", conditionExcess(conditions.maxInterfaceSystemConditionNumber, conditionThreshold), "condition-number"),
    observable(`${prefix}-redheffer-denominator-condition-excess`, `${labelPrefix(solverPath)} Redheffer denominator condition excess`, "geometry-residual", conditionExcess(diagnostic.residuals.maxRedhefferDenominatorConditionNumber, conditionThreshold), "condition-number"),
    observable(`${prefix}-max-scattering-magnitude`, `${labelPrefix(solverPath)} max scattering magnitude`, "complex-field", maxScatteringMagnitude(diagnostic), "field-amplitude"),
    observable(`${prefix}-propagation-passivity-excess`, `${labelPrefix(solverPath)} propagation passivity excess`, "poynting-flux", diagnostic.residuals.propagationPassivityExcess, "normalized")
  ];
  if (modeSorting.maxModeSortingPermutationResidual !== null) {
    observables.push(observable(`${prefix}-mode-sorting-permutation-residual`, `${labelPrefix(solverPath)} mode-sorting permutation residual`, "geometry-residual", modeSorting.maxModeSortingPermutationResidual, "normalized"));
  }
  if (modeSorting.maxModeSortingEigenResidual !== null) {
    observables.push(observable(`${prefix}-mode-sorting-eigen-residual`, `${labelPrefix(solverPath)} mode-sorting eigen residual`, "geometry-residual", modeSorting.maxModeSortingEigenResidual, "normalized"));
  }
  if (conditions.directReferenceInterfaceConditionNumber !== null) {
    observables.push(observable(`${prefix}-direct-reference-interface-condition-excess`, `${labelPrefix(solverPath)} direct-reference interface condition excess`, "geometry-residual", conditionExcess(conditions.directReferenceInterfaceConditionNumber, conditionThreshold), "condition-number"));
  }
  if (conditions.projectedInterfaceConditionNumber !== null) {
    observables.push(observable(`${prefix}-projected-interface-condition-excess`, `${labelPrefix(solverPath)} projected interface condition excess`, "geometry-residual", conditionExcess(conditions.projectedInterfaceConditionNumber, conditionThreshold), "condition-number"));
  }
  const directResidual = directAgreementResidual(diagnostic);
  if (directResidual !== null) {
    observables.push(observable(`${prefix}-direct-agreement-residual`, `${labelPrefix(solverPath)} direct agreement residual`, "geometry-residual", directResidual, "normalized"));
  }
  if (diagnostic.residuals.selfLayerReflectionResidual !== null) {
    observables.push(observable(`${prefix}-self-layer-reflection-residual`, `${labelPrefix(solverPath)} self-layer reflection residual`, "reflectance", diagnostic.residuals.selfLayerReflectionResidual, "normalized"));
  }
  if (diagnostic.residuals.selfLayerTransmissionResidual !== null) {
    observables.push(observable(`${prefix}-self-layer-transmission-residual`, `${labelPrefix(solverPath)} self-layer transmission residual`, "transmittance", diagnostic.residuals.selfLayerTransmissionResidual, "normalized"));
  }
  observables.push(...zeroOrderScatteringObservables(diagnostic, solverPath, harmonicCount));
  return observables;
}

function zeroOrderScatteringObservables(
  diagnostic: LayerDiagnostic,
  solverPath: VectorRcwa2dLayerSMatrixHarmonicConvergenceRun["solverPath"],
  harmonicCount: number
): SolverObservable[] {
  const prefix = observablePrefix(solverPath);
  const [xIndex, yIndex] = zeroOrderChannelIndices(harmonicCount);
  const observables: SolverObservable[] = [];
  for (const [polarization, channelIndex] of [["x", xIndex], ["y", yIndex]] as const) {
    for (const [blockName, block] of scatteringBlocks(diagnostic)) {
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
  layer: HarmonicMediumSpec;
  rightExterior: HarmonicMediumSpec;
}>(spec: T, harmonicCount: number): T {
  return {
    ...spec,
    id: `${spec.id}-h${harmonicCount}`,
    label: `${spec.label} H=${harmonicCount}`,
    leftExterior: mediumWithHarmonicCount(spec.leftExterior, harmonicCount),
    layer: mediumWithHarmonicCount(spec.layer, harmonicCount),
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
  if (counts.length === 0) throw new Error("2D vector layer S-matrix convergence requires at least one harmonic count");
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

function maxScatteringMagnitude(diagnostic: LayerDiagnostic): number {
  return Math.max(...scatteringBlocks(diagnostic).map(([, block]) => maxComplexMatrixAbs(block)));
}

function scatteringBlocks(diagnostic: LayerDiagnostic): Array<[string, ComplexMatrix]> {
  return [
    ["s11", diagnostic.scattering.s11],
    ["s12", diagnostic.scattering.s12],
    ["s21", diagnostic.scattering.s21],
    ["s22", diagnostic.scattering.s22]
  ];
}

function maxInterfaceResidual(diagnostic: LayerDiagnostic): number {
  if ("leftInterfaceResidual" in diagnostic.residuals) {
    return Math.max(diagnostic.residuals.leftInterfaceResidual, diagnostic.residuals.rightInterfaceResidual);
  }
  return Math.max(diagnostic.residuals.leftProjectedInterfaceResidual, diagnostic.residuals.rightProjectedInterfaceResidual);
}

function directAgreementResidual(diagnostic: LayerDiagnostic): number | null {
  if (!("leftInterfaceDirectAgreementResidual" in diagnostic.residuals)) return null;
  return Math.max(
    diagnostic.residuals.leftInterfaceDirectAgreementResidual,
    diagnostic.residuals.rightInterfaceDirectAgreementResidual,
    "directLayerScatteringResidual" in diagnostic.residuals ? diagnostic.residuals.directLayerScatteringResidual : 0
  );
}

function interfaceConditionSummary(diagnostic: LayerDiagnostic): {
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

function modeSortingSummary(diagnostic: LayerDiagnostic): {
  maxModeSortingPermutationResidual: number | null;
  maxModeSortingEigenResidual: number | null;
} {
  return "maxModeSortingPermutationResidual" in diagnostic.residuals
    ? {
        maxModeSortingPermutationResidual: diagnostic.residuals.maxModeSortingPermutationResidual,
        maxModeSortingEigenResidual: diagnostic.residuals.maxModeSortingEigenResidual
      }
    : {
        maxModeSortingPermutationResidual: null,
        maxModeSortingEigenResidual: null
      };
}

function interfaceConditionThreshold(diagnostic: LayerDiagnostic): number {
  const tolerance = "biorthogonalLayerTolerance" in diagnostic
    ? diagnostic.biorthogonalLayerTolerance
    : "liBiorthogonalLayerTolerance" in diagnostic
      ? diagnostic.liBiorthogonalLayerTolerance
      : diagnostic.tolerance;
  return 1 / Math.sqrt(Math.max(tolerance, 1e-15));
}

function conditionExcess(conditionNumber: number, threshold: number): number {
  return Number.isFinite(conditionNumber) ? Math.max(0, conditionNumber - threshold) : Number.POSITIVE_INFINITY;
}

function patternedProductionBlocker(diagnostic: LayerDiagnostic): number {
  return "patternedProductionBlocker" in diagnostic.residuals
    ? diagnostic.residuals.patternedProductionBlocker
    : diagnostic.assemblyKind === "patterned-or-truncated-layer" ? 1 : 0;
}

function convergenceWarnings(
  diagnostics: readonly LayerDiagnostic[],
  harmonicCounts: readonly number[],
  solverPath: VectorRcwa2dLayerSMatrixHarmonicConvergenceRun["solverPath"]
): string[] {
  const warnings: string[] = [];
  if (diagnostics.length < 2) warnings.push("2D vector layer S-matrix harmonic convergence needs at least two harmonic counts to estimate a trend.");
  if (harmonicCounts.length !== new Set(harmonicCounts).size) warnings.push("Duplicate harmonic counts were collapsed after odd 2D harmonic normalization.");
  if (diagnostics.some((diagnostic) => diagnostic.status === "warning")) warnings.push("At least one 2D vector layer S-matrix diagnostic emitted residual or production-readiness warnings.");
  if (diagnostics.some((diagnostic) => diagnostic.assemblyKind === "patterned-or-truncated-layer")) {
    warnings.push(solverPath === "li-biorthogonal"
      ? "Patterned Li layer S-matrix convergence is diagnostic-only until source-projected order fields, stack validation, and external 2D benchmarks validate patterned layer solves."
      : solverPath === "biorthogonal"
        ? "Patterned biorthogonal layer S-matrix convergence is diagnostic-only until Li-factorized mode tracking, source-projected order fields, stack validation, and external 2D benchmarks validate patterned layer solves."
        : "Patterned direct layer S-matrix convergence uses mode-sorting diagnostics but remains diagnostic-only until port normalization, source-projected order fields, stack validation, and external 2D benchmarks validate patterned layer solves.");
  }
  return warnings;
}

function observablePrefix(solverPath: VectorRcwa2dLayerSMatrixHarmonicConvergenceRun["solverPath"]): string {
  if (solverPath === "li-biorthogonal") return "vector-2d-li-biorthogonal-layer-smatrix";
  if (solverPath === "biorthogonal") return "vector-2d-biorthogonal-layer-smatrix";
  return "vector-2d-layer-smatrix";
}

function labelPrefix(solverPath: VectorRcwa2dLayerSMatrixHarmonicConvergenceRun["solverPath"]): string {
  if (solverPath === "li-biorthogonal") return "Vector 2D Li biorthogonal layer S-matrix";
  if (solverPath === "biorthogonal") return "Vector 2D biorthogonal layer S-matrix";
  return "Vector 2D layer S-matrix";
}

function observable(id: string, label: string, kind: SolverObservable["kind"], value: number, unit: string): SolverObservable {
  return { id, label, kind, value, unit };
}
