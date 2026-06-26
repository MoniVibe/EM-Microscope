import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cdiv, complex, cround, type Complex } from "../complex";
import { zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import {
  addComplexMatrices,
  invertComplexMatrix,
  maxComplexMatrixAbs,
  multiplyComplexMatrices,
  subtractComplexMatrices
} from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dModeBasis,
  type VectorRcwa2dModeBasisDiagnosticSpec
} from "./vectorRcwa2dModeBasis";
import { assembleVectorRcwa2dOperator } from "./vectorRcwa2dOperator";

export type VectorRcwa2dAdmittanceBasisDiagnosticSpec = VectorRcwa2dModeBasisDiagnosticSpec & {
  admittanceTolerance?: number;
};

export type VectorRcwa2dAdmittanceBasisDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dAdmittanceBasisDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-admittance-basis-diagnostic.v0";
  method: "magnetic-basis-from-qw-over-kz";
  operatorAssemblyHash: string;
  modeBasisDiagnosticHash: string;
  assemblyKind: "homogeneous" | "patterned-or-truncated";
  homogeneousMaterialId: string | null;
  vectorBlockSize: number;
  admittanceTolerance: number;
  matrices: {
    electricBoundaryBasis: ComplexMatrix;
    inverseElectricBoundaryBasis: ComplexMatrix;
    magneticBoundaryBasis: ComplexMatrix;
    inverseMagneticBoundaryBasis: ComplexMatrix;
    normalizedKzDiagonal: ComplexMatrix;
  };
  residuals: {
    qElectricToMagneticResidual: number;
    pMagneticToElectricResidual: number;
    electricLeftInverseResidual: number;
    electricRightInverseResidual: number;
    magneticLeftInverseResidual: number;
    magneticRightInverseResidual: number;
    modalBasisEigenResidual: number;
    modalBasisExpectedEigenvalueResidual: number | null;
    modalBasisExpectedEigenvalueMatchingResidual: number | null;
    maxPropagationMagnitude: number;
    maxElectricBasisConditionNumber: number;
    maxMagneticBasisConditionNumber: number;
    illConditionedElectricModeCount: number;
    illConditionedMagneticModeCount: number;
    nearZeroKzModeCount: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-205-biorthogonal-modal-basis" | "RCWA-215-interface-boundary-matching" | "RCWA-220-2d-layer-smatrix" | "RCWA-230-2d-stack-validation">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dAdmittanceBasisDiagnosticLimitations = [
  "This constructs the magnetic/admittance companion basis V = Q*W*kz^-1 for the 2D vector RCWA modal basis.",
  "It exposes electric and magnetic dual bases and checks W^-1 W, V^-1 V, Q*W = V*kz, and P*V = -W*kz algebraic residuals before any interface matching is attempted.",
  "It is not a complete 2D layer S-matrix because biorthogonal normalization, incident/reflected/transmitted mode sorting, interface matching, and Redheffer stacking remain gated."
] as const;

export function diagnoseVectorRcwa2dAdmittanceBasis(spec: VectorRcwa2dAdmittanceBasisDiagnosticSpec): VectorRcwa2dAdmittanceBasisDiagnostic {
  const operator = assembleVectorRcwa2dOperator(spec);
  const modeBasis = diagnoseVectorRcwa2dModeBasis(spec);
  const admittanceTolerance = spec.admittanceTolerance ?? spec.eigensolverTolerance ?? spec.tolerance ?? 1e-9;
  const electricBoundaryBasis = modeBasis.matrices.normalizedElectricEigenvectors;
  const inverseElectricBoundaryBasis = invertComplexMatrix(electricBoundaryBasis);
  const normalizedKzDiagonal = diagonalFrom(modeBasis.modes.map((mode) => mode.normalizedKz));
  const inverseKzDiagonal = inverseDiagonalFrom(modeBasis.modes.map((mode) => mode.normalizedKz), admittanceTolerance);
  const qTimesElectric = multiplyComplexMatrices(operator.matrices.q, electricBoundaryBasis);
  const magneticBoundaryBasis = multiplyComplexMatrices(qTimesElectric, inverseKzDiagonal);
  const inverseMagneticBoundaryBasis = invertComplexMatrix(magneticBoundaryBasis);
  const qElectricToMagneticResidual = maxComplexMatrixAbs(subtractComplexMatrices(
    qTimesElectric,
    multiplyComplexMatrices(magneticBoundaryBasis, normalizedKzDiagonal)
  ));
  const pMagneticToElectricResidual = maxComplexMatrixAbs(addComplexMatrices(
    multiplyComplexMatrices(operator.matrices.p, magneticBoundaryBasis),
    multiplyComplexMatrices(electricBoundaryBasis, normalizedKzDiagonal)
  ));
  const identity = identityComplexMatrix(modeBasis.vectorBlockSize);
  const electricConditionNumbers = modalConditionNumbersFor(electricBoundaryBasis, inverseElectricBoundaryBasis);
  const magneticConditionNumbers = modalConditionNumbersFor(magneticBoundaryBasis, inverseMagneticBoundaryBasis);
  const modalConditionThreshold = modalConditionWarningThreshold(admittanceTolerance);
  const residuals = {
    qElectricToMagneticResidual,
    pMagneticToElectricResidual,
    electricLeftInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(inverseElectricBoundaryBasis, electricBoundaryBasis), identity)),
    electricRightInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(electricBoundaryBasis, inverseElectricBoundaryBasis), identity)),
    magneticLeftInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(inverseMagneticBoundaryBasis, magneticBoundaryBasis), identity)),
    magneticRightInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(magneticBoundaryBasis, inverseMagneticBoundaryBasis), identity)),
    modalBasisEigenResidual: modeBasis.residuals.maxModeEigenResidual,
    modalBasisExpectedEigenvalueResidual: modeBasis.residuals.maxExpectedEigenvalueResidual,
    modalBasisExpectedEigenvalueMatchingResidual: modeBasis.residuals.maxExpectedEigenvalueMatchingResidual,
    maxPropagationMagnitude: modeBasis.residuals.maxPropagationMagnitude,
    maxElectricBasisConditionNumber: Math.max(...electricConditionNumbers),
    maxMagneticBasisConditionNumber: Math.max(...magneticConditionNumbers),
    illConditionedElectricModeCount: electricConditionNumbers.filter((conditionNumber) => conditionNumber > modalConditionThreshold).length,
    illConditionedMagneticModeCount: magneticConditionNumbers.filter((conditionNumber) => conditionNumber > modalConditionThreshold).length,
    nearZeroKzModeCount: modeBasis.modes.filter((mode) => cabs(mode.normalizedKz) <= admittanceTolerance).length
  };
  const warnings = [
    ...modeBasis.warnings,
    ...residualWarnings(residuals, admittanceTolerance)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dAdmittanceBasisDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-admittance-basis-diagnostic.v0" as const,
    method: "magnetic-basis-from-qw-over-kz" as const,
    operatorAssemblyHash: operator.resultHash,
    modeBasisDiagnosticHash: modeBasis.resultHash,
    assemblyKind: modeBasis.assemblyKind,
    homogeneousMaterialId: modeBasis.homogeneousMaterialId,
    vectorBlockSize: modeBasis.vectorBlockSize,
    admittanceTolerance,
    matrices: {
      electricBoundaryBasis,
      inverseElectricBoundaryBasis,
      magneticBoundaryBasis,
      inverseMagneticBoundaryBasis,
      normalizedKzDiagonal
    },
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-205-biorthogonal-modal-basis" as const,
      "RCWA-215-interface-boundary-matching" as const,
      "RCWA-220-2d-layer-smatrix" as const,
      "RCWA-230-2d-stack-validation" as const
    ],
    limitations: [...vectorRcwa2dAdmittanceBasisDiagnosticLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      matrices: {
        electricBoundaryBasis: roundComplexMatrix(draft.matrices.electricBoundaryBasis),
        inverseElectricBoundaryBasis: roundComplexMatrix(draft.matrices.inverseElectricBoundaryBasis),
        magneticBoundaryBasis: roundComplexMatrix(draft.matrices.magneticBoundaryBasis),
        inverseMagneticBoundaryBasis: roundComplexMatrix(draft.matrices.inverseMagneticBoundaryBasis),
        normalizedKzDiagonal: roundComplexMatrix(draft.matrices.normalizedKzDiagonal)
      },
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function residualWarnings(residuals: VectorRcwa2dAdmittanceBasisDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.nearZeroKzModeCount > 0) {
    warnings.push(`${residuals.nearZeroKzModeCount} modes have near-zero kz and cannot safely form V = Q*W*kz^-1.`);
  }
  if (residuals.qElectricToMagneticResidual > tolerance) {
    warnings.push(`Q/W magnetic-basis residual ${residuals.qElectricToMagneticResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.pMagneticToElectricResidual > tolerance) {
    warnings.push(`P/V electric-basis residual ${residuals.pMagneticToElectricResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.electricLeftInverseResidual > tolerance) {
    warnings.push(`left electric-basis inverse residual ${residuals.electricLeftInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.electricRightInverseResidual > tolerance) {
    warnings.push(`right electric-basis inverse residual ${residuals.electricRightInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.magneticLeftInverseResidual > tolerance) {
    warnings.push(`left magnetic-basis inverse residual ${residuals.magneticLeftInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (residuals.magneticRightInverseResidual > tolerance) {
    warnings.push(`right magnetic-basis inverse residual ${residuals.magneticRightInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  }
  if (!Number.isFinite(residuals.maxElectricBasisConditionNumber) || residuals.illConditionedElectricModeCount > 0) {
    warnings.push(`${residuals.illConditionedElectricModeCount} electric admittance modes exceed basis condition threshold ${modalConditionWarningThreshold(tolerance).toExponential(3)}.`);
  }
  if (!Number.isFinite(residuals.maxMagneticBasisConditionNumber) || residuals.illConditionedMagneticModeCount > 0) {
    warnings.push(`${residuals.illConditionedMagneticModeCount} magnetic admittance modes exceed basis condition threshold ${modalConditionWarningThreshold(tolerance).toExponential(3)}.`);
  }
  return warnings;
}

function modalConditionNumbersFor(basis: ComplexMatrix, inverseBasis: ComplexMatrix): number[] {
  const size = basis[0]?.length ?? 0;
  return Array.from({ length: size }, (_, index) => vectorNorm(column(basis, index)) * vectorNorm(inverseBasis[index] ?? []));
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

function diagonalFrom(values: readonly Complex[]): ComplexMatrix {
  const matrix = zeroComplexMatrix(values.length, values.length);
  for (let index = 0; index < values.length; index += 1) matrix[index]![index] = values[index]!;
  return matrix;
}

function inverseDiagonalFrom(values: readonly Complex[], tolerance: number): ComplexMatrix {
  const matrix = zeroComplexMatrix(values.length, values.length);
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index]!;
    matrix[index]![index] = cabs(value) <= tolerance ? complex(0) : cdiv(complex(1), value);
  }
  return matrix;
}

function identityComplexMatrix(size: number): ComplexMatrix {
  const output = zeroComplexMatrix(size, size);
  for (let index = 0; index < size; index += 1) output[index]![index] = complex(1);
  return output;
}

function roundResiduals(residuals: VectorRcwa2dAdmittanceBasisDiagnostic["residuals"]): VectorRcwa2dAdmittanceBasisDiagnostic["residuals"] {
  return {
    qElectricToMagneticResidual: round(residuals.qElectricToMagneticResidual),
    pMagneticToElectricResidual: round(residuals.pMagneticToElectricResidual),
    electricLeftInverseResidual: round(residuals.electricLeftInverseResidual),
    electricRightInverseResidual: round(residuals.electricRightInverseResidual),
    magneticLeftInverseResidual: round(residuals.magneticLeftInverseResidual),
    magneticRightInverseResidual: round(residuals.magneticRightInverseResidual),
    modalBasisEigenResidual: round(residuals.modalBasisEigenResidual),
    modalBasisExpectedEigenvalueResidual: residuals.modalBasisExpectedEigenvalueResidual === null ? null : round(residuals.modalBasisExpectedEigenvalueResidual),
    modalBasisExpectedEigenvalueMatchingResidual: residuals.modalBasisExpectedEigenvalueMatchingResidual === null ? null : round(residuals.modalBasisExpectedEigenvalueMatchingResidual),
    maxPropagationMagnitude: round(residuals.maxPropagationMagnitude),
    maxElectricBasisConditionNumber: round(residuals.maxElectricBasisConditionNumber),
    maxMagneticBasisConditionNumber: round(residuals.maxMagneticBasisConditionNumber),
    illConditionedElectricModeCount: residuals.illConditionedElectricModeCount,
    illConditionedMagneticModeCount: residuals.illConditionedMagneticModeCount,
    nearZeroKzModeCount: residuals.nearZeroKzModeCount
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
