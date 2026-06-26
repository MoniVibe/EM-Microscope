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
  diagnoseVectorRcwa2dLiBiorthogonalSourceDrivenOrderFields,
  type VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic,
  type VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec
} from "./vectorRcwa2dLiBiorthogonalSourceDrivenOrderFields";
import {
  orderFieldComponentObservables,
  orderPowerObservableId
} from "./vectorRcwa2dOrderFieldConvergenceObservables";

export type VectorRcwa2dLiBiorthogonalSourceDrivenHarmonicConvergenceInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec;
  harmonicCounts?: number[];
  tolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalSourceDrivenHarmonicConvergenceRun = {
  harmonicCountX: number;
  harmonicCountY: number;
  resultHash: string;
  stackKind: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic["stackKind"];
  totalReflectedPower: number;
  totalTransmittedPower: number;
  rawAbsorbance: number;
  energyBalanceResidual: number;
  maxOrderTransversalityResidual: number;
  liSourceProjectionResidual: number;
  liPowerPortAmplitudeResidual: number;
  referenceDirectPowerPortAmplitudeResidual: number;
  referencePlanarJonesPowerResidual: number | null;
  referencePlanarJonesFieldResidual: number | null;
  referenceOrderPowerResidual: number;
  referenceOrderFieldResidual: number;
  patternedProductionBlocker: number;
};

export type VectorRcwa2dLiBiorthogonalSourceDrivenHarmonicConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalSourceDrivenHarmonicConvergence.v1";
  id: string;
  label: string;
  status: ConvergenceReport["status"];
  harmonicCounts: number[];
  tolerance: number;
  runs: VectorRcwa2dLiBiorthogonalSourceDrivenHarmonicConvergenceRun[];
  report: ConvergenceReport;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dLiBiorthogonalSourceDrivenHarmonicConvergenceLimitations = [
  "This convergence artifact sweeps square 2D Fourier harmonic truncation for the Li biorthogonal source-driven vector RCWA stack/order diagnostic.",
  "It validates homogeneous Li source-driven stack order fields for harmonic-invariant flux closure, zero-order power and complex E/H field stability, Li source-projection stability, Li power-normalized source-to-stack amplitude stability, inherited direct source-to-stack amplitude stability, inherited planar Jones/TMM residual stability where applicable, and agreement with the established source-driven order reference.",
  "Patterned 2D Li source-driven convergence remains diagnostic-only until real 2D external benchmark evidence validates patterned Li source-to-order mappings."
] as const;

export function runVectorRcwa2dLiBiorthogonalSourceDrivenHarmonicConvergence(
  input: VectorRcwa2dLiBiorthogonalSourceDrivenHarmonicConvergenceInput
): VectorRcwa2dLiBiorthogonalSourceDrivenHarmonicConvergenceResult {
  const requestedCounts = input.harmonicCounts ?? defaultHarmonicCounts(input.spec.leftExterior.harmonicCountX);
  const harmonicCounts = normalizeHarmonicCounts(requestedCounts);
  const diagnostics = harmonicCounts.map((harmonicCount) => diagnoseVectorRcwa2dLiBiorthogonalSourceDrivenOrderFields(
    withHarmonicCount(input.spec, harmonicCount)
  ));
  const finalOrders = diagnostics[diagnostics.length - 1]?.lattice.harmonics.map((harmonic) => ({ m: harmonic.mx, n: harmonic.my })) ?? [];
  const rows = diagnostics.map((diagnostic) => convergenceRow(diagnostic, finalOrders));
  const tolerance = input.tolerance
    ?? input.spec.liSourceDrivenOrderFieldTolerance
    ?? input.spec.liBiorthogonalStackTolerance
    ?? input.spec.leftExterior.admittanceTolerance
    ?? input.spec.leftExterior.liOperatorTolerance
    ?? input.spec.leftExterior.liFactorizationTolerance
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
  const runs = diagnostics.map((diagnostic): VectorRcwa2dLiBiorthogonalSourceDrivenHarmonicConvergenceRun => ({
    harmonicCountX: diagnostic.lattice.countX,
    harmonicCountY: diagnostic.lattice.countY,
    resultHash: diagnostic.resultHash,
    stackKind: diagnostic.stackKind,
    totalReflectedPower: diagnostic.totals.reflectedPower,
    totalTransmittedPower: diagnostic.totals.transmittedPower,
    rawAbsorbance: diagnostic.totals.rawAbsorbance,
    energyBalanceResidual: diagnostic.totals.energyBalanceResidual,
    maxOrderTransversalityResidual: diagnostic.residuals.maxOrderTransversalityResidual,
    liSourceProjectionResidual: diagnostic.residuals.liSourceProjectionResidual,
    liPowerPortAmplitudeResidual: diagnostic.residuals.liPowerPortAmplitudeResidual,
    referenceDirectPowerPortAmplitudeResidual: diagnostic.residuals.referenceDirectPowerPortAmplitudeResidual,
    referencePlanarJonesPowerResidual: diagnostic.residuals.referencePlanarJonesPowerResidual,
    referencePlanarJonesFieldResidual: diagnostic.residuals.referencePlanarJonesFieldResidual,
    referenceOrderPowerResidual: diagnostic.residuals.referenceOrderPowerResidual,
    referenceOrderFieldResidual: diagnostic.residuals.referenceOrderFieldResidual,
    patternedProductionBlocker: diagnostic.residuals.patternedProductionBlocker
  }));
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalSourceDrivenHarmonicConvergence.v1" as const,
    id: input.id,
    label: input.label,
    status: report.status,
    harmonicCounts,
    tolerance,
    runs,
    report,
    limitations: [...vectorRcwa2dLiBiorthogonalSourceDrivenHarmonicConvergenceLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

function convergenceRow(
  diagnostic: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic,
  finalOrders: ReadonlyArray<{ m: number; n: number }>
): ConvergenceSweepRow {
  return {
    parameter: "harmonicCountXY",
    value: diagnostic.lattice.countX,
    observables: convergenceObservables(diagnostic, finalOrders),
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: diagnostic.solverVersion,
      energyResidual: Math.max(diagnostic.totals.energyBalanceResidual, diagnostic.residuals.referenceOrderPowerResidual),
      boundaryResidual: Math.max(
        diagnostic.residuals.liSourceProjectionResidual,
        diagnostic.residuals.liPowerPortAmplitudeResidual,
        diagnostic.residuals.referenceDirectPowerPortAmplitudeResidual,
        diagnostic.residuals.referencePlanarJonesFieldResidual ?? 0,
        diagnostic.residuals.maxOrderTransversalityResidual,
        diagnostic.residuals.referenceOrderFieldResidual
      ),
      harmonicTruncation: [diagnostic.lattice.truncationOrderX, diagnostic.lattice.truncationOrderY],
      warnings: diagnostic.warnings,
      approximationLabels: diagnostic.limitations
    })
  };
}

function convergenceObservables(
  diagnostic: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic,
  finalOrders: ReadonlyArray<{ m: number; n: number }>
): SolverObservable[] {
  const observables: SolverObservable[] = [
    observable("reflectance", "Total reflected power", "reflectance", diagnostic.totals.reflectedPower),
    observable("transmittance", "Total transmitted power", "transmittance", diagnostic.totals.transmittedPower),
    observable("absorbance", "Raw absorbance", "absorbance", diagnostic.totals.rawAbsorbance),
    observable("energy-balance-residual", "Energy balance residual", "poynting-flux", diagnostic.totals.energyBalanceResidual),
    observable("li-source-projection-residual", "Li source projection residual", "complex-field", diagnostic.residuals.liSourceProjectionResidual),
    observable("li-power-port-amplitude-residual", "Li power-port source-to-stack amplitude residual", "complex-field", diagnostic.residuals.liPowerPortAmplitudeResidual),
    observable("reference-direct-power-port-amplitude-residual", "Inherited reference direct power-port source-to-stack amplitude residual", "complex-field", diagnostic.residuals.referenceDirectPowerPortAmplitudeResidual),
    observable("max-order-transversality-residual", "Max order transversality residual", "geometry-residual", diagnostic.residuals.maxOrderTransversalityResidual),
    observable("reference-order-power-residual", "Reference source-driven order-power residual", "diffraction-order-power", diagnostic.residuals.referenceOrderPowerResidual),
    observable("reference-order-field-residual", "Reference source-driven complex order-field residual", "complex-field", diagnostic.residuals.referenceOrderFieldResidual)
  ];
  if (diagnostic.residuals.referencePlanarJonesPowerResidual !== null) {
    observables.push(observable("reference-planar-jones-power-residual", "Inherited reference planar Jones/TMM power residual", "diffraction-order-power", diagnostic.residuals.referencePlanarJonesPowerResidual));
  }
  if (diagnostic.residuals.referencePlanarJonesFieldResidual !== null) {
    observables.push(observable("reference-planar-jones-field-residual", "Inherited reference planar Jones/TMM complex E/H field residual", "complex-field", diagnostic.residuals.referencePlanarJonesFieldResidual));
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
  spec: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec,
  harmonicCount: number
): VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec {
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
  medium: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec["leftExterior"],
  harmonicCount: number
): VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec["leftExterior"] {
  return {
    ...medium,
    id: `${medium.id}-h${harmonicCount}`,
    label: `${medium.label} H=${harmonicCount}`,
    harmonicCountX: harmonicCount,
    harmonicCountY: harmonicCount
  };
}

function normalizeHarmonicCounts(counts: readonly number[]): number[] {
  if (counts.length === 0) throw new Error("2D vector Li biorthogonal source-driven RCWA convergence requires at least one harmonic count");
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
  diagnostics: readonly VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic[],
  requestedCounts: readonly number[],
  harmonicCounts: readonly number[]
): string[] {
  const warnings: string[] = [];
  if (diagnostics.length < 2) warnings.push("2D vector Li biorthogonal source-driven RCWA convergence needs at least two harmonic counts to estimate a trend.");
  const normalizedRequested = requestedCounts.map((count) => createRectangularHarmonicLattice2D({ countX: count, countY: count }).countX);
  if (normalizedRequested.length !== harmonicCounts.length) warnings.push("Duplicate harmonic counts were collapsed after odd 2D harmonic normalization.");
  const elevatedEnergy = diagnostics.filter((diagnostic) => diagnostic.totals.energyBalanceResidual > Math.max(1e-6, diagnostic.totals.rawAbsorbance > 0 ? 1e-5 : 1e-8));
  if (elevatedEnergy.length > 0) warnings.push(`Energy-balance residual is elevated for Li biorthogonal 2D harmonic counts: ${elevatedEnergy.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  const elevatedReferenceAgreement = diagnostics.filter((diagnostic) => diagnostic.residuals.referenceOrderPowerResidual > 1e-6);
  if (elevatedReferenceAgreement.length > 0) warnings.push(`Li/reference source-driven order-power residual is elevated for 2D harmonic counts: ${elevatedReferenceAgreement.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  const elevatedPowerPortAmplitude = diagnostics.filter((diagnostic) => diagnostic.residuals.liPowerPortAmplitudeResidual > 1e-6);
  if (elevatedPowerPortAmplitude.length > 0) warnings.push(`Li source-to-stack power-port amplitude residual is elevated for 2D harmonic counts: ${elevatedPowerPortAmplitude.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  const elevatedReferenceDirectPowerPortAmplitude = diagnostics.filter((diagnostic) => diagnostic.residuals.referenceDirectPowerPortAmplitudeResidual > 1e-6);
  if (elevatedReferenceDirectPowerPortAmplitude.length > 0) warnings.push(`Inherited reference direct source-to-stack power-port amplitude residual is elevated for 2D harmonic counts: ${elevatedReferenceDirectPowerPortAmplitude.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  const elevatedPlanarJones = diagnostics.filter((diagnostic) => (
    (diagnostic.residuals.referencePlanarJonesPowerResidual ?? 0) > 1e-6
    || (diagnostic.residuals.referencePlanarJonesFieldResidual ?? 0) > 1e-6
  ));
  if (elevatedPlanarJones.length > 0) warnings.push(`Inherited reference planar Jones/TMM residual is elevated for 2D harmonic counts: ${elevatedPlanarJones.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  const elevatedFieldAgreement = diagnostics.filter((diagnostic) => diagnostic.residuals.referenceOrderFieldResidual > 1e-6);
  if (elevatedFieldAgreement.length > 0) warnings.push(`Li/reference source-driven complex order-field residual is elevated for 2D harmonic counts: ${elevatedFieldAgreement.map((diagnostic) => diagnostic.lattice.countX).join(", ")}.`);
  if (diagnostics.some((diagnostic) => diagnostic.residuals.patternedProductionBlocker > 0)) {
    warnings.push("Patterned 2D Li source-driven harmonic convergence is diagnostic-only until external 2D benchmarks validate patterned Li order fields.");
  }
  return warnings;
}
