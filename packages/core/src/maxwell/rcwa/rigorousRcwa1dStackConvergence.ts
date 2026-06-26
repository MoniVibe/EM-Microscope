import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createConvergenceReport,
  type ConvergenceReport,
  type ConvergenceSweepRow,
  type SolverObservable
} from "../../validation/solverContracts";
import { createOddHarmonicSet } from "./harmonics";
import {
  runRigorousRcwa1dStack,
  type RigorousRcwa1dStackComputedResult,
  type RigorousRcwa1dStackResult,
  type RigorousRcwa1dStackSpec
} from "./rigorousRcwa1dStack";

export type RigorousRcwa1dStackHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dStackSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type RigorousRcwa1dStackHarmonicConvergenceRun = {
  harmonicCount: number;
  resultHash: string;
  stackMethod: RigorousRcwa1dStackComputedResult["scattering"]["method"];
  totalReflectance: number;
  totalTransmittance: number;
  totalAbsorbance: number;
  energyBalanceError: number;
  boundaryResidual: number;
  patternedInterfaceCascadeResidual?: number;
  planarLimitResidual?: number;
};

export type RigorousRcwa1dStackHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.stackHarmonicConvergence.v1";
  id: string;
  label: string;
  status: ConvergenceReport["status"] | "blocked";
  harmonicCounts: number[];
  tolerance: number;
  runs: RigorousRcwa1dStackHarmonicConvergenceRun[];
  report?: ConvergenceReport;
  blockers: string[];
  limitations: string[];
  resultHash: string;
};

export const rigorousRcwa1dStackHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps Fourier harmonic truncation for the 1D patterned stack solver.",
  "It covers spacer-separated Redheffer stacks and directly touching patterned layers solved by the direct global modal-boundary system with modal-interface cascade agreement residuals.",
  "Passing stack convergence is internal stability evidence only; external S4/published grating and sidewall references are still required for production closure."
] as const;

export function runRigorousRcwa1dStackHarmonicConvergence(
  input: RigorousRcwa1dStackHarmonicConvergenceInput
): RigorousRcwa1dStackHarmonicConvergenceResult {
  const harmonicCounts = normalizeHarmonicCounts(input.harmonicCounts ?? defaultHarmonicCounts(input.spec.harmonicCount));
  const stackResults = harmonicCounts.map((harmonicCount) => runRigorousRcwa1dStack({
    ...input.spec,
    id: `${input.spec.id}-stack-h${harmonicCount}`,
    label: `${input.spec.label} stack H=${harmonicCount}`,
    harmonicCount
  }));
  const blockers = stackResults
    .filter((result): result is Extract<RigorousRcwa1dStackResult, { status: "blocked" }> => result.status === "blocked")
    .flatMap((result) => result.blockers);
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-3;
  if (blockers.length > 0) {
    const draft = {
      schema: "emmicro.maxwell.rcwa.stackHarmonicConvergence.v1" as const,
      id: input.id,
      label: input.label,
      status: "blocked" as const,
      harmonicCounts,
      tolerance,
      runs: [] as RigorousRcwa1dStackHarmonicConvergenceRun[],
      blockers,
      limitations: [...rigorousRcwa1dStackHarmonicConvergenceLimitations]
    };
    return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
  }

  const computed = stackResults as RigorousRcwa1dStackComputedResult[];
  const finalOrders = computed[computed.length - 1]?.orders.map((order) => order.order) ?? [];
  const rows = computed.map((result) => convergenceRow(result, finalOrders));
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows,
    tolerance,
    warnings: convergenceWarnings(computed)
  });
  const runs = computed.map((result): RigorousRcwa1dStackHarmonicConvergenceRun => ({
    harmonicCount: result.harmonicCount,
    resultHash: result.resultHash,
    stackMethod: result.scattering.method,
    totalReflectance: result.totalReflectance,
    totalTransmittance: result.totalTransmittance,
    totalAbsorbance: result.totalAbsorbance,
    energyBalanceError: result.energyBalanceError,
    boundaryResidual: boundaryResidualForStack(result),
    patternedInterfaceCascadeResidual: result.patternedInterfaceCascade?.directScatteringResidual,
    planarLimitResidual: result.planarLimit
      ? Math.max(result.planarLimit.reflectanceResidual, result.planarLimit.transmittanceResidual)
      : undefined
  }));
  const draft = {
    schema: "emmicro.maxwell.rcwa.stackHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    blockers: [] as string[],
    limitations: [...rigorousRcwa1dStackHarmonicConvergenceLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

function convergenceRow(result: RigorousRcwa1dStackComputedResult, finalOrders: readonly number[]): ConvergenceSweepRow {
  const truncationOrder = Math.floor(result.harmonicCount / 2);
  const boundaryResidual = boundaryResidualForStack(result);
  return {
    parameter: "harmonicCount",
    value: result.harmonicCount,
    observables: convergenceObservables(result, boundaryResidual, finalOrders),
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: result.solverVersion,
      energyResidual: result.energyBalanceError,
      boundaryResidual,
      harmonicTruncation: [-truncationOrder, truncationOrder],
      warnings: result.warnings.map((warning) => `${warning.code}: ${warning.message}`),
      approximationLabels: result.limitations
    })
  };
}

function convergenceObservables(
  result: RigorousRcwa1dStackComputedResult,
  boundaryResidual: number,
  finalOrders: readonly number[]
): SolverObservable[] {
  const observables: SolverObservable[] = [
    observable("reflectance", "Total reflectance", "reflectance", result.totalReflectance),
    observable("transmittance", "Total transmittance", "transmittance", result.totalTransmittance),
    observable("absorbance", "Total absorbance", "absorbance", result.totalAbsorbance),
    observable("energy-balance-error", "Energy balance error", "poynting-flux", result.energyBalanceError),
    observable("stack-boundary-residual", "Stack boundary residual", "geometry-residual", boundaryResidual)
  ];
  if (result.patternedInterfaceCascade) {
    observables.push(observable(
      "patterned-interface-cascade-residual",
      "Patterned interface cascade agreement residual",
      "geometry-residual",
      result.patternedInterfaceCascade.directScatteringResidual
    ));
  }
  if (result.planarLimit) {
    observables.push(observable(
      "planar-limit-residual",
      "Planar TMM residual",
      "geometry-residual",
      Math.max(result.planarLimit.reflectanceResidual, result.planarLimit.transmittanceResidual)
    ));
  }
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

function boundaryResidualForStack(result: RigorousRcwa1dStackComputedResult): number {
  if (result.stackBoundaryResidual) return result.stackBoundaryResidual.maxRelativeResidual;
  return result.patternedLayerResults.reduce((max, layer) => Math.max(max, layer.boundaryResidual?.maxRelativeResidual ?? 0), 0);
}

function normalizeHarmonicCounts(counts: readonly number[]): number[] {
  if (counts.length === 0) throw new Error("RCWA stack convergence requires at least one harmonic count");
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

function convergenceWarnings(results: readonly RigorousRcwa1dStackComputedResult[]): string[] {
  const warnings: string[] = [];
  if (results.length < 2) warnings.push("RCWA stack harmonic convergence needs at least two harmonic counts to estimate a trend.");
  const failedEnergy = results.filter((result) => result.energyBalanceError > Math.max(1e-6, result.totalAbsorbance > 0 ? 1e-5 : 1e-8));
  if (failedEnergy.length > 0) warnings.push(`Stack energy-balance residual is elevated for harmonic counts: ${failedEnergy.map((result) => result.harmonicCount).join(", ")}.`);
  const failedBoundary = results.filter((result) => boundaryResidualForStack(result) > Math.max(1e-8, result.scattering.method === "direct-global-boundary-solve" ? 1e-8 : 1e-5));
  if (failedBoundary.length > 0) warnings.push(`Stack boundary residual is elevated for harmonic counts: ${failedBoundary.map((result) => result.harmonicCount).join(", ")}.`);
  const failedInterfaceCascade = results.filter((result) => (result.patternedInterfaceCascade?.directScatteringResidual ?? 0) > 1e-8);
  if (failedInterfaceCascade.length > 0) warnings.push(`Patterned interface cascade agreement residual is elevated for harmonic counts: ${failedInterfaceCascade.map((result) => result.harmonicCount).join(", ")}.`);
  if (results.some((result) => result.scattering.method === "direct-global-boundary-solve")) {
    warnings.push("Direct global modal-boundary stack convergence validates adjacent patterned layers internally; stable patterned-interface S-matrix cascading and external benchmarks remain production gates.");
  }
  return warnings;
}
