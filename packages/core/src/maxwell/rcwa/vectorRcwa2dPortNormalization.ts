import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs2, cdiv, complex, cround, type Complex } from "../complex";
import { zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import {
  maxComplexMatrixAbs,
  multiplyComplexMatrices,
  subtractComplexMatrices
} from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dAdmittanceBasis,
  type VectorRcwa2dAdmittanceBasisDiagnostic
} from "./vectorRcwa2dAdmittanceBasis";
import {
  diagnoseVectorRcwa2dLayerSMatrix,
  type VectorRcwa2dLayerSMatrixDiagnosticSpec,
  type VectorRcwa2dLayerSMatrixDiagnostic
} from "./vectorRcwa2dLayerSMatrix";
import type { VectorRcwa2dInterfaceScatteringBlocks } from "./vectorRcwa2dInterfaceMatching";

export type VectorRcwa2dPortNormalizationDiagnosticSpec = VectorRcwa2dLayerSMatrixDiagnosticSpec & {
  portTolerance?: number;
};

export type VectorRcwa2dPortNormalizationDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dPortNormalizationDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-port-normalization-diagnostic.v0";
  method: "modal-electric-magnetic-column-norm-scaling";
  layerSMatrixHash: string;
  assemblyKind: VectorRcwa2dLayerSMatrixDiagnostic["assemblyKind"];
  vectorBlockSize: number;
  portTolerance: number;
  portScales: {
    left: number[];
    right: number[];
  };
  matrices: {
    leftScale: ComplexMatrix;
    rightScale: ComplexMatrix;
    inverseLeftScale: ComplexMatrix;
    inverseRightScale: ComplexMatrix;
  };
  normalizedScattering: VectorRcwa2dInterfaceScatteringBlocks;
  residuals: {
    minPortScale: number;
    maxPortScale: number;
    leftScaleInverseResidual: number;
    rightScaleInverseResidual: number;
    selfLayerNormalizedReflectionResidual: number | null;
    selfLayerNormalizedTransmissionResidual: number | null;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-225-power-port-normalization" | "RCWA-230-2d-stack-validation" | "RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dPortNormalizationLimitations = [
  "This applies deterministic modal port scaling from electric/magnetic column norms to a 2D vector layer S-matrix.",
  "It preserves homogeneous self-layer propagation invariants under the scaling transform.",
  "It is not final physical power normalization; Poynting-flux port signs, diffraction-order fields, stack validation, and external 2D benchmarks remain gated."
] as const;

export function diagnoseVectorRcwa2dPortNormalization(spec: VectorRcwa2dPortNormalizationDiagnosticSpec): VectorRcwa2dPortNormalizationDiagnostic {
  const layer = diagnoseVectorRcwa2dLayerSMatrix({ ...spec, includeModeSortingEvidence: false });
  const leftBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.leftExterior);
  const rightBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.rightExterior);
  const portTolerance = spec.portTolerance ?? spec.tolerance ?? 1e-9;
  validateCompatibleSize(layer.vectorBlockSize, leftBasis.vectorBlockSize, rightBasis.vectorBlockSize);
  const leftScales = portScales(leftBasis);
  const rightScales = portScales(rightBasis);
  const leftScale = diagonalFrom(leftScales);
  const rightScale = diagonalFrom(rightScales);
  const inverseLeftScale = inverseDiagonalFrom(leftScales);
  const inverseRightScale = inverseDiagonalFrom(rightScales);
  const normalizedScattering = {
    s11: multiplyComplexMatrices(multiplyComplexMatrices(inverseLeftScale, layer.scattering.s11), leftScale),
    s12: multiplyComplexMatrices(multiplyComplexMatrices(inverseLeftScale, layer.scattering.s12), rightScale),
    s21: multiplyComplexMatrices(multiplyComplexMatrices(inverseRightScale, layer.scattering.s21), leftScale),
    s22: multiplyComplexMatrices(multiplyComplexMatrices(inverseRightScale, layer.scattering.s22), rightScale)
  };
  const identity = identityComplexMatrix(layer.vectorBlockSize);
  const allScales = [...leftScales, ...rightScales];
  const residuals = {
    minPortScale: Math.min(...allScales),
    maxPortScale: Math.max(...allScales),
    leftScaleInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(inverseLeftScale, leftScale), identity)),
    rightScaleInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(inverseRightScale, rightScale), identity)),
    selfLayerNormalizedReflectionResidual: layer.assemblyKind === "homogeneous-self-layer"
      ? Math.max(maxComplexMatrixAbs(normalizedScattering.s11), maxComplexMatrixAbs(normalizedScattering.s22))
      : null,
    selfLayerNormalizedTransmissionResidual: layer.assemblyKind === "homogeneous-self-layer"
      ? Math.max(
          maxComplexMatrixAbs(subtractComplexMatrices(normalizedScattering.s12, layer.scattering.s12)),
          maxComplexMatrixAbs(subtractComplexMatrices(normalizedScattering.s21, layer.scattering.s21))
        )
      : null
  };
  const warnings = [
    ...layer.warnings,
    ...residualWarnings(residuals, portTolerance),
    ...patternedWarnings(layer.assemblyKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dPortNormalizationDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-port-normalization-diagnostic.v0" as const,
    method: "modal-electric-magnetic-column-norm-scaling" as const,
    layerSMatrixHash: layer.resultHash,
    assemblyKind: layer.assemblyKind,
    vectorBlockSize: layer.vectorBlockSize,
    portTolerance,
    portScales: {
      left: leftScales,
      right: rightScales
    },
    matrices: {
      leftScale,
      rightScale,
      inverseLeftScale,
      inverseRightScale
    },
    normalizedScattering,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-225-power-port-normalization" as const,
      "RCWA-230-2d-stack-validation" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dPortNormalizationLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      portScales: {
        left: draft.portScales.left.map(round),
        right: draft.portScales.right.map(round)
      },
      matrices: {
        leftScale: roundComplexMatrix(draft.matrices.leftScale),
        rightScale: roundComplexMatrix(draft.matrices.rightScale),
        inverseLeftScale: roundComplexMatrix(draft.matrices.inverseLeftScale),
        inverseRightScale: roundComplexMatrix(draft.matrices.inverseRightScale)
      },
      normalizedScattering: roundScattering(draft.normalizedScattering),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function portScales(basis: VectorRcwa2dAdmittanceBasisDiagnostic): number[] {
  return Array.from({ length: basis.vectorBlockSize }, (_, col) => {
    let normSquared = 0;
    for (let row = 0; row < basis.vectorBlockSize; row += 1) {
      normSquared += cabs2(basis.matrices.electricBoundaryBasis[row]![col]!);
      normSquared += cabs2(basis.matrices.magneticBoundaryBasis[row]![col]!);
    }
    return Math.sqrt(Math.max(normSquared, 1e-30));
  });
}

function diagonalFrom(values: readonly number[]): ComplexMatrix {
  const matrix = zeroComplexMatrix(values.length, values.length);
  for (let index = 0; index < values.length; index += 1) matrix[index]![index] = complex(values[index]!);
  return matrix;
}

function inverseDiagonalFrom(values: readonly number[]): ComplexMatrix {
  const matrix = zeroComplexMatrix(values.length, values.length);
  for (let index = 0; index < values.length; index += 1) matrix[index]![index] = cdiv(complex(1), complex(values[index]!));
  return matrix;
}

function identityComplexMatrix(size: number): ComplexMatrix {
  const output = zeroComplexMatrix(size, size);
  for (let index = 0; index < size; index += 1) output[index]![index] = complex(1);
  return output;
}

function validateCompatibleSize(layer: number, left: number, right: number): void {
  if (layer !== left || layer !== right) throw new Error(`2D port normalization requires matching modal sizes, got ${left}, ${layer}, ${right}`);
}

function residualWarnings(residuals: VectorRcwa2dPortNormalizationDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.minPortScale <= 0 || !Number.isFinite(residuals.minPortScale)) warnings.push("Port scaling encountered a nonpositive or nonfinite modal scale.");
  if (residuals.leftScaleInverseResidual > tolerance) warnings.push(`left port-scale inverse residual ${residuals.leftScaleInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightScaleInverseResidual > tolerance) warnings.push(`right port-scale inverse residual ${residuals.rightScaleInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfLayerNormalizedReflectionResidual !== null && residuals.selfLayerNormalizedReflectionResidual > tolerance) warnings.push(`normalized self-layer reflection residual ${residuals.selfLayerNormalizedReflectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfLayerNormalizedTransmissionResidual !== null && residuals.selfLayerNormalizedTransmissionResidual > tolerance) warnings.push(`normalized self-layer transmission residual ${residuals.selfLayerNormalizedTransmissionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dLayerSMatrixDiagnostic["assemblyKind"]): string[] {
  if (kind !== "patterned-or-truncated-layer") return [];
  return ["Patterned port-normalized S-matrix remains diagnostic-only until physical power normalization, order fields, and external benchmarks are implemented."];
}

function roundScattering(scattering: VectorRcwa2dInterfaceScatteringBlocks): VectorRcwa2dInterfaceScatteringBlocks {
  return {
    s11: roundComplexMatrix(scattering.s11),
    s12: roundComplexMatrix(scattering.s12),
    s21: roundComplexMatrix(scattering.s21),
    s22: roundComplexMatrix(scattering.s22)
  };
}

function roundResiduals(residuals: VectorRcwa2dPortNormalizationDiagnostic["residuals"]): VectorRcwa2dPortNormalizationDiagnostic["residuals"] {
  return {
    minPortScale: round(residuals.minPortScale),
    maxPortScale: round(residuals.maxPortScale),
    leftScaleInverseResidual: round(residuals.leftScaleInverseResidual),
    rightScaleInverseResidual: round(residuals.rightScaleInverseResidual),
    selfLayerNormalizedReflectionResidual: residuals.selfLayerNormalizedReflectionResidual === null ? null : round(residuals.selfLayerNormalizedReflectionResidual),
    selfLayerNormalizedTransmissionResidual: residuals.selfLayerNormalizedTransmissionResidual === null ? null : round(residuals.selfLayerNormalizedTransmissionResidual)
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
