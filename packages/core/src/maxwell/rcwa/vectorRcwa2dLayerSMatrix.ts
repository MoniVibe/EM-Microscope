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
  diagnoseVectorRcwa2dAdmittanceBasis,
  type VectorRcwa2dAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dAdmittanceBasis";
import { diagnoseVectorRcwa2dModeBasis } from "./vectorRcwa2dModeBasis";
import {
  diagnoseVectorRcwa2dInterfaceMatchingFromBases,
  type VectorRcwa2dInterfaceMatchingDiagnostic,
  type VectorRcwa2dInterfaceScatteringBlocks
} from "./vectorRcwa2dInterfaceMatching";
import { diagnoseVectorRcwa2dModeSortingFromDiagnostics } from "./vectorRcwa2dModeSorting";

export type VectorRcwa2dLayerSMatrixDiagnosticSpec = {
  id: string;
  label: string;
  leftExterior: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  layer: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  rightExterior: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  tolerance?: number;
  includeModeSortingEvidence?: boolean;
};

export type VectorRcwa2dLayerSMatrixDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dLayerSMatrixDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-layer-smatrix-diagnostic.v0";
  method: "interface-propagation-interface-redheffer";
  assemblyKind: "homogeneous-self-layer" | "homogeneous-layer" | "patterned-or-truncated-layer";
  vectorBlockSize: number;
  tolerance: number;
  leftInterfaceHash: string;
  rightInterfaceHash: string;
  layerModeBasisHash: string;
  modeSortingHashes: string[];
  scattering: VectorRcwa2dInterfaceScatteringBlocks;
  residuals: {
    leftInterfaceResidual: number;
    rightInterfaceResidual: number;
    maxInterfaceSystemConditionNumber: number;
    maxRedhefferDenominatorConditionNumber: number;
    maxModeSortingPermutationResidual: number;
    maxModeSortingEigenResidual: number;
    maxModeSortingHomogeneousTwoModesResidual: number | null;
    maxModeSortingHomogeneousSpectrumMatchingResidual: number | null;
    modalBasisMismatchResidual: number;
    selfLayerReflectionResidual: number | null;
    selfLayerTransmissionResidual: number | null;
    propagationPassivityExcess: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-220-2d-layer-smatrix" | "RCWA-225-port-normalization" | "RCWA-230-2d-stack-validation" | "RCWA-240-patterned-order-fields">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dLayerSMatrixLimitations = [
  "This composes one 2D vector RCWA finite layer from left interface, layer propagation, and right interface scattering matrices.",
  "It validates homogeneous self-layers as zero-reflection with transmission equal to the modal propagation diagonal and reports mode sorting plus Redheffer denominator conditioning for the internal cascade.",
  "Patterned layers consume deterministic mode-sorting diagnostics but remain diagnostic-only until port normalization, source-projected order fields, stack validation, and external 2D benchmarks validate patterned layer solves."
] as const;

export function diagnoseVectorRcwa2dLayerSMatrix(spec: VectorRcwa2dLayerSMatrixDiagnosticSpec): VectorRcwa2dLayerSMatrixDiagnostic {
  const media = [spec.leftExterior, spec.layer, spec.rightExterior];
  const leftBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.leftExterior);
  const layerBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.layer);
  const rightBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.rightExterior);
  const bases = [leftBasis, layerBasis, rightBasis];
  validateCompatibleSizes(leftBasis.vectorBlockSize, layerBasis.vectorBlockSize, rightBasis.vectorBlockSize);
  const size = layerBasis.vectorBlockSize;
  const tolerance = spec.tolerance ?? Math.max(leftBasis.admittanceTolerance, layerBasis.admittanceTolerance, rightBasis.admittanceTolerance);
  const includeModeSortingEvidence = spec.includeModeSortingEvidence ?? true;
  const mediaModeBases = includeModeSortingEvidence ? media.map((medium) => diagnoseVectorRcwa2dModeBasis(medium)) : null;
  const layerModeBasis = mediaModeBases ? mediaModeBases[1]! : diagnoseVectorRcwa2dModeBasis(spec.layer);
  const modeSortings = mediaModeBases
    ? bases.map((basis, index) => diagnoseVectorRcwa2dModeSortingFromDiagnostics({
        id: `${spec.id}-mode-sorting-${index}`,
        label: `${spec.label} mode sorting ${index}`,
        admittance: basis,
        modeBasis: mediaModeBases[index]!,
        sortingTolerance: tolerance
      }))
    : [];
  const leftInterface = diagnoseVectorRcwa2dInterfaceMatchingFromBases({
    id: `${spec.id}-left-interface`,
    label: `${spec.label} left interface`,
    left: leftBasis,
    right: layerBasis,
    tolerance
  });
  const rightInterface = diagnoseVectorRcwa2dInterfaceMatchingFromBases({
    id: `${spec.id}-right-interface`,
    label: `${spec.label} right interface`,
    left: layerBasis,
    right: rightBasis,
    tolerance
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
  const homogeneousSelfLayer = modalBasisMismatchResidual <= tolerance
    && leftBasis.assemblyKind === "homogeneous"
    && layerBasis.assemblyKind === "homogeneous"
    && rightBasis.assemblyKind === "homogeneous";
  const residuals = {
    leftInterfaceResidual: leftInterface.residuals.interfaceEquationResidual,
    rightInterfaceResidual: rightInterface.residuals.interfaceEquationResidual,
    maxInterfaceSystemConditionNumber: Math.max(
      leftInterface.residuals.interfaceSystemConditionNumber,
      rightInterface.residuals.interfaceSystemConditionNumber
    ),
    maxRedhefferDenominatorConditionNumber: cascade.maxRedhefferDenominatorConditionNumber,
    maxModeSortingPermutationResidual: modeSortings.length ? Math.max(...modeSortings.map((sorting) => sorting.residuals.sortedPermutationResidual)) : 0,
    maxModeSortingEigenResidual: modeSortings.length ? Math.max(...modeSortings.map((sorting) => sorting.residuals.maxModeEigenResidual)) : 0,
    maxModeSortingHomogeneousTwoModesResidual: nullableMax(modeSortings.map((sorting) => sorting.residuals.homogeneousTwoModesPerHarmonicResidual)),
    maxModeSortingHomogeneousSpectrumMatchingResidual: nullableMax(modeSortings.map((sorting) => sorting.residuals.maxExpectedEigenvalueMatchingResidual)),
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
    propagationPassivityExcess: Math.max(0, layerModeBasis.residuals.maxPropagationMagnitude - 1)
  };
  const assemblyKind = leftBasis.assemblyKind === "homogeneous" && layerBasis.assemblyKind === "homogeneous" && rightBasis.assemblyKind === "homogeneous"
    ? homogeneousSelfLayer ? "homogeneous-self-layer" as const : "homogeneous-layer" as const
    : "patterned-or-truncated-layer" as const;
  const warnings = [
    ...modeSortings.flatMap((sorting, index) => prefixedWarnings(`mode-sorting-${index}`, sorting.warnings)),
    ...prefixedWarnings("left-interface", leftInterface.warnings),
    ...prefixedWarnings("right-interface", rightInterface.warnings),
    ...residualWarnings(residuals, tolerance),
    ...patternedWarnings(assemblyKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLayerSMatrixDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-layer-smatrix-diagnostic.v0" as const,
    method: "interface-propagation-interface-redheffer" as const,
    assemblyKind,
    vectorBlockSize: size,
    tolerance,
    leftInterfaceHash: leftInterface.resultHash,
    rightInterfaceHash: rightInterface.resultHash,
    layerModeBasisHash: layerModeBasis.resultHash,
    modeSortingHashes: modeSortings.map((sorting) => sorting.resultHash),
    scattering,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-220-2d-layer-smatrix" as const,
      "RCWA-225-port-normalization" as const,
      "RCWA-230-2d-stack-validation" as const,
      "RCWA-240-patterned-order-fields" as const
    ],
    limitations: [...vectorRcwa2dLayerSMatrixLimitations]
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
  left: ReturnType<typeof diagnoseVectorRcwa2dAdmittanceBasis>,
  layer: ReturnType<typeof diagnoseVectorRcwa2dAdmittanceBasis>,
  right: ReturnType<typeof diagnoseVectorRcwa2dAdmittanceBasis>
): number {
  return Math.max(
    maxComplexMatrixAbs(subtractComplexMatrices(left.matrices.electricBoundaryBasis, layer.matrices.electricBoundaryBasis)),
    maxComplexMatrixAbs(subtractComplexMatrices(right.matrices.electricBoundaryBasis, layer.matrices.electricBoundaryBasis)),
    maxComplexMatrixAbs(subtractComplexMatrices(left.matrices.magneticBoundaryBasis, layer.matrices.magneticBoundaryBasis)),
    maxComplexMatrixAbs(subtractComplexMatrices(right.matrices.magneticBoundaryBasis, layer.matrices.magneticBoundaryBasis))
  );
}

function validateCompatibleSizes(left: number, layer: number, right: number): void {
  if (left !== layer || right !== layer) throw new Error(`2D layer S-matrix requires matching modal sizes, got ${left}, ${layer}, ${right}`);
}

function nullableMax(values: ReadonlyArray<number | null>): number | null {
  const finite = values.filter((value): value is number => value !== null);
  return finite.length ? Math.max(...finite) : null;
}

function prefixedWarnings(prefix: string, warnings: readonly string[]): string[] {
  return warnings.map((warning) => `${prefix}: ${warning}`);
}

function residualWarnings(residuals: VectorRcwa2dLayerSMatrixDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.leftInterfaceResidual > tolerance) warnings.push(`left interface residual ${residuals.leftInterfaceResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightInterfaceResidual > tolerance) warnings.push(`right interface residual ${residuals.rightInterfaceResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxInterfaceSystemConditionNumber) || residuals.maxInterfaceSystemConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max layer interface system condition estimate ${residuals.maxInterfaceSystemConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (!Number.isFinite(residuals.maxRedhefferDenominatorConditionNumber) || residuals.maxRedhefferDenominatorConditionNumber > interfaceConditionWarningThreshold(tolerance)) warnings.push(`max layer Redheffer denominator condition estimate ${residuals.maxRedhefferDenominatorConditionNumber.toExponential(3)} exceeds threshold ${interfaceConditionWarningThreshold(tolerance).toExponential(3)}.`);
  if (residuals.maxModeSortingPermutationResidual > 0) warnings.push("layer mode sorting did not produce a complete permutation.");
  if (residuals.maxModeSortingEigenResidual > tolerance) warnings.push(`layer mode-sorting eigen residual ${residuals.maxModeSortingEigenResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.maxModeSortingHomogeneousTwoModesResidual !== null && residuals.maxModeSortingHomogeneousTwoModesResidual > 0) warnings.push("homogeneous layer mode sorting did not find exactly two vector modes per harmonic.");
  if (residuals.maxModeSortingHomogeneousSpectrumMatchingResidual !== null && residuals.maxModeSortingHomogeneousSpectrumMatchingResidual > tolerance) warnings.push(`homogeneous layer mode-sorting spectrum residual ${residuals.maxModeSortingHomogeneousSpectrumMatchingResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfLayerReflectionResidual !== null && residuals.selfLayerReflectionResidual > tolerance) warnings.push(`self-layer reflection residual ${residuals.selfLayerReflectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfLayerTransmissionResidual !== null && residuals.selfLayerTransmissionResidual > tolerance) warnings.push(`self-layer transmission residual ${residuals.selfLayerTransmissionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.propagationPassivityExcess > tolerance) warnings.push(`layer propagation passivity excess ${residuals.propagationPassivityExcess.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dLayerSMatrixDiagnostic["assemblyKind"]): string[] {
  if (kind !== "patterned-or-truncated-layer") return [];
  return ["Patterned finite-layer S-matrices consume deterministic mode-sorting diagnostics but remain diagnostic-only until port normalization, source-projected order fields, stack validation, and external 2D benchmarks validate patterned layer solves."];
}

function roundScattering(scattering: VectorRcwa2dInterfaceScatteringBlocks): VectorRcwa2dInterfaceScatteringBlocks {
  return {
    s11: roundComplexMatrix(scattering.s11),
    s12: roundComplexMatrix(scattering.s12),
    s21: roundComplexMatrix(scattering.s21),
    s22: roundComplexMatrix(scattering.s22)
  };
}

function roundResiduals(residuals: VectorRcwa2dLayerSMatrixDiagnostic["residuals"]): VectorRcwa2dLayerSMatrixDiagnostic["residuals"] {
  return {
    leftInterfaceResidual: round(residuals.leftInterfaceResidual),
    rightInterfaceResidual: round(residuals.rightInterfaceResidual),
    maxInterfaceSystemConditionNumber: round(residuals.maxInterfaceSystemConditionNumber),
    maxRedhefferDenominatorConditionNumber: round(residuals.maxRedhefferDenominatorConditionNumber),
    maxModeSortingPermutationResidual: round(residuals.maxModeSortingPermutationResidual),
    maxModeSortingEigenResidual: round(residuals.maxModeSortingEigenResidual),
    maxModeSortingHomogeneousTwoModesResidual: residuals.maxModeSortingHomogeneousTwoModesResidual === null ? null : round(residuals.maxModeSortingHomogeneousTwoModesResidual),
    maxModeSortingHomogeneousSpectrumMatchingResidual: residuals.maxModeSortingHomogeneousSpectrumMatchingResidual === null ? null : round(residuals.maxModeSortingHomogeneousSpectrumMatchingResidual),
    modalBasisMismatchResidual: round(residuals.modalBasisMismatchResidual),
    selfLayerReflectionResidual: residuals.selfLayerReflectionResidual === null ? null : round(residuals.selfLayerReflectionResidual),
    selfLayerTransmissionResidual: residuals.selfLayerTransmissionResidual === null ? null : round(residuals.selfLayerTransmissionResidual),
    propagationPassivityExcess: round(residuals.propagationPassivityExcess)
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
