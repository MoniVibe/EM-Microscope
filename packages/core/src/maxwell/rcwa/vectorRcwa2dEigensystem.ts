import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cadd, cmul, complex, cround, cscale, csqrt, csub, type Complex } from "../complex";
import { complexQrEigenDecomposition, type ComplexMatrix } from "./rcwaMath";
import {
  assembleVectorRcwa2dOperator,
  type VectorRcwa2dOperatorAssemblySpec
} from "./vectorRcwa2dOperator";
import { maxOneToOneSpectrumResidual } from "./vectorRcwa2dSpectrumMatching";

export type VectorRcwa2dEigensystemDiagnosticSpec = VectorRcwa2dOperatorAssemblySpec & {
  eigensolverTolerance?: number;
  maxIterations?: number;
  companionSpectrumDiagnostic?: boolean;
};

export type VectorRcwa2dOperatorEigenmode = {
  modeIndex: number;
  eigenvalue: Complex;
  normalizedKz: Complex;
  eigenResidual: number;
  nearestExpectedEigenvalueResidual: number | null;
  propagating: boolean;
};

export type VectorRcwa2dEigensystemDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dEigensystemDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-operator-eigensystem-diagnostic.v0";
  method: "complex-shifted-qr-on-pq-operator";
  operatorAssemblyHash: string;
  assemblyKind: "homogeneous" | "patterned-or-truncated";
  homogeneousMaterialId: string | null;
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
  modes: VectorRcwa2dOperatorEigenmode[];
  residuals: {
    maxEigenResidual: number;
    maxPqQpEigenvalueMatchingResidual: number | null;
    maxExpectedEigenvalueResidual: number | null;
    maxExpectedEigenvalueMatchingResidual: number | null;
    operatorHomogeneousResidual: number | null;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-200-patterned-vector-eigensystem" | "RCWA-210-li-factorization-validation" | "RCWA-220-2d-layer-smatrix" | "RCWA-230-2d-stack-validation">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dEigensystemDiagnosticLimitations = [
  "This eigensystem diagnostic diagonalizes the assembled 2D vector RCWA -P*Q operator and reports eigenpair residuals.",
  "For homogeneous assemblies it verifies the eigenspectrum against the analytic kz^2 spectrum.",
  "For patterned assemblies it is an operator/eigenpair diagnostic only, not a validated layer-mode basis or diffraction-order solve.",
  "Patterned 2D vector eigensolving still requires Li-factorized operator validation, stable eigenvector normalization/sorting, and layer S-matrix construction."
] as const;

export function diagnoseHomogeneousVectorRcwa2dEigensystem(spec: VectorRcwa2dEigensystemDiagnosticSpec): VectorRcwa2dEigensystemDiagnostic {
  const diagnostic = diagnoseVectorRcwa2dOperatorEigensystem(spec);
  if (diagnostic.assemblyKind !== "homogeneous" || diagnostic.residuals.operatorHomogeneousResidual === null) {
    throw new Error("2D vector eigensystem diagnostic currently requires a homogeneous full-cell, empty-cell, or same-material operator assembly");
  }
  return diagnostic;
}

export function diagnoseVectorRcwa2dOperatorEigensystem(spec: VectorRcwa2dEigensystemDiagnosticSpec): VectorRcwa2dEigensystemDiagnostic {
  const assembly = assembleVectorRcwa2dOperator(spec);
  const tolerance = spec.eigensolverTolerance ?? spec.tolerance ?? 1e-10;
  const maxIterations = spec.maxIterations ?? 800;
  const decomposition = complexQrEigenDecomposition(assembly.matrices.negativePqEigenOperator, tolerance, maxIterations);
  const companionDecomposition = spec.companionSpectrumDiagnostic === false
    ? null
    : complexQrEigenDecomposition(assembly.matrices.negativeQpEigenOperator, tolerance, maxIterations);
  const expectedEigenvalues = assembly.homogeneousLimit.kind === "homogeneous"
    ? [
        ...assembly.homogeneousLimit.expectedEigenvalues,
        ...assembly.homogeneousLimit.expectedEigenvalues
      ]
    : [];
  const modes = decomposition.eigenvalues.map((eigenvalue, modeIndex) => {
    const vector = column(decomposition.eigenvectors, modeIndex);
    return {
      modeIndex,
      eigenvalue,
      normalizedKz: outgoingSqrt(eigenvalue),
      eigenResidual: eigenResidual(assembly.matrices.negativePqEigenOperator, eigenvalue, vector),
      nearestExpectedEigenvalueResidual: expectedEigenvalues.length > 0 ? nearestResidual(eigenvalue, expectedEigenvalues) : null,
      propagating: isPropagating(outgoingSqrt(eigenvalue))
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
    operatorHomogeneousResidual: assembly.residuals.homogeneousEigenvalueResidual
  };
  const warnings = [
    ...assembly.warnings,
    ...patternedAssemblyWarnings(assembly.homogeneousLimit.kind),
    ...residualWarnings(residuals, decomposition.offDiagonalNorm, companionDecomposition?.offDiagonalNorm ?? null, tolerance)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dEigensystemDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-operator-eigensystem-diagnostic.v0" as const,
    method: "complex-shifted-qr-on-pq-operator" as const,
    operatorAssemblyHash: assembly.resultHash,
    assemblyKind: assembly.homogeneousLimit.kind,
    homogeneousMaterialId: assembly.homogeneousLimit.kind === "homogeneous" ? assembly.homogeneousLimit.materialId : null,
    vectorBlockSize: assembly.vectorBlockSize,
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
      "RCWA-200-patterned-vector-eigensystem" as const,
      "RCWA-210-li-factorization-validation" as const,
      "RCWA-220-2d-layer-smatrix" as const,
      "RCWA-230-2d-stack-validation" as const
    ],
    limitations: [...vectorRcwa2dEigensystemDiagnosticLimitations]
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
  residuals: VectorRcwa2dEigensystemDiagnostic["residuals"],
  offDiagonalNorm: number,
  companionOffDiagonalNorm: number | null,
  tolerance: number
): string[] {
  const warnings: string[] = [];
  if (residuals.maxEigenResidual > tolerance) {
    warnings.push(`vector eigensystem residual ${residuals.maxEigenResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.maxPqQpEigenvalueMatchingResidual !== null && residuals.maxPqQpEigenvalueMatchingResidual > tolerance) {
    warnings.push(`vector -P*Q/-Q*P eigenspectrum matching residual ${residuals.maxPqQpEigenvalueMatchingResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.maxExpectedEigenvalueResidual !== null && residuals.maxExpectedEigenvalueResidual > tolerance) {
    warnings.push(`homogeneous vector eigenspectrum residual ${residuals.maxExpectedEigenvalueResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.maxExpectedEigenvalueMatchingResidual !== null && residuals.maxExpectedEigenvalueMatchingResidual > tolerance) {
    warnings.push(`homogeneous vector eigenspectrum one-to-one matching residual ${residuals.maxExpectedEigenvalueMatchingResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (offDiagonalNorm > tolerance) {
    warnings.push(`complex QR off-diagonal norm ${offDiagonalNorm.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (companionOffDiagonalNorm !== null && companionOffDiagonalNorm > tolerance) {
    warnings.push(`complex QR companion off-diagonal norm ${companionOffDiagonalNorm.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  return warnings;
}

function patternedAssemblyWarnings(kind: VectorRcwa2dEigensystemDiagnostic["assemblyKind"]): string[] {
  if (kind === "homogeneous") return [];
  return [
    "Patterned 2D operator eigenpairs are diagnostic-only until Li-factorized eigenvectors, mode normalization/sorting, and layer S-matrix validation are implemented."
  ];
}

function roundMode(mode: VectorRcwa2dOperatorEigenmode): VectorRcwa2dOperatorEigenmode {
  return {
    ...mode,
    eigenvalue: cround(mode.eigenvalue),
    normalizedKz: cround(mode.normalizedKz),
    eigenResidual: round(mode.eigenResidual),
    nearestExpectedEigenvalueResidual: mode.nearestExpectedEigenvalueResidual === null ? null : round(mode.nearestExpectedEigenvalueResidual)
  };
}

function roundResiduals(residuals: VectorRcwa2dEigensystemDiagnostic["residuals"]): VectorRcwa2dEigensystemDiagnostic["residuals"] {
  return {
    maxEigenResidual: round(residuals.maxEigenResidual),
    maxPqQpEigenvalueMatchingResidual: residuals.maxPqQpEigenvalueMatchingResidual === null ? null : round(residuals.maxPqQpEigenvalueMatchingResidual),
    maxExpectedEigenvalueResidual: residuals.maxExpectedEigenvalueResidual === null ? null : round(residuals.maxExpectedEigenvalueResidual),
    maxExpectedEigenvalueMatchingResidual: residuals.maxExpectedEigenvalueMatchingResidual === null ? null : round(residuals.maxExpectedEigenvalueMatchingResidual),
    operatorHomogeneousResidual: residuals.operatorHomogeneousResidual === null ? null : round(residuals.operatorHomogeneousResidual)
  };
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
