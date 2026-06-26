import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createConvergenceReport,
  type ConvergenceReport,
  type ConvergenceSweepRow,
  type SolverObservable
} from "../../validation/solverContracts";
import { createOddHarmonicSet } from "./harmonics";
import { runRigorousRcwa1d, type RigorousRcwa1dResult, type RigorousRcwa1dSpec } from "./rigorousRcwa1d";

export type RigorousRcwa1dConvergenceInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type RigorousRcwa1dConvergenceRun = {
  harmonicCount: number;
  resultHash: string;
  totalReflectance: number;
  totalTransmittance: number;
  totalAbsorbance: number;
  energyBalanceError: number;
  planarLimitResidual?: number;
};

export type RigorousRcwa1dConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.harmonicConvergence.v1";
  id: string;
  label: string;
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: RigorousRcwa1dConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export const rigorousRcwa1dConvergenceLimitations = [
  "This convergence artifact sweeps Fourier harmonic truncation for the current 1D single-layer RCWA eigensolver.",
  "It does not validate 2D vector RCWA, stack-level patterned-interface stability, sidewall z-slice convergence, or external published benchmark agreement.",
  "Passing harmonic convergence is necessary evidence for production RCWA claims, not sufficient proof of full solver validation."
] as const;

export function runRigorousRcwa1dHarmonicConvergence(input: RigorousRcwa1dConvergenceInput): RigorousRcwa1dConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.harmonicCount));
  const solverResults = harmonicCounts.map((harmonicCount) => runRigorousRcwa1d({
    ...input.spec,
    id: `${input.spec.id}-h${harmonicCount}`,
    label: `${input.spec.label} H=${harmonicCount}`,
    harmonicCount
  }));
  const finalOrders = solverResults[solverResults.length - 1]?.orders.map((order) => order.order) ?? [];
  const rows = solverResults.map((result) => convergenceRow(result, finalOrders));
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-3;
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows,
    tolerance,
    warnings: convergenceWarnings(solverResults, harmonicCounts)
  });
  const runs = solverResults.map((result): RigorousRcwa1dConvergenceRun => ({
    harmonicCount: result.harmonicCount,
    resultHash: result.resultHash,
    totalReflectance: result.totalReflectance,
    totalTransmittance: result.totalTransmittance,
    totalAbsorbance: result.totalAbsorbance,
    energyBalanceError: result.energyBalanceError,
    planarLimitResidual: result.planarLimit
      ? Math.max(result.planarLimit.reflectanceResidual, result.planarLimit.transmittanceResidual)
      : undefined
  }));
  const draft = {
    schema: "emmicro.maxwell.rcwa.harmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...rigorousRcwa1dConvergenceLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

function convergenceRow(result: RigorousRcwa1dResult, finalOrders: readonly number[]): ConvergenceSweepRow {
  const truncationOrder = Math.floor(result.harmonicCount / 2);
  return {
    parameter: "harmonicCount",
    value: result.harmonicCount,
    observables: convergenceObservables(result, finalOrders),
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: result.solverVersion,
      energyResidual: result.energyBalanceError,
      boundaryResidual: result.boundaryResidual.maxRelativeResidual,
      harmonicTruncation: [-truncationOrder, truncationOrder],
      warnings: result.warnings.map((warning) => `${warning.code}: ${warning.message}`),
      approximationLabels: result.limitations
    })
  };
}

function convergenceObservables(result: RigorousRcwa1dResult, finalOrders: readonly number[]): SolverObservable[] {
  const observables: SolverObservable[] = [
    observable("reflectance", "Total reflectance", "reflectance", result.totalReflectance),
    observable("transmittance", "Total transmittance", "transmittance", result.totalTransmittance),
    observable("absorbance", "Total absorbance", "absorbance", result.totalAbsorbance),
    observable("energy-balance-error", "Energy balance error", "poynting-flux", result.energyBalanceError)
  ];
  for (const order of finalOrders) {
    const row = result.orders.find((item) => item.order === order);
    observables.push(observable(`reflected-order-${order}`, `Reflected order ${order} power`, "diffraction-order-power", row?.reflectedPower ?? 0));
    observables.push(observable(`transmitted-order-${order}`, `Transmitted order ${order} power`, "diffraction-order-power", row?.transmittedPower ?? 0));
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

function normalizeHarmonicCounts(counts: readonly number[]): number[] {
  if (counts.length === 0) throw new Error("RCWA convergence requires at least one harmonic count");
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

function convergenceWarnings(results: readonly RigorousRcwa1dResult[], harmonicCounts: readonly number[]): string[] {
  const warnings: string[] = [];
  if (results.length < 2) warnings.push("RCWA harmonic convergence needs at least two harmonic counts to estimate a trend.");
  const failedEnergy = results.filter((result) => result.energyBalanceError > Math.max(1e-6, result.totalAbsorbance > 0 ? 1e-5 : 1e-8));
  if (failedEnergy.length > 0) warnings.push(`Energy-balance residual is elevated for harmonic counts: ${failedEnergy.map((result) => result.harmonicCount).join(", ")}.`);
  const duplicateInputCollapsed = harmonicCounts.length !== new Set(harmonicCounts).size;
  if (duplicateInputCollapsed) warnings.push("Duplicate harmonic counts were collapsed after odd-harmonic normalization.");
  return warnings;
}
