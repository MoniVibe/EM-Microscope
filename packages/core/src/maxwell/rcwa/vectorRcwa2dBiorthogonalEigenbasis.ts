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
  diagnoseVectorRcwa2dModeBasis,
  type VectorRcwa2dModeBasisDiagnostic,
  type VectorRcwa2dModeBasisDiagnosticSpec
} from "./vectorRcwa2dModeBasis";
import { assembleVectorRcwa2dOperator } from "./vectorRcwa2dOperator";

export type VectorRcwa2dBiorthogonalEigenbasisDiagnosticSpec = VectorRcwa2dModeBasisDiagnosticSpec & {
  biorthogonalTolerance?: number;
};

export type VectorRcwa2dBiorthogonalEigenbasisDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalEigenbasisDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-biorthogonal-eigenbasis-diagnostic.v0";
  method: "inverse-right-eigenbasis-left-dual";
  operatorAssemblyHash: string;
  modeBasisDiagnosticHash: string;
  assemblyKind: "homogeneous" | "patterned-or-truncated";
  homogeneousMaterialId: string | null;
  vectorBlockSize: number;
  biorthogonalTolerance: number;
  matrices: {
    rightElectricEigenbasis: ComplexMatrix;
    leftDualEigenbasis: ComplexMatrix;
    diagonalizedOperator: ComplexMatrix;
    eigenvalueDiagonal: ComplexMatrix;
  };
  residuals: {
    leftInverseResidual: number;
    rightInverseResidual: number;
    diagonalizationResidual: number;
    offDiagonalDiagonalizationResidual: number;
    leftEigenResidual: number;
    rightEigenResidual: number;
    inheritedModeBasisEigenResidual: number;
    maxModalConditionNumber: number;
    illConditionedModeCount: number;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-205-biorthogonal-modal-basis" | "RCWA-210-li-factorization-validation" | "RCWA-220-2d-layer-smatrix" | "RCWA-230-2d-stack-validation">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dBiorthogonalEigenbasisLimitations = [
  "This constructs an algebraic left-dual basis from the inverse of the right electric eigenbasis.",
  "It verifies W^-1 W, W W^-1, and W^-1 (-P Q) W = Lambda before a modal basis is used for scattering.",
  "Patterned use remains diagnostic-only until Li-factorized left/right eigenvectors and external patterned S-matrix/order benchmarks validate the basis."
] as const;

export function diagnoseVectorRcwa2dBiorthogonalEigenbasis(
  spec: VectorRcwa2dBiorthogonalEigenbasisDiagnosticSpec
): VectorRcwa2dBiorthogonalEigenbasisDiagnostic {
  const assembly = assembleVectorRcwa2dOperator(spec);
  const modeBasis = diagnoseVectorRcwa2dModeBasis(spec);
  const biorthogonalTolerance = spec.biorthogonalTolerance ?? spec.eigensolverTolerance ?? spec.tolerance ?? 1e-9;
  const rightElectricEigenbasis = modeBasis.matrices.normalizedElectricEigenvectors;
  const leftDualEigenbasis = invertComplexMatrix(rightElectricEigenbasis);
  const identity = identityComplexMatrix(modeBasis.vectorBlockSize);
  const eigenvalueDiagonal = diagonalFrom(modeBasis.modes.map((mode) => mode.eigenvalue));
  const diagonalizedOperator = multiplyComplexMatrices(
    multiplyComplexMatrices(leftDualEigenbasis, assembly.matrices.negativePqEigenOperator),
    rightElectricEigenbasis
  );
  const modalConditionNumbers = modalConditionNumbersFor(rightElectricEigenbasis, leftDualEigenbasis);
  const modalConditionThreshold = modalConditionWarningThreshold(biorthogonalTolerance);
  const residuals = {
    leftInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(leftDualEigenbasis, rightElectricEigenbasis), identity)),
    rightInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(rightElectricEigenbasis, leftDualEigenbasis), identity)),
    diagonalizationResidual: maxComplexMatrixAbs(subtractComplexMatrices(diagonalizedOperator, eigenvalueDiagonal)),
    offDiagonalDiagonalizationResidual: maxOffDiagonalAbs(diagonalizedOperator),
    leftEigenResidual: leftEigenResidual(leftDualEigenbasis, assembly.matrices.negativePqEigenOperator, modeBasis.modes.map((mode) => mode.eigenvalue)),
    rightEigenResidual: modeBasis.residuals.maxModeEigenResidual,
    inheritedModeBasisEigenResidual: modeBasis.residuals.maxModeEigenResidual,
    maxModalConditionNumber: Math.max(...modalConditionNumbers),
    illConditionedModeCount: modalConditionNumbers.filter((conditionNumber) => conditionNumber > modalConditionThreshold).length,
    patternedProductionBlocker: modeBasis.assemblyKind === "patterned-or-truncated" ? 1 : 0
  };
  const warnings = [
    ...modeBasis.warnings,
    ...residualWarnings(residuals, biorthogonalTolerance),
    ...patternedWarnings(modeBasis.assemblyKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dBiorthogonalEigenbasisDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-biorthogonal-eigenbasis-diagnostic.v0" as const,
    method: "inverse-right-eigenbasis-left-dual" as const,
    operatorAssemblyHash: assembly.resultHash,
    modeBasisDiagnosticHash: modeBasis.resultHash,
    assemblyKind: modeBasis.assemblyKind,
    homogeneousMaterialId: modeBasis.homogeneousMaterialId,
    vectorBlockSize: modeBasis.vectorBlockSize,
    biorthogonalTolerance,
    matrices: {
      rightElectricEigenbasis,
      leftDualEigenbasis,
      diagonalizedOperator,
      eigenvalueDiagonal
    },
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-205-biorthogonal-modal-basis" as const,
      "RCWA-210-li-factorization-validation" as const,
      "RCWA-220-2d-layer-smatrix" as const,
      "RCWA-230-2d-stack-validation" as const
    ],
    limitations: [...vectorRcwa2dBiorthogonalEigenbasisLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      matrices: {
        rightElectricEigenbasis: roundComplexMatrix(draft.matrices.rightElectricEigenbasis),
        leftDualEigenbasis: roundComplexMatrix(draft.matrices.leftDualEigenbasis),
        diagonalizedOperator: roundComplexMatrix(draft.matrices.diagonalizedOperator),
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

function leftEigenResidual(leftDualEigenbasis: ComplexMatrix, operator: ComplexMatrix, eigenvalues: readonly Complex[]): number {
  const applied = multiplyComplexMatrices(leftDualEigenbasis, operator);
  const expected = leftDualEigenbasis.map((row, rowIndex) => row.map((value) => cmul(eigenvalues[rowIndex]!, value)));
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

function residualWarnings(residuals: VectorRcwa2dBiorthogonalEigenbasisDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.leftInverseResidual > tolerance) warnings.push(`biorthogonal left inverse residual ${residuals.leftInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightInverseResidual > tolerance) warnings.push(`biorthogonal right inverse residual ${residuals.rightInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.diagonalizationResidual > tolerance) warnings.push(`biorthogonal diagonalization residual ${residuals.diagonalizationResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.leftEigenResidual > tolerance) warnings.push(`biorthogonal left eigen residual ${residuals.leftEigenResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightEigenResidual > tolerance) warnings.push(`biorthogonal right eigen residual ${residuals.rightEigenResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxModalConditionNumber) || residuals.illConditionedModeCount > 0) {
    warnings.push(`${residuals.illConditionedModeCount} biorthogonal modes exceed modal condition threshold ${modalConditionWarningThreshold(tolerance).toExponential(3)}.`);
  }
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dModeBasisDiagnostic["assemblyKind"]): string[] {
  if (kind === "homogeneous") return [];
  return ["Patterned biorthogonal eigenbasis remains diagnostic-only until Li-factorized left/right eigenvectors and external patterned layer/order benchmarks validate the modal basis."];
}

function roundResiduals(
  residuals: VectorRcwa2dBiorthogonalEigenbasisDiagnostic["residuals"]
): VectorRcwa2dBiorthogonalEigenbasisDiagnostic["residuals"] {
  return {
    leftInverseResidual: round(residuals.leftInverseResidual),
    rightInverseResidual: round(residuals.rightInverseResidual),
    diagonalizationResidual: round(residuals.diagonalizationResidual),
    offDiagonalDiagonalizationResidual: round(residuals.offDiagonalDiagonalizationResidual),
    leftEigenResidual: round(residuals.leftEigenResidual),
    rightEigenResidual: round(residuals.rightEigenResidual),
    inheritedModeBasisEigenResidual: round(residuals.inheritedModeBasisEigenResidual),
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
