import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cmul, complex, cround, type Complex } from "../complex";
import { zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import {
  invertComplexMatrix,
  maxComplexMatrixAbs,
  multiplyComplexMatrices,
  subtractComplexMatrices
} from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dLiModeBasis,
  type VectorRcwa2dLiModeBasisDiagnostic,
  type VectorRcwa2dLiModeBasisDiagnosticSpec
} from "./vectorRcwa2dLiModeBasis";
import { diagnoseVectorRcwa2dLiOperator } from "./vectorRcwa2dLiOperator";

export type VectorRcwa2dLiBiorthogonalEigenbasisDiagnosticSpec = VectorRcwa2dLiModeBasisDiagnosticSpec & {
  biorthogonalTolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalEigenbasisDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalEigenbasisDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-li-biorthogonal-eigenbasis-diagnostic.v0";
  method: "inverse-li-right-eigenbasis-left-dual";
  liOperatorHash: string;
  liModeBasisHash: string;
  assemblyKind: VectorRcwa2dLiModeBasisDiagnostic["assemblyKind"];
  vectorBlockSize: number;
  biorthogonalTolerance: number;
  matrices: {
    rightLiElectricEigenbasis: ComplexMatrix;
    leftLiDualEigenbasis: ComplexMatrix;
    diagonalizedLiOperator: ComplexMatrix;
    eigenvalueDiagonal: ComplexMatrix;
  };
  residuals: {
    leftInverseResidual: number;
    rightInverseResidual: number;
    diagonalizationResidual: number;
    offDiagonalDiagonalizationResidual: number;
    leftEigenResidual: number;
    rightEigenResidual: number;
    inheritedLiModeBasisEigenResidual: number;
    maxModalConditionNumber: number;
    illConditionedModeCount: number;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-237-li-factorized-mode-tracking" | "RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks" | "RCWA-260-li-biorthogonal-interface-validation">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dLiBiorthogonalEigenbasisLimitations = [
  "This constructs an algebraic Li left-dual basis from the inverse of the Li right electric eigenbasis.",
  "It verifies W^-1 W, W W^-1, and W^-1 (-P Q_Li) W = Lambda before Li modal bases are used for tracking or scattering.",
  "Patterned Li biorthogonal use remains diagnostic-only until Li-factorized mode tracking, interface matching, patterned order fields, and external 2D benchmarks validate the basis."
] as const;

export function diagnoseVectorRcwa2dLiBiorthogonalEigenbasis(
  spec: VectorRcwa2dLiBiorthogonalEigenbasisDiagnosticSpec
): VectorRcwa2dLiBiorthogonalEigenbasisDiagnostic {
  const liOperator = diagnoseVectorRcwa2dLiOperator({
    ...spec,
    liOperatorTolerance: spec.liOperatorTolerance ?? spec.eigensolverTolerance ?? spec.liFactorizationTolerance ?? spec.tolerance
  });
  const liModeBasis = diagnoseVectorRcwa2dLiModeBasis(spec);
  const biorthogonalTolerance = spec.biorthogonalTolerance ?? spec.eigensolverTolerance ?? spec.liOperatorTolerance ?? spec.liFactorizationTolerance ?? spec.tolerance ?? 1e-9;
  const rightLiElectricEigenbasis = liModeBasis.matrices.normalizedElectricEigenvectors;
  const leftLiDualEigenbasis = invertComplexMatrix(rightLiElectricEigenbasis);
  const identity = identityComplexMatrix(liModeBasis.vectorBlockSize);
  const eigenvalueDiagonal = diagonalFrom(liModeBasis.modes.map((mode) => mode.eigenvalue));
  const diagonalizedLiOperator = multiplyComplexMatrices(
    multiplyComplexMatrices(leftLiDualEigenbasis, liOperator.matrices.negativePqEigenOperator),
    rightLiElectricEigenbasis
  );
  const modalConditionNumbers = modalConditionNumbersFor(rightLiElectricEigenbasis, leftLiDualEigenbasis);
  const modalConditionThreshold = modalConditionWarningThreshold(biorthogonalTolerance);
  const residuals = {
    leftInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(leftLiDualEigenbasis, rightLiElectricEigenbasis), identity)),
    rightInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(rightLiElectricEigenbasis, leftLiDualEigenbasis), identity)),
    diagonalizationResidual: maxComplexMatrixAbs(subtractComplexMatrices(diagonalizedLiOperator, eigenvalueDiagonal)),
    offDiagonalDiagonalizationResidual: maxOffDiagonalAbs(diagonalizedLiOperator),
    leftEigenResidual: leftEigenResidual(leftLiDualEigenbasis, liOperator.matrices.negativePqEigenOperator, liModeBasis.modes.map((mode) => mode.eigenvalue)),
    rightEigenResidual: liModeBasis.residuals.maxModeEigenResidual,
    inheritedLiModeBasisEigenResidual: liModeBasis.residuals.maxModeEigenResidual,
    maxModalConditionNumber: Math.max(...modalConditionNumbers),
    illConditionedModeCount: modalConditionNumbers.filter((conditionNumber) => conditionNumber > modalConditionThreshold).length,
    patternedProductionBlocker: liModeBasis.assemblyKind === "patterned-or-truncated" ? 1 : 0
  };
  const warnings = [
    ...liModeBasis.warnings,
    ...residualWarnings(residuals, biorthogonalTolerance),
    ...patternedWarnings(liModeBasis.assemblyKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalEigenbasisDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-li-biorthogonal-eigenbasis-diagnostic.v0" as const,
    method: "inverse-li-right-eigenbasis-left-dual" as const,
    liOperatorHash: liOperator.resultHash,
    liModeBasisHash: liModeBasis.resultHash,
    assemblyKind: liModeBasis.assemblyKind,
    vectorBlockSize: liModeBasis.vectorBlockSize,
    biorthogonalTolerance,
    matrices: {
      rightLiElectricEigenbasis,
      leftLiDualEigenbasis,
      diagonalizedLiOperator,
      eigenvalueDiagonal
    },
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-237-li-factorized-mode-tracking" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const,
      "RCWA-260-li-biorthogonal-interface-validation" as const
    ],
    limitations: [...vectorRcwa2dLiBiorthogonalEigenbasisLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      matrices: {
        rightLiElectricEigenbasis: roundComplexMatrix(draft.matrices.rightLiElectricEigenbasis),
        leftLiDualEigenbasis: roundComplexMatrix(draft.matrices.leftLiDualEigenbasis),
        diagonalizedLiOperator: roundComplexMatrix(draft.matrices.diagonalizedLiOperator),
        eigenvalueDiagonal: roundComplexMatrix(draft.matrices.eigenvalueDiagonal)
      },
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function diagonalFrom(values: readonly Complex[]): ComplexMatrix {
  const matrix = zeroComplexMatrix(values.length, values.length);
  for (let index = 0; index < values.length; index += 1) matrix[index]![index] = values[index]!;
  return matrix;
}

function identityComplexMatrix(size: number): ComplexMatrix {
  const output = zeroComplexMatrix(size, size);
  for (let index = 0; index < size; index += 1) output[index]![index] = complex(1);
  return output;
}

function maxOffDiagonalAbs(matrix: ComplexMatrix): number {
  let max = 0;
  for (let row = 0; row < matrix.length; row += 1) {
    for (let col = 0; col < matrix[row]!.length; col += 1) {
      if (row !== col) max = Math.max(max, cabs(matrix[row]![col]!));
    }
  }
  return max;
}

function leftEigenResidual(leftLiDualEigenbasis: ComplexMatrix, operator: ComplexMatrix, eigenvalues: readonly Complex[]): number {
  const applied = multiplyComplexMatrices(leftLiDualEigenbasis, operator);
  const expected = leftLiDualEigenbasis.map((row, rowIndex) => row.map((value) => cmul(eigenvalues[rowIndex]!, value)));
  return maxComplexMatrixAbs(subtractComplexMatrices(applied, expected));
}

function modalConditionNumbersFor(rightEigenbasis: ComplexMatrix, leftDualEigenbasis: ComplexMatrix): number[] {
  const size = rightEigenbasis[0]?.length ?? 0;
  return Array.from({ length: size }, (_, index) => vectorNorm(column(rightEigenbasis, index)) * vectorNorm(leftDualEigenbasis[index] ?? []));
}

function vectorNorm(values: readonly Complex[]): number {
  return Math.sqrt(values.reduce((sum, value) => {
    const magnitude = cabs(value);
    return sum + magnitude * magnitude;
  }, 0));
}

function column(matrix: ComplexMatrix, col: number): Complex[] {
  return matrix.map((row) => row[col]!);
}

function modalConditionWarningThreshold(tolerance: number): number {
  return 1 / Math.sqrt(Math.max(tolerance, 1e-15));
}

function residualWarnings(residuals: VectorRcwa2dLiBiorthogonalEigenbasisDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.leftInverseResidual > tolerance) warnings.push(`Li biorthogonal left inverse residual ${residuals.leftInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightInverseResidual > tolerance) warnings.push(`Li biorthogonal right inverse residual ${residuals.rightInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.diagonalizationResidual > tolerance) warnings.push(`Li biorthogonal diagonalization residual ${residuals.diagonalizationResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.leftEigenResidual > tolerance) warnings.push(`Li biorthogonal left eigen residual ${residuals.leftEigenResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightEigenResidual > tolerance) warnings.push(`Li biorthogonal right eigen residual ${residuals.rightEigenResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxModalConditionNumber) || residuals.illConditionedModeCount > 0) {
    warnings.push(`${residuals.illConditionedModeCount} Li biorthogonal modes exceed modal condition threshold ${modalConditionWarningThreshold(tolerance).toExponential(3)}.`);
  }
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dLiModeBasisDiagnostic["assemblyKind"]): string[] {
  if (kind === "homogeneous") return [];
  return ["Patterned Li biorthogonal eigenbasis remains diagnostic-only until Li-factorized mode tracking, interface matching, and external patterned order benchmarks validate the modal basis."];
}

function roundResiduals(
  residuals: VectorRcwa2dLiBiorthogonalEigenbasisDiagnostic["residuals"]
): VectorRcwa2dLiBiorthogonalEigenbasisDiagnostic["residuals"] {
  return {
    leftInverseResidual: round(residuals.leftInverseResidual),
    rightInverseResidual: round(residuals.rightInverseResidual),
    diagonalizationResidual: round(residuals.diagonalizationResidual),
    offDiagonalDiagonalizationResidual: round(residuals.offDiagonalDiagonalizationResidual),
    leftEigenResidual: round(residuals.leftEigenResidual),
    rightEigenResidual: round(residuals.rightEigenResidual),
    inheritedLiModeBasisEigenResidual: round(residuals.inheritedLiModeBasisEigenResidual),
    maxModalConditionNumber: round(residuals.maxModalConditionNumber),
    illConditionedModeCount: residuals.illConditionedModeCount,
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
