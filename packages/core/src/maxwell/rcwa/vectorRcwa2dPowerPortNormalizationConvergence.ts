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
import type { VectorRcwa2dInterfaceScatteringBlocks } from "./vectorRcwa2dInterfaceMatching";
import {
  diagnoseVectorRcwa2dLiPowerPortStackNormalization,
  diagnoseVectorRcwa2dPowerPortNormalization,
  diagnoseVectorRcwa2dPowerPortStackNormalization,
  type VectorRcwa2dLiPowerPortStackNormalizationDiagnostic,
  type VectorRcwa2dLiPowerPortStackNormalizationDiagnosticSpec,
  type VectorRcwa2dPowerPortNormalizationDiagnostic,
  type VectorRcwa2dPowerPortNormalizationDiagnosticSpec,
  type VectorRcwa2dPowerPortStackNormalizationDiagnostic,
  type VectorRcwa2dPowerPortStackNormalizationDiagnosticSpec
} from "./vectorRcwa2dPowerPortNormalization";

export type VectorRcwa2dPowerPortNormalizationHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dPowerPortNormalizationDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dPowerPortStackNormalizationHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dPowerPortStackNormalizationDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dLiPowerPortStackNormalizationHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiPowerPortStackNormalizationDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dPowerPortNormalizationHarmonicConvergenceRun = {
  harmonicCountX: number;
  harmonicCountY: number;
  resultHash: string;
  solverPath: "direct-layer" | "direct-stack" | "li-biorthogonal-stack";
  method: PowerPortDiagnostic["method"];
  structureKind: PowerPortStructureKind;
  layerCount: number;
  vectorBlockSize: number;
  scalarHarmonicCount: number;
  zeroOrderChannelIndices: [number, number];
  leftPropagatingPowerModeCount: number;
  rightPropagatingPowerModeCount: number;
  leftZeroRealPowerModeCount: number;
  rightZeroRealPowerModeCount: number;
  leftTransformInverseResidual: number;
  rightTransformInverseResidual: number;
  leftPropagatingUnitPowerResidual: number;
  rightPropagatingUnitPowerResidual: number;
  leftFluxOffDiagonalResidual: number;
  rightFluxOffDiagonalResidual: number;
  selfPowerReflectionResidual: number | null;
  selfPowerTransmissionResidual: number | null;
  maxPowerNormalizedScatteringMagnitude: number;
  patternedProductionBlocker: number;
};

export type VectorRcwa2dPowerPortNormalizationHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dPowerPortNormalizationHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "direct-layer";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dPowerPortNormalizationHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export type VectorRcwa2dPowerPortStackNormalizationHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dPowerPortStackNormalizationHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "direct-stack";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dPowerPortNormalizationHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export type VectorRcwa2dLiPowerPortStackNormalizationHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dLiPowerPortStackNormalizationHarmonicConvergence.v1";
  id: string;
  label: string;
  solverPath: "li-biorthogonal-stack";
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dPowerPortNormalizationHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

type PowerPortDiagnostic =
  | VectorRcwa2dPowerPortNormalizationDiagnostic
  | VectorRcwa2dPowerPortStackNormalizationDiagnostic
  | VectorRcwa2dLiPowerPortStackNormalizationDiagnostic;

type PowerPortStructureKind =
  | VectorRcwa2dPowerPortNormalizationDiagnostic["assemblyKind"]
  | VectorRcwa2dPowerPortStackNormalizationDiagnostic["stackKind"]
  | VectorRcwa2dLiPowerPortStackNormalizationDiagnostic["stackKind"];

export const vectorRcwa2dPowerPortNormalizationHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for physical Poynting-flux port normalization on a direct finite-layer S-matrix.",
  "It tracks transform inverse closure, propagating unit-power residuals, normalized flux off-diagonal residuals, self-layer power residuals, power-normalized scattering magnitudes, and zero-order x/y scattering entries.",
  "Patterned direct power-port convergence remains diagnostic-only until source-projected order fields, near-field reconstruction, and external 2D benchmarks validate patterned ports."
] as const;

export const vectorRcwa2dPowerPortStackNormalizationHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for physical Poynting-flux port normalization on a direct multilayer stack S-matrix.",
  "It tracks exterior-port transform inverse closure, propagating unit-power residuals, normalized flux off-diagonal residuals, self-stack power residuals, power-normalized scattering magnitudes, and zero-order x/y stack entries.",
  "Patterned direct stack power-port convergence remains diagnostic-only until source-projected order fields, near-field reconstruction, and external 2D benchmarks validate patterned stack ports."
] as const;

export const vectorRcwa2dLiPowerPortStackNormalizationHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for physical Poynting-flux port normalization on the Li-factorized dual-projected stack S-matrix.",
  "It tracks Li exterior-port transform inverse closure, propagating unit-power residuals, normalized flux off-diagonal residuals, self-stack power residuals, power-normalized scattering magnitudes, and zero-order x/y stack entries.",
  "Patterned Li stack power-port convergence remains diagnostic-only until Li source-to-order fields, near-field reconstruction, and external 2D benchmarks validate patterned stack ports."
] as const;

export function runVectorRcwa2dPowerPortNormalizationHarmonicConvergence(
  input: VectorRcwa2dPowerPortNormalizationHarmonicConvergenceInput
): VectorRcwa2dPowerPortNormalizationHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.layer.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dPowerPortNormalization(withLayerHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.powerTolerance ?? input.spec.tolerance ?? 1e-6;
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows: diagnostics.map((diagnostic, index) => convergenceRow(diagnostic, "direct-layer", harmonicCounts[index]!)),
    tolerance,
    warnings: convergenceWarnings(diagnostics, harmonicCounts, "direct-layer")
  });
  const runs = diagnostics.map((diagnostic, index) => convergenceRun(diagnostic, "direct-layer", harmonicCounts[index]!));
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dPowerPortNormalizationHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "direct-layer" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dPowerPortNormalizationHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

export function runVectorRcwa2dPowerPortStackNormalizationHarmonicConvergence(
  input: VectorRcwa2dPowerPortStackNormalizationHarmonicConvergenceInput
): VectorRcwa2dPowerPortStackNormalizationHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.leftExterior.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dPowerPortStackNormalization(withStackHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.powerTolerance ?? input.spec.tolerance ?? 1e-6;
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows: diagnostics.map((diagnostic, index) => convergenceRow(diagnostic, "direct-stack", harmonicCounts[index]!)),
    tolerance,
    warnings: convergenceWarnings(diagnostics, harmonicCounts, "direct-stack")
  });
  const runs = diagnostics.map((diagnostic, index) => convergenceRun(diagnostic, "direct-stack", harmonicCounts[index]!));
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dPowerPortStackNormalizationHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "direct-stack" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dPowerPortStackNormalizationHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

export function runVectorRcwa2dLiPowerPortStackNormalizationHarmonicConvergence(
  input: VectorRcwa2dLiPowerPortStackNormalizationHarmonicConvergenceInput
): VectorRcwa2dLiPowerPortStackNormalizationHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.leftExterior.harmonicCountX));
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dLiPowerPortStackNormalization(withStackHarmonicCount(input.spec, harmonicCount)));
  const tolerance = input.tolerance ?? input.spec.powerTolerance ?? input.spec.liBiorthogonalStackTolerance ?? 1e-6;
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows: diagnostics.map((diagnostic, index) => convergenceRow(diagnostic, "li-biorthogonal-stack", harmonicCounts[index]!)),
    tolerance,
    warnings: convergenceWarnings(diagnostics, harmonicCounts, "li-biorthogonal-stack")
  });
  const runs = diagnostics.map((diagnostic, index) => convergenceRun(diagnostic, "li-biorthogonal-stack", harmonicCounts[index]!));
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiPowerPortStackNormalizationHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    solverPath: "li-biorthogonal-stack" as const,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dLiPowerPortStackNormalizationHarmonicConvergenceLimitations]
  };
  return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
}

function convergenceRun(
  diagnostic: PowerPortDiagnostic,
  solverPath: VectorRcwa2dPowerPortNormalizationHarmonicConvergenceRun["solverPath"],
  harmonicCount: number
): VectorRcwa2dPowerPortNormalizationHarmonicConvergenceRun {
  return {
    harmonicCountX: harmonicCount,
    harmonicCountY: harmonicCount,
    resultHash: diagnostic.resultHash,
    solverPath,
    method: diagnostic.method,
    structureKind: structureKind(diagnostic),
    layerCount: layerCount(diagnostic),
    vectorBlockSize: diagnostic.vectorBlockSize,
    scalarHarmonicCount: diagnostic.scalarHarmonicCount,
    zeroOrderChannelIndices: zeroOrderChannelIndices(harmonicCount),
    leftPropagatingPowerModeCount: diagnostic.left.propagatingPowerModeCount,
    rightPropagatingPowerModeCount: diagnostic.right.propagatingPowerModeCount,
    leftZeroRealPowerModeCount: diagnostic.left.zeroRealPowerModeCount,
    rightZeroRealPowerModeCount: diagnostic.right.zeroRealPowerModeCount,
    leftTransformInverseResidual: diagnostic.residuals.leftTransformInverseResidual,
    rightTransformInverseResidual: diagnostic.residuals.rightTransformInverseResidual,
    leftPropagatingUnitPowerResidual: diagnostic.residuals.leftPropagatingUnitPowerResidual,
    rightPropagatingUnitPowerResidual: diagnostic.residuals.rightPropagatingUnitPowerResidual,
    leftFluxOffDiagonalResidual: diagnostic.residuals.leftFluxOffDiagonalResidual,
    rightFluxOffDiagonalResidual: diagnostic.residuals.rightFluxOffDiagonalResidual,
    selfPowerReflectionResidual: selfPowerReflectionResidual(diagnostic),
    selfPowerTransmissionResidual: selfPowerTransmissionResidual(diagnostic),
    maxPowerNormalizedScatteringMagnitude: maxScatteringMagnitude(diagnostic.powerNormalizedScattering),
    patternedProductionBlocker: patternedProductionBlocker(diagnostic)
  };
}

function convergenceRow(
  diagnostic: PowerPortDiagnostic,
  solverPath: VectorRcwa2dPowerPortNormalizationHarmonicConvergenceRun["solverPath"],
  harmonicCount: number
): ConvergenceSweepRow {
  const lattice = createRectangularHarmonicLattice2D({ countX: harmonicCount, countY: harmonicCount });
  const powerResidual = maxPowerResidual(diagnostic);
  return {
    parameter: "harmonicCountXY",
    value: lattice.countX,
    observables: convergenceObservables(diagnostic, solverPath, harmonicCount),
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: diagnostic.solverVersion,
      energyResidual: powerResidual,
      boundaryResidual: Math.max(
        diagnostic.residuals.leftTransformInverseResidual,
        diagnostic.residuals.rightTransformInverseResidual,
        selfPowerReflectionResidual(diagnostic) ?? 0,
        selfPowerTransmissionResidual(diagnostic) ?? 0
      ),
      harmonicTruncation: [lattice.truncationOrderX, lattice.truncationOrderY],
      warnings: diagnostic.warnings,
      approximationLabels: diagnostic.limitations
    })
  };
}

function convergenceObservables(
  diagnostic: PowerPortDiagnostic,
  solverPath: VectorRcwa2dPowerPortNormalizationHarmonicConvergenceRun["solverPath"],
  harmonicCount: number
): SolverObservable[] {
  const prefix = observablePrefix(solverPath);
  const observables = [
    observable(`${prefix}-left-transform-inverse-residual`, `${labelPrefix(solverPath)} left transform inverse residual`, "geometry-residual", diagnostic.residuals.leftTransformInverseResidual, "normalized"),
    observable(`${prefix}-right-transform-inverse-residual`, `${labelPrefix(solverPath)} right transform inverse residual`, "geometry-residual", diagnostic.residuals.rightTransformInverseResidual, "normalized"),
    observable(`${prefix}-left-unit-power-residual`, `${labelPrefix(solverPath)} left unit-power residual`, "poynting-flux", diagnostic.residuals.leftPropagatingUnitPowerResidual, "normalized"),
    observable(`${prefix}-right-unit-power-residual`, `${labelPrefix(solverPath)} right unit-power residual`, "poynting-flux", diagnostic.residuals.rightPropagatingUnitPowerResidual, "normalized"),
    observable(`${prefix}-left-flux-offdiagonal-residual`, `${labelPrefix(solverPath)} left flux off-diagonal residual`, "poynting-flux", diagnostic.residuals.leftFluxOffDiagonalResidual, "normalized"),
    observable(`${prefix}-right-flux-offdiagonal-residual`, `${labelPrefix(solverPath)} right flux off-diagonal residual`, "poynting-flux", diagnostic.residuals.rightFluxOffDiagonalResidual, "normalized"),
    observable(`${prefix}-max-power-normalized-scattering-magnitude`, `${labelPrefix(solverPath)} max power-normalized scattering magnitude`, "complex-field", maxScatteringMagnitude(diagnostic.powerNormalizedScattering), "field-amplitude"),
    observable(`${prefix}-patterned-production-blocker`, `${labelPrefix(solverPath)} patterned production blocker`, "geometry-residual", patternedProductionBlocker(diagnostic), "boolean")
  ];
  const reflection = selfPowerReflectionResidual(diagnostic);
  if (reflection !== null) {
    observables.push(observable(`${prefix}-self-power-reflection-residual`, `${labelPrefix(solverPath)} self power reflection residual`, "reflectance", reflection, "normalized"));
  }
  const transmission = selfPowerTransmissionResidual(diagnostic);
  if (transmission !== null) {
    observables.push(observable(`${prefix}-self-power-transmission-residual`, `${labelPrefix(solverPath)} self power transmission residual`, "transmittance", transmission, "normalized"));
  }
  observables.push(...zeroOrderScatteringObservables(diagnostic.powerNormalizedScattering, solverPath, harmonicCount));
  return observables;
}

function zeroOrderScatteringObservables(
  scattering: VectorRcwa2dInterfaceScatteringBlocks,
  solverPath: VectorRcwa2dPowerPortNormalizationHarmonicConvergenceRun["solverPath"],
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

function withLayerHarmonicCount<T extends {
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

function withStackHarmonicCount<T extends {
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
  if (counts.length === 0) throw new Error("2D vector power-port normalization convergence requires at least one harmonic count");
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

function structureKind(diagnostic: PowerPortDiagnostic): PowerPortStructureKind {
  return "assemblyKind" in diagnostic ? diagnostic.assemblyKind : diagnostic.stackKind;
}

function layerCount(diagnostic: PowerPortDiagnostic): number {
  return "layerCount" in diagnostic ? diagnostic.layerCount : 1;
}

function selfPowerReflectionResidual(diagnostic: PowerPortDiagnostic): number | null {
  if ("selfLayerPowerReflectionResidual" in diagnostic.residuals) return diagnostic.residuals.selfLayerPowerReflectionResidual;
  return diagnostic.residuals.selfStackPowerReflectionResidual;
}

function selfPowerTransmissionResidual(diagnostic: PowerPortDiagnostic): number | null {
  if ("selfLayerPowerTransmissionResidual" in diagnostic.residuals) return diagnostic.residuals.selfLayerPowerTransmissionResidual;
  return diagnostic.residuals.selfStackPowerTransmissionResidual;
}

function maxPowerResidual(diagnostic: PowerPortDiagnostic): number {
  return Math.max(
    diagnostic.residuals.leftPropagatingUnitPowerResidual,
    diagnostic.residuals.rightPropagatingUnitPowerResidual,
    diagnostic.residuals.leftFluxOffDiagonalResidual,
    diagnostic.residuals.rightFluxOffDiagonalResidual,
    selfPowerReflectionResidual(diagnostic) ?? 0,
    selfPowerTransmissionResidual(diagnostic) ?? 0
  );
}

function patternedProductionBlocker(diagnostic: PowerPortDiagnostic): number {
  if ("patternedProductionBlocker" in diagnostic.residuals) return diagnostic.residuals.patternedProductionBlocker;
  return structureKind(diagnostic).startsWith("patterned") ? 1 : 0;
}

function convergenceWarnings(
  diagnostics: readonly PowerPortDiagnostic[],
  harmonicCounts: readonly number[],
  solverPath: VectorRcwa2dPowerPortNormalizationHarmonicConvergenceRun["solverPath"]
): string[] {
  const warnings: string[] = [];
  if (diagnostics.length < 2) warnings.push("2D vector power-port normalization harmonic convergence needs at least two harmonic counts to estimate a trend.");
  if (harmonicCounts.length !== new Set(harmonicCounts).size) warnings.push("Duplicate harmonic counts were collapsed after odd 2D harmonic normalization.");
  const unexpectedWarnings = diagnostics.flatMap((diagnostic) => diagnostic.warnings.filter(isUnexpectedDiagnosticWarning));
  if (unexpectedWarnings.length > 0) warnings.push("At least one 2D vector power-port normalization diagnostic emitted residual or production-readiness warnings.");
  if (diagnostics.some((diagnostic) => patternedProductionBlocker(diagnostic) > 0)) {
    warnings.push(solverPath === "li-biorthogonal-stack"
      ? "Patterned Li stack power-port convergence is diagnostic-only until Li source-driven order fields, near-field reconstruction, and external 2D benchmarks validate patterned stack ports."
      : solverPath === "direct-stack"
        ? "Patterned direct stack power-port convergence is diagnostic-only until source-driven order fields, near-field reconstruction, and external 2D benchmarks validate patterned stack ports."
        : "Patterned direct layer power-port convergence is diagnostic-only until source-driven order fields, near-field reconstruction, and external 2D benchmarks validate patterned layer ports.");
  }
  return warnings;
}

function isUnexpectedDiagnosticWarning(warning: string): boolean {
  return !warning.includes("zero-real-flux modes unscaled");
}

function observablePrefix(solverPath: VectorRcwa2dPowerPortNormalizationHarmonicConvergenceRun["solverPath"]): string {
  if (solverPath === "li-biorthogonal-stack") return "vector-2d-li-power-port-stack";
  if (solverPath === "direct-stack") return "vector-2d-power-port-stack";
  return "vector-2d-power-port-layer";
}

function labelPrefix(solverPath: VectorRcwa2dPowerPortNormalizationHarmonicConvergenceRun["solverPath"]): string {
  if (solverPath === "li-biorthogonal-stack") return "Vector 2D Li stack power-port";
  if (solverPath === "direct-stack") return "Vector 2D stack power-port";
  return "Vector 2D layer power-port";
}

function observable(id: string, label: string, kind: SolverObservable["kind"], value: number, unit: string): SolverObservable {
  return { id, label, kind, value, unit };
}
