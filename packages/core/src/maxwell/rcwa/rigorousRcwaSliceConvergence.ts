import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createConvergenceReport,
  type ConvergenceReport,
  type ConvergenceSweepRow,
  type SolverObservable
} from "../../validation/solverContracts";
import { runRigorousRcwa1d, type RigorousRcwa1dResult, type RigorousRcwa1dSpec } from "./rigorousRcwa1d";
import { runRigorousRcwa1dStack, type RigorousRcwa1dStackComputedResult } from "./rigorousRcwa1dStack";

export type RigorousRcwa1dSliceProfile =
  | { kind: "vertical" }
  | { kind: "linear-sidewall"; topDutyCycle: number; bottomDutyCycle: number };

export type RigorousRcwa1dSliceConvergenceInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dSpec;
  profile?: RigorousRcwa1dSliceProfile;
  sliceCounts?: number[];
  tolerance?: number;
};

export type RigorousRcwa1dSliceConvergenceRun = {
  sliceCount: number;
  equivalentSingleLayerResultHash?: string;
  stackResultHash?: string;
  totalReflectance?: number;
  totalTransmittance?: number;
  totalAbsorbance?: number;
  energyBalanceError?: number;
  boundaryResidual?: number;
  patternedInterfaceCascadeResidual?: number;
  sliceEquivalenceResidual?: number;
};

export type RigorousRcwa1dSliceConvergenceResult = {
  schema: "emmicro.maxwell.rcwa.zSliceConvergence.v1";
  id: string;
  label: string;
  status: "pass" | "warning" | "fail" | "blocked";
  profile: RigorousRcwa1dSliceProfile;
  sliceCounts: number[];
  tolerance: number;
  runs: RigorousRcwa1dSliceConvergenceRun[];
  report?: ConvergenceReport;
  blockers: string[];
  limitations: string[];
  resultHash: string;
};

export const rigorousRcwa1dSliceConvergenceLimitations = [
  "Vertical-profile z-slice convergence is treated as an exact equivalence check for the current 1D single-layer RCWA eigensolver.",
  "Linear/tapered sidewall convergence is approximated with midpoint lamellar z-slices through the 1D direct modal-boundary stack solver.",
  "Tapered sidewall z-slices carry modal-interface cascade agreement residuals; external sidewall benchmark agreement still remains pending.",
  "This artifact does not validate 2D vector RCWA, conical incidence, anisotropy, or external published grating benchmarks."
] as const;

export function runRigorousRcwa1dZSliceConvergence(input: RigorousRcwa1dSliceConvergenceInput): RigorousRcwa1dSliceConvergenceResult {
  const profile = input.profile ?? { kind: "vertical" as const };
  const sliceCounts = normalizeSliceCounts(input.sliceCounts ?? [1, 2, 4, 8]);
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-6;
  if (profile.kind === "linear-sidewall") {
    return runLinearSidewallSliceConvergence(input, profile, sliceCounts, tolerance);
  }

  const reference = runRigorousRcwa1d({
    ...input.spec,
    id: `${input.spec.id}-slice-reference`,
    label: `${input.spec.label} vertical slice reference`
  });
  const rows = sliceCounts.map((sliceCount) => convergenceRow(reference, sliceCount));
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows,
    tolerance
  });
  const runs = sliceCounts.map((sliceCount): RigorousRcwa1dSliceConvergenceRun => ({
    sliceCount,
    equivalentSingleLayerResultHash: reference.resultHash,
    totalReflectance: reference.totalReflectance,
    totalTransmittance: reference.totalTransmittance,
    totalAbsorbance: reference.totalAbsorbance,
    energyBalanceError: reference.energyBalanceError,
    sliceEquivalenceResidual: 0
  }));
  const draft = {
    schema: "emmicro.maxwell.rcwa.zSliceConvergence.v1" as const,
    id: input.id,
    label: input.label,
    status: report.status,
    profile,
    sliceCounts,
    tolerance,
    runs,
    report,
    blockers: [] as string[],
    limitations: [...rigorousRcwa1dSliceConvergenceLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

function runLinearSidewallSliceConvergence(
  input: RigorousRcwa1dSliceConvergenceInput,
  profile: Extract<RigorousRcwa1dSliceProfile, { kind: "linear-sidewall" }>,
  sliceCounts: number[],
  tolerance: number
): RigorousRcwa1dSliceConvergenceResult {
  validateDutyCycle(profile.topDutyCycle, "topDutyCycle");
  validateDutyCycle(profile.bottomDutyCycle, "bottomDutyCycle");
  const stackResults = sliceCounts.map((sliceCount) => runSlicedStack(input.spec, profile, sliceCount));
  const blockers = stackResults
    .filter((result) => result.status === "blocked")
    .flatMap((result) => result.blockers);
  if (blockers.length > 0) {
    const draft = {
      schema: "emmicro.maxwell.rcwa.zSliceConvergence.v1" as const,
      id: input.id,
      label: input.label,
      status: "blocked" as const,
      profile,
      sliceCounts,
      tolerance,
      runs: sliceCounts.map((sliceCount) => ({ sliceCount })),
      blockers,
      limitations: [...rigorousRcwa1dSliceConvergenceLimitations]
    };
    return { ...draft, resultHash: fnv1a64(stableStringify(draft)) };
  }

  const computed = stackResults as RigorousRcwa1dStackComputedResult[];
  const rows = computed.map((result, index) => slicedStackConvergenceRow(result, sliceCounts[index]!));
  const report = createConvergenceReport({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    rows,
    tolerance,
    warnings: [
      "Linear sidewall z-slicing uses midpoint lamellar approximations; validate against external references before production use."
    ]
  });
  const runs = computed.map((result, index): RigorousRcwa1dSliceConvergenceRun => ({
    sliceCount: sliceCounts[index]!,
    stackResultHash: result.resultHash,
    totalReflectance: result.totalReflectance,
    totalTransmittance: result.totalTransmittance,
    totalAbsorbance: result.totalAbsorbance,
    energyBalanceError: result.energyBalanceError,
    boundaryResidual: boundaryResidualForStack(result),
    patternedInterfaceCascadeResidual: result.patternedInterfaceCascade?.directScatteringResidual
  }));
  const draft = {
    schema: "emmicro.maxwell.rcwa.zSliceConvergence.v1" as const,
    id: input.id,
    label: input.label,
    status: report.status,
    profile,
    sliceCounts,
    tolerance,
    runs,
    report,
    blockers: [] as string[],
    limitations: [...rigorousRcwa1dSliceConvergenceLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

function runSlicedStack(
  spec: RigorousRcwa1dSpec,
  profile: Extract<RigorousRcwa1dSliceProfile, { kind: "linear-sidewall" }>,
  sliceCount: number
) {
  return runRigorousRcwa1dStack({
    id: `${spec.id}-linear-sidewall-${sliceCount}-slice-stack`,
    label: `${spec.label} ${sliceCount}-slice linear sidewall stack`,
    wavelengthM: spec.wavelengthM,
    periodM: spec.periodM,
    angleRad: spec.angleRad,
    polarization: spec.polarization,
    harmonicCount: spec.harmonicCount,
    superstrate: spec.superstrate,
    substrate: spec.substrate,
    layers: Array.from({ length: sliceCount }, (_, index) => {
      const t = (index + 0.5) / sliceCount;
      const dutyCycle = profile.topDutyCycle + (profile.bottomDutyCycle - profile.topDutyCycle) * t;
      return {
        kind: "patterned-layer" as const,
        id: `slice-${index + 1}`,
        label: `Slice ${index + 1}`,
        dutyCycle,
        thicknessM: spec.thicknessM / sliceCount,
        gratingMaterial: spec.gratingMaterial,
        backgroundMaterial: spec.backgroundMaterial
      };
    }),
    tolerance: spec.tolerance
  });
}

function convergenceRow(reference: RigorousRcwa1dResult, sliceCount: number): ConvergenceSweepRow {
  const truncationOrder = Math.floor(reference.harmonicCount / 2);
  return {
    parameter: "zSliceCount",
    value: sliceCount,
    observables: [
      observable("reflectance", "Total reflectance", "reflectance", reference.totalReflectance),
      observable("transmittance", "Total transmittance", "transmittance", reference.totalTransmittance),
      observable("absorbance", "Total absorbance", "absorbance", reference.totalAbsorbance),
      observable("energy-balance-error", "Energy balance error", "poynting-flux", reference.energyBalanceError),
      observable("vertical-slice-equivalence-residual", "Vertical slice equivalence residual", "geometry-residual", 0)
    ],
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: reference.solverVersion,
      energyResidual: reference.energyBalanceError,
      boundaryResidual: reference.boundaryResidual.maxRelativeResidual,
      harmonicTruncation: [-truncationOrder, truncationOrder],
      warnings: reference.warnings.map((warning) => `${warning.code}: ${warning.message}`),
      approximationLabels: [
        ...reference.limitations,
        "Vertical sidewall z-slicing is an exact no-op equivalence for this single-layer lamellar geometry."
      ]
    })
  };
}

function slicedStackConvergenceRow(result: RigorousRcwa1dStackComputedResult, sliceCount: number): ConvergenceSweepRow {
  const truncationOrder = Math.floor(result.harmonicCount / 2);
  const boundaryResidual = boundaryResidualForStack(result);
  const observables = [
    observable("reflectance", "Total reflectance", "reflectance", result.totalReflectance),
    observable("transmittance", "Total transmittance", "transmittance", result.totalTransmittance),
    observable("absorbance", "Total absorbance", "absorbance", result.totalAbsorbance),
    observable("energy-balance-error", "Energy balance error", "poynting-flux", result.energyBalanceError),
    observable("boundary-residual", "Tangential boundary residual", "geometry-residual", boundaryResidual)
  ];
  if (result.patternedInterfaceCascade) {
    observables.push(observable(
      "patterned-interface-cascade-residual",
      "Patterned interface cascade agreement residual",
      "geometry-residual",
      result.patternedInterfaceCascade.directScatteringResidual
    ));
  }
  return {
    parameter: "zSliceCount",
    value: sliceCount,
    observables,
    diagnostics: createSolverDiagnostics({
      solverKind: "rigorous-rcwa",
      solverVersion: result.solverVersion,
      energyResidual: result.energyBalanceError,
      boundaryResidual,
      harmonicTruncation: [-truncationOrder, truncationOrder],
      warnings: result.warnings.map((warning) => `${warning.code}: ${warning.message}`),
      approximationLabels: [
        ...result.limitations,
        "Linear sidewall represented as midpoint lamellar z-slices with modal-interface cascade agreement residuals."
      ]
    })
  };
}

function boundaryResidualForStack(result: RigorousRcwa1dStackComputedResult): number {
  if (result.stackBoundaryResidual) return result.stackBoundaryResidual.maxRelativeResidual;
  return result.patternedLayerResults.reduce((max, layer) => Math.max(max, layer.boundaryResidual?.maxRelativeResidual ?? 0), 0);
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

function normalizeSliceCounts(counts: readonly number[]): number[] {
  if (counts.length === 0) throw new Error("RCWA z-slice convergence requires at least one slice count");
  return [...new Set(counts.map((count) => {
    if (!Number.isFinite(count) || count < 1) throw new Error("RCWA z-slice counts must be positive");
    return Math.max(1, Math.round(count));
  }))].sort((a, b) => a - b);
}

function validateDutyCycle(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0 || value > 1) throw new Error(`linear sidewall ${label} must be between 0 and 1`);
}
