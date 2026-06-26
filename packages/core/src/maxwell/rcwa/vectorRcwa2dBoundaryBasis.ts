import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cround } from "../complex";
import { zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import {
  invertComplexMatrix,
  maxComplexMatrixAbs,
  multiplyComplexMatrices,
  subtractComplexMatrices
} from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dModeBasis,
  type VectorRcwa2dModeBasisDiagnosticSpec
} from "./vectorRcwa2dModeBasis";

export type VectorRcwa2dBoundaryBasisDiagnosticSpec = VectorRcwa2dModeBasisDiagnosticSpec & {
  inverseTolerance?: number;
};

export type VectorRcwa2dBoundaryBasisDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dBoundaryBasisDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-boundary-basis-diagnostic.v0";
  method: "electric-modal-basis-inverse-and-propagation-similarity";
  modeBasisDiagnosticHash: string;
  assemblyKind: "homogeneous" | "patterned-or-truncated";
  homogeneousMaterialId: string | null;
  vectorBlockSize: number;
  thicknessM: number;
  inverseTolerance: number;
  matrices: {
    electricBoundaryBasis: ComplexMatrix;
    inverseElectricBoundaryBasis: ComplexMatrix;
    propagationDiagonal: ComplexMatrix;
    electricFieldPropagationOperator: ComplexMatrix;
  };
  residuals: {
    leftInverseResidual: number;
    rightInverseResidual: number;
    modalPropagationSimilarityResidual: number;
    modalBasisEigenResidual: number;
    modalBasisGramIdentityResidual: number;
    modalBasisExpectedEigenvalueResidual: number | null;
    modalBasisExpectedEigenvalueMatchingResidual: number | null;
    maxPropagationMagnitude: number;
    maxElectricBasisConditionNumber: number;
    illConditionedElectricModeCount: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-205-biorthogonal-modal-basis" | "RCWA-215-interface-boundary-matching" | "RCWA-220-2d-layer-smatrix" | "RCWA-230-2d-stack-validation">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dBoundaryBasisDiagnosticLimitations = [
  "This checks whether the 2D vector RCWA electric modal basis is invertible enough for boundary matching.",
  "It constructs W, W^-1, and W*X*W^-1 propagation in the electric modal coefficient space.",
  "It is not a complete 2D layer S-matrix because magnetic/admittance basis construction, interface matching, mode sorting, and Redheffer stacking remain gated."
] as const;

export function diagnoseVectorRcwa2dBoundaryBasis(spec: VectorRcwa2dBoundaryBasisDiagnosticSpec): VectorRcwa2dBoundaryBasisDiagnostic {
  const modeBasis = diagnoseVectorRcwa2dModeBasis(spec);
  const inverseTolerance = spec.inverseTolerance ?? spec.eigensolverTolerance ?? spec.tolerance ?? 1e-9;
  const electricBoundaryBasis = modeBasis.matrices.normalizedElectricEigenvectors;
  const inverseElectricBoundaryBasis = invertComplexMatrix(electricBoundaryBasis);
  const propagationDiagonal = modeBasis.matrices.propagationDiagonal;
  const electricFieldPropagationOperator = multiplyComplexMatrices(
    multiplyComplexMatrices(electricBoundaryBasis, propagationDiagonal),
    inverseElectricBoundaryBasis
  );
  const identity = identityComplexMatrix(modeBasis.vectorBlockSize);
  const leftInverseResidual = maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(inverseElectricBoundaryBasis, electricBoundaryBasis), identity));
  const rightInverseResidual = maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(electricBoundaryBasis, inverseElectricBoundaryBasis), identity));
  const modalPropagationSimilarityResidual = maxComplexMatrixAbs(subtractComplexMatrices(
    multiplyComplexMatrices(electricFieldPropagationOperator, electricBoundaryBasis),
    multiplyComplexMatrices(electricBoundaryBasis, propagationDiagonal)
  ));
  const electricConditionNumbers = modalConditionNumbersFor(electricBoundaryBasis, inverseElectricBoundaryBasis);
  const modalConditionThreshold = modalConditionWarningThreshold(inverseTolerance);
  const residuals = {
    leftInverseResidual,
    rightInverseResidual,
    modalPropagationSimilarityResidual,
    modalBasisEigenResidual: modeBasis.residuals.maxModeEigenResidual,
    modalBasisGramIdentityResidual: modeBasis.residuals.gramIdentityResidual,
    modalBasisExpectedEigenvalueResidual: modeBasis.residuals.maxExpectedEigenvalueResidual,
    modalBasisExpectedEigenvalueMatchingResidual: modeBasis.residuals.maxExpectedEigenvalueMatchingResidual,
    maxPropagationMagnitude: modeBasis.residuals.maxPropagationMagnitude,
    maxElectricBasisConditionNumber: Math.max(...electricConditionNumbers),
    illConditionedElectricModeCount: electricConditionNumbers.filter((conditionNumber) => conditionNumber > modalConditionThreshold).length
  };
  const warnings = [
    ...modeBasis.warnings,
    ...residualWarnings(residuals, inverseTolerance)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dBoundaryBasisDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-boundary-basis-diagnostic.v0" as const,
    method: "electric-modal-basis-inverse-and-propagation-similarity" as const,
    modeBasisDiagnosticHash: modeBasis.resultHash,
    assemblyKind: modeBasis.assemblyKind,
    homogeneousMaterialId: modeBasis.homogeneousMaterialId,
    vectorBlockSize: modeBasis.vectorBlockSize,
    thicknessM: spec.thicknessM,
    inverseTolerance,
    matrices: {
      electricBoundaryBasis,
      inverseElectricBoundaryBasis,
      propagationDiagonal,
      electricFieldPropagationOperator
    },
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-205-biorthogonal-modal-basis" as const,
      "RCWA-215-interface-boundary-matching" as const,
      "RCWA-220-2d-layer-smatrix" as const,
      "RCWA-230-2d-stack-validation" as const
    ],
    limitations: [...vectorRcwa2dBoundaryBasisDiagnosticLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      matrices: {
        electricBoundaryBasis: roundComplexMatrix(draft.matrices.electricBoundaryBasis),
        inverseElectricBoundaryBasis: roundComplexMatrix(draft.matrices.inverseElectricBoundaryBasis),
        propagationDiagonal: roundComplexMatrix(draft.matrices.propagationDiagonal),
        electricFieldPropagationOperator: roundComplexMatrix(draft.matrices.electricFieldPropagationOperator)
      },
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function residualWarnings(residuals: VectorRcwa2dBoundaryBasisDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.leftInverseResidual > tolerance) {
    warnings.push(`left modal-basis inverse residual ${residuals.leftInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.rightInverseResidual > tolerance) {
    warnings.push(`right modal-basis inverse residual ${residuals.rightInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.modalPropagationSimilarityResidual > tolerance) {
    warnings.push(`modal propagation similarity residual ${residuals.modalPropagationSimilarityResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (!Number.isFinite(residuals.maxElectricBasisConditionNumber) || residuals.illConditionedElectricModeCount > 0) {
    warnings.push(`${residuals.illConditionedElectricModeCount} electric boundary-basis modes exceed condition threshold ${modalConditionWarningThreshold(tolerance).toExponential(3)}.`);
  }
  return warnings;
}

function modalConditionNumbersFor(basis: ComplexMatrix, inverseBasis: ComplexMatrix): number[] {
  const size = basis[0]?.length ?? 0;
  return Array.from({ length: size }, (_, index) => vectorNorm(column(basis, index)) * vectorNorm(inverseBasis[index] ?? []));
}

function vectorNorm(values: readonly { re: number; im: number }[]): number {
  return Math.sqrt(values.reduce((sum, value) => sum + value.re * value.re + value.im * value.im, 0));
}

function column(matrix: ComplexMatrix, col: number) {
  return matrix.map((row) => row[col]!);
}

function modalConditionWarningThreshold(tolerance: number): number {
  return 1 / Math.sqrt(Math.max(tolerance, 1e-15));
}

function identityComplexMatrix(size: number): ComplexMatrix {
  const output = zeroComplexMatrix(size, size);
  for (let index = 0; index < size; index += 1) output[index]![index] = { re: 1, im: 0 };
  return output;
}

function roundResiduals(residuals: VectorRcwa2dBoundaryBasisDiagnostic["residuals"]): VectorRcwa2dBoundaryBasisDiagnostic["residuals"] {
  return {
    leftInverseResidual: round(residuals.leftInverseResidual),
    rightInverseResidual: round(residuals.rightInverseResidual),
    modalPropagationSimilarityResidual: round(residuals.modalPropagationSimilarityResidual),
    modalBasisEigenResidual: round(residuals.modalBasisEigenResidual),
    modalBasisGramIdentityResidual: round(residuals.modalBasisGramIdentityResidual),
    modalBasisExpectedEigenvalueResidual: residuals.modalBasisExpectedEigenvalueResidual === null ? null : round(residuals.modalBasisExpectedEigenvalueResidual),
    modalBasisExpectedEigenvalueMatchingResidual: residuals.modalBasisExpectedEigenvalueMatchingResidual === null ? null : round(residuals.modalBasisExpectedEigenvalueMatchingResidual),
    maxPropagationMagnitude: round(residuals.maxPropagationMagnitude),
    maxElectricBasisConditionNumber: round(residuals.maxElectricBasisConditionNumber),
    illConditionedElectricModeCount: residuals.illConditionedElectricModeCount
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
