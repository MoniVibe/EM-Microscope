import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cadd, cconj, cmul, complex, cround, cscale, csub, type Complex } from "../complex";
import {
  diagnoseVectorRcwa2dAdmittanceBasis,
  type VectorRcwa2dAdmittanceBasisDiagnostic,
  type VectorRcwa2dAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dAdmittanceBasis";
import { diagnoseVectorRcwa2dModeBasis, type VectorRcwa2dModeBasisDiagnostic } from "./vectorRcwa2dModeBasis";

export type VectorRcwa2dModeSortingDiagnosticSpec = VectorRcwa2dAdmittanceBasisDiagnosticSpec & {
  sortingTolerance?: number;
};

export type VectorRcwa2dModeSortingFromDiagnosticsInput = {
  id: string;
  label: string;
  admittance: VectorRcwa2dAdmittanceBasisDiagnostic;
  modeBasis: VectorRcwa2dModeBasisDiagnostic;
  sortingTolerance?: number;
};

export type VectorRcwa2dSortedModeClass = "propagating-power" | "evanescent-or-zero-power";

export type VectorRcwa2dSortedMode = {
  originalModeIndex: number;
  sortedIndex: number;
  class: VectorRcwa2dSortedModeClass;
  powerSign: -1 | 0 | 1;
  signedPowerFlux: number;
  absolutePowerFlux: number;
  normalizedKz: Complex;
  propagationMagnitude: number;
  harmonicIndex: number;
  dominantComponent: "x" | "y";
  dominantComponentIndex: number;
  eigenResidual: number;
};

export type VectorRcwa2dModeSortingDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dModeSortingDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-mode-sorting-diagnostic.v0";
  method: "poynting-flux-dominant-harmonic-stable-sort";
  admittanceBasisHash: string;
  modeBasisHash: string;
  assemblyKind: "homogeneous" | "patterned-or-truncated";
  vectorBlockSize: number;
  scalarHarmonicCount: number;
  sortingTolerance: number;
  sortedModes: VectorRcwa2dSortedMode[];
  sortedModeIndices: number[];
  harmonicModeCounts: number[];
  residuals: {
    sortedPermutationResidual: number;
    homogeneousTwoModesPerHarmonicResidual: number | null;
    maxModeEigenResidual: number;
    maxExpectedEigenvalueResidual: number | null;
    maxExpectedEigenvalueMatchingResidual: number | null;
    propagatingPowerModeCount: number;
    zeroRealPowerModeCount: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-235-stable-mode-sorting" | "RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dModeSortingLimitations = [
  "This classifies 2D vector RCWA modes by real Poynting flux, evanescence, dominant harmonic, and dominant transverse component.",
  "It gives homogeneous stacks deterministic modal ordering evidence and verifies two vector modes per harmonic in the homogeneous limit.",
  "Patterned sorting remains diagnostic-only until Li-factorized mode tracking, order-field extraction, and external 2D benchmarks validate the ordering."
] as const;

export function diagnoseVectorRcwa2dModeSorting(spec: VectorRcwa2dModeSortingDiagnosticSpec): VectorRcwa2dModeSortingDiagnostic {
  const admittance = diagnoseVectorRcwa2dAdmittanceBasis(spec);
  const modeBasis = diagnoseVectorRcwa2dModeBasis(spec);
  const sortingTolerance = spec.sortingTolerance ?? spec.admittanceTolerance ?? spec.eigensolverTolerance ?? spec.tolerance ?? 1e-9;
  return diagnoseVectorRcwa2dModeSortingFromDiagnostics({
    id: spec.id,
    label: spec.label,
    admittance,
    modeBasis,
    sortingTolerance
  });
}

export function diagnoseVectorRcwa2dModeSortingFromDiagnostics(
  input: VectorRcwa2dModeSortingFromDiagnosticsInput
): VectorRcwa2dModeSortingDiagnostic {
  const { admittance, modeBasis } = input;
  const sortingTolerance = input.sortingTolerance ?? admittance.admittanceTolerance;
  validateCompatibleSizes(admittance, modeBasis);
  const scalarHarmonicCount = admittance.vectorBlockSize / 2;
  const fluxes = modalPowerFluxes(admittance);
  const unsortedModes = modeBasis.modes.map((mode) => {
    const signedPowerFlux = fluxes[mode.modeIndex]!.re;
    const absolutePowerFlux = Math.abs(signedPowerFlux);
    const dominant = dominantHarmonic(mode.dominantComponentIndex, scalarHarmonicCount);
    return {
      originalModeIndex: mode.modeIndex,
      sortedIndex: -1,
      class: absolutePowerFlux > sortingTolerance && mode.propagating ? "propagating-power" as const : "evanescent-or-zero-power" as const,
      powerSign: powerSign(signedPowerFlux, sortingTolerance),
      signedPowerFlux,
      absolutePowerFlux,
      normalizedKz: mode.normalizedKz,
      propagationMagnitude: mode.propagationMagnitude,
      harmonicIndex: dominant.harmonicIndex,
      dominantComponent: dominant.component,
      dominantComponentIndex: mode.dominantComponentIndex,
      eigenResidual: mode.eigenResidual
    };
  });
  const sortedModes = stableSortedModes(unsortedModes).map((mode, sortedIndex) => ({
    ...mode,
    sortedIndex
  }));
  const harmonicModeCounts = countByHarmonic(sortedModes, scalarHarmonicCount);
  const homogeneousTwoModesPerHarmonicResidual = admittance.assemblyKind === "homogeneous"
    ? Math.max(...harmonicModeCounts.map((count) => Math.abs(count - 2)))
    : null;
  const residuals = {
    sortedPermutationResidual: permutationResidual(sortedModes, admittance.vectorBlockSize),
    homogeneousTwoModesPerHarmonicResidual,
    maxModeEigenResidual: modeBasis.residuals.maxModeEigenResidual,
    maxExpectedEigenvalueResidual: modeBasis.residuals.maxExpectedEigenvalueResidual,
    maxExpectedEigenvalueMatchingResidual: modeBasis.residuals.maxExpectedEigenvalueMatchingResidual,
    propagatingPowerModeCount: sortedModes.filter((mode) => mode.class === "propagating-power").length,
    zeroRealPowerModeCount: sortedModes.filter((mode) => mode.absolutePowerFlux <= sortingTolerance).length
  };
  const warnings = [
    ...admittance.warnings,
    ...modeBasis.warnings,
    ...residualWarnings(residuals, sortingTolerance),
    ...patternedWarnings(admittance.assemblyKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dModeSortingDiagnostic.v1" as const,
    id: input.id,
    label: input.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-mode-sorting-diagnostic.v0" as const,
    method: "poynting-flux-dominant-harmonic-stable-sort" as const,
    admittanceBasisHash: admittance.resultHash,
    modeBasisHash: modeBasis.resultHash,
    assemblyKind: admittance.assemblyKind,
    vectorBlockSize: admittance.vectorBlockSize,
    scalarHarmonicCount,
    sortingTolerance,
    sortedModes,
    sortedModeIndices: sortedModes.map((mode) => mode.originalModeIndex),
    harmonicModeCounts,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-235-stable-mode-sorting" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dModeSortingLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      sortedModes: draft.sortedModes.map(roundMode),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function validateCompatibleSizes(admittance: VectorRcwa2dAdmittanceBasisDiagnostic, modeBasis: VectorRcwa2dModeBasisDiagnostic): void {
  if (admittance.vectorBlockSize !== modeBasis.vectorBlockSize) {
    throw new Error(`2D mode sorting requires matching modal sizes, got ${admittance.vectorBlockSize} and ${modeBasis.vectorBlockSize}`);
  }
}

function modalPowerFluxes(basis: VectorRcwa2dAdmittanceBasisDiagnostic): Complex[] {
  const scalarSize = basis.vectorBlockSize / 2;
  return Array.from({ length: basis.vectorBlockSize }, (_, modeIndex) => {
    let flux = complex(0);
    for (let harmonic = 0; harmonic < scalarSize; harmonic += 1) {
      const ex = basis.matrices.electricBoundaryBasis[harmonic]![modeIndex]!;
      const ey = basis.matrices.electricBoundaryBasis[harmonic + scalarSize]![modeIndex]!;
      const hx = basis.matrices.magneticBoundaryBasis[harmonic]![modeIndex]!;
      const hy = basis.matrices.magneticBoundaryBasis[harmonic + scalarSize]![modeIndex]!;
      flux = cadd(flux, csub(cmul(cconj(ex), hy), cmul(cconj(ey), hx)));
    }
    return cscale(flux, 0.5);
  });
}

function dominantHarmonic(componentIndex: number, scalarHarmonicCount: number): { harmonicIndex: number; component: "x" | "y" } {
  if (componentIndex < scalarHarmonicCount) return { harmonicIndex: componentIndex, component: "x" };
  return { harmonicIndex: componentIndex - scalarHarmonicCount, component: "y" };
}

function powerSign(value: number, tolerance: number): -1 | 0 | 1 {
  if (value > tolerance) return 1;
  if (value < -tolerance) return -1;
  return 0;
}

function stableSortedModes(modes: readonly Omit<VectorRcwa2dSortedMode, "sortedIndex">[]): Array<Omit<VectorRcwa2dSortedMode, "sortedIndex">> {
  return [...modes].sort((a, b) =>
    classRank(a.class) - classRank(b.class)
    || b.powerSign - a.powerSign
    || a.harmonicIndex - b.harmonicIndex
    || componentRank(a.dominantComponent) - componentRank(b.dominantComponent)
    || b.absolutePowerFlux - a.absolutePowerFlux
    || a.propagationMagnitude - b.propagationMagnitude
    || a.originalModeIndex - b.originalModeIndex
  );
}

function classRank(value: VectorRcwa2dSortedModeClass): number {
  return value === "propagating-power" ? 0 : 1;
}

function componentRank(value: "x" | "y"): number {
  return value === "x" ? 0 : 1;
}

function countByHarmonic(modes: readonly VectorRcwa2dSortedMode[], scalarHarmonicCount: number): number[] {
  const counts = Array.from({ length: scalarHarmonicCount }, () => 0);
  for (const mode of modes) counts[mode.harmonicIndex]! += 1;
  return counts;
}

function permutationResidual(modes: readonly VectorRcwa2dSortedMode[], size: number): number {
  const seen = new Set<number>();
  for (const mode of modes) {
    if (!Number.isInteger(mode.originalModeIndex) || mode.originalModeIndex < 0 || mode.originalModeIndex >= size) return 1;
    if (seen.has(mode.originalModeIndex)) return 1;
    seen.add(mode.originalModeIndex);
  }
  return seen.size === size ? 0 : 1;
}

function residualWarnings(residuals: VectorRcwa2dModeSortingDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.sortedPermutationResidual > 0) warnings.push("mode sorting did not produce a complete permutation.");
  if (residuals.homogeneousTwoModesPerHarmonicResidual !== null && residuals.homogeneousTwoModesPerHarmonicResidual > 0) {
    warnings.push("homogeneous mode sorting did not find exactly two vector modes per harmonic.");
  }
  if (residuals.maxModeEigenResidual > tolerance) warnings.push(`mode sorting inherited eigen residual ${residuals.maxModeEigenResidual.toExponential(3)} above tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.maxExpectedEigenvalueResidual !== null && residuals.maxExpectedEigenvalueResidual > tolerance) {
    warnings.push(`mode sorting homogeneous eigenspectrum residual ${residuals.maxExpectedEigenvalueResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.maxExpectedEigenvalueMatchingResidual !== null && residuals.maxExpectedEigenvalueMatchingResidual > tolerance) {
    warnings.push(`mode sorting homogeneous eigenspectrum one-to-one matching residual ${residuals.maxExpectedEigenvalueMatchingResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dModeSortingDiagnostic["assemblyKind"]): string[] {
  if (kind === "homogeneous") return [];
  return ["Patterned mode sorting is diagnostic-only until Li-factorized mode tracking and external order-field benchmarks validate the ordering."];
}

function roundMode(mode: VectorRcwa2dSortedMode): VectorRcwa2dSortedMode {
  return {
    ...mode,
    signedPowerFlux: round(mode.signedPowerFlux),
    absolutePowerFlux: round(mode.absolutePowerFlux),
    normalizedKz: cround(mode.normalizedKz),
    propagationMagnitude: round(mode.propagationMagnitude),
    eigenResidual: round(mode.eigenResidual)
  };
}

function roundResiduals(residuals: VectorRcwa2dModeSortingDiagnostic["residuals"]): VectorRcwa2dModeSortingDiagnostic["residuals"] {
  return {
    sortedPermutationResidual: residuals.sortedPermutationResidual,
    homogeneousTwoModesPerHarmonicResidual: residuals.homogeneousTwoModesPerHarmonicResidual,
    maxModeEigenResidual: round(residuals.maxModeEigenResidual),
    maxExpectedEigenvalueResidual: residuals.maxExpectedEigenvalueResidual === null ? null : round(residuals.maxExpectedEigenvalueResidual),
    maxExpectedEigenvalueMatchingResidual: residuals.maxExpectedEigenvalueMatchingResidual === null ? null : round(residuals.maxExpectedEigenvalueMatchingResidual),
    propagatingPowerModeCount: residuals.propagatingPowerModeCount,
    zeroRealPowerModeCount: residuals.zeroRealPowerModeCount
  };
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
