import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cadd, complex, cround, cscale, type Complex } from "../complex";
import type { ComplexMatrix } from "./rcwaMath";
import {
  maxComplexMatrixAbs,
  multiplyComplexMatrices,
  subtractComplexMatrices
} from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dLiAdmittanceBasis,
  type VectorRcwa2dLiAdmittanceBasisDiagnostic,
  type VectorRcwa2dLiAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dLiAdmittanceBasis";

export type VectorRcwa2dLiBiorthogonalModeTrackingDiagnosticSpec = {
  id: string;
  label: string;
  reference: VectorRcwa2dLiAdmittanceBasisDiagnosticSpec;
  candidate: VectorRcwa2dLiAdmittanceBasisDiagnosticSpec;
  biorthogonalTrackingTolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalTrackedModePair = {
  referenceModeIndex: number;
  candidateModeIndex: number;
  electricDualOverlap: Complex;
  magneticDualOverlap: Complex;
  combinedDualOverlap: Complex;
  combinedOverlapMagnitude: number;
  phase: Complex;
  trackingResidual: number;
};

export type VectorRcwa2dLiBiorthogonalModeTrackingDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalModeTrackingDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-li-biorthogonal-mode-tracking-diagnostic.v0";
  method: "li-dual-electric-magnetic-boundary-basis-overlap-permutation";
  referenceLiAdmittanceBasisHash: string;
  candidateLiAdmittanceBasisHash: string;
  trackingKind: "homogeneous-self-tracking" | "homogeneous-tracking" | "patterned-or-truncated-tracking";
  vectorBlockSize: number;
  biorthogonalTrackingTolerance: number;
  matrices: {
    electricDualOverlap: ComplexMatrix;
    magneticDualOverlap: ComplexMatrix;
    combinedDualOverlap: ComplexMatrix;
  };
  trackedModePairs: VectorRcwa2dLiBiorthogonalTrackedModePair[];
  candidatePermutationByReference: number[];
  residuals: {
    permutationResidual: number;
    selfIdentityPermutationResidual: number | null;
    electricSelfOverlapIdentityResidual: number | null;
    magneticSelfOverlapIdentityResidual: number | null;
    combinedSelfOverlapIdentityResidual: number | null;
    minCombinedOverlapMagnitude: number;
    maxCombinedOverlapDeficit: number;
    lowOverlapPairCount: number;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-237-li-factorized-mode-tracking" | "RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dLiBiorthogonalModeTrackingLimitations = [
  "This tracks Li-factorized 2D vector RCWA modes through electric and magnetic dual-basis overlaps: W_ref^-1 W_candidate and V_ref^-1 V_candidate.",
  "It validates identical homogeneous Li bases as identity dual overlaps and an identity modal permutation.",
  "Patterned Li biorthogonal tracking remains diagnostic-only until source-to-order field validation and external 2D benchmarks validate the modal pairing."
] as const;

export function diagnoseVectorRcwa2dLiBiorthogonalModeTracking(
  spec: VectorRcwa2dLiBiorthogonalModeTrackingDiagnosticSpec
): VectorRcwa2dLiBiorthogonalModeTrackingDiagnostic {
  const reference = diagnoseVectorRcwa2dLiAdmittanceBasis(spec.reference);
  const candidate = diagnoseVectorRcwa2dLiAdmittanceBasis(spec.candidate);
  validateCompatibleSize(reference, candidate);
  const biorthogonalTrackingTolerance = spec.biorthogonalTrackingTolerance
    ?? Math.max(reference.admittanceTolerance, candidate.admittanceTolerance);
  const electricDualOverlap = multiplyComplexMatrices(
    reference.matrices.inverseElectricBoundaryBasis,
    candidate.matrices.electricBoundaryBasis
  );
  const magneticDualOverlap = multiplyComplexMatrices(
    reference.matrices.inverseMagneticBoundaryBasis,
    candidate.matrices.magneticBoundaryBasis
  );
  const combinedDualOverlap = combineOverlapMatrices(electricDualOverlap, magneticDualOverlap);
  const trackedModePairs = greedyTrackedModePairs(electricDualOverlap, magneticDualOverlap, combinedDualOverlap);
  const candidatePermutationByReference = trackedModePairs.map((pair) => pair.candidateModeIndex);
  const minCombinedOverlapMagnitude = Math.min(...trackedModePairs.map((pair) => pair.combinedOverlapMagnitude));
  const sameBasis = reference.resultHash === candidate.resultHash;
  const trackingKind = reference.assemblyKind === "homogeneous" && candidate.assemblyKind === "homogeneous"
    ? sameBasis ? "homogeneous-self-tracking" as const : "homogeneous-tracking" as const
    : "patterned-or-truncated-tracking" as const;
  const identity = identityComplexMatrix(reference.vectorBlockSize);
  const residuals = {
    permutationResidual: permutationResidual(candidatePermutationByReference, reference.vectorBlockSize),
    selfIdentityPermutationResidual: sameBasis ? identityPermutationResidual(candidatePermutationByReference) : null,
    electricSelfOverlapIdentityResidual: sameBasis ? maxComplexMatrixAbs(subtractComplexMatrices(electricDualOverlap, identity)) : null,
    magneticSelfOverlapIdentityResidual: sameBasis ? maxComplexMatrixAbs(subtractComplexMatrices(magneticDualOverlap, identity)) : null,
    combinedSelfOverlapIdentityResidual: sameBasis ? maxComplexMatrixAbs(subtractComplexMatrices(combinedDualOverlap, identity)) : null,
    minCombinedOverlapMagnitude,
    maxCombinedOverlapDeficit: Math.max(0, 1 - minCombinedOverlapMagnitude),
    lowOverlapPairCount: trackedModePairs.filter((pair) => pair.combinedOverlapMagnitude < 1 - biorthogonalTrackingTolerance).length,
    patternedProductionBlocker: trackingKind === "patterned-or-truncated-tracking" ? 1 : 0
  };
  const warnings = [
    ...reference.warnings.map((warning) => `reference: ${warning}`),
    ...candidate.warnings.map((warning) => `candidate: ${warning}`),
    ...residualWarnings(residuals, biorthogonalTrackingTolerance),
    ...patternedWarnings(trackingKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalModeTrackingDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-li-biorthogonal-mode-tracking-diagnostic.v0" as const,
    method: "li-dual-electric-magnetic-boundary-basis-overlap-permutation" as const,
    referenceLiAdmittanceBasisHash: reference.resultHash,
    candidateLiAdmittanceBasisHash: candidate.resultHash,
    trackingKind,
    vectorBlockSize: reference.vectorBlockSize,
    biorthogonalTrackingTolerance,
    matrices: {
      electricDualOverlap,
      magneticDualOverlap,
      combinedDualOverlap
    },
    trackedModePairs,
    candidatePermutationByReference,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-237-li-factorized-mode-tracking" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dLiBiorthogonalModeTrackingLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      matrices: {
        electricDualOverlap: roundComplexMatrix(draft.matrices.electricDualOverlap),
        magneticDualOverlap: roundComplexMatrix(draft.matrices.magneticDualOverlap),
        combinedDualOverlap: roundComplexMatrix(draft.matrices.combinedDualOverlap)
      },
      trackedModePairs: draft.trackedModePairs.map(roundTrackedModePair),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function validateCompatibleSize(reference: VectorRcwa2dLiAdmittanceBasisDiagnostic, candidate: VectorRcwa2dLiAdmittanceBasisDiagnostic): void {
  if (reference.vectorBlockSize !== candidate.vectorBlockSize) {
    throw new Error(`2D Li biorthogonal mode tracking requires matching modal sizes, got ${reference.vectorBlockSize} and ${candidate.vectorBlockSize}`);
  }
}

function combineOverlapMatrices(electric: ComplexMatrix, magnetic: ComplexMatrix): ComplexMatrix {
  return electric.map((row, rowIndex) => row.map((value, colIndex) => cscale(cadd(value, magnetic[rowIndex]![colIndex]!), 0.5)));
}

function greedyTrackedModePairs(
  electricDualOverlap: ComplexMatrix,
  magneticDualOverlap: ComplexMatrix,
  combinedDualOverlap: ComplexMatrix
): VectorRcwa2dLiBiorthogonalTrackedModePair[] {
  const size = combinedDualOverlap.length;
  const usedCandidates = new Set<number>();
  const pairs: VectorRcwa2dLiBiorthogonalTrackedModePair[] = [];
  for (let referenceModeIndex = 0; referenceModeIndex < size; referenceModeIndex += 1) {
    const candidate = bestUnusedCandidate(combinedDualOverlap, referenceModeIndex, usedCandidates);
    usedCandidates.add(candidate);
    const electricDual = electricDualOverlap[referenceModeIndex]![candidate]!;
    const magneticDual = magneticDualOverlap[referenceModeIndex]![candidate]!;
    const combinedDual = combinedDualOverlap[referenceModeIndex]![candidate]!;
    const combinedOverlapMagnitude = cabs(combinedDual);
    pairs.push({
      referenceModeIndex,
      candidateModeIndex: candidate,
      electricDualOverlap: electricDual,
      magneticDualOverlap: magneticDual,
      combinedDualOverlap: combinedDual,
      combinedOverlapMagnitude,
      phase: combinedOverlapMagnitude > 0 ? cscale(combinedDual, 1 / combinedOverlapMagnitude) : complex(1),
      trackingResidual: Math.max(0, 1 - combinedOverlapMagnitude)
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
  if (best < 0) throw new Error("2D Li biorthogonal mode tracking could not find an unused candidate mode");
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

function identityComplexMatrix(size: number): ComplexMatrix {
  const output = Array.from({ length: size }, () => Array.from({ length: size }, () => complex(0)));
  for (let index = 0; index < size; index += 1) output[index]![index] = complex(1);
  return output;
}

function residualWarnings(residuals: VectorRcwa2dLiBiorthogonalModeTrackingDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.permutationResidual > 0) warnings.push("Li biorthogonal mode tracking did not produce a complete candidate permutation.");
  if (residuals.selfIdentityPermutationResidual !== null && residuals.selfIdentityPermutationResidual > 0) warnings.push("identical-basis Li biorthogonal mode tracking did not preserve identity ordering.");
  if (residuals.electricSelfOverlapIdentityResidual !== null && residuals.electricSelfOverlapIdentityResidual > tolerance) warnings.push(`Li electric dual self-overlap residual ${residuals.electricSelfOverlapIdentityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.magneticSelfOverlapIdentityResidual !== null && residuals.magneticSelfOverlapIdentityResidual > tolerance) warnings.push(`Li magnetic dual self-overlap residual ${residuals.magneticSelfOverlapIdentityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.combinedSelfOverlapIdentityResidual !== null && residuals.combinedSelfOverlapIdentityResidual > tolerance) warnings.push(`Li combined dual self-overlap residual ${residuals.combinedSelfOverlapIdentityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.maxCombinedOverlapDeficit > tolerance) warnings.push(`Li biorthogonal mode tracking max overlap deficit ${residuals.maxCombinedOverlapDeficit.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dLiBiorthogonalModeTrackingDiagnostic["trackingKind"]): string[] {
  if (kind !== "patterned-or-truncated-tracking") return [];
  return ["Patterned Li biorthogonal mode tracking is diagnostic-only until source-projected patterned order fields and external order benchmarks validate the modal pairing."];
}

function roundTrackedModePair(pair: VectorRcwa2dLiBiorthogonalTrackedModePair): VectorRcwa2dLiBiorthogonalTrackedModePair {
  return {
    ...pair,
    electricDualOverlap: cround(pair.electricDualOverlap),
    magneticDualOverlap: cround(pair.magneticDualOverlap),
    combinedDualOverlap: cround(pair.combinedDualOverlap),
    combinedOverlapMagnitude: round(pair.combinedOverlapMagnitude),
    phase: cround(pair.phase),
    trackingResidual: round(pair.trackingResidual)
  };
}

function roundResiduals(
  residuals: VectorRcwa2dLiBiorthogonalModeTrackingDiagnostic["residuals"]
): VectorRcwa2dLiBiorthogonalModeTrackingDiagnostic["residuals"] {
  return {
    permutationResidual: residuals.permutationResidual,
    selfIdentityPermutationResidual: residuals.selfIdentityPermutationResidual,
    electricSelfOverlapIdentityResidual: residuals.electricSelfOverlapIdentityResidual === null ? null : round(residuals.electricSelfOverlapIdentityResidual),
    magneticSelfOverlapIdentityResidual: residuals.magneticSelfOverlapIdentityResidual === null ? null : round(residuals.magneticSelfOverlapIdentityResidual),
    combinedSelfOverlapIdentityResidual: residuals.combinedSelfOverlapIdentityResidual === null ? null : round(residuals.combinedSelfOverlapIdentityResidual),
    minCombinedOverlapMagnitude: round(residuals.minCombinedOverlapMagnitude),
    maxCombinedOverlapDeficit: round(residuals.maxCombinedOverlapDeficit),
    lowOverlapPairCount: residuals.lowOverlapPairCount,
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
