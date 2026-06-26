import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cround } from "../complex";
import { zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import {
  cascadeScatteringMatricesWithDiagnostics,
  maxComplexMatrixAbs,
  subtractComplexMatrices,
  type RcwaScatteringMatrix
} from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dLiAdmittanceBasis,
  type VectorRcwa2dLiAdmittanceBasisDiagnostic,
  type VectorRcwa2dLiAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dLiAdmittanceBasis";
import {
  diagnoseVectorRcwa2dLiBiorthogonalInterfaceMatchingFromBases,
  type VectorRcwa2dLiBiorthogonalInterfaceMatchingDiagnostic
} from "./vectorRcwa2dLiBiorthogonalInterfaceMatching";
import type { VectorRcwa2dInterfaceScatteringBlocks } from "./vectorRcwa2dInterfaceMatching";
import { diagnoseVectorRcwa2dLiModeBasis } from "./vectorRcwa2dLiModeBasis";

export type VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnosticSpec = {
  id: string;
  label: string;
  leftExterior: VectorRcwa2dLiAdmittanceBasisDiagnosticSpec;
  layer: VectorRcwa2dLiAdmittanceBasisDiagnosticSpec;
  rightExterior: VectorRcwa2dLiAdmittanceBasisDiagnosticSpec;
  liBiorthogonalLayerTolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalLayerSMatrixDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-li-biorthogonal-layer-smatrix-diagnostic.v0";
  method: "li-dual-projected-interface-propagation-interface-redheffer";
  assemblyKind: "homogeneous-self-layer" | "homogeneous-layer" | "patterned-or-truncated-layer";
  vectorBlockSize: number;
  liBiorthogonalLayerTolerance: number;
  leftInterfaceHash: string;
  rightInterfaceHash: string;
  layerLiModeBasisHash: string;
  scattering: VectorRcwa2dInterfaceScatteringBlocks;
  residuals: {
    leftProjectedInterfaceResidual: number;
    rightProjectedInterfaceResidual: number;
    leftInterfaceDirectAgreementResidual: number;
    rightInterfaceDirectAgreementResidual: number;
    maxDirectReferenceInterfaceConditionNumber: number;
    maxProjectedInterfaceConditionNumber: number;
    maxRedhefferDenominatorConditionNumber: number;
    modalBasisMismatchResidual: number;
    selfLayerReflectionResidual: number | null;
    selfLayerTransmissionResidual: number | null;
    propagationPassivityExcess: number;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks" | "RCWA-270-li-layer-smatrix" | "RCWA-280-li-stack-validation">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dLiBiorthogonalLayerSMatrixLimitations = [
  "This composes a finite Li-factorized 2D vector RCWA layer from dual-projected left/right interface solves and Li modal propagation.",
  "It validates homogeneous self-layers as zero-reflection with transmission equal to the Li modal propagation diagonal and reports Redheffer denominator conditioning.",
  "Patterned Li finite-layer S-matrices remain diagnostic-only until source-projected order fields, stack validation, and external 2D benchmarks validate the layer solve."
] as const;

export function diagnoseVectorRcwa2dLiBiorthogonalLayerSMatrix(
  spec: VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnosticSpec
): VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnostic {
  const leftBasis = diagnoseVectorRcwa2dLiAdmittanceBasis(spec.leftExterior);
  const layerBasis = diagnoseVectorRcwa2dLiAdmittanceBasis(spec.layer);
  const rightBasis = diagnoseVectorRcwa2dLiAdmittanceBasis(spec.rightExterior);
  validateCompatibleSizes(leftBasis.vectorBlockSize, layerBasis.vectorBlockSize, rightBasis.vectorBlockSize);
  const size = layerBasis.vectorBlockSize;
  const liBiorthogonalLayerTolerance = spec.liBiorthogonalLayerTolerance
    ?? Math.max(leftBasis.admittanceTolerance, layerBasis.admittanceTolerance, rightBasis.admittanceTolerance);
  const layerModeBasis = diagnoseVectorRcwa2dLiModeBasis(spec.layer);
  const leftInterface = diagnoseVectorRcwa2dLiBiorthogonalInterfaceMatchingFromBases({
    id: `${spec.id}-left-interface`,
    label: `${spec.label} left interface`,
    left: leftBasis,
    right: layerBasis,
    biorthogonalInterfaceTolerance: liBiorthogonalLayerTolerance
  });
  const rightInterface = diagnoseVectorRcwa2dLiBiorthogonalInterfaceMatchingFromBases({
    id: `${spec.id}-right-interface`,
    label: `${spec.label} right interface`,
    left: layerBasis,
    right: rightBasis,
    biorthogonalInterfaceTolerance: liBiorthogonalLayerTolerance
  });
  const propagation = propagationScattering(size, layerModeBasis.matrices.propagationDiagonal);
  const cascade = cascadeScatteringMatricesWithDiagnostics(size, [
    scatteringMatrixFrom(leftInterface.scattering, size),
    propagation,
    scatteringMatrixFrom(rightInterface.scattering, size)
  ]);
  const combined = cascade.scattering;
  const scattering = {
    s11: combined.s11,
    s12: combined.s12,
    s21: combined.s21,
    s22: combined.s22
  };
  const modalBasisMismatchResidual = basisMismatchResidual(leftBasis, layerBasis, rightBasis);
  const homogeneousSelfLayer = modalBasisMismatchResidual <= liBiorthogonalLayerTolerance
    && leftBasis.assemblyKind === "homogeneous"
    && layerBasis.assemblyKind === "homogeneous"
    && rightBasis.assemblyKind === "homogeneous";
  const assemblyKind = leftBasis.assemblyKind === "homogeneous" && layerBasis.assemblyKind === "homogeneous" && rightBasis.assemblyKind === "homogeneous"
    ? homogeneousSelfLayer ? "homogeneous-self-layer" as const : "homogeneous-layer" as const
    : "patterned-or-truncated-layer" as const;
  const residuals = {
    leftProjectedInterfaceResidual: projectedInterfaceResidual(leftInterface),
    rightProjectedInterfaceResidual: projectedInterfaceResidual(rightInterface),
    leftInterfaceDirectAgreementResidual: leftInterface.residuals.referenceScatteringResidual,
    rightInterfaceDirectAgreementResidual: rightInterface.residuals.referenceScatteringResidual,
    maxDirectReferenceInterfaceConditionNumber: Math.max(
      leftInterface.residuals.directReferenceSystemConditionNumber,
      rightInterface.residuals.directReferenceSystemConditionNumber
    ),
    maxProjectedInterfaceConditionNumber: Math.max(
      leftInterface.residuals.leftProjectedSystemConditionNumber,
      leftInterface.residuals.rightProjectedSystemConditionNumber,
      rightInterface.residuals.leftProjectedSystemConditionNumber,
      rightInterface.residuals.rightProjectedSystemConditionNumber
    ),
    maxRedhefferDenominatorConditionNumber: cascade.maxRedhefferDenominatorConditionNumber,
    modalBasisMismatchResidual,
    selfLayerReflectionResidual: homogeneousSelfLayer
      ? Math.max(maxComplexMatrixAbs(scattering.s11), maxComplexMatrixAbs(scattering.s22))
      : null,
    selfLayerTransmissionResidual: homogeneousSelfLayer
      ? Math.max(
          maxComplexMatrixAbs(subtractComplexMatrices(scattering.s12, layerModeBasis.matrices.propagationDiagonal)),
          maxComplexMatrixAbs(subtractComplexMatrices(scattering.s21, layerModeBasis.matrices.propagationDiagonal))
        )
      : null,
    propagationPassivityExcess: Math.max(0, layerModeBasis.residuals.maxPropagationMagnitude - 1),
    patternedProductionBlocker: assemblyKind === "patterned-or-truncated-layer" ? 1 : 0
  };
  const warnings = [
    ...prefixedWarnings("left-interface", leftInterface.warnings),
    ...prefixedWarnings("right-interface", rightInterface.warnings),
    ...residualWarnings(residuals, liBiorthogonalLayerTolerance),
    ...patternedWarnings(assemblyKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiBiorthogonalLayerSMatrixDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-li-biorthogonal-layer-smatrix-diagnostic.v0" as const,
    method: "li-dual-projected-interface-propagation-interface-redheffer" as const,
    assemblyKind,
    vectorBlockSize: size,
    liBiorthogonalLayerTolerance,
    leftInterfaceHash: leftInterface.resultHash,
    rightInterfaceHash: rightInterface.resultHash,
    layerLiModeBasisHash: layerModeBasis.resultHash,
    scattering,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const,
      "RCWA-270-li-layer-smatrix" as const,
      "RCWA-280-li-stack-validation" as const
    ],
    limitations: [...vectorRcwa2dLiBiorthogonalLayerSMatrixLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      scattering: roundScattering(draft.scattering),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

function projectedInterfaceResidual(diagnostic: VectorRcwa2dLiBiorthogonalInterfaceMatchingDiagnostic): number {
  return Math.max(diagnostic.residuals.leftProjectedEquationResidual, diagnostic.residuals.rightProjectedEquationResidual);
}

function propagationScattering(size: number, propagationDiagonal: ComplexMatrix): RcwaScatteringMatrix {
  return {
    size,
    s11: zeroComplexMatrix(size, size),
    s12: propagationDiagonal,
    s21: propagationDiagonal,
    s22: zeroComplexMatrix(size, size)
  };
}

function scatteringMatrixFrom(blocks: VectorRcwa2dInterfaceScatteringBlocks, size: number): RcwaScatteringMatrix {
  return { size, ...blocks };
}

function basisMismatchResidual(
  left: VectorRcwa2dLiAdmittanceBasisDiagnostic,
  layer: VectorRcwa2dLiAdmittanceBasisDiagnostic,
  right: VectorRcwa2dLiAdmittanceBasisDiagnostic
): number {
  return Math.max(
    maxComplexMatrixAbs(subtractComplexMatrices(left.matrices.electricBoundaryBasis, layer.matrices.electricBoundaryBasis)),
    maxComplexMatrixAbs(subtractComplexMatrices(right.matrices.electricBoundaryBasis, layer.matrices.electricBoundaryBasis)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.matrices.magneticBoundaryBasis, layer.matrices.magneticBoundaryBasis)),
    maxComplexMatrixAbs(subtractComplexMatrices(right.matrices.magneticBoundaryBasis, layer.matrices.magneticBoundaryBasis))
  );
}

function validateCompatibleSizes(left: number, layer: number, right: number): void {
  if (left !== layer || right !== layer) throw new Error(`2D Li biorthogonal layer S-matrix requires matching modal sizes, got ${left}, ${layer}, ${right}`);
}

function prefixedWarnings(prefix: string, warnings: readonly string[]): string[] {
  return warnings.map((warning) => `${prefix}: ${warning}`);
}

function residualWarnings(
  residuals: VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnostic["residuals"],
  tolerance: number
): string[] {
  const warnings: string[] = [];
  if (residuals.leftProjectedInterfaceResidual > tolerance) warnings.push(`left Li biorthogonal interface residual ${residuals.leftProjectedInterfaceResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightProjectedInterfaceResidual > tolerance) warnings.push(`right Li biorthogonal interface residual ${residuals.rightProjectedInterfaceResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.leftInterfaceDirectAgreementResidual > tolerance) warnings.push(`left Li biorthogonal/direct interface residual ${residuals.leftInterfaceDirectAgreementResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightInterfaceDirectAgreementResidual > tolerance) warnings.push(`right Li biorthogonal/direct interface residual ${residuals.rightInterfaceDirectAgreementResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxDirectReferenceInterfaceConditionNumber) || residuals.maxDirectReferenceInterfaceConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max Li biorthogonal layer direct-reference interface condition estimate ${residuals.maxDirectReferenceInterfaceConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxProjectedInterfaceConditionNumber) || residuals.maxProjectedInterfaceConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max Li biorthogonal layer projected interface condition estimate ${residuals.maxProjectedInterfaceConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxRedhefferDenominatorConditionNumber) || residuals.maxRedhefferDenominatorConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max Li biorthogonal layer Redheffer denominator condition estimate ${residuals.maxRedhefferDenominatorConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (residuals.selfLayerReflectionResidual !== null && residuals.selfLayerReflectionResidual > tolerance) warnings.push(`Li biorthogonal self-layer reflection residual ${residuals.selfLayerReflectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfLayerTransmissionResidual !== null && residuals.selfLayerTransmissionResidual > tolerance) warnings.push(`Li biorthogonal self-layer transmission residual ${residuals.selfLayerTransmissionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.propagationPassivityExcess > tolerance) warnings.push(`Li biorthogonal layer propagation passivity excess ${residuals.propagationPassivityExcess.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnostic["assemblyKind"]): string[] {
  if (kind !== "patterned-or-truncated-layer") return [];
  return ["Patterned Li biorthogonal finite-layer S-matrix is diagnostic-only until source-projected patterned order fields and external order benchmarks validate the layer solve."];
}

function roundScattering(scattering: VectorRcwa2dInterfaceScatteringBlocks): VectorRcwa2dInterfaceScatteringBlocks {
  return {
    s11: roundComplexMatrix(scattering.s11),
    s12: roundComplexMatrix(scattering.s12),
    s21: roundComplexMatrix(scattering.s21),
    s22: roundComplexMatrix(scattering.s22)
  };
}

function roundResiduals(
  residuals: VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnostic["residuals"]
): VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnostic["residuals"] {
  return {
    leftProjectedInterfaceResidual: round(residuals.leftProjectedInterfaceResidual),
    rightProjectedInterfaceResidual: round(residuals.rightProjectedInterfaceResidual),
    leftInterfaceDirectAgreementResidual: round(residuals.leftInterfaceDirectAgreementResidual),
    rightInterfaceDirectAgreementResidual: round(residuals.rightInterfaceDirectAgreementResidual),
    maxDirectReferenceInterfaceConditionNumber: round(residuals.maxDirectReferenceInterfaceConditionNumber),
    maxProjectedInterfaceConditionNumber: round(residuals.maxProjectedInterfaceConditionNumber),
    maxRedhefferDenominatorConditionNumber: round(residuals.maxRedhefferDenominatorConditionNumber),
    modalBasisMismatchResidual: round(residuals.modalBasisMismatchResidual),
    selfLayerReflectionResidual: residuals.selfLayerReflectionResidual === null ? null : round(residuals.selfLayerReflectionResidual),
    selfLayerTransmissionResidual: residuals.selfLayerTransmissionResidual === null ? null : round(residuals.selfLayerTransmissionResidual),
    propagationPassivityExcess: round(residuals.propagationPassivityExcess),
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  if (!Number.isFinite(value)) return value;
  return Number(value.toFixed(12));
}

function interfaceConditionWarningThreshold(tolerance: number): number {
  return 1 / Math.sqrt(Math.max(tolerance, 1e-15));
}
