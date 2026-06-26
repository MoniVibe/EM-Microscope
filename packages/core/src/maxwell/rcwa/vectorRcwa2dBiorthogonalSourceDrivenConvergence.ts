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
  diagnoseVectorRcwa2dBiorthogonalSourceDrivenOrderFields,
  type VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic,
  type VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec
} from "./vectorRcwa2dBiorthogonalSourceDrivenOrderFields";
import {
  orderFieldComponentObservables,
  orderPowerObservableId
} from "./vectorRcwa2dOrderFieldConvergenceObservables";

export type VectorRcwa2dBiorthogonalSourceDrivenHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dBiorthogonalSourceDrivenHarmonicConvergenceRun = {
  harmonicCountX: number;
  harmonicCountY: number;
  resultHash: string;
  stackKind: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic["stackKind"];
  totalReflectedPower: number;
  totalTransmittedPower: number;
  rawAbsorbance: number;
  energyBalanceResidual: number;
  maxOrderTransversalityResidual: number;
  directPowerPortAmplitudeResidual: number;
  directPlanarJonesPowerResidual: number | null;
  directPlanarJonesFieldResidual: number | null;
  directOrderPowerResidual: number;
  directOrderFieldResidual: number;
  patternedProductionBlocker: number;
};

export type VectorRcwa2dBiorthogonalSourceDrivenHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalSourceDrivenHarmonicConvergence.v1";
  id: string;
  label: string;
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dBiorthogonalSourceDrivenHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dBiorthogonalSourceDrivenHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for the biorthogonal source-driven vector RCWA stack/order diagnostic.",
  "It validates homogeneous dual-basis source-driven stack order fields for harmonic-invariant flux closure, inherited direct source-to-stack amplitude stability, inherited planar Jones/TMM residual stability where applicable, zero-order power and complex E/H field stability, and agreement with the direct source-driven order diagnostic.",
  "Patterned 2D biorthogonal source-driven convergence remains diagnostic-only until Li-factorized mode tracking and real 2D external benchmark evidence validate patterned modal/order mappings."
] as const;

export function runVectorRcwa2dBiorthogonalSourceDrivenHarmonicConvergence(
  input: VectorRcwa2dBiorthogonalSourceDrivenHarmonicConvergenceInput
): VectorRcwa2dBiorthogonalSourceDrivenHarmonicConvergenceResult {
  const requestedCounts = input.harmonicCounts ?? defaultHarmonicCounts(input.spec.leftExterior.harmonicCountX);
  const harmonicCounts = normalizeHarmonicCounts(requestedCounts);
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dBiorthogonalSourceDrivenOrderFields(
    withHarmonicCount(input.spec, harmonicCount)
  ));
  const finalOrders = diagnostics[diagnostics.length - 1]?.lattice.harmonics.map((harmonic) => ({ m: harmonic.mx, n: harmonic.my })) ?? [];
  const rows = diagnostics.map((diagnostic) => convergenceRow(diagnostic, finalOrders));
  const tolerance = input.tolerance
    ?? input.spec.biorthogonalSourceDrivenOrderFieldTolerance
    ?? input.spec.biorthogonalStackTolerance
    ?? input.spec.leftExterior.tolerance
    ?? 1e-4;
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows,
    tolerance,
    warnings: convergenceWarnings(diagnostics, requestedCounts, harmonicCounts)
  });
  const runs = diagnostics.map((diagnostic): VectorRcwa2dBiorthogonalSourceDrivenHarmonicConvergenceRun => ({
    harmonicCountX: diagnostic.lattice.countX,
    harmonicCountY: diagnostic.lattice.countY,
    resultHash: diagnostic.resultHash,
    stackKind: diagnostic.stackKind,
    totalReflectedPower: diagnostic.totals.reflectedPower,
    totalTransmittedPower: diagnostic.totals.transmittedPower,
    rawAbsorbance: diagnostic.totals.rawAbsorbance,
    energyBalanceResidual: diagnostic.totals.energyBalanceResidual,
    maxOrderTransversalityResidual: diagnostic.residuals.maxOrderTransversalityResidual,
    directPowerPortAmplitudeResidual: diagnostic.residuals.directPowerPortAmplitudeResidual,
    directPlanarJonesPowerResidual: diagnostic.residuals.directPlanarJonesPowerResidual,
    directPlanarJonesFieldResidual: diagnostic.residuals.directPlanarJonesFieldResidual,
    directOrderPowerResidual: diagnostic.residuals.directOrderPowerResidual,
    directOrderFieldResidual: diagnostic.residuals.directOrderFieldResidual,
    patternedProductionBlocker: diagnostic.residuals.patternedProductionBlocker
  }));
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalSourceDrivenHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dBiorthogonalSourceDrivenHarmonicConvergenceLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

function convergenceRow(
  diagnostic: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic,
  finalOrders: ReadonlyArray<{ m: number; n: number }>
): ConvergenceSweepRow {
  return {
    parameter: "harmonicCountXY",
    value: diagnostic.lattice.countX,
    observables: convergenceObservables(diagnostic, finalOrders),
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: diagnostic.solverVersion,
      energyResidual: Math.max(diagnostic.totals.energyBalanceResidual, diagnostic.residuals.directOrderPowerResidual),
      boundaryResidual: Math.max(
        diagnostic.residuals.sourceProjectionResidual,
        diagnostic.residuals.maxOrderTransversalityResidual,
        diagnostic.residuals.directPowerPortAmplitudeResidual,
        diagnostic.residuals.directPlanarJonesFieldResidual ?? 0,
        diagnostic.residuals.directOrderFieldResidual
      ),
      harmonicTruncation: [diagnostic.lattice.truncationOrderX, diagnostic.lattice.truncationOrderY],
      warnings: diagnostic.warnings,
      approximationLabels: diagnostic.limitations
    })
  };
}

function convergenceObservables(
  diagnostic: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic,
  finalOrders: ReadonlyArray<{ m: number; n: number }>
): SolverObservable[] {
  const observables: SolverObservable[] = [
    observable("reflectance", "Total reflected power", "reflectance", diagnostic.totals.reflectedPower),
    observable("transmittance", "Total transmitted power", "transmittance", diagnostic.totals.transmittedPower),
    observable("absorbance", "Raw absorbance", "absorbance", diagnostic.totals.rawAbsorbance),
    observable("energy-balance-residual", "Energy balance residual", "poynting-flux", diagnostic.totals.energyBalanceResidual),
    observable("source-projection-residual", "Source projection residual", "complex-field", diagnostic.residuals.sourceProjectionResidual),
    observable("max-order-transversality-residual", "Max order transversality residual", "geometry-residual", diagnostic.residuals.maxOrderTransversalityResidual),
    observable("direct-power-port-amplitude-residual", "Inherited direct power-port source-to-stack amplitude residual", "complex-field", diagnostic.residuals.directPowerPortAmplitudeResidual),
    observable("direct-order-power-residual", "Direct source-driven order-power residual", "diffraction-order-power", diagnostic.residuals.directOrderPowerResidual),
    observable("direct-order-field-residual", "Direct source-driven complex order-field residual", "complex-field", diagnostic.residuals.directOrderFieldResidual)
  ];
  if (diagnostic.residuals.directPlanarJonesPowerResidual !== null) {
    observables.push(observable("direct-planar-jones-power-residual", "Inherited direct planar Jones/TMM power residual", "diffraction-order-power", diagnostic.residuals.directPlanarJonesPowerResidual));
  }
  if (diagnostic.residuals.directPlanarJonesFieldResidual !== null) {
    observables.push(observable("direct-planar-jones-field-residual", "Inherited direct planar Jones/TMM complex E/H field residual", "complex-field", diagnostic.residuals.directPlanarJonesFieldResidual));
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
  spec: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec,
  harmonicCount: number
): VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec {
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
  medium: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec["leftExterior"],
  harmonicCount: number
): VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec["leftExterior"] {
  return {
    ...medium,
    id: `${medium.id}-h${harmonicCount}`,
    label: `${medium.label} H=${harmonicCount}`,
    harmonicCountX: harmonicCount,
    harmonicCountY: harmonicCount
  };
}

function normalizeHarmonicCounts(counts: readonly number[]): number[] {
  if (counts.length === 0) throw new Error("2D vector biorthogonal source-driven RCWA convergence requires at least one harmonic count");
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
  diagnostics: readonly VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic[],
  requestedCounts: readonly number[],
  harmonicCounts: readonly number[]
): string[] {
  const warnings: string[] = [];
  if (diagnostics.length < 2) warnings.push("2D vector biorthogonal source-driven RCWA convergence needs at least two harmonic counts to estimate a trend.");
  const normalizedRequested = requestedCounts.map((count) => createRectangularHarmonicLattice2D({ countX: count, countY: count }).countX);
  if (normalizedRequested.length !== harmonicCounts.length) warnings.push("Duplicate harmonic counts were collapsed after odd 2D harmonic normalization.");
  const elevatedEnergy = diagnostics.filter((diagnostic) => diagnostic.totals.energyBalanceResidual > Math.max(1e-6, diagnostic.totals.rawAbsorbance > 0 ? 1e-5 : 1e-8));
  if (elevatedEnergy.length > 0) warnings.push(`Energy-balance residual is elevated for biorthogonal 2D harmonic counts: ${elevatedEnergy.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  const elevatedDirectAgreement = diagnostics.filter((diagnostic) => diagnostic.residuals.directOrderPowerResidual > 1e-6);
  if (elevatedDirectAgreement.length > 0) warnings.push(`Biorthogonal/direct source-driven order-power residual is elevated for 2D harmonic counts: ${elevatedDirectAgreement.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  const elevatedDirectPowerPortAmplitude = diagnostics.filter((diagnostic) => diagnostic.residuals.directPowerPortAmplitudeResidual > 1e-6);
  if (elevatedDirectPowerPortAmplitude.length > 0) warnings.push(`Inherited direct source-to-stack power-port amplitude residual is elevated for 2D harmonic counts: ${elevatedDirectPowerPortAmplitude.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  const elevatedPlanarJones = diagnostics.filter((diagnostic) => (
    (diagnostic.residuals.directPlanarJonesPowerResidual ?? 0) > 1e-6
    || (diagnostic.residuals.directPlanarJonesFieldResidual ?? 0) > 1e-6
  ));
  if (elevatedPlanarJones.length > 0) warnings.push(`Inherited direct planar Jones/TMM residual is elevated for 2D harmonic counts: ${elevatedPlanarJones.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  const elevatedFieldAgreement = diagnostics.filter((diagnostic) => diagnostic.residuals.directOrderFieldResidual > 1e-6);
  if (elevatedFieldAgreement.length > 0) warnings.push(`Biorthogonal/direct source-driven complex order-field residual is elevated for 2D harmonic counts: ${elevatedFieldAgreement.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  if (diagnostics.some((diagnostic) => diagnostic.residuals.patternedProductionBlocker > 0)) {
    warnings.push("Patterned 2D biorthogonal source-driven harmonic convergence is diagnostic-only until Li-factorized mode tracking and external 2D benchmarks validate patterned order fields.");
  }
  return warnings;
}
