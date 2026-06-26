import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cabs2, cadd, cconj, cmul, complex, cround, cscale, csub, type Complex } from "../complex";
import type { ComplexMatrix } from "./rcwaMath";
import {
  diagnoseVectorRcwa2dAdmittanceBasis,
  type VectorRcwa2dAdmittanceBasisDiagnostic,
  type VectorRcwa2dAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dAdmittanceBasis";

export type VectorRcwa2dModeTrackingDiagnosticSpec = {
  id: string;
  label: string;
  reference: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  candidate: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  trackingTolerance?: number;
};

export type VectorRcwa2dTrackedModePair = {
  referenceModeIndex: number;
  candidateModeIndex: number;
  overlap: Complex;
  overlapMagnitude: number;
  phase: Complex;
  trackingResidual: number;
};

export type VectorRcwa2dModeTrackingDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dModeTrackingDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-mode-tracking-diagnostic.v0";
  method: "electric-magnetic-boundary-overlap-permutation";
  referenceAdmittanceBasisHash: string;
  candidateAdmittanceBasisHash: string;
  trackingKind: "homogeneous-self-tracking" | "homogeneous-tracking" | "patterned-or-truncated-tracking";
  vectorBlockSize: number;
  trackingTolerance: number;
  trackedModePairs: VectorRcwa2dTrackedModePair[];
  candidatePermutationByReference: number[];
  residuals: {
    permutationResidual: number;
    selfIdentityPermutationResidual: number | null;
    minOverlapMagnitude: number;
    maxOverlapDeficit: number;
    lowOverlapPairCount: number;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-235-stable-mode-sorting" | "RCWA-237-li-factorized-mode-tracking" | "RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dModeTrackingLimitations = [
  "This tracks 2D vector RCWA modes by normalized overlap of electric and magnetic boundary-basis columns.",
  "It validates identical homogeneous bases as an identity modal permutation and exposes overlap deficits before stack/order-field use.",
  "Patterned mode tracking remains diagnostic-only until the overlap is tied to Li-factorized biorthogonal modes and external patterned order-field benchmarks."
] as const;

export function diagnoseVectorRcwa2dModeTracking(spec: VectorRcwa2dModeTrackingDiagnosticSpec): VectorRcwa2dModeTrackingDiagnostic {
  const reference = diagnoseVectorRcwa2dAdmittanceBasis(spec.reference);
  const candidate = diagnoseVectorRcwa2dAdmittanceBasis(spec.candidate);
  validateCompatibleSize(reference, candidate);
  const trackingTolerance = spec.trackingTolerance
    ?? Math.max(reference.admittanceTolerance, candidate.admittanceTolerance);
  const overlapMatrix = normalizedBoundaryOverlapMatrix(reference, candidate);
  const trackedModePairs = greedyTrackedModePairs(overlapMatrix);
  const candidatePermutationByReference = trackedModePairs.map((pair) => pair.candidateModeIndex);
  const minOverlapMagnitude = Math.min(...trackedModePairs.map((pair) => pair.overlapMagnitude));
  const sameBasis = reference.resultHash === candidate.resultHash;
  const trackingKind = reference.assemblyKind === "homogeneous" && candidate.assemblyKind === "homogeneous"
    ? sameBasis ? "homogeneous-self-tracking" as const : "homogeneous-tracking" as const
    : "patterned-or-truncated-tracking" as const;
  const residuals = {
    permutationResidual: permutationResidual(candidatePermutationByReference, reference.vectorBlockSize),
    selfIdentityPermutationResidual: sameBasis ? identityPermutationResidual(candidatePermutationByReference) : null,
    minOverlapMagnitude,
    maxOverlapDeficit: Math.max(0, 1 - minOverlapMagnitude),
    lowOverlapPairCount: trackedModePairs.filter((pair) => pair.overlapMagnitude < 1 - trackingTolerance).length,
    patternedProductionBlocker: trackingKind === "patterned-or-truncated-tracking" ? 1 : 0
  };
  const warnings = [
    ...reference.warnings.map((warning) => `reference: ${warning}`),
    ...candidate.warnings.map((warning) => `candidate: ${warning}`),
    ...residualWarnings(residuals, trackingTolerance),
    ...patternedWarnings(trackingKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dModeTrackingDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-mode-tracking-diagnostic.v0" as const,
    method: "electric-magnetic-boundary-overlap-permutation" as const,
    referenceAdmittanceBasisHash: reference.resultHash,
    candidateAdmittanceBasisHash: candidate.resultHash,
    trackingKind,
    vectorBlockSize: reference.vectorBlockSize,
    trackingTolerance,
    trackedModePairs,
    candidatePermutationByReference,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-235-stable-mode-sorting" as const,
      "RCWA-237-li-factorized-mode-tracking" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dModeTrackingLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      trackedModePairs: draft.trackedModePairs.map(roundTrackedModePair),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function validateCompatibleSize(reference: VectorRcwa2dAdmittanceBasisDiagnostic, candidate: VectorRcwa2dAdmittanceBasisDiagnostic): void {
  if (reference.vectorBlockSize !== candidate.vectorBlockSize) {
    throw new Error(`2D mode tracking requires matching modal sizes, got ${reference.vectorBlockSize} and ${candidate.vectorBlockSize}`);
  }
}

function normalizedBoundaryOverlapMatrix(
  reference: VectorRcwa2dAdmittanceBasisDiagnostic,
  candidate: VectorRcwa2dAdmittanceBasisDiagnostic
): ComplexMatrix {
  const size = reference.vectorBlockSize;
  const matrix: ComplexMatrix = Array.from({ length: size }, () => Array.from({ length: size }, () => complex(0)));
  const referenceColumns = Array.from({ length: size }, (_, index) => boundaryColumn(reference, index));
  const candidateColumns = Array.from({ length: size }, (_, index) => boundaryColumn(candidate, index));
  const referenceNorms = referenceColumns.map(boundaryNorm);
  const candidateNorms = candidateColumns.map(boundaryNorm);
  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const denominator = referenceNorms[row]! * candidateNorms[col]!;
      matrix[row]![col] = denominator > 0
        ? cscale(complexInnerProduct(referenceColumns[row]!, candidateColumns[col]!), 1 / denominator)
        : complex(0);
    }
  }
  return matrix;
}

function boundaryColumn(basis: VectorRcwa2dAdmittanceBasisDiagnostic, modeIndex: number): Complex[] {
  return [
    ...column(basis.matrices.electricBoundaryBasis, modeIndex),
    ...column(basis.matrices.magneticBoundaryBasis, modeIndex)
  ];
}

function column(matrix: ComplexMatrix, col: number): Complex[] {
  return matrix.map((row) => row[col]!);
}

function boundaryNorm(vector: readonly Complex[]): number {
  return Math.sqrt(vector.reduce((sum, value) => sum + cabs2(value), 0));
}

function complexInnerProduct(a: readonly Complex[], b: readonly Complex[]): Complex {
  return a.reduce((sum, value, index) => cadd(sum, cmul(cconj(value), b[index]!)), complex(0));
}

function greedyTrackedModePairs(overlapMatrix: ComplexMatrix): VectorRcwa2dTrackedModePair[] {
  const size = overlapMatrix.length;
  const usedCandidates = new Set<number>();
  const pairs: VectorRcwa2dTrackedModePair[] = [];
  for (let referenceModeIndex = 0; referenceModeIndex < size; referenceModeIndex += 1) {
    const candidate = bestUnusedCandidate(overlapMatrix, referenceModeIndex, usedCandidates);
    usedCandidates.add(candidate);
    const overlap = overlapMatrix[referenceModeIndex]![candidate]!;
    const overlapMagnitude = cabs(overlap);
    pairs.push({
      referenceModeIndex,
      candidateModeIndex: candidate,
      overlap,
      overlapMagnitude,
      phase: overlapMagnitude > 0 ? cscale(overlap, 1 / overlapMagnitude) : complex(1),
      trackingResidual: Math.max(0, 1 - overlapMagnitude)
    });
  }
  return pairs;
}

function bestUnusedCandidate(overlapMatrix: ComplexMatrix, referenceModeIndex: number, usedCandidates: ReadonlySet<number>): number {
  let best = -1;
  let bestOverlap = -1;
  for (let candidate = 0; candidate < overlapMatrix.length; candidate += 1) {
    if (usedCandidates.has(candidate)) continue;
    const overlap = cabs(overlapMatrix[referenceModeIndex]![candidate]!);
    if (overlap > bestOverlap || (Math.abs(overlap - bestOverlap) <= 1e-14 && candidate < best)) {
      best = candidate;
      bestOverlap = overlap;
    }
  }
  if (best < 0) throw new Error("2D mode tracking could not find an unused candidate mode");
  return best;
}

function permutationResidual(permutation: readonly number[], size: number): number {
  if (permutation.length !== size) return 1;
  const seen = new Set<number>();
  for (const item of permutation) {
    if (!Number.isInteger(item) || item < 0 || item >= size) return 1;
    if (seen.has(item)) return 1;
    seen.add(item);
  }
  return seen.size === size ? 0 : 1;
}

function identityPermutationResidual(permutation: readonly number[]): number {
  return permutation.some((item, index) => item !== index) ? 1 : 0;
}

function residualWarnings(residuals: VectorRcwa2dModeTrackingDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.permutationResidual > 0) warnings.push("mode tracking did not produce a complete candidate permutation.");
  if (residuals.selfIdentityPermutationResidual !== null && residuals.selfIdentityPermutationResidual > 0) warnings.push("identical-basis mode tracking did not preserve identity ordering.");
  if (residuals.maxOverlapDeficit > tolerance) warnings.push(`mode tracking max overlap deficit ${residuals.maxOverlapDeficit.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dModeTrackingDiagnostic["trackingKind"]): string[] {
  if (kind !== "patterned-or-truncated-tracking") return [];
  return ["Patterned mode tracking is diagnostic-only until Li-factorized biorthogonal overlap tracking and external order-field benchmarks validate the modal pairing."];
}

function roundTrackedModePair(pair: VectorRcwa2dTrackedModePair): VectorRcwa2dTrackedModePair {
  return {
    ...pair,
    overlap: cround(pair.overlap),
    overlapMagnitude: round(pair.overlapMagnitude),
    phase: cround(pair.phase),
    trackingResidual: round(pair.trackingResidual)
  };
}

function roundResiduals(residuals: VectorRcwa2dModeTrackingDiagnostic["residuals"]): VectorRcwa2dModeTrackingDiagnostic["residuals"] {
  return {
    permutationResidual: residuals.permutationResidual,
    selfIdentityPermutationResidual: residuals.selfIdentityPermutationResidual,
    minOverlapMagnitude: round(residuals.minOverlapMagnitude),
    maxOverlapDeficit: round(residuals.maxOverlapDeficit),
    lowOverlapPairCount: residuals.lowOverlapPairCount,
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
