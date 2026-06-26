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
  diagnoseVectorRcwa2dSourceDrivenOrderFields,
  type VectorRcwa2dSourceDrivenOrderFieldsDiagnostic,
  type VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec
} from "./vectorRcwa2dSourceDrivenOrderFields";
import {
  orderFieldComponentObservables,
  orderPowerObservableId
} from "./vectorRcwa2dOrderFieldConvergenceObservables";

export type VectorRcwa2dSourceDrivenHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dSourceDrivenHarmonicConvergenceRun = {
  harmonicCountX: number;
  harmonicCountY: number;
  resultHash: string;
  stackKind: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic["stackKind"];
  totalReflectedPower: number;
  totalTransmittedPower: number;
  rawAbsorbance: number;
  energyBalanceResidual: number;
  powerPortAmplitudeResidual: number;
  stackModeSortingPermutationResidual: number | null;
  stackModeSortingEigenResidual: number | null;
  planarJonesPowerResidual: number | null;
  planarJonesFieldResidual: number | null;
  maxOrderTransversalityResidual: number;
  patternedProductionBlocker: number;
};

export type VectorRcwa2dSourceDrivenHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dSourceDrivenHarmonicConvergence.v1";
  id: string;
  label: string;
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dSourceDrivenHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dSourceDrivenHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for the source-driven vector RCWA stack/order diagnostic.",
  "It validates homogeneous source-driven stack order fields for harmonic-invariant flux closure, direct power-normalized source-to-stack amplitude stability, stack mode-sorting stability, planar Jones/TMM residual stability where applicable, zero-order power, and complex E/H field stability.",
  "Patterned 2D source-driven convergence remains diagnostic-only until Li-factorized mode tracking and real 2D external benchmark evidence validate patterned modal/order mappings."
] as const;

export function runVectorRcwa2dSourceDrivenHarmonicConvergence(
  input: VectorRcwa2dSourceDrivenHarmonicConvergenceInput
): VectorRcwa2dSourceDrivenHarmonicConvergenceResult {
  const requestedCounts = input.harmonicCounts ?? defaultHarmonicCounts(input.spec.leftExterior.harmonicCountX);
  const harmonicCounts = normalizeHarmonicCounts(requestedCounts);
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dSourceDrivenOrderFields(withHarmonicCount(input.spec, harmonicCount)));
  const finalOrders = diagnostics[diagnostics.length - 1]?.lattice.harmonics.map((harmonic) => ({ m: harmonic.mx, n: harmonic.my })) ?? [];
  const rows = diagnostics.map((diagnostic) => convergenceRow(diagnostic, finalOrders));
  const tolerance = input.tolerance ?? input.spec.sourceDrivenOrderFieldTolerance ?? input.spec.tolerance ?? 1e-4;
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows,
    tolerance,
    warnings: convergenceWarnings(diagnostics, requestedCounts, harmonicCounts)
  });
  const runs = diagnostics.map((diagnostic): VectorRcwa2dSourceDrivenHarmonicConvergenceRun => ({
    harmonicCountX: diagnostic.lattice.countX,
    harmonicCountY: diagnostic.lattice.countY,
    resultHash: diagnostic.resultHash,
    stackKind: diagnostic.stackKind,
    totalReflectedPower: diagnostic.totals.reflectedPower,
    totalTransmittedPower: diagnostic.totals.transmittedPower,
    rawAbsorbance: diagnostic.totals.rawAbsorbance,
    energyBalanceResidual: diagnostic.totals.energyBalanceResidual,
    powerPortAmplitudeResidual: diagnostic.residuals.powerPortAmplitudeResidual,
    stackModeSortingPermutationResidual: diagnostic.residuals.stackModeSortingPermutationResidual,
    stackModeSortingEigenResidual: diagnostic.residuals.stackModeSortingEigenResidual,
    planarJonesPowerResidual: diagnostic.residuals.planarJonesPowerResidual,
    planarJonesFieldResidual: diagnostic.residuals.planarJonesFieldResidual,
    maxOrderTransversalityResidual: diagnostic.residuals.maxOrderTransversalityResidual,
    patternedProductionBlocker: diagnostic.residuals.patternedProductionBlocker
  }));
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dSourceDrivenHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dSourceDrivenHarmonicConvergenceLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

function convergenceRow(
  diagnostic: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic,
  finalOrders: ReadonlyArray<{ m: number; n: number }>
): ConvergenceSweepRow {
  return {
    parameter: "harmonicCountXY",
    value: diagnostic.lattice.countX,
    observables: convergenceObservables(diagnostic, finalOrders),
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: diagnostic.solverVersion,
      energyResidual: diagnostic.totals.energyBalanceResidual,
      boundaryResidual: Math.max(
        diagnostic.residuals.sourceProjectionResidual,
        diagnostic.residuals.powerPortAmplitudeResidual,
        diagnostic.residuals.stackModeSortingPermutationResidual ?? 0,
        diagnostic.residuals.stackModeSortingEigenResidual ?? 0,
        diagnostic.residuals.planarJonesFieldResidual ?? 0,
        diagnostic.residuals.maxOrderTransversalityResidual
      ),
      harmonicTruncation: [diagnostic.lattice.truncationOrderX, diagnostic.lattice.truncationOrderY],
      warnings: diagnostic.warnings,
      approximationLabels: diagnostic.limitations
    })
  };
}

function convergenceObservables(
  diagnostic: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic,
  finalOrders: ReadonlyArray<{ m: number; n: number }>
): SolverObservable[] {
  const observables: SolverObservable[] = [
    observable("reflectance", "Total reflected power", "reflectance", diagnostic.totals.reflectedPower),
    observable("transmittance", "Total transmitted power", "transmittance", diagnostic.totals.transmittedPower),
    observable("absorbance", "Raw absorbance", "absorbance", diagnostic.totals.rawAbsorbance),
    observable("energy-balance-residual", "Energy balance residual", "poynting-flux", diagnostic.totals.energyBalanceResidual),
    observable("source-projection-residual", "Source projection residual", "complex-field", diagnostic.residuals.sourceProjectionResidual),
    observable("power-port-amplitude-residual", "Power-port source-to-stack amplitude residual", "complex-field", diagnostic.residuals.powerPortAmplitudeResidual),
    observable("max-order-transversality-residual", "Max order transversality residual", "geometry-residual", diagnostic.residuals.maxOrderTransversalityResidual)
  ];
  if (diagnostic.residuals.stackModeSortingPermutationResidual !== null) {
    observables.push(observable("stack-mode-sorting-permutation-residual", "Stack mode-sorting permutation residual", "geometry-residual", diagnostic.residuals.stackModeSortingPermutationResidual));
  }
  if (diagnostic.residuals.stackModeSortingEigenResidual !== null) {
    observables.push(observable("stack-mode-sorting-eigen-residual", "Stack mode-sorting eigen residual", "geometry-residual", diagnostic.residuals.stackModeSortingEigenResidual));
  }
  if (diagnostic.residuals.planarJonesPowerResidual !== null) {
    observables.push(observable("planar-jones-power-residual", "Planar Jones/TMM source-driven power residual", "diffraction-order-power", diagnostic.residuals.planarJonesPowerResidual));
  }
  if (diagnostic.residuals.planarJonesFieldResidual !== null) {
    observables.push(observable("planar-jones-field-residual", "Planar Jones/TMM source-driven complex E/H field residual", "complex-field", diagnostic.residuals.planarJonesFieldResidual));
  }
  for (const order of finalOrders) {
    const reflected = diagnostic.reflectedOrders.find((candidate) => candidate.m === order.m && candidate.n === order.n);
    const transmitted = diagnostic.transmittedOrders.find((candidate) => candidate.m === order.m && candidate.n === order.n);
    observables.push(observable(orderPowerObservableId("reflected", order), `Reflected order (${order.m}, ${order.n}) power`, "diffraction-order-power", reflected?.powerFraction ?? 0));
    observables.push(observable(orderPowerObservableId("transmitted", order), `Transmitted order (${order.m}, ${order.n}) power`, "diffraction-order-power", transmitted?.powerFraction ?? 0));
    observables.push(...orderFieldComponentObservables("reflected", order, reflected));
    observables.push(...orderFieldComponentObservables("transmitted", order, transmitted));
  }
  return observables;
}

function observable(id: string, label: string, kind: SolverObservable["kind"], value: number): SolverObservable {
  return {
    id,
    label,
    kind,
    value,
    unit: "fraction"
  };
}

function withHarmonicCount(
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec,
  harmonicCount: number
): VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec {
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
  medium: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec["leftExterior"],
  harmonicCount: number
): VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec["leftExterior"] {
  return {
    ...medium,
    id: `${medium.id}-h${harmonicCount}`,
    label: `${medium.label} H=${harmonicCount}`,
    harmonicCountX: harmonicCount,
    harmonicCountY: harmonicCount
  };
}

function normalizeHarmonicCounts(counts: readonly number[]): number[] {
  if (counts.length === 0) throw new Error("2D vector source-driven RCWA convergence requires at least one harmonic count");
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
  diagnostics: readonly VectorRcwa2dSourceDrivenOrderFieldsDiagnostic[],
  requestedCounts: readonly number[],
  harmonicCounts: readonly number[]
): string[] {
  const warnings: string[] = [];
  if (diagnostics.length < 2) warnings.push("2D vector source-driven RCWA convergence needs at least two harmonic counts to estimate a trend.");
  const normalizedRequested = requestedCounts.map((count) => createRectangularHarmonicLattice2D({ countX: count, countY: count }).countX);
  if (normalizedRequested.length !== harmonicCounts.length) warnings.push("Duplicate harmonic counts were collapsed after odd 2D harmonic normalization.");
  const elevatedEnergy = diagnostics.filter((diagnostic) => diagnostic.totals.energyBalanceResidual > Math.max(1e-6, diagnostic.totals.rawAbsorbance > 0 ? 1e-5 : 1e-8));
  if (elevatedEnergy.length > 0) warnings.push(`Energy-balance residual is elevated for 2D harmonic counts: ${elevatedEnergy.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  const elevatedPowerPortAmplitude = diagnostics.filter((diagnostic) => diagnostic.residuals.powerPortAmplitudeResidual > 1e-6);
  if (elevatedPowerPortAmplitude.length > 0) warnings.push(`Source-to-stack power-port amplitude residual is elevated for 2D harmonic counts: ${elevatedPowerPortAmplitude.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  const elevatedModeSorting = diagnostics.filter((diagnostic) => (
    (diagnostic.residuals.stackModeSortingPermutationResidual ?? 0) > 0
    || (diagnostic.residuals.stackModeSortingEigenResidual ?? 0) > 1e-6
  ));
  if (elevatedModeSorting.length > 0) warnings.push(`Source-driven stack mode-sorting residual is elevated for 2D harmonic counts: ${elevatedModeSorting.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  const elevatedPlanarJones = diagnostics.filter((diagnostic) => (
    (diagnostic.residuals.planarJonesPowerResidual ?? 0) > 1e-6
    || (diagnostic.residuals.planarJonesFieldResidual ?? 0) > 1e-6
  ));
  if (elevatedPlanarJones.length > 0) warnings.push(`Planar Jones/TMM source-driven residual is elevated for 2D harmonic counts: ${elevatedPlanarJones.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  if (diagnostics.some((diagnostic) => diagnostic.residuals.patternedProductionBlocker > 0)) {
    warnings.push("Patterned 2D source-driven harmonic convergence is diagnostic-only until Li-factorized mode tracking and external 2D benchmarks validate patterned order fields.");
  }
  return warnings;
}
