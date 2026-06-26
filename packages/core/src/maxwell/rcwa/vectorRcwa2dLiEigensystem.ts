import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cadd, cmul, complex, cround, cscale, csqrt, csub, type Complex } from "../complex";
import { complexQrEigenDecomposition, type ComplexMatrix } from "./rcwaMath";
import {
  diagnoseVectorRcwa2dLiOperator,
  type VectorRcwa2dLiOperatorDiagnostic,
  type VectorRcwa2dLiOperatorDiagnosticSpec
} from "./vectorRcwa2dLiOperator";
import { maxOneToOneSpectrumResidual } from "./vectorRcwa2dSpectrumMatching";

export type VectorRcwa2dLiEigensystemDiagnosticSpec = VectorRcwa2dLiOperatorDiagnosticSpec & {
  eigensolverTolerance?: number;
  maxIterations?: number;
  companionSpectrumDiagnostic?: boolean;
};

export type VectorRcwa2dLiOperatorEigenmode = {
  modeIndex: number;
  eigenvalue: Complex;
  normalizedKz: Complex;
  eigenResidual: number;
  nearestExpectedEigenvalueResidual: number | null;
  propagating: boolean;
};

export type VectorRcwa2dLiEigensystemDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dLiEigensystemDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-li-eigensystem-diagnostic.v0";
  method: "complex-shifted-qr-on-li-pq-operator";
  liOperatorHash: string;
  assemblyKind: VectorRcwa2dLiOperatorDiagnostic["assemblyKind"];
  vectorBlockSize: number;
  eigensolver: {
    method: "complex-shifted-qr";
    tolerance: number;
    maxIterations: number;
    iterations: number;
    offDiagonalNorm: number;
  };
  companionEigensolver: {
    method: "complex-shifted-qr";
    tolerance: number;
    maxIterations: number;
    iterations: number;
    offDiagonalNorm: number;
  } | null;
  modes: VectorRcwa2dLiOperatorEigenmode[];
  residuals: {
    maxEigenResidual: number;
    maxPqQpEigenvalueMatchingResidual: number | null;
    maxExpectedEigenvalueResidual: number | null;
    maxExpectedEigenvalueMatchingResidual: number | null;
    liOperatorHomogeneousResidual: number | null;
    liOperatorDirectResidual: number;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-211-li-factorized-eigensystem" | "RCWA-237-li-factorized-mode-tracking" | "RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dLiEigensystemLimitations = [
  "This eigensystem diagnostic diagonalizes the parallel normal-vector Li-factorized 2D vector RCWA -P*Q operator.",
  "For homogeneous assemblies it verifies the Li eigenspectrum against the analytic kz^2 spectrum and the direct operator agreement residual inherited from the Li operator diagnostic.",
  "For patterned assemblies it is an operator/eigenpair diagnostic only; patterned mode sorting, biorthogonal tracking, layer S-matrices, and order fields remain production-blocked until external 2D benchmarks validate the path."
] as const;

export function diagnoseHomogeneousVectorRcwa2dLiEigensystem(
  spec: VectorRcwa2dLiEigensystemDiagnosticSpec
): VectorRcwa2dLiEigensystemDiagnostic {
  const diagnostic = diagnoseVectorRcwa2dLiEigensystem(spec);
  if (diagnostic.assemblyKind !== "homogeneous" || diagnostic.residuals.liOperatorHomogeneousResidual === null) {
    throw new Error("2D vector Li eigensystem diagnostic currently requires a homogeneous full-cell, empty-cell, or same-material operator assembly");
  }
  return diagnostic;
}

export function diagnoseVectorRcwa2dLiEigensystem(
  spec: VectorRcwa2dLiEigensystemDiagnosticSpec
): VectorRcwa2dLiEigensystemDiagnostic {
  const tolerance = spec.eigensolverTolerance ?? spec.liOperatorTolerance ?? spec.liFactorizationTolerance ?? spec.tolerance ?? 1e-10;
  const maxIterations = spec.maxIterations ?? 800;
  const liOperator = diagnoseVectorRcwa2dLiOperator({
    ...spec,
    liOperatorTolerance: spec.liOperatorTolerance ?? tolerance
  });
  const decomposition = complexQrEigenDecomposition(liOperator.matrices.negativePqEigenOperator, tolerance, maxIterations);
  const companionDecomposition = spec.companionSpectrumDiagnostic === false
    ? null
    : complexQrEigenDecomposition(liOperator.matrices.negativeQpEigenOperator, tolerance, maxIterations);
  const expectedEigenvalues = liOperator.homogeneousLimit.kind === "homogeneous"
    ? [
        ...liOperator.homogeneousLimit.expectedEigenvalues,
        ...liOperator.homogeneousLimit.expectedEigenvalues
      ]
    : [];
  const modes = decomposition.eigenvalues.map((eigenvalue, modeIndex) => {
    const vector = column(decomposition.eigenvectors, modeIndex);
    const normalizedKz = outgoingSqrt(eigenvalue);
    return {
      modeIndex,
      eigenvalue,
      normalizedKz,
      eigenResidual: eigenResidual(liOperator.matrices.negativePqEigenOperator, eigenvalue, vector),
      nearestExpectedEigenvalueResidual: expectedEigenvalues.length > 0 ? nearestResidual(eigenvalue, expectedEigenvalues) : null,
      propagating: isPropagating(normalizedKz)
    };
  });
  const residuals = {
    maxEigenResidual: Math.max(...modes.map((mode) => mode.eigenResidual)),
    maxPqQpEigenvalueMatchingResidual: companionDecomposition === null
      ? null
      : maxOneToOneSpectrumResidual(decomposition.eigenvalues, companionDecomposition.eigenvalues),
    maxExpectedEigenvalueResidual: expectedEigenvalues.length > 0
      ? Math.max(...modes.map((mode) => mode.nearestExpectedEigenvalueResidual ?? 0))
      : null,
    maxExpectedEigenvalueMatchingResidual: expectedEigenvalues.length > 0
      ? maxOneToOneSpectrumResidual(decomposition.eigenvalues, expectedEigenvalues)
      : null,
    liOperatorHomogeneousResidual: liOperator.residuals.homogeneousEigenvalueResidual,
    liOperatorDirectResidual: liOperator.residuals.liEigenOperatorDirectResidual,
    patternedProductionBlocker: liOperator.assemblyKind === "patterned-or-truncated" ? 1 : 0
  };
  const warnings = [
    ...liOperator.warnings.map((warning) => `li-operator: ${warning}`),
    ...patternedWarnings(liOperator.assemblyKind),
    ...residualWarnings(residuals, decomposition.offDiagonalNorm, companionDecomposition?.offDiagonalNorm ?? null, tolerance)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiEigensystemDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-li-eigensystem-diagnostic.v0" as const,
    method: "complex-shifted-qr-on-li-pq-operator" as const,
    liOperatorHash: liOperator.resultHash,
    assemblyKind: liOperator.assemblyKind,
    vectorBlockSize: liOperator.vectorBlockSize,
    eigensolver: {
      method: decomposition.method,
      tolerance,
      maxIterations,
      iterations: decomposition.iterations,
      offDiagonalNorm: decomposition.offDiagonalNorm
    },
    companionEigensolver: companionDecomposition === null ? null : {
      method: companionDecomposition.method,
      tolerance,
      maxIterations,
      iterations: companionDecomposition.iterations,
      offDiagonalNorm: companionDecomposition.offDiagonalNorm
    },
    modes,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-211-li-factorized-eigensystem" as const,
      "RCWA-237-li-factorized-mode-tracking" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dLiEigensystemLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      eigensolver: {
        ...draft.eigensolver,
        offDiagonalNorm: round(draft.eigensolver.offDiagonalNorm)
      },
      companionEigensolver: draft.companionEigensolver === null ? null : {
        ...draft.companionEigensolver,
        offDiagonalNorm: round(draft.companionEigensolver.offDiagonalNorm)
      },
      modes: draft.modes.map(roundMode),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function eigenResidual(operator: ComplexMatrix, eigenvalue: Complex, vector: Complex[]): number {
  const applied = multiplyMatrixVector(operator, vector);
  let residual = 0;
  for (let index = 0; index < vector.length; index += 1) {
    residual = Math.max(residual, cabs(csub(applied[index]!, cmul(eigenvalue, vector[index]!))));
  }
  return residual;
}

function multiplyMatrixVector(matrix: ComplexMatrix, vector: readonly Complex[]): Complex[] {
  return matrix.map((row) => row.reduce((sum, value, index) => cadd(sum, cmul(value, vector[index]!)), complex(0)));
}

function column(matrix: ComplexMatrix, col: number): Complex[] {
  return matrix.map((row) => row[col]!);
}

function nearestResidual(value: Complex, expected: readonly Complex[]): number {
  return expected.reduce((nearest, candidate) => Math.min(nearest, cabs(csub(value, candidate))), Number.POSITIVE_INFINITY);
}

function outgoingSqrt(value: Complex): Complex {
  const root = csqrt(value);
  if (root.re < 0 || (Math.abs(root.re) < 1e-14 && root.im < 0)) return cscale(root, -1);
  return root;
}

function isPropagating(kz: Complex): boolean {
  return Math.abs(kz.im) < Math.max(1e-12, Math.abs(kz.re) * 1e-10) && kz.re > 0;
}

function residualWarnings(
  residuals: VectorRcwa2dLiEigensystemDiagnostic["residuals"],
  offDiagonalNorm: number,
  companionOffDiagonalNorm: number | null,
  tolerance: number
): string[] {
  const warnings: string[] = [];
  if (residuals.maxEigenResidual > tolerance) {
    warnings.push(`Li eigensystem residual ${residuals.maxEigenResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.maxPqQpEigenvalueMatchingResidual !== null && residuals.maxPqQpEigenvalueMatchingResidual > tolerance) {
    warnings.push(`Li -P*Q/-Q*P eigenspectrum matching residual ${residuals.maxPqQpEigenvalueMatchingResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.maxExpectedEigenvalueResidual !== null && residuals.maxExpectedEigenvalueResidual > tolerance) {
    warnings.push(`homogeneous Li eigenspectrum residual ${residuals.maxExpectedEigenvalueResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.maxExpectedEigenvalueMatchingResidual !== null && residuals.maxExpectedEigenvalueMatchingResidual > tolerance) {
    warnings.push(`homogeneous Li eigenspectrum one-to-one matching residual ${residuals.maxExpectedEigenvalueMatchingResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.liOperatorHomogeneousResidual !== null && residuals.liOperatorHomogeneousResidual > tolerance) {
    warnings.push(`Li operator homogeneous residual ${residuals.liOperatorHomogeneousResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.liOperatorHomogeneousResidual !== null && residuals.liOperatorDirectResidual > tolerance) {
    warnings.push(`Li/direct eigensystem operator residual ${residuals.liOperatorDirectResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (offDiagonalNorm > tolerance) {
    warnings.push(`Li complex QR off-diagonal norm ${offDiagonalNorm.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (companionOffDiagonalNorm !== null && companionOffDiagonalNorm > tolerance) {
    warnings.push(`Li complex QR companion off-diagonal norm ${companionOffDiagonalNorm.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dLiEigensystemDiagnostic["assemblyKind"]): string[] {
  if (kind === "homogeneous") return [];
  return [
    "Patterned Li 2D operator eigenpairs are diagnostic-only until Li-factorized mode normalization, biorthogonal tracking, and external order benchmarks validate the solve."
  ];
}

function roundMode(mode: VectorRcwa2dLiOperatorEigenmode): VectorRcwa2dLiOperatorEigenmode {
  return {
    ...mode,
    eigenvalue: cround(mode.eigenvalue),
    normalizedKz: cround(mode.normalizedKz),
    eigenResidual: round(mode.eigenResidual),
    nearestExpectedEigenvalueResidual: mode.nearestExpectedEigenvalueResidual === null ? null : round(mode.nearestExpectedEigenvalueResidual)
  };
}

function roundResiduals(
  residuals: VectorRcwa2dLiEigensystemDiagnostic["residuals"]
): VectorRcwa2dLiEigensystemDiagnostic["residuals"] {
  return {
    maxEigenResidual: round(residuals.maxEigenResidual),
    maxPqQpEigenvalueMatchingResidual: residuals.maxPqQpEigenvalueMatchingResidual === null ? null : round(residuals.maxPqQpEigenvalueMatchingResidual),
    maxExpectedEigenvalueResidual: residuals.maxExpectedEigenvalueResidual === null ? null : round(residuals.maxExpectedEigenvalueResidual),
    maxExpectedEigenvalueMatchingResidual: residuals.maxExpectedEigenvalueMatchingResidual === null ? null : round(residuals.maxExpectedEigenvalueMatchingResidual),
    liOperatorHomogeneousResidual: residuals.liOperatorHomogeneousResidual === null ? null : round(residuals.liOperatorHomogeneousResidual),
    liOperatorDirectResidual: round(residuals.liOperatorDirectResidual),
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
