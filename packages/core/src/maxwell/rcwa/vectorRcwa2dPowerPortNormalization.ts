import { fnv1a64, stableStringify } from "../../scene/hashScene";
import { cabs, cadd, cconj, cdiv, cmul, complex, cround, cscale, csub, type Complex } from "../complex";
import { zeroComplexMatrix, type ComplexMatrix } from "./rcwaMath";
import {
  invertComplexMatrix,
  maxComplexMatrixAbs,
  multiplyComplexMatrices,
  subtractComplexMatrices
} from "./scatteringMatrix";
import {
  diagnoseVectorRcwa2dAdmittanceBasis,
  type VectorRcwa2dAdmittanceBasisDiagnostic
} from "./vectorRcwa2dAdmittanceBasis";
import {
  diagnoseVectorRcwa2dLiAdmittanceBasis,
  type VectorRcwa2dLiAdmittanceBasisDiagnostic
} from "./vectorRcwa2dLiAdmittanceBasis";
import {
  diagnoseVectorRcwa2dLiBiorthogonalStackSMatrix,
  type VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic,
  type VectorRcwa2dLiBiorthogonalStackSMatrixDiagnosticSpec
} from "./vectorRcwa2dLiBiorthogonalStackSMatrix";
import {
  diagnoseVectorRcwa2dLayerSMatrix,
  type VectorRcwa2dLayerSMatrixDiagnostic,
  type VectorRcwa2dLayerSMatrixDiagnosticSpec
} from "./vectorRcwa2dLayerSMatrix";
import type { VectorRcwa2dInterfaceScatteringBlocks } from "./vectorRcwa2dInterfaceMatching";
import {
  diagnoseVectorRcwa2dStackSMatrix,
  type VectorRcwa2dStackSMatrixDiagnostic,
  type VectorRcwa2dStackSMatrixDiagnosticSpec
} from "./vectorRcwa2dStackSMatrix";

export type VectorRcwa2dPowerPortNormalizationDiagnosticSpec = VectorRcwa2dLayerSMatrixDiagnosticSpec & {
  powerTolerance?: number;
};

export type VectorRcwa2dPowerPortStackNormalizationDiagnosticSpec = VectorRcwa2dStackSMatrixDiagnosticSpec & {
  powerTolerance?: number;
};

export type VectorRcwa2dPowerPortStackNormalizationFromDiagnosticsInput = {
  id: string;
  label: string;
  stack: VectorRcwa2dStackSMatrixDiagnostic;
  leftBasis: VectorRcwa2dAdmittanceBasisDiagnostic;
  rightBasis: VectorRcwa2dAdmittanceBasisDiagnostic;
  powerTolerance?: number;
};

export type VectorRcwa2dLiPowerPortStackNormalizationDiagnosticSpec = VectorRcwa2dLiBiorthogonalStackSMatrixDiagnosticSpec & {
  powerTolerance?: number;
};

export type VectorRcwa2dPowerPortSideDiagnostic = {
  complexFluxDiagonal: Complex[];
  signedPowerFlux: number[];
  absolutePowerFlux: number[];
  basisColumnScales: number[];
  propagatingPowerModeCount: number;
  zeroRealPowerModeCount: number;
  normalizedFluxOffDiagonalResidual: number;
  propagatingUnitPowerResidual: number;
  maxPropagatingImaginaryFlux: number;
  minBasisColumnScale: number;
  maxBasisColumnScale: number;
};

export type VectorRcwa2dPowerPortNormalizationDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dPowerPortNormalizationDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-power-port-normalization-diagnostic.v0";
  method: "discrete-poynting-flux-port-scaling";
  layerSMatrixHash: string;
  leftAdmittanceBasisHash: string;
  rightAdmittanceBasisHash: string;
  assemblyKind: VectorRcwa2dLayerSMatrixDiagnostic["assemblyKind"];
  vectorBlockSize: number;
  scalarHarmonicCount: number;
  powerTolerance: number;
  left: VectorRcwa2dPowerPortSideDiagnostic;
  right: VectorRcwa2dPowerPortSideDiagnostic;
  matrices: {
    leftFluxGram: ComplexMatrix;
    rightFluxGram: ComplexMatrix;
    normalizedLeftFluxGram: ComplexMatrix;
    normalizedRightFluxGram: ComplexMatrix;
    leftBasisTransform: ComplexMatrix;
    rightBasisTransform: ComplexMatrix;
    inverseLeftBasisTransform: ComplexMatrix;
    inverseRightBasisTransform: ComplexMatrix;
  };
  powerNormalizedScattering: VectorRcwa2dInterfaceScatteringBlocks;
  residuals: {
    leftTransformInverseResidual: number;
    rightTransformInverseResidual: number;
    leftPropagatingUnitPowerResidual: number;
    rightPropagatingUnitPowerResidual: number;
    leftFluxOffDiagonalResidual: number;
    rightFluxOffDiagonalResidual: number;
    selfLayerPowerReflectionResidual: number | null;
    selfLayerPowerTransmissionResidual: number | null;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-230-2d-stack-validation" | "RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export type VectorRcwa2dPowerPortStackNormalizationDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dPowerPortStackNormalizationDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-power-port-stack-normalization-diagnostic.v0";
  method: "exterior-poynting-flux-port-scaling-stack-smatrix";
  stackSMatrixHash: string;
  leftAdmittanceBasisHash: string;
  rightAdmittanceBasisHash: string;
  stackKind: VectorRcwa2dStackSMatrixDiagnostic["stackKind"];
  layerCount: number;
  vectorBlockSize: number;
  scalarHarmonicCount: number;
  powerTolerance: number;
  left: VectorRcwa2dPowerPortSideDiagnostic;
  right: VectorRcwa2dPowerPortSideDiagnostic;
  matrices: {
    leftFluxGram: ComplexMatrix;
    rightFluxGram: ComplexMatrix;
    normalizedLeftFluxGram: ComplexMatrix;
    normalizedRightFluxGram: ComplexMatrix;
    leftBasisTransform: ComplexMatrix;
    rightBasisTransform: ComplexMatrix;
    inverseLeftBasisTransform: ComplexMatrix;
    inverseRightBasisTransform: ComplexMatrix;
  };
  powerNormalizedScattering: VectorRcwa2dInterfaceScatteringBlocks;
  residuals: {
    leftTransformInverseResidual: number;
    rightTransformInverseResidual: number;
    leftPropagatingUnitPowerResidual: number;
    rightPropagatingUnitPowerResidual: number;
    leftFluxOffDiagonalResidual: number;
    rightFluxOffDiagonalResidual: number;
    selfStackPowerReflectionResidual: number | null;
    selfStackPowerTransmissionResidual: number | null;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-230-2d-stack-validation" | "RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks">;
  limitations: string[];
  resultHash: string;
};

export type VectorRcwa2dLiPowerPortStackNormalizationDiagnostic = {
  schema: "emmicro.maxwell.rcwa.vector2dLiPowerPortStackNormalizationDiagnostic.v1";
  id: string;
  label: string;
  status: "pass" | "warning";
  solverVersion: "emmicro.rcwa-2d.vector-li-power-port-stack-normalization-diagnostic.v0";
  method: "li-exterior-poynting-flux-port-scaling-stack-smatrix";
  liStackSMatrixHash: string;
  leftLiAdmittanceBasisHash: string;
  rightLiAdmittanceBasisHash: string;
  stackKind: VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic["stackKind"];
  layerCount: number;
  vectorBlockSize: number;
  scalarHarmonicCount: number;
  powerTolerance: number;
  left: VectorRcwa2dPowerPortSideDiagnostic;
  right: VectorRcwa2dPowerPortSideDiagnostic;
  matrices: {
    leftFluxGram: ComplexMatrix;
    rightFluxGram: ComplexMatrix;
    normalizedLeftFluxGram: ComplexMatrix;
    normalizedRightFluxGram: ComplexMatrix;
    leftBasisTransform: ComplexMatrix;
    rightBasisTransform: ComplexMatrix;
    inverseLeftBasisTransform: ComplexMatrix;
    inverseRightBasisTransform: ComplexMatrix;
  };
  powerNormalizedScattering: VectorRcwa2dInterfaceScatteringBlocks;
  residuals: {
    leftTransformInverseResidual: number;
    rightTransformInverseResidual: number;
    leftPropagatingUnitPowerResidual: number;
    rightPropagatingUnitPowerResidual: number;
    leftFluxOffDiagonalResidual: number;
    rightFluxOffDiagonalResidual: number;
    selfStackPowerReflectionResidual: number | null;
    selfStackPowerTransmissionResidual: number | null;
    patternedProductionBlocker: number;
  };
  warnings: string[];
  blockedUntil: Array<"RCWA-240-patterned-order-fields" | "RCWA-250-external-2d-benchmarks" | "RCWA-280-li-stack-validation" | "RCWA-290-li-source-to-order-validation">;
  limitations: string[];
  resultHash: string;
};

export const vectorRcwa2dPowerPortNormalizationLimitations = [
  "This computes a discrete z-directed Poynting-flux Gram matrix from the transverse electric and magnetic RCWA modal bases.",
  "Propagating real-power modal columns are scaled to unit absolute Poynting flux; zero-real-flux evanescent modes are left unscaled and reported separately.",
  "Patterned production use still requires stable mode sorting, patterned order-field extraction, stack validation, and external crossed-grating benchmarks."
] as const;

export const vectorRcwa2dPowerPortStackNormalizationLimitations = [
  "This applies the physical Poynting-flux port scaling to the exterior ports of a multilayer 2D vector RCWA stack S-matrix.",
  "Homogeneous self-stacks validate as zero-reflection with power-normalized transmission preserving the raw stack propagation response.",
  "Patterned stack use remains diagnostic-only until source-to-order fields and external crossed-grating benchmarks validate the normalized stack contract."
] as const;

export const vectorRcwa2dLiPowerPortStackNormalizationLimitations = [
  "This applies physical Poynting-flux port scaling to the exterior ports of the Li-factorized biorthogonal 2D stack S-matrix.",
  "Homogeneous Li self-stacks validate as zero-reflection with power-normalized transmission preserving the raw Li stack propagation response.",
  "Patterned Li stack use remains diagnostic-only until Li source-to-order fields and external crossed-grating benchmarks validate the normalized stack contract."
] as const;

export function diagnoseVectorRcwa2dPowerPortNormalization(
  spec: VectorRcwa2dPowerPortNormalizationDiagnosticSpec
): VectorRcwa2dPowerPortNormalizationDiagnostic {
  const layer = diagnoseVectorRcwa2dLayerSMatrix({ ...spec, includeModeSortingEvidence: false });
  const leftBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.leftExterior);
  const rightBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.rightExterior);
  validateCompatibleSize(layer.vectorBlockSize, leftBasis.vectorBlockSize, rightBasis.vectorBlockSize);
  const powerTolerance = spec.powerTolerance ?? spec.tolerance ?? 1e-9;
  const left = analyzePowerPortSide(leftBasis, powerTolerance);
  const right = analyzePowerPortSide(rightBasis, powerTolerance);
  const inverseLeftBasisTransform = invertComplexMatrix(left.basisTransform);
  const inverseRightBasisTransform = invertComplexMatrix(right.basisTransform);
  const powerNormalizedScattering = {
    s11: multiplyComplexMatrices(multiplyComplexMatrices(inverseLeftBasisTransform, layer.scattering.s11), left.basisTransform),
    s12: multiplyComplexMatrices(multiplyComplexMatrices(inverseLeftBasisTransform, layer.scattering.s12), right.basisTransform),
    s21: multiplyComplexMatrices(multiplyComplexMatrices(inverseRightBasisTransform, layer.scattering.s21), left.basisTransform),
    s22: multiplyComplexMatrices(multiplyComplexMatrices(inverseRightBasisTransform, layer.scattering.s22), right.basisTransform)
  };
  const identity = identityComplexMatrix(layer.vectorBlockSize);
  const residuals = {
    leftTransformInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(inverseLeftBasisTransform, left.basisTransform), identity)),
    rightTransformInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(inverseRightBasisTransform, right.basisTransform), identity)),
    leftPropagatingUnitPowerResidual: left.propagatingUnitPowerResidual,
    rightPropagatingUnitPowerResidual: right.propagatingUnitPowerResidual,
    leftFluxOffDiagonalResidual: left.normalizedFluxOffDiagonalResidual,
    rightFluxOffDiagonalResidual: right.normalizedFluxOffDiagonalResidual,
    selfLayerPowerReflectionResidual: layer.assemblyKind === "homogeneous-self-layer"
      ? Math.max(maxComplexMatrixAbs(powerNormalizedScattering.s11), maxComplexMatrixAbs(powerNormalizedScattering.s22))
      : null,
    selfLayerPowerTransmissionResidual: layer.assemblyKind === "homogeneous-self-layer"
      ? Math.max(
          maxComplexMatrixAbs(subtractComplexMatrices(powerNormalizedScattering.s12, layer.scattering.s12)),
          maxComplexMatrixAbs(subtractComplexMatrices(powerNormalizedScattering.s21, layer.scattering.s21))
        )
      : null
  };
  const warnings = [
    ...layer.warnings,
    ...sideWarnings("left", left, powerTolerance),
    ...sideWarnings("right", right, powerTolerance),
    ...residualWarnings(residuals, powerTolerance),
    ...patternedWarnings(layer.assemblyKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dPowerPortNormalizationDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-power-port-normalization-diagnostic.v0" as const,
    method: "discrete-poynting-flux-port-scaling" as const,
    layerSMatrixHash: layer.resultHash,
    leftAdmittanceBasisHash: leftBasis.resultHash,
    rightAdmittanceBasisHash: rightBasis.resultHash,
    assemblyKind: layer.assemblyKind,
    vectorBlockSize: layer.vectorBlockSize,
    scalarHarmonicCount: layer.vectorBlockSize / 2,
    powerTolerance,
    left,
    right,
    matrices: {
      leftFluxGram: left.fluxGram,
      rightFluxGram: right.fluxGram,
      normalizedLeftFluxGram: left.normalizedFluxGram,
      normalizedRightFluxGram: right.normalizedFluxGram,
      leftBasisTransform: left.basisTransform,
      rightBasisTransform: right.basisTransform,
      inverseLeftBasisTransform,
      inverseRightBasisTransform
    },
    powerNormalizedScattering,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-230-2d-stack-validation" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dPowerPortNormalizationLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      left: roundSide(draft.left),
      right: roundSide(draft.right),
      matrices: {
        leftFluxGram: roundComplexMatrix(draft.matrices.leftFluxGram),
        rightFluxGram: roundComplexMatrix(draft.matrices.rightFluxGram),
        normalizedLeftFluxGram: roundComplexMatrix(draft.matrices.normalizedLeftFluxGram),
        normalizedRightFluxGram: roundComplexMatrix(draft.matrices.normalizedRightFluxGram),
        leftBasisTransform: roundComplexMatrix(draft.matrices.leftBasisTransform),
        rightBasisTransform: roundComplexMatrix(draft.matrices.rightBasisTransform),
        inverseLeftBasisTransform: roundComplexMatrix(draft.matrices.inverseLeftBasisTransform),
        inverseRightBasisTransform: roundComplexMatrix(draft.matrices.inverseRightBasisTransform)
      },
      powerNormalizedScattering: roundScattering(draft.powerNormalizedScattering),
      residuals: roundResiduals(draft.residuals)
    }))
  };
}

export function diagnoseVectorRcwa2dPowerPortStackNormalization(
  spec: VectorRcwa2dPowerPortStackNormalizationDiagnosticSpec
): VectorRcwa2dPowerPortStackNormalizationDiagnostic {
  const stack = diagnoseVectorRcwa2dStackSMatrix({ ...spec, includeModeSortingEvidence: false });
  const leftBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.leftExterior);
  const rightBasis = diagnoseVectorRcwa2dAdmittanceBasis(spec.rightExterior);
  return diagnoseVectorRcwa2dPowerPortStackNormalizationFromDiagnostics({
    id: spec.id,
    label: spec.label,
    stack,
    leftBasis,
    rightBasis,
    powerTolerance: spec.powerTolerance ?? spec.tolerance
  });
}

export function diagnoseVectorRcwa2dPowerPortStackNormalizationFromDiagnostics(
  input: VectorRcwa2dPowerPortStackNormalizationFromDiagnosticsInput
): VectorRcwa2dPowerPortStackNormalizationDiagnostic {
  const { stack, leftBasis, rightBasis } = input;
  validateCompatibleSize(stack.vectorBlockSize, leftBasis.vectorBlockSize, rightBasis.vectorBlockSize);
  const powerTolerance = input.powerTolerance ?? 1e-9;
  const left = analyzePowerPortSide(leftBasis, powerTolerance);
  const right = analyzePowerPortSide(rightBasis, powerTolerance);
  const inverseLeftBasisTransform = invertComplexMatrix(left.basisTransform);
  const inverseRightBasisTransform = invertComplexMatrix(right.basisTransform);
  const powerNormalizedScattering = normalizeScatteringByExteriorPowerPorts(
    stack.scattering,
    left.basisTransform,
    right.basisTransform,
    inverseLeftBasisTransform,
    inverseRightBasisTransform
  );
  const identity = identityComplexMatrix(stack.vectorBlockSize);
  const residuals = {
    leftTransformInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(inverseLeftBasisTransform, left.basisTransform), identity)),
    rightTransformInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(inverseRightBasisTransform, right.basisTransform), identity)),
    leftPropagatingUnitPowerResidual: left.propagatingUnitPowerResidual,
    rightPropagatingUnitPowerResidual: right.propagatingUnitPowerResidual,
    leftFluxOffDiagonalResidual: left.normalizedFluxOffDiagonalResidual,
    rightFluxOffDiagonalResidual: right.normalizedFluxOffDiagonalResidual,
    selfStackPowerReflectionResidual: stack.stackKind === "homogeneous-self-stack"
      ? Math.max(maxComplexMatrixAbs(powerNormalizedScattering.s11), maxComplexMatrixAbs(powerNormalizedScattering.s22))
      : null,
    selfStackPowerTransmissionResidual: stack.stackKind === "homogeneous-self-stack"
      ? Math.max(
          maxComplexMatrixAbs(subtractComplexMatrices(powerNormalizedScattering.s12, stack.scattering.s12)),
          maxComplexMatrixAbs(subtractComplexMatrices(powerNormalizedScattering.s21, stack.scattering.s21))
        )
      : null
  };
  const warnings = [
    ...stack.warnings,
    ...sideWarnings("left", left, powerTolerance),
    ...sideWarnings("right", right, powerTolerance),
    ...stackResidualWarnings(residuals, powerTolerance),
    ...patternedStackWarnings(stack.stackKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dPowerPortStackNormalizationDiagnostic.v1" as const,
    id: input.id,
    label: input.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-power-port-stack-normalization-diagnostic.v0" as const,
    method: "exterior-poynting-flux-port-scaling-stack-smatrix" as const,
    stackSMatrixHash: stack.resultHash,
    leftAdmittanceBasisHash: leftBasis.resultHash,
    rightAdmittanceBasisHash: rightBasis.resultHash,
    stackKind: stack.stackKind,
    layerCount: stack.layerCount,
    vectorBlockSize: stack.vectorBlockSize,
    scalarHarmonicCount: stack.vectorBlockSize / 2,
    powerTolerance,
    left,
    right,
    matrices: {
      leftFluxGram: left.fluxGram,
      rightFluxGram: right.fluxGram,
      normalizedLeftFluxGram: left.normalizedFluxGram,
      normalizedRightFluxGram: right.normalizedFluxGram,
      leftBasisTransform: left.basisTransform,
      rightBasisTransform: right.basisTransform,
      inverseLeftBasisTransform,
      inverseRightBasisTransform
    },
    powerNormalizedScattering,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-230-2d-stack-validation" as const,
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const
    ],
    limitations: [...vectorRcwa2dPowerPortStackNormalizationLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      left: roundSide(draft.left),
      right: roundSide(draft.right),
      matrices: {
        leftFluxGram: roundComplexMatrix(draft.matrices.leftFluxGram),
        rightFluxGram: roundComplexMatrix(draft.matrices.rightFluxGram),
        normalizedLeftFluxGram: roundComplexMatrix(draft.matrices.normalizedLeftFluxGram),
        normalizedRightFluxGram: roundComplexMatrix(draft.matrices.normalizedRightFluxGram),
        leftBasisTransform: roundComplexMatrix(draft.matrices.leftBasisTransform),
        rightBasisTransform: roundComplexMatrix(draft.matrices.rightBasisTransform),
        inverseLeftBasisTransform: roundComplexMatrix(draft.matrices.inverseLeftBasisTransform),
        inverseRightBasisTransform: roundComplexMatrix(draft.matrices.inverseRightBasisTransform)
      },
      powerNormalizedScattering: roundScattering(draft.powerNormalizedScattering),
      residuals: roundStackResiduals(draft.residuals)
    }))
  };
}

export function diagnoseVectorRcwa2dLiPowerPortStackNormalization(
  spec: VectorRcwa2dLiPowerPortStackNormalizationDiagnosticSpec
): VectorRcwa2dLiPowerPortStackNormalizationDiagnostic {
  const stack = diagnoseVectorRcwa2dLiBiorthogonalStackSMatrix(spec);
  const leftBasis = diagnoseVectorRcwa2dLiAdmittanceBasis(spec.leftExterior);
  const rightBasis = diagnoseVectorRcwa2dLiAdmittanceBasis(spec.rightExterior);
  validateCompatibleSize(stack.vectorBlockSize, leftBasis.vectorBlockSize, rightBasis.vectorBlockSize);
  const powerTolerance = spec.powerTolerance ?? spec.liBiorthogonalStackTolerance ?? 1e-9;
  const left = analyzePowerPortSide(leftBasis, powerTolerance);
  const right = analyzePowerPortSide(rightBasis, powerTolerance);
  const inverseLeftBasisTransform = invertComplexMatrix(left.basisTransform);
  const inverseRightBasisTransform = invertComplexMatrix(right.basisTransform);
  const powerNormalizedScattering = normalizeScatteringByExteriorPowerPorts(
    stack.scattering,
    left.basisTransform,
    right.basisTransform,
    inverseLeftBasisTransform,
    inverseRightBasisTransform
  );
  const identity = identityComplexMatrix(stack.vectorBlockSize);
  const residuals = {
    leftTransformInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(inverseLeftBasisTransform, left.basisTransform), identity)),
    rightTransformInverseResidual: maxComplexMatrixAbs(subtractComplexMatrices(multiplyComplexMatrices(inverseRightBasisTransform, right.basisTransform), identity)),
    leftPropagatingUnitPowerResidual: left.propagatingUnitPowerResidual,
    rightPropagatingUnitPowerResidual: right.propagatingUnitPowerResidual,
    leftFluxOffDiagonalResidual: left.normalizedFluxOffDiagonalResidual,
    rightFluxOffDiagonalResidual: right.normalizedFluxOffDiagonalResidual,
    selfStackPowerReflectionResidual: stack.stackKind === "homogeneous-self-stack"
      ? Math.max(maxComplexMatrixAbs(powerNormalizedScattering.s11), maxComplexMatrixAbs(powerNormalizedScattering.s22))
      : null,
    selfStackPowerTransmissionResidual: stack.stackKind === "homogeneous-self-stack"
      ? Math.max(
          maxComplexMatrixAbs(subtractComplexMatrices(powerNormalizedScattering.s12, stack.scattering.s12)),
          maxComplexMatrixAbs(subtractComplexMatrices(powerNormalizedScattering.s21, stack.scattering.s21))
        )
      : null,
    patternedProductionBlocker: stack.stackKind === "patterned-or-truncated-stack" ? 1 : 0
  };
  const warnings = [
    ...stack.warnings,
    ...sideWarnings("left", left, powerTolerance),
    ...sideWarnings("right", right, powerTolerance),
    ...liStackResidualWarnings(residuals, powerTolerance),
    ...patternedLiStackWarnings(stack.stackKind)
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.vector2dLiPowerPortStackNormalizationDiagnostic.v1" as const,
    id: spec.id,
    label: spec.label,
    status: warnings.length > 0 ? "warning" as const : "pass" as const,
    solverVersion: "emmicro.rcwa-2d.vector-li-power-port-stack-normalization-diagnostic.v0" as const,
    method: "li-exterior-poynting-flux-port-scaling-stack-smatrix" as const,
    liStackSMatrixHash: stack.resultHash,
    leftLiAdmittanceBasisHash: leftBasis.resultHash,
    rightLiAdmittanceBasisHash: rightBasis.resultHash,
    stackKind: stack.stackKind,
    layerCount: stack.layerCount,
    vectorBlockSize: stack.vectorBlockSize,
    scalarHarmonicCount: stack.vectorBlockSize / 2,
    powerTolerance,
    left,
    right,
    matrices: {
      leftFluxGram: left.fluxGram,
      rightFluxGram: right.fluxGram,
      normalizedLeftFluxGram: left.normalizedFluxGram,
      normalizedRightFluxGram: right.normalizedFluxGram,
      leftBasisTransform: left.basisTransform,
      rightBasisTransform: right.basisTransform,
      inverseLeftBasisTransform,
      inverseRightBasisTransform
    },
    powerNormalizedScattering,
    residuals,
    warnings,
    blockedUntil: [
      "RCWA-240-patterned-order-fields" as const,
      "RCWA-250-external-2d-benchmarks" as const,
      "RCWA-280-li-stack-validation" as const,
      "RCWA-290-li-source-to-order-validation" as const
    ],
    limitations: [...vectorRcwa2dLiPowerPortStackNormalizationLimitations]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify({
      ...draft,
      left: roundSide(draft.left),
      right: roundSide(draft.right),
      matrices: {
        leftFluxGram: roundComplexMatrix(draft.matrices.leftFluxGram),
        rightFluxGram: roundComplexMatrix(draft.matrices.rightFluxGram),
        normalizedLeftFluxGram: roundComplexMatrix(draft.matrices.normalizedLeftFluxGram),
        normalizedRightFluxGram: roundComplexMatrix(draft.matrices.normalizedRightFluxGram),
        leftBasisTransform: roundComplexMatrix(draft.matrices.leftBasisTransform),
        rightBasisTransform: roundComplexMatrix(draft.matrices.rightBasisTransform),
        inverseLeftBasisTransform: roundComplexMatrix(draft.matrices.inverseLeftBasisTransform),
        inverseRightBasisTransform: roundComplexMatrix(draft.matrices.inverseRightBasisTransform)
      },
      powerNormalizedScattering: roundScattering(draft.powerNormalizedScattering),
      residuals: roundLiStackResiduals(draft.residuals)
    }))
  };
}

type PowerPortSideWorking = VectorRcwa2dPowerPortSideDiagnostic & {
  fluxGram: ComplexMatrix;
  normalizedFluxGram: ComplexMatrix;
  basisTransform: ComplexMatrix;
};

type PowerPortBasisDiagnostic = Pick<VectorRcwa2dAdmittanceBasisDiagnostic | VectorRcwa2dLiAdmittanceBasisDiagnostic, "vectorBlockSize" | "matrices">;

function analyzePowerPortSide(basis: PowerPortBasisDiagnostic, tolerance: number): PowerPortSideWorking {
  const fluxGram = poyntingFluxGram(basis);
  const complexFluxDiagonal = fluxGram.map((row, index) => row[index]!);
  const signedPowerFlux = complexFluxDiagonal.map((value) => value.re);
  const absolutePowerFlux = signedPowerFlux.map((value) => Math.abs(value));
  const active = absolutePowerFlux.map((value) => value > tolerance);
  const basisTransform = powerOrthonormalizingTransform(fluxGram, active, tolerance);
  const basisColumnScales = columnNorms(basisTransform);
  const normalizedFluxGram = multiplyComplexMatrices(multiplyComplexMatrices(conjugateTranspose(basisTransform), fluxGram), basisTransform);
  const activeIndices = active.flatMap((value, index) => value ? [index] : []);
  const propagatingUnitPowerResidual = activeIndices.reduce((max, index) => {
    const normalizedFlux = normalizedFluxGram[index]![index]!;
    return Math.max(max, Math.abs(Math.abs(normalizedFlux.re) - 1));
  }, 0);
  const maxPropagatingImaginaryFlux = activeIndices.reduce((max, index) => Math.max(max, Math.abs(normalizedFluxGram[index]![index]!.im)), 0);
  return {
    complexFluxDiagonal,
    signedPowerFlux,
    absolutePowerFlux,
    basisColumnScales,
    propagatingPowerModeCount: activeIndices.length,
    zeroRealPowerModeCount: basis.vectorBlockSize - activeIndices.length,
    normalizedFluxOffDiagonalResidual: maxOffDiagonalAbs(normalizedFluxGram, active),
    propagatingUnitPowerResidual,
    maxPropagatingImaginaryFlux,
    minBasisColumnScale: Math.min(...basisColumnScales),
    maxBasisColumnScale: Math.max(...basisColumnScales),
    fluxGram,
    normalizedFluxGram,
    basisTransform
  };
}

function powerOrthonormalizingTransform(gram: ComplexMatrix, active: readonly boolean[], tolerance: number): ComplexMatrix {
  const size = gram.length;
  const columns: Complex[][] = [];
  const activeVectors: Complex[][] = [];
  for (let col = 0; col < size; col += 1) {
    let vector = unitVector(size, col);
    if (active[col]) {
      for (const previous of activeVectors) {
        const previousNorm = fluxInnerProduct(previous, previous, gram);
        if (cabs(previousNorm) <= tolerance) continue;
        const projection = cdiv(fluxInnerProduct(previous, vector, gram), previousNorm);
        vector = vector.map((value, index) => csub(value, cmul(previous[index]!, projection)));
      }
      const norm = fluxInnerProduct(vector, vector, gram);
      if (Math.abs(norm.re) > tolerance) {
        vector = vector.map((value) => cscale(value, 1 / Math.sqrt(Math.abs(norm.re))));
        activeVectors.push(vector);
      } else {
        vector = unitVector(size, col);
      }
    }
    columns.push(vector);
  }
  return matrixFromColumns(columns);
}

function fluxInnerProduct(left: readonly Complex[], right: readonly Complex[], gram: ComplexMatrix): Complex {
  let total = complex(0);
  for (let row = 0; row < gram.length; row += 1) {
    for (let col = 0; col < gram[row]!.length; col += 1) {
      total = cadd(total, cmul(cmul(cconj(left[row]!), gram[row]![col]!), right[col]!));
    }
  }
  return total;
}

function unitVector(size: number, activeIndex: number): Complex[] {
  return Array.from({ length: size }, (_, index) => complex(index === activeIndex ? 1 : 0));
}

function matrixFromColumns(columns: readonly (readonly Complex[])[]): ComplexMatrix {
  const size = columns.length;
  const matrix = zeroComplexMatrix(size, size);
  for (let col = 0; col < size; col += 1) {
    for (let row = 0; row < size; row += 1) matrix[row]![col] = columns[col]![row]!;
  }
  return matrix;
}

function conjugateTranspose(matrix: ComplexMatrix): ComplexMatrix {
  const rows = matrix.length;
  const cols = matrix[0]?.length ?? 0;
  const output = zeroComplexMatrix(cols, rows);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) output[col]![row] = cconj(matrix[row]![col]!);
  }
  return output;
}

function columnNorms(matrix: ComplexMatrix): number[] {
  const cols = matrix[0]?.length ?? 0;
  return Array.from({ length: cols }, (_, col) => {
    let normSquared = 0;
    for (let row = 0; row < matrix.length; row += 1) {
      const value = matrix[row]![col]!;
      normSquared += value.re * value.re + value.im * value.im;
    }
    return Math.sqrt(normSquared);
  });
}

function poyntingFluxGram(basis: PowerPortBasisDiagnostic): ComplexMatrix {
  const size = basis.vectorBlockSize;
  const scalarSize = size / 2;
  const gram = zeroComplexMatrix(size, size);
  for (let left = 0; left < size; left += 1) {
    for (let right = 0; right < size; right += 1) {
      let flux = complex(0);
      for (let harmonic = 0; harmonic < scalarSize; harmonic += 1) {
        const exLeft = basis.matrices.electricBoundaryBasis[harmonic]![left]!;
        const eyLeft = basis.matrices.electricBoundaryBasis[harmonic + scalarSize]![left]!;
        const hxRight = basis.matrices.magneticBoundaryBasis[harmonic]![right]!;
        const hyRight = basis.matrices.magneticBoundaryBasis[harmonic + scalarSize]![right]!;
        flux = cadd(flux, csub(cmul(cconj(exLeft), hyRight), cmul(cconj(eyLeft), hxRight)));
      }
      gram[left]![right] = cscale(flux, 0.5);
    }
  }
  return gram;
}

function maxOffDiagonalAbs(matrix: ComplexMatrix, active: readonly boolean[]): number {
  let max = 0;
  for (let row = 0; row < matrix.length; row += 1) {
    for (let col = 0; col < matrix[row]!.length; col += 1) {
      if (row !== col && active[row] && active[col]) max = Math.max(max, cabs(matrix[row]![col]!));
    }
  }
  return max;
}

function identityComplexMatrix(size: number): ComplexMatrix {
  const output = zeroComplexMatrix(size, size);
  for (let index = 0; index < size; index += 1) output[index]![index] = complex(1);
  return output;
}

function validateCompatibleSize(layer: number, left: number, right: number): void {
  if (layer !== left || layer !== right) throw new Error(`2D power-port normalization requires matching modal sizes, got ${left}, ${layer}, ${right}`);
}

function normalizeScatteringByExteriorPowerPorts(
  scattering: VectorRcwa2dInterfaceScatteringBlocks,
  leftBasisTransform: ComplexMatrix,
  rightBasisTransform: ComplexMatrix,
  inverseLeftBasisTransform: ComplexMatrix,
  inverseRightBasisTransform: ComplexMatrix
): VectorRcwa2dInterfaceScatteringBlocks {
  return {
    s11: multiplyComplexMatrices(multiplyComplexMatrices(inverseLeftBasisTransform, scattering.s11), leftBasisTransform),
    s12: multiplyComplexMatrices(multiplyComplexMatrices(inverseLeftBasisTransform, scattering.s12), rightBasisTransform),
    s21: multiplyComplexMatrices(multiplyComplexMatrices(inverseRightBasisTransform, scattering.s21), leftBasisTransform),
    s22: multiplyComplexMatrices(multiplyComplexMatrices(inverseRightBasisTransform, scattering.s22), rightBasisTransform)
  };
}

function sideWarnings(side: "left" | "right", diagnostic: VectorRcwa2dPowerPortSideDiagnostic, tolerance: number): string[] {
  const warnings: string[] = [];
  if (diagnostic.propagatingPowerModeCount === 0) warnings.push(`${side} port has no real-power propagating modes to normalize.`);
  if (diagnostic.zeroRealPowerModeCount > 0) warnings.push(`${side} port left ${diagnostic.zeroRealPowerModeCount} zero-real-flux modes unscaled.`);
  if (diagnostic.maxPropagatingImaginaryFlux > tolerance) warnings.push(`${side} port normalized propagating flux has imaginary residual ${diagnostic.maxPropagatingImaginaryFlux.toExponential(3)}.`);
  return warnings;
}

function residualWarnings(residuals: VectorRcwa2dPowerPortNormalizationDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.leftTransformInverseResidual > tolerance) warnings.push(`left power-port transform inverse residual ${residuals.leftTransformInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightTransformInverseResidual > tolerance) warnings.push(`right power-port transform inverse residual ${residuals.rightTransformInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.leftPropagatingUnitPowerResidual > tolerance) warnings.push(`left unit-power residual ${residuals.leftPropagatingUnitPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightPropagatingUnitPowerResidual > tolerance) warnings.push(`right unit-power residual ${residuals.rightPropagatingUnitPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.leftFluxOffDiagonalResidual > tolerance) warnings.push(`left normalized flux off-diagonal residual ${residuals.leftFluxOffDiagonalResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightFluxOffDiagonalResidual > tolerance) warnings.push(`right normalized flux off-diagonal residual ${residuals.rightFluxOffDiagonalResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfLayerPowerReflectionResidual !== null && residuals.selfLayerPowerReflectionResidual > tolerance) warnings.push(`power-normalized self-layer reflection residual ${residuals.selfLayerPowerReflectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfLayerPowerTransmissionResidual !== null && residuals.selfLayerPowerTransmissionResidual > tolerance) warnings.push(`power-normalized self-layer transmission residual ${residuals.selfLayerPowerTransmissionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function stackResidualWarnings(residuals: VectorRcwa2dPowerPortStackNormalizationDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.leftTransformInverseResidual > tolerance) warnings.push(`left stack power-port transform inverse residual ${residuals.leftTransformInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightTransformInverseResidual > tolerance) warnings.push(`right stack power-port transform inverse residual ${residuals.rightTransformInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.leftPropagatingUnitPowerResidual > tolerance) warnings.push(`left stack unit-power residual ${residuals.leftPropagatingUnitPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightPropagatingUnitPowerResidual > tolerance) warnings.push(`right stack unit-power residual ${residuals.rightPropagatingUnitPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.leftFluxOffDiagonalResidual > tolerance) warnings.push(`left stack normalized flux off-diagonal residual ${residuals.leftFluxOffDiagonalResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightFluxOffDiagonalResidual > tolerance) warnings.push(`right stack normalized flux off-diagonal residual ${residuals.rightFluxOffDiagonalResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackPowerReflectionResidual !== null && residuals.selfStackPowerReflectionResidual > tolerance) warnings.push(`power-normalized self-stack reflection residual ${residuals.selfStackPowerReflectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackPowerTransmissionResidual !== null && residuals.selfStackPowerTransmissionResidual > tolerance) warnings.push(`power-normalized self-stack transmission residual ${residuals.selfStackPowerTransmissionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function liStackResidualWarnings(residuals: VectorRcwa2dLiPowerPortStackNormalizationDiagnostic["residuals"], tolerance: number): string[] {
  const warnings: string[] = [];
  if (residuals.leftTransformInverseResidual > tolerance) warnings.push(`left Li stack power-port transform inverse residual ${residuals.leftTransformInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightTransformInverseResidual > tolerance) warnings.push(`right Li stack power-port transform inverse residual ${residuals.rightTransformInverseResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.leftPropagatingUnitPowerResidual > tolerance) warnings.push(`left Li stack unit-power residual ${residuals.leftPropagatingUnitPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightPropagatingUnitPowerResidual > tolerance) warnings.push(`right Li stack unit-power residual ${residuals.rightPropagatingUnitPowerResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.leftFluxOffDiagonalResidual > tolerance) warnings.push(`left Li stack normalized flux off-diagonal residual ${residuals.leftFluxOffDiagonalResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.rightFluxOffDiagonalResidual > tolerance) warnings.push(`right Li stack normalized flux off-diagonal residual ${residuals.rightFluxOffDiagonalResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackPowerReflectionResidual !== null && residuals.selfStackPowerReflectionResidual > tolerance) warnings.push(`power-normalized Li self-stack reflection residual ${residuals.selfStackPowerReflectionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  if (residuals.selfStackPowerTransmissionResidual !== null && residuals.selfStackPowerTransmissionResidual > tolerance) warnings.push(`power-normalized Li self-stack transmission residual ${residuals.selfStackPowerTransmissionResidual.toExponential(3)} exceeds tolerance ${tolerance.toExponential(3)}.`);
  return warnings;
}

function patternedWarnings(kind: VectorRcwa2dLayerSMatrixDiagnostic["assemblyKind"]): string[] {
  if (kind !== "patterned-or-truncated-layer") return [];
  return ["Patterned power-normalized S-matrix remains diagnostic-only until mode sorting, order fields, stack validation, and external benchmarks are implemented."];
}

function patternedStackWarnings(kind: VectorRcwa2dStackSMatrixDiagnostic["stackKind"]): string[] {
  if (kind !== "patterned-or-truncated-stack") return [];
  return ["Patterned power-normalized stack S-matrix remains diagnostic-only until source-driven order fields and external benchmarks validate stack ports."];
}

function patternedLiStackWarnings(kind: VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic["stackKind"]): string[] {
  if (kind !== "patterned-or-truncated-stack") return [];
  return ["Patterned Li power-normalized stack S-matrix remains diagnostic-only until Li source-driven order fields and external benchmarks validate stack ports."];
}

function roundSide(side: VectorRcwa2dPowerPortSideDiagnostic): VectorRcwa2dPowerPortSideDiagnostic {
  return {
    complexFluxDiagonal: side.complexFluxDiagonal.map((value) => cround(value)),
    signedPowerFlux: side.signedPowerFlux.map(round),
    absolutePowerFlux: side.absolutePowerFlux.map(round),
    basisColumnScales: side.basisColumnScales.map(round),
    propagatingPowerModeCount: side.propagatingPowerModeCount,
    zeroRealPowerModeCount: side.zeroRealPowerModeCount,
    normalizedFluxOffDiagonalResidual: round(side.normalizedFluxOffDiagonalResidual),
    propagatingUnitPowerResidual: round(side.propagatingUnitPowerResidual),
    maxPropagatingImaginaryFlux: round(side.maxPropagatingImaginaryFlux),
    minBasisColumnScale: round(side.minBasisColumnScale),
    maxBasisColumnScale: round(side.maxBasisColumnScale)
  };
}

function roundScattering(scattering: VectorRcwa2dInterfaceScatteringBlocks): VectorRcwa2dInterfaceScatteringBlocks {
  return {
    s11: roundComplexMatrix(scattering.s11),
    s12: roundComplexMatrix(scattering.s12),
    s21: roundComplexMatrix(scattering.s21),
    s22: roundComplexMatrix(scattering.s22)
  };
}

function roundResiduals(residuals: VectorRcwa2dPowerPortNormalizationDiagnostic["residuals"]): VectorRcwa2dPowerPortNormalizationDiagnostic["residuals"] {
  return {
    leftTransformInverseResidual: round(residuals.leftTransformInverseResidual),
    rightTransformInverseResidual: round(residuals.rightTransformInverseResidual),
    leftPropagatingUnitPowerResidual: round(residuals.leftPropagatingUnitPowerResidual),
    rightPropagatingUnitPowerResidual: round(residuals.rightPropagatingUnitPowerResidual),
    leftFluxOffDiagonalResidual: round(residuals.leftFluxOffDiagonalResidual),
    rightFluxOffDiagonalResidual: round(residuals.rightFluxOffDiagonalResidual),
    selfLayerPowerReflectionResidual: residuals.selfLayerPowerReflectionResidual === null ? null : round(residuals.selfLayerPowerReflectionResidual),
    selfLayerPowerTransmissionResidual: residuals.selfLayerPowerTransmissionResidual === null ? null : round(residuals.selfLayerPowerTransmissionResidual)
  };
}

function roundStackResiduals(residuals: VectorRcwa2dPowerPortStackNormalizationDiagnostic["residuals"]): VectorRcwa2dPowerPortStackNormalizationDiagnostic["residuals"] {
  return {
    leftTransformInverseResidual: round(residuals.leftTransformInverseResidual),
    rightTransformInverseResidual: round(residuals.rightTransformInverseResidual),
    leftPropagatingUnitPowerResidual: round(residuals.leftPropagatingUnitPowerResidual),
    rightPropagatingUnitPowerResidual: round(residuals.rightPropagatingUnitPowerResidual),
    leftFluxOffDiagonalResidual: round(residuals.leftFluxOffDiagonalResidual),
    rightFluxOffDiagonalResidual: round(residuals.rightFluxOffDiagonalResidual),
    selfStackPowerReflectionResidual: residuals.selfStackPowerReflectionResidual === null ? null : round(residuals.selfStackPowerReflectionResidual),
    selfStackPowerTransmissionResidual: residuals.selfStackPowerTransmissionResidual === null ? null : round(residuals.selfStackPowerTransmissionResidual)
  };
}

function roundLiStackResiduals(residuals: VectorRcwa2dLiPowerPortStackNormalizationDiagnostic["residuals"]): VectorRcwa2dLiPowerPortStackNormalizationDiagnostic["residuals"] {
  return {
    leftTransformInverseResidual: round(residuals.leftTransformInverseResidual),
    rightTransformInverseResidual: round(residuals.rightTransformInverseResidual),
    leftPropagatingUnitPowerResidual: round(residuals.leftPropagatingUnitPowerResidual),
    rightPropagatingUnitPowerResidual: round(residuals.rightPropagatingUnitPowerResidual),
    leftFluxOffDiagonalResidual: round(residuals.leftFluxOffDiagonalResidual),
    rightFluxOffDiagonalResidual: round(residuals.rightFluxOffDiagonalResidual),
    selfStackPowerReflectionResidual: residuals.selfStackPowerReflectionResidual === null ? null : round(residuals.selfStackPowerReflectionResidual),
    selfStackPowerTransmissionResidual: residuals.selfStackPowerTransmissionResidual === null ? null : round(residuals.selfStackPowerTransmissionResidual),
    patternedProductionBlocker: residuals.patternedProductionBlocker
  };
}

function roundComplexMatrix(matrix: ComplexMatrix): ComplexMatrix {
  return matrix.map((row) => row.map((value) => cround(value)));
}

function round(value: number): number {
  return Number(value.toFixed(12));
}
