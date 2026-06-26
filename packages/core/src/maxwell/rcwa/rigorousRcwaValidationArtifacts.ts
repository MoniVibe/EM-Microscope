import { createSolverDiagnostics } from "../../physics/modes";
import { fnv1a64, stableStringify } from "../../scene/hashScene";
import {
  createFieldResidualArtifact,
  createSolverComparisonArtifact,
  type ConvergenceReport,
  type FieldResidualArtifact,
  type SolverComparisonArtifact
} from "../../validation/solverContracts";
import { type MaxwellMaterialSample } from "../materials";
import { runPlanarTmm, type PlanarTmmLayer } from "../planarTmm";
import { runRigorousRcwa1dBoundaryResidual } from "./rigorousRcwaBoundaryResidual";
import { runRigorousRcwa1dHarmonicConvergence, type RigorousRcwa1dConvergenceResult } from "./rigorousRcwaConvergence";
import { runRigorousRcwa1d, type RigorousRcwa1dResult, type RigorousRcwa1dSpec } from "./rigorousRcwa1d";
import {
  runRigorousRcwa1dStack,
  type RigorousRcwa1dPatternedStackLayer,
  type RigorousRcwa1dStackComputedResult,
  type RigorousRcwa1dStackLayer,
  type RigorousRcwa1dStackSpec
} from "./rigorousRcwa1dStack";
import { runVectorRcwa2dPlanar, type VectorRcwa2dPlanarResult, type VectorRcwa2dPlanarSpec } from "./vectorRcwa2dPlanar";
import { runVectorRcwa2dJonesPlanar, type VectorRcwa2dJonesPlanarResult, type VectorRcwa2dJonesPlanarSpec } from "./vectorRcwa2dJonesPlanar";
import {
  solveHomogeneousVectorRcwa2dLayerModes,
  type VectorRcwa2dHomogeneousLayerModes,
  type VectorRcwa2dHomogeneousLayerModesSpec
} from "./vectorRcwa2dLayerModes";
import {
  analyzeVectorRcwa2dFactorization,
  type VectorRcwa2dFactorizationDiagnostic,
  type VectorRcwa2dFactorizationDiagnosticSpec
} from "./vectorRcwa2dFactorization";
import {
  analyzeRectangularNormalVector2D,
  type RectangularNormalVector2DSpec,
  type VectorRcwa2dNormalVectorDiagnostic
} from "./vectorRcwa2dNormalVector";
import {
  diagnoseVectorRcwa2dLiFactorization,
  type VectorRcwa2dLiFactorizationDiagnostic,
  type VectorRcwa2dLiFactorizationDiagnosticSpec
} from "./vectorRcwa2dLiFactorization";
import {
  diagnoseVectorRcwa2dLiOperator,
  type VectorRcwa2dLiOperatorDiagnostic,
  type VectorRcwa2dLiOperatorDiagnosticSpec
} from "./vectorRcwa2dLiOperator";
import {
  diagnoseHomogeneousVectorRcwa2dLiEigensystem,
  diagnoseVectorRcwa2dLiEigensystem,
  type VectorRcwa2dLiEigensystemDiagnostic,
  type VectorRcwa2dLiEigensystemDiagnosticSpec
} from "./vectorRcwa2dLiEigensystem";
import {
  diagnoseVectorRcwa2dLiModeBasis,
  type VectorRcwa2dLiModeBasisDiagnostic,
  type VectorRcwa2dLiModeBasisDiagnosticSpec
} from "./vectorRcwa2dLiModeBasis";
import {
  diagnoseVectorRcwa2dLiBiorthogonalEigenbasis,
  type VectorRcwa2dLiBiorthogonalEigenbasisDiagnostic,
  type VectorRcwa2dLiBiorthogonalEigenbasisDiagnosticSpec
} from "./vectorRcwa2dLiBiorthogonalEigenbasis";
import {
  diagnoseVectorRcwa2dLiAdmittanceBasis,
  type VectorRcwa2dLiAdmittanceBasisDiagnostic,
  type VectorRcwa2dLiAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dLiAdmittanceBasis";
import {
  diagnoseVectorRcwa2dLiSourceProjection,
  type VectorRcwa2dLiSourceProjectionDiagnostic,
  type VectorRcwa2dLiSourceProjectionDiagnosticSpec
} from "./vectorRcwa2dLiSourceProjection";
import {
  diagnoseVectorRcwa2dLiBiorthogonalModeTracking,
  type VectorRcwa2dLiBiorthogonalModeTrackingDiagnostic,
  type VectorRcwa2dLiBiorthogonalModeTrackingDiagnosticSpec
} from "./vectorRcwa2dLiBiorthogonalModeTracking";
import {
  diagnoseVectorRcwa2dLiBiorthogonalInterfaceMatching,
  type VectorRcwa2dLiBiorthogonalInterfaceMatchingDiagnostic,
  type VectorRcwa2dLiBiorthogonalInterfaceMatchingSpec
} from "./vectorRcwa2dLiBiorthogonalInterfaceMatching";
import {
  diagnoseVectorRcwa2dLiBiorthogonalLayerSMatrix,
  type VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnostic,
  type VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnosticSpec
} from "./vectorRcwa2dLiBiorthogonalLayerSMatrix";
import {
  diagnoseVectorRcwa2dLiBiorthogonalStackSMatrix,
  type VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic,
  type VectorRcwa2dLiBiorthogonalStackSMatrixDiagnosticSpec
} from "./vectorRcwa2dLiBiorthogonalStackSMatrix";
import {
  diagnoseVectorRcwa2dLiBiorthogonalSourceDrivenOrderFields,
  type VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic,
  type VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec
} from "./vectorRcwa2dLiBiorthogonalSourceDrivenOrderFields";
import {
  assembleVectorRcwa2dOperator,
  type VectorRcwa2dOperatorAssembly,
  type VectorRcwa2dOperatorAssemblySpec
} from "./vectorRcwa2dOperator";
import {
  diagnoseHomogeneousVectorRcwa2dEigensystem,
  diagnoseVectorRcwa2dOperatorEigensystem,
  type VectorRcwa2dEigensystemDiagnostic,
  type VectorRcwa2dEigensystemDiagnosticSpec
} from "./vectorRcwa2dEigensystem";
import {
  diagnoseVectorRcwa2dModeBasis,
  type VectorRcwa2dModeBasisDiagnostic,
  type VectorRcwa2dModeBasisDiagnosticSpec
} from "./vectorRcwa2dModeBasis";
import {
  diagnoseVectorRcwa2dBoundaryBasis,
  type VectorRcwa2dBoundaryBasisDiagnostic,
  type VectorRcwa2dBoundaryBasisDiagnosticSpec
} from "./vectorRcwa2dBoundaryBasis";
import {
  diagnoseVectorRcwa2dAdmittanceBasis,
  type VectorRcwa2dAdmittanceBasisDiagnostic,
  type VectorRcwa2dAdmittanceBasisDiagnosticSpec
} from "./vectorRcwa2dAdmittanceBasis";
import {
  diagnoseVectorRcwa2dBiorthogonalModeTracking,
  type VectorRcwa2dBiorthogonalModeTrackingDiagnostic,
  type VectorRcwa2dBiorthogonalModeTrackingDiagnosticSpec
} from "./vectorRcwa2dBiorthogonalModeTracking";
import {
  diagnoseVectorRcwa2dBiorthogonalEigenbasis,
  type VectorRcwa2dBiorthogonalEigenbasisDiagnostic,
  type VectorRcwa2dBiorthogonalEigenbasisDiagnosticSpec
} from "./vectorRcwa2dBiorthogonalEigenbasis";
import {
  diagnoseVectorRcwa2dBiorthogonalInterfaceMatching,
  type VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic,
  type VectorRcwa2dBiorthogonalInterfaceMatchingSpec
} from "./vectorRcwa2dBiorthogonalInterfaceMatching";
import {
  diagnoseVectorRcwa2dBiorthogonalLayerSMatrix,
  type VectorRcwa2dBiorthogonalLayerSMatrixDiagnostic,
  type VectorRcwa2dBiorthogonalLayerSMatrixDiagnosticSpec
} from "./vectorRcwa2dBiorthogonalLayerSMatrix";
import {
  diagnoseVectorRcwa2dBiorthogonalStackSMatrix,
  type VectorRcwa2dBiorthogonalStackSMatrixDiagnostic,
  type VectorRcwa2dBiorthogonalStackSMatrixDiagnosticSpec
} from "./vectorRcwa2dBiorthogonalStackSMatrix";
import {
  diagnoseVectorRcwa2dBiorthogonalSourceDrivenOrderFields,
  type VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic,
  type VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec
} from "./vectorRcwa2dBiorthogonalSourceDrivenOrderFields";
import {
  diagnoseVectorRcwa2dInterfaceMatching,
  type VectorRcwa2dInterfaceMatchingDiagnostic,
  type VectorRcwa2dInterfaceMatchingSpec
} from "./vectorRcwa2dInterfaceMatching";
import {
  diagnoseVectorRcwa2dLayerSMatrix,
  type VectorRcwa2dLayerSMatrixDiagnostic,
  type VectorRcwa2dLayerSMatrixDiagnosticSpec
} from "./vectorRcwa2dLayerSMatrix";
import {
  diagnoseVectorRcwa2dPortNormalization,
  type VectorRcwa2dPortNormalizationDiagnostic,
  type VectorRcwa2dPortNormalizationDiagnosticSpec
} from "./vectorRcwa2dPortNormalization";
import {
  diagnoseVectorRcwa2dPowerPortNormalization,
  type VectorRcwa2dPowerPortNormalizationDiagnostic,
  type VectorRcwa2dPowerPortNormalizationDiagnosticSpec,
  diagnoseVectorRcwa2dLiPowerPortStackNormalization,
  type VectorRcwa2dLiPowerPortStackNormalizationDiagnostic,
  type VectorRcwa2dLiPowerPortStackNormalizationDiagnosticSpec,
  diagnoseVectorRcwa2dPowerPortStackNormalization,
  type VectorRcwa2dPowerPortStackNormalizationDiagnostic,
  type VectorRcwa2dPowerPortStackNormalizationDiagnosticSpec
} from "./vectorRcwa2dPowerPortNormalization";
import {
  diagnoseVectorRcwa2dStackSMatrix,
  type VectorRcwa2dStackSMatrixDiagnostic,
  type VectorRcwa2dStackSMatrixDiagnosticSpec
} from "./vectorRcwa2dStackSMatrix";
import {
  diagnoseVectorRcwa2dModeSorting,
  type VectorRcwa2dModeSortingDiagnostic,
  type VectorRcwa2dModeSortingDiagnosticSpec
} from "./vectorRcwa2dModeSorting";
import {
  diagnoseVectorRcwa2dModeTracking,
  type VectorRcwa2dModeTrackingDiagnostic,
  type VectorRcwa2dModeTrackingDiagnosticSpec
} from "./vectorRcwa2dModeTracking";
import {
  diagnoseVectorRcwa2dSourceProjection,
  type VectorRcwa2dSourceProjectionDiagnostic,
  type VectorRcwa2dSourceProjectionDiagnosticSpec
} from "./vectorRcwa2dSourceProjection";
import {
  diagnoseVectorRcwa2dSourceDrivenOrderFields,
  type VectorRcwa2dSourceDrivenOrderFieldsDiagnostic,
  type VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec
} from "./vectorRcwa2dSourceDrivenOrderFields";
import {
  diagnoseVectorRcwa2dOrderFields,
  type VectorRcwa2dOrderFieldsDiagnostic,
  type VectorRcwa2dOrderFieldsDiagnosticSpec
} from "./vectorRcwa2dOrderFields";
import {
  diagnoseVectorRcwa2dNearField,
  type VectorRcwa2dNearFieldDiagnostic,
  type VectorRcwa2dNearFieldInput
} from "./vectorRcwa2dNearField";

export type RigorousRcwa1dComparisonInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dSpec;
  tolerance?: number;
};

export type RigorousRcwa1dLossyTmGratingEvidenceInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dSpec;
  harmonicCounts?: number[];
  energyTolerance?: number;
  boundaryTolerance?: number;
  convergenceTolerance?: number;
};

export type RigorousRcwa1dLossyTmGratingEvidence = {
  schema: "emmicro.maxwell.rcwa.lossyTmGratingEvidence.v1";
  id: string;
  label: string;
  status: "pass" | "warning" | "fail";
  rcwaResultHash: string;
  energyClosureArtifact: SolverComparisonArtifact;
  boundaryResidualArtifact: FieldResidualArtifact;
  harmonicConvergence: RigorousRcwa1dConvergenceResult;
  report: ConvergenceReport;
  warnings: string[];
  blockers: string[];
  limitations: string[];
  resultHash: string;
};

export type RigorousRcwa1dStackComparisonInput = {
  id: string;
  label: string;
  spec: RigorousRcwa1dStackSpec;
  tolerance?: number;
};

export type VectorRcwa2dPlanarComparisonInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dPlanarSpec;
  tolerance?: number;
};

export type VectorRcwa2dJonesPlanarComparisonInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dJonesPlanarSpec;
  tolerance?: number;
};

export type VectorRcwa2dHomogeneousModeResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dHomogeneousLayerModesSpec;
  tolerance?: number;
};

export type VectorRcwa2dFactorizationResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dFactorizationDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dNormalVectorResidualInput = {
  id: string;
  label: string;
  spec: RectangularNormalVector2DSpec;
  tolerance?: number;
};

export type VectorRcwa2dLiFactorizationResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiFactorizationDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dLiOperatorResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiOperatorDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dLiEigensystemResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiEigensystemDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dLiModeBasisResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiModeBasisDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalEigenbasisResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiBiorthogonalEigenbasisDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dLiAdmittanceBasisResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiAdmittanceBasisDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dLiSourceProjectionResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiSourceProjectionDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalModeTrackingResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiBiorthogonalModeTrackingDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalInterfaceMatchingResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiBiorthogonalInterfaceMatchingSpec;
  tolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalLayerSMatrixResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalStackSMatrixResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiBiorthogonalStackSMatrixDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dOperatorResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dOperatorAssemblySpec;
  tolerance?: number;
};

export type VectorRcwa2dEigensystemResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dEigensystemDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dModeBasisResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dModeBasisDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dBiorthogonalEigenbasisResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dBiorthogonalEigenbasisDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dBoundaryBasisResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dBoundaryBasisDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dAdmittanceBasisResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dAdmittanceBasisDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dInterfaceMatchingResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dInterfaceMatchingSpec;
  tolerance?: number;
};

export type VectorRcwa2dBiorthogonalInterfaceMatchingResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dBiorthogonalInterfaceMatchingSpec;
  tolerance?: number;
};

export type VectorRcwa2dLayerSMatrixResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLayerSMatrixDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dBiorthogonalLayerSMatrixResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dBiorthogonalLayerSMatrixDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dPortNormalizationResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dPortNormalizationDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dPowerPortNormalizationResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dPowerPortNormalizationDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dPowerPortStackNormalizationResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dPowerPortStackNormalizationDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dLiPowerPortStackNormalizationResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dLiPowerPortStackNormalizationDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dStackSMatrixResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dStackSMatrixDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dBiorthogonalStackSMatrixResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dBiorthogonalStackSMatrixDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dModeSortingResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dModeSortingDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dModeTrackingResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dModeTrackingDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dBiorthogonalModeTrackingResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dBiorthogonalModeTrackingDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dSourceProjectionResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dSourceProjectionDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dSourceDrivenOrderFieldsResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dSourceDrivenOrderFieldsDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dOrderFieldsResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dOrderFieldsDiagnosticSpec;
  tolerance?: number;
};

export type VectorRcwa2dNearFieldResidualInput = {
  id: string;
  label: string;
  spec: VectorRcwa2dNearFieldInput["spec"];
  zSamplesM?: number[];
  xSampleCount?: number;
  ySampleCount?: number;
  tolerance?: number;
};

export function createRigorousRcwa1dFlatLayerTmmComparison(input: RigorousRcwa1dComparisonInput): SolverComparisonArtifact {
  const layerMaterial = planarLayerMaterial(input.spec);
  const rcwa = runRigorousRcwa1d(input.spec);
  const tmm = runPlanarTmm({
    id: `${input.id}-tmm-reference`,
    label: `${input.label} TMM reference`,
    wavelengthM: input.spec.wavelengthM,
    angleRad: input.spec.angleRad,
    polarization: input.spec.polarization,
    incidentMedium: input.spec.superstrate,
    substrateMedium: input.spec.substrate,
    layers: input.spec.thicknessM > 0 ? [{
      id: "flat-rcwa-layer",
      label: "Flat RCWA layer",
      material: layerMaterial,
      thicknessM: input.spec.thicknessM
    }] : []
  });
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-8;
  return createSolverComparisonArtifact({
    id: input.id,
    label: input.label,
    candidateSolver: "rigorous-rcwa",
    referenceSolver: "planar-tmm",
    metrics: [
      metric("reflectance", rcwa.totalReflectance, tmm.reflectance, tolerance),
      metric("transmittance", rcwa.totalTransmittance, tmm.transmittance, tolerance),
      metric("absorbance", rcwa.totalAbsorbance, tmm.absorbance, tolerance)
    ],
    diagnostics: [diagnosticsFor(rcwa)],
    warnings: [
      ...rcwa.warnings.map((warning) => `${warning.code}: ${warning.message}`),
      ...tmm.warnings.map((warning) => `${warning.code}: ${warning.message}`)
    ]
  });
}

export function createRigorousRcwa1dEnergyClosureComparison(input: RigorousRcwa1dComparisonInput): SolverComparisonArtifact {
  const rcwa = runRigorousRcwa1d(input.spec);
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-6;
  const energySum = rcwa.totalReflectance + rcwa.totalTransmittance + rcwa.totalAbsorbance;
  return createSolverComparisonArtifact({
    id: input.id,
    label: input.label,
    candidateSolver: "rigorous-rcwa",
    referenceSolver: "analytic",
    metrics: [
      {
        observableId: "energy-closure",
        candidateValue: energySum,
        referenceValue: 1,
        residual: Math.abs(energySum - 1),
        tolerance
      },
      {
        observableId: "nonnegative-absorbance",
        candidateValue: rcwa.totalAbsorbance,
        referenceValue: Math.max(0, rcwa.totalAbsorbance),
        residual: Math.max(0, -rcwa.totalAbsorbance),
        tolerance
      }
    ],
    diagnostics: [diagnosticsFor(rcwa)],
    warnings: rcwa.warnings.map((warning) => `${warning.code}: ${warning.message}`)
  });
}

export function createRigorousRcwa1dLossyTmGratingEvidence(input: RigorousRcwa1dLossyTmGratingEvidenceInput): RigorousRcwa1dLossyTmGratingEvidence {
  validateLossyTmGratingSpec(input.spec);
  const rcwa = runRigorousRcwa1d(input.spec);
  const energyClosureArtifact = createRigorousRcwa1dEnergyClosureComparison({
    id: `${input.id}-energy-closure`,
    label: `${input.label} energy closure`,
    spec: input.spec,
    tolerance: input.energyTolerance ?? input.spec.tolerance ?? 1e-5
  });
  const boundary = runRigorousRcwa1dBoundaryResidual({
    id: `${input.id}-boundary-residual`,
    label: `${input.label} boundary residual`,
    spec: input.spec,
    tolerance: input.boundaryTolerance ?? input.spec.tolerance ?? 1e-8
  });
  const harmonicConvergence = runRigorousRcwa1dHarmonicConvergence({
    id: `${input.id}-harmonic-convergence`,
    label: `${input.label} harmonic convergence`,
    spec: input.spec,
    harmonicCounts: input.harmonicCounts,
    tolerance: input.convergenceTolerance ?? 5e-2
  });
  const statuses = [energyClosureArtifact.status, boundary.artifact.status, harmonicConvergence.status];
  const warnings = [
    ...energyClosureArtifact.warnings,
    ...boundary.artifact.warnings,
    ...harmonicConvergence.report.warnings
  ];
  const draft = {
    schema: "emmicro.maxwell.rcwa.lossyTmGratingEvidence.v1" as const,
    id: input.id,
    label: input.label,
    status: statuses.includes("fail")
      ? "fail" as const
      : statuses.includes("warning") || warnings.length > 0
        ? "warning" as const
        : "pass" as const,
    rcwaResultHash: rcwa.resultHash,
    energyClosureArtifact,
    boundaryResidualArtifact: boundary.artifact,
    harmonicConvergence,
    report: harmonicConvergence.report,
    warnings,
    blockers: [
      "External S4 or published lossy-TM grating reference comparison is still required before production validation."
    ],
    limitations: [
      "This is internal nontrivial lossy-TM grating evidence: energy closure, boundary residual, and harmonic convergence.",
      "It is not an external benchmark and does not close the published/S4 reference gate."
    ]
  };
  return {
    ...draft,
    resultHash: fnv1a64(stableStringify(draft))
  };
}

export function createRigorousRcwa1dStackFlatLayerTmmComparison(input: RigorousRcwa1dStackComparisonInput): SolverComparisonArtifact {
  const rcwa = requireComputedStack(runRigorousRcwa1dStack(input.spec));
  const tmm = runPlanarTmm({
    id: `${input.id}-tmm-reference`,
    label: `${input.label} TMM reference`,
    wavelengthM: input.spec.wavelengthM,
    angleRad: input.spec.angleRad,
    polarization: input.spec.polarization,
    incidentMedium: input.spec.superstrate,
    substrateMedium: input.spec.substrate,
    layers: input.spec.layers.map(planarStackLayer)
  });
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-8;
  return createSolverComparisonArtifact({
    id: input.id,
    label: input.label,
    candidateSolver: "rigorous-rcwa",
    referenceSolver: "planar-tmm",
    metrics: [
      metric("reflectance", rcwa.totalReflectance, tmm.reflectance, tolerance),
      metric("transmittance", rcwa.totalTransmittance, tmm.transmittance, tolerance),
      metric("absorbance", rcwa.totalAbsorbance, tmm.absorbance, tolerance)
    ],
    diagnostics: [diagnosticsForStack(rcwa)],
    warnings: [
      ...rcwa.warnings.map((warning) => `${warning.code}: ${warning.message}`),
      ...tmm.warnings.map((warning) => `${warning.code}: ${warning.message}`)
    ]
  });
}

export function createRigorousRcwa1dStackBoundaryResidualArtifact(input: RigorousRcwa1dStackComparisonInput): FieldResidualArtifact {
  const rcwa = requireComputedStack(runRigorousRcwa1dStack(input.spec));
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-8;
  const boundaryResidual = boundaryResidualForStack(rcwa);
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "boundary-continuity",
    metrics: [
      {
        id: "max-relative-stack-boundary-residual",
        label: "Maximum relative stack boundary residual",
        value: boundaryResidual,
        tolerance,
        unit: "relative"
      }
    ],
    diagnostics: [diagnosticsForStack(rcwa)],
    warnings: rcwa.warnings.map((warning) => `${warning.code}: ${warning.message}`)
  });
}

export function createVectorRcwa2dPlanarTmmComparison(input: VectorRcwa2dPlanarComparisonInput): SolverComparisonArtifact {
  const rcwa = runVectorRcwa2dPlanar(input.spec);
  const tmm = runPlanarTmm({
    id: `${input.id}-tmm-reference`,
    label: `${input.label} TMM reference`,
    wavelengthM: input.spec.wavelengthM,
    angleRad: input.spec.thetaRad,
    polarization: input.spec.polarization,
    incidentMedium: input.spec.superstrate,
    substrateMedium: input.spec.substrate,
    layers: input.spec.layers,
    tolerance: input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-8;
  const nonzeroOrderPower = rcwa.orders
    .filter((order) => order.m !== 0 || order.n !== 0)
    .reduce((sum, order) => sum + order.reflectedPower + order.transmittedPower, 0);
  return createSolverComparisonArtifact({
    id: input.id,
    label: input.label,
    candidateSolver: "rigorous-rcwa",
    referenceSolver: "planar-tmm",
    metrics: [
      metric("reflectance", rcwa.totalReflectance, tmm.reflectance, tolerance),
      metric("transmittance", rcwa.totalTransmittance, tmm.transmittance, tolerance),
      metric("absorbance", rcwa.totalAbsorbance, tmm.absorbance, tolerance),
      {
        observableId: "nonzero-planar-order-power",
        candidateValue: nonzeroOrderPower,
        referenceValue: 0,
        residual: nonzeroOrderPower,
        tolerance
      }
    ],
    diagnostics: [diagnosticsForVector2dPlanar(rcwa)],
    warnings: [
      ...rcwa.warnings.map((warning) => `${warning.code}: ${warning.message}`),
      ...tmm.warnings.map((warning) => `${warning.code}: ${warning.message}`)
    ]
  });
}

export function createVectorRcwa2dJonesPlanarComparison(input: VectorRcwa2dJonesPlanarComparisonInput): SolverComparisonArtifact {
  const rcwa = runVectorRcwa2dJonesPlanar(input.spec);
  const te = runPlanarTmm({
    id: `${input.id}-te-tmm-reference`,
    label: `${input.label} TE TMM reference`,
    wavelengthM: input.spec.wavelengthM,
    angleRad: input.spec.thetaRad,
    polarization: "TE",
    incidentMedium: input.spec.superstrate,
    substrateMedium: input.spec.substrate,
    layers: input.spec.layers,
    tolerance: input.spec.tolerance
  });
  const tm = runPlanarTmm({
    id: `${input.id}-tm-tmm-reference`,
    label: `${input.label} TM TMM reference`,
    wavelengthM: input.spec.wavelengthM,
    angleRad: input.spec.thetaRad,
    polarization: "TM",
    incidentMedium: input.spec.superstrate,
    substrateMedium: input.spec.substrate,
    layers: input.spec.layers,
    tolerance: input.spec.tolerance
  });
  const sPower = rcwa.incidentJonesPower === 0 ? 0 : (input.spec.incidentJones.s.re ** 2 + input.spec.incidentJones.s.im ** 2);
  const pPower = rcwa.incidentJonesPower === 0 ? 0 : (input.spec.incidentJones.p.re ** 2 + input.spec.incidentJones.p.im ** 2);
  const expectedReflectance = (sPower * te.reflectance + pPower * tm.reflectance) / Math.max(1e-15, rcwa.incidentJonesPower);
  const expectedTransmittance = (sPower * te.transmittance + pPower * tm.transmittance) / Math.max(1e-15, rcwa.incidentJonesPower);
  const expectedAbsorbance = Math.max(0, 1 - expectedReflectance - expectedTransmittance);
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-8;
  return createSolverComparisonArtifact({
    id: input.id,
    label: input.label,
    candidateSolver: "rigorous-rcwa",
    referenceSolver: "planar-tmm",
    metrics: [
      metric("jones-reflectance", rcwa.totalReflectance, expectedReflectance, tolerance),
      metric("jones-transmittance", rcwa.totalTransmittance, expectedTransmittance, tolerance),
      metric("jones-absorbance", rcwa.totalAbsorbance, expectedAbsorbance, tolerance),
      {
        observableId: "planar-cross-polarization-leakage",
        candidateValue: rcwa.polarizationScattering.crossPolarizationLeakage,
        referenceValue: 0,
        residual: rcwa.polarizationScattering.crossPolarizationLeakage,
        tolerance
      }
    ],
    diagnostics: [diagnosticsForVector2dJonesPlanar(rcwa)],
    warnings: [
      ...rcwa.warnings.map((warning) => `${warning.code}: ${warning.message}`),
      ...te.warnings.map((warning) => `${warning.code}: ${warning.message}`),
      ...tm.warnings.map((warning) => `${warning.code}: ${warning.message}`)
    ]
  });
}

export function createVectorRcwa2dHomogeneousModeResidualArtifact(input: VectorRcwa2dHomogeneousModeResidualInput): FieldResidualArtifact {
  const modes = solveHomogeneousVectorRcwa2dLayerModes(input.spec);
  const tolerance = input.tolerance ?? 1e-10;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "max-k-dot-e-transversality-residual",
        label: "Maximum homogeneous vector-mode k dot E residual",
        value: modes.maxTransversalityResidual,
        tolerance,
        unit: "normalized"
      }
    ],
    diagnostics: [diagnosticsForVector2dHomogeneousModes(modes)]
  });
}

export function createVectorRcwa2dFactorizationResidualArtifact(input: VectorRcwa2dFactorizationResidualInput): FieldResidualArtifact {
  const diagnostic = analyzeVectorRcwa2dFactorization({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-10;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "epsilon-times-inverse-residual",
        label: "Epsilon times inverse-epsilon convolution residual",
        value: diagnostic.residuals.epsilonTimesInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "inverse-times-epsilon-residual",
        label: "Inverse-epsilon times epsilon convolution residual",
        value: diagnostic.residuals.inverseTimesEpsilonResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "kx-epsilon-commutator-residual",
        label: "Kx epsilon commutator residual",
        value: diagnostic.residuals.kxEpsilonCommutatorResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "ky-epsilon-commutator-residual",
        label: "Ky epsilon commutator residual",
        value: diagnostic.residuals.kyEpsilonCommutatorResidual,
        tolerance,
        unit: "normalized"
      }
    ],
    diagnostics: [diagnosticsForVector2dFactorization(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dNormalVectorResidualArtifact(input: VectorRcwa2dNormalVectorResidualInput): FieldResidualArtifact {
  const diagnostic = analyzeRectangularNormalVector2D({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-12;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "geometry-residual",
    metrics: [
      {
        id: "closed-boundary-normal-residual",
        label: "Closed-boundary normal-vector residual",
        value: diagnostic.residuals.closedBoundaryNormalResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "normal-vector-conjugate-symmetry-residual",
        label: "Normal-vector Fourier conjugate-symmetry residual",
        value: diagnostic.residuals.conjugateSymmetryResidual,
        tolerance,
        unit: "normalized"
      }
    ],
    diagnostics: [diagnosticsForVector2dNormalVector(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dLiFactorizationResidualArtifact(input: VectorRcwa2dLiFactorizationResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dLiFactorization({
    ...input.spec,
    liFactorizationTolerance: input.tolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-li-direct-inverse-rule-residual",
        label: "Vector Li direct/inverse-rule permittivity residual",
        value: diagnostic.residuals.directInverseRuleResidual,
        tolerance: diagnostic.assemblyKind === "homogeneous" ? tolerance : Number.POSITIVE_INFINITY,
        unit: "normalized"
      },
      {
        id: "vector-li-normal-projector-idempotence-residual",
        label: "Vector Li normal-projector idempotence residual",
        value: diagnostic.residuals.normalProjectorIdempotenceResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-tangent-projector-idempotence-residual",
        label: "Vector Li tangent-projector idempotence residual",
        value: diagnostic.residuals.tangentProjectorIdempotenceResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-normal-tangent-orthogonality-residual",
        label: "Vector Li normal/tangent orthogonality residual",
        value: diagnostic.residuals.normalTangentOrthogonalityResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.normalUnitMagnitudeResidual === null ? [] : [{
        id: "vector-li-normal-unit-magnitude-residual",
        label: "Vector Li normal-vector unit-magnitude residual",
        value: diagnostic.residuals.normalUnitMagnitudeResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.liHomogeneousDirectResidual === null ? [] : [{
        id: "vector-li-homogeneous-direct-residual",
        label: "Vector Li homogeneous direct-product residual",
        value: diagnostic.residuals.liHomogeneousDirectResidual,
        tolerance,
        unit: "normalized"
      }]),
      {
        id: "vector-li-direct-difference-diagnostic",
        label: "Vector Li/direct product difference diagnostic",
        value: diagnostic.residuals.liDirectDifferenceResidual,
        tolerance: Number.POSITIVE_INFINITY,
        unit: "normalized"
      },
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-li-patterned-production-blocker",
        label: "Patterned Li-factorized operator production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dLiFactorization(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dOperatorResidualArtifact(input: VectorRcwa2dOperatorResidualInput): FieldResidualArtifact {
  const assembly = assembleVectorRcwa2dOperator({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-10;
  if (assembly.homogeneousLimit.kind !== "homogeneous" || assembly.residuals.homogeneousEigenvalueResidual === null) {
    throw new Error("2D vector operator residual artifact requires a homogeneous full-cell, empty-cell, or same-material limit");
  }
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "homogeneous-vector-operator-eigenvalue-residual",
        label: "Homogeneous -P*Q vector operator eigenvalue residual",
        value: assembly.residuals.homogeneousEigenvalueResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "homogeneous-pq-qp-commutator-residual",
        label: "Homogeneous -P*Q versus -Q*P commutator residual",
        value: assembly.residuals.pqQpCommutatorResidual,
        tolerance,
        unit: "normalized"
      }
    ],
    diagnostics: [diagnosticsForVector2dOperator(assembly)],
    warnings: assembly.warnings
  });
}

export function createVectorRcwa2dLiOperatorResidualArtifact(input: VectorRcwa2dLiOperatorResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dLiOperator({
    ...input.spec,
    liOperatorTolerance: input.tolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      ...(diagnostic.residuals.homogeneousEigenvalueResidual === null ? [] : [{
        id: "vector-li-operator-homogeneous-eigenvalue-residual",
        label: "Vector Li operator homogeneous eigenvalue residual",
        value: diagnostic.residuals.homogeneousEigenvalueResidual,
        tolerance,
        unit: "normalized"
      }]),
      {
        id: "vector-li-operator-direct-q-residual",
        label: "Vector Li operator direct Q agreement residual",
        value: diagnostic.residuals.liQDirectResidual,
        tolerance: diagnostic.assemblyKind === "homogeneous" ? tolerance : Number.POSITIVE_INFINITY,
        unit: "normalized"
      },
      {
        id: "vector-li-operator-direct-eigenoperator-diagnostic",
        label: "Vector Li/direct eigen-operator difference diagnostic",
        value: diagnostic.residuals.liEigenOperatorDirectResidual,
        tolerance: diagnostic.assemblyKind === "homogeneous" ? tolerance : Number.POSITIVE_INFINITY,
        unit: "normalized"
      },
      {
        id: "vector-li-operator-pq-qp-commutator-residual",
        label: "Vector Li operator -P*Q versus -Q*P commutator residual",
        value: diagnostic.residuals.pqQpCommutatorResidual,
        tolerance: diagnostic.assemblyKind === "homogeneous" ? tolerance : Number.POSITIVE_INFINITY,
        unit: "normalized"
      },
      ...(diagnostic.residuals.inheritedNormalUnitMagnitudeResidual === null ? [] : [{
        id: "vector-li-operator-normal-unit-magnitude-residual",
        label: "Vector Li operator inherited normal-unit residual",
        value: diagnostic.residuals.inheritedNormalUnitMagnitudeResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-li-operator-patterned-production-blocker",
        label: "Patterned Li operator production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dLiOperator(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dEigensystemResidualArtifact(input: VectorRcwa2dEigensystemResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dOperatorEigensystem({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance,
    eigensolverTolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance ?? 1e-10;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-operator-eigenpair-residual",
        label: "Vector operator eigenpair residual",
        value: diagnostic.residuals.maxEigenResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-operator-pq-qp-spectrum-matching-residual",
        label: "Vector operator P/Q companion spectrum matching residual",
        value: diagnostic.residuals.maxPqQpEigenvalueMatchingResidual ?? Number.POSITIVE_INFINITY,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.maxExpectedEigenvalueResidual === null ? [] : [{
        id: "homogeneous-vector-eigenspectrum-residual",
        label: "Homogeneous vector eigenspectrum residual",
        value: diagnostic.residuals.maxExpectedEigenvalueResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.maxExpectedEigenvalueMatchingResidual === null ? [] : [{
        id: "homogeneous-vector-eigenspectrum-matching-residual",
        label: "Homogeneous vector eigenspectrum one-to-one matching residual",
        value: diagnostic.residuals.maxExpectedEigenvalueMatchingResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.operatorHomogeneousResidual === null ? [] : [{
        id: "homogeneous-vector-operator-residual",
        label: "Homogeneous vector operator residual",
        value: diagnostic.residuals.operatorHomogeneousResidual,
        tolerance,
        unit: "normalized"
      }])
    ],
    diagnostics: [diagnosticsForVector2dEigensystem(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dLiEigensystemResidualArtifact(input: VectorRcwa2dLiEigensystemResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dLiEigensystem({
    ...input.spec,
    eigensolverTolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance ?? 1e-10;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-li-eigensystem-eigenpair-residual",
        label: "Vector Li eigensystem eigenpair residual",
        value: diagnostic.residuals.maxEigenResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-eigensystem-pq-qp-spectrum-matching-residual",
        label: "Vector Li eigensystem P/Q companion spectrum matching residual",
        value: diagnostic.residuals.maxPqQpEigenvalueMatchingResidual ?? Number.POSITIVE_INFINITY,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.maxExpectedEigenvalueResidual === null ? [] : [{
        id: "homogeneous-vector-li-eigenspectrum-residual",
        label: "Homogeneous vector Li eigenspectrum residual",
        value: diagnostic.residuals.maxExpectedEigenvalueResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.maxExpectedEigenvalueMatchingResidual === null ? [] : [{
        id: "homogeneous-vector-li-eigenspectrum-matching-residual",
        label: "Homogeneous vector Li eigenspectrum one-to-one matching residual",
        value: diagnostic.residuals.maxExpectedEigenvalueMatchingResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.liOperatorHomogeneousResidual === null ? [] : [{
        id: "homogeneous-vector-li-operator-residual",
        label: "Homogeneous vector Li operator residual",
        value: diagnostic.residuals.liOperatorHomogeneousResidual,
        tolerance,
        unit: "normalized"
      }]),
      {
        id: "vector-li-eigensystem-direct-operator-diagnostic",
        label: "Vector Li/direct eigensystem operator diagnostic",
        value: diagnostic.residuals.liOperatorDirectResidual,
        tolerance: diagnostic.assemblyKind === "homogeneous" ? tolerance : Number.POSITIVE_INFINITY,
        unit: "normalized"
      },
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-li-eigensystem-patterned-production-blocker",
        label: "Patterned Li eigensystem production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dLiEigensystem(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createHomogeneousVectorRcwa2dEigensystemResidualArtifact(input: VectorRcwa2dEigensystemResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseHomogeneousVectorRcwa2dEigensystem({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance,
    eigensolverTolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance ?? 1e-10;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "homogeneous-vector-eigenpair-residual",
        label: "Homogeneous vector operator eigenpair residual",
        value: diagnostic.residuals.maxEigenResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "homogeneous-vector-pq-qp-spectrum-matching-residual",
        label: "Homogeneous vector P/Q companion spectrum matching residual",
        value: diagnostic.residuals.maxPqQpEigenvalueMatchingResidual ?? Number.POSITIVE_INFINITY,
        tolerance,
        unit: "normalized"
      },
      {
        id: "homogeneous-vector-eigenspectrum-residual",
        label: "Homogeneous vector eigenspectrum residual",
        value: diagnostic.residuals.maxExpectedEigenvalueResidual ?? Number.POSITIVE_INFINITY,
        tolerance,
        unit: "normalized"
      },
      {
        id: "homogeneous-vector-eigenspectrum-matching-residual",
        label: "Homogeneous vector eigenspectrum one-to-one matching residual",
        value: diagnostic.residuals.maxExpectedEigenvalueMatchingResidual ?? Number.POSITIVE_INFINITY,
        tolerance,
        unit: "normalized"
      },
      {
        id: "homogeneous-vector-operator-residual",
        label: "Homogeneous vector operator residual",
        value: diagnostic.residuals.operatorHomogeneousResidual ?? Number.POSITIVE_INFINITY,
        tolerance,
        unit: "normalized"
      }
    ],
    diagnostics: [diagnosticsForVector2dEigensystem(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createHomogeneousVectorRcwa2dLiEigensystemResidualArtifact(input: VectorRcwa2dLiEigensystemResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseHomogeneousVectorRcwa2dLiEigensystem({
    ...input.spec,
    eigensolverTolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance ?? 1e-10;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "homogeneous-vector-li-eigenpair-residual",
        label: "Homogeneous vector Li eigenpair residual",
        value: diagnostic.residuals.maxEigenResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "homogeneous-vector-li-pq-qp-spectrum-matching-residual",
        label: "Homogeneous vector Li P/Q companion spectrum matching residual",
        value: diagnostic.residuals.maxPqQpEigenvalueMatchingResidual ?? Number.POSITIVE_INFINITY,
        tolerance,
        unit: "normalized"
      },
      {
        id: "homogeneous-vector-li-eigenspectrum-residual",
        label: "Homogeneous vector Li eigenspectrum residual",
        value: diagnostic.residuals.maxExpectedEigenvalueResidual ?? Number.POSITIVE_INFINITY,
        tolerance,
        unit: "normalized"
      },
      {
        id: "homogeneous-vector-li-eigenspectrum-matching-residual",
        label: "Homogeneous vector Li eigenspectrum one-to-one matching residual",
        value: diagnostic.residuals.maxExpectedEigenvalueMatchingResidual ?? Number.POSITIVE_INFINITY,
        tolerance,
        unit: "normalized"
      },
      {
        id: "homogeneous-vector-li-operator-residual",
        label: "Homogeneous vector Li operator residual",
        value: diagnostic.residuals.liOperatorHomogeneousResidual ?? Number.POSITIVE_INFINITY,
        tolerance,
        unit: "normalized"
      },
      {
        id: "homogeneous-vector-li-direct-operator-residual",
        label: "Homogeneous vector Li/direct operator residual",
        value: diagnostic.residuals.liOperatorDirectResidual,
        tolerance,
        unit: "normalized"
      }
    ],
    diagnostics: [diagnosticsForVector2dLiEigensystem(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dLiModeBasisResidualArtifact(input: VectorRcwa2dLiModeBasisResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dLiModeBasis({
    ...input.spec,
    eigensolverTolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance ?? 1e-10;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-li-mode-basis-eigenpair-residual",
        label: "Vector Li mode-basis eigenpair residual",
        value: diagnostic.residuals.maxModeEigenResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-mode-basis-gram-residual",
        label: "Vector Li mode-basis Gram identity residual",
        value: diagnostic.residuals.gramIdentityResidual,
        tolerance: Math.max(1e-9, tolerance * 10),
        unit: "normalized"
      },
      {
        id: "vector-li-mode-basis-electric-condition-number",
        label: "Vector Li mode-basis electric condition number",
        value: diagnostic.residuals.maxElectricModeConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-li-mode-basis-ill-conditioned-mode-count",
        label: "Vector Li mode-basis ill-conditioned mode count",
        value: diagnostic.residuals.illConditionedElectricModeCount,
        tolerance: 0,
        unit: "count"
      },
      {
        id: "vector-li-mode-basis-propagation-passivity-excess",
        label: "Vector Li mode-basis propagation passivity excess",
        value: Math.max(0, diagnostic.residuals.maxPropagationMagnitude - 1),
        tolerance: input.spec.propagationTolerance ?? 1e-12,
        unit: "normalized"
      },
      ...(diagnostic.residuals.maxExpectedEigenvalueResidual === null ? [] : [{
        id: "vector-li-mode-basis-homogeneous-spectrum-residual",
        label: "Vector Li mode-basis homogeneous spectrum residual",
        value: diagnostic.residuals.maxExpectedEigenvalueResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.maxExpectedEigenvalueMatchingResidual === null ? [] : [{
        id: "vector-li-mode-basis-homogeneous-spectrum-matching-residual",
        label: "Vector Li mode-basis homogeneous spectrum one-to-one matching residual",
        value: diagnostic.residuals.maxExpectedEigenvalueMatchingResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.liOperatorHomogeneousResidual === null ? [] : [{
        id: "vector-li-mode-basis-homogeneous-operator-residual",
        label: "Vector Li mode-basis homogeneous operator residual",
        value: diagnostic.residuals.liOperatorHomogeneousResidual,
        tolerance,
        unit: "normalized"
      }]),
      {
        id: "vector-li-mode-basis-direct-operator-diagnostic",
        label: "Vector Li/direct mode-basis operator diagnostic",
        value: diagnostic.residuals.liOperatorDirectResidual,
        tolerance: diagnostic.assemblyKind === "homogeneous" ? tolerance : Number.POSITIVE_INFINITY,
        unit: "normalized"
      },
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-li-mode-basis-patterned-production-blocker",
        label: "Patterned Li mode-basis production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dLiModeBasis(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dLiBiorthogonalEigenbasisResidualArtifact(input: VectorRcwa2dLiBiorthogonalEigenbasisResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalEigenbasis({
    ...input.spec,
    eigensolverTolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance,
    biorthogonalTolerance: input.tolerance ?? input.spec.biorthogonalTolerance ?? input.spec.eigensolverTolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.biorthogonalTolerance ?? input.spec.eigensolverTolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-li-biorthogonal-eigenbasis-left-inverse-residual",
        label: "Vector Li biorthogonal eigenbasis left inverse residual",
        value: diagnostic.residuals.leftInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-eigenbasis-right-inverse-residual",
        label: "Vector Li biorthogonal eigenbasis right inverse residual",
        value: diagnostic.residuals.rightInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-eigenbasis-diagonalization-residual",
        label: "Vector Li biorthogonal eigenbasis diagonalization residual",
        value: diagnostic.residuals.diagonalizationResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-eigenbasis-left-eigen-residual",
        label: "Vector Li biorthogonal eigenbasis left eigen residual",
        value: diagnostic.residuals.leftEigenResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-eigenbasis-right-eigen-residual",
        label: "Vector Li biorthogonal eigenbasis right eigen residual",
        value: diagnostic.residuals.rightEigenResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-eigenbasis-max-modal-condition-number",
        label: "Vector Li biorthogonal eigenbasis maximum modal condition number",
        value: diagnostic.residuals.maxModalConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-li-biorthogonal-eigenbasis-patterned-production-blocker",
        label: "Patterned Li biorthogonal eigenbasis production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dLiBiorthogonalEigenbasis(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dLiAdmittanceBasisResidualArtifact(input: VectorRcwa2dLiAdmittanceBasisResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dLiAdmittanceBasis({
    ...input.spec,
    eigensolverTolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance,
    admittanceTolerance: input.tolerance ?? input.spec.admittanceTolerance ?? input.spec.eigensolverTolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.admittanceTolerance ?? input.spec.eigensolverTolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-li-admittance-qw-vkz-residual",
        label: "Vector Li admittance QW minus V kz residual",
        value: diagnostic.residuals.liQElectricToMagneticResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-admittance-pv-plus-wkz-residual",
        label: "Vector Li admittance P V plus W kz residual",
        value: diagnostic.residuals.pMagneticToElectricResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-admittance-electric-left-inverse-residual",
        label: "Vector Li admittance electric left inverse residual",
        value: diagnostic.residuals.electricLeftInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-admittance-electric-right-inverse-residual",
        label: "Vector Li admittance electric right inverse residual",
        value: diagnostic.residuals.electricRightInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-admittance-magnetic-left-inverse-residual",
        label: "Vector Li admittance magnetic left inverse residual",
        value: diagnostic.residuals.magneticLeftInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-admittance-magnetic-right-inverse-residual",
        label: "Vector Li admittance magnetic right inverse residual",
        value: diagnostic.residuals.magneticRightInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-admittance-electric-basis-condition-number",
        label: "Vector Li admittance electric basis maximum condition number",
        value: diagnostic.residuals.maxElectricBasisConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-li-admittance-magnetic-basis-condition-number",
        label: "Vector Li admittance magnetic basis maximum condition number",
        value: diagnostic.residuals.maxMagneticBasisConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      ...(diagnostic.residuals.liModeBasisExpectedEigenvalueResidual === null ? [] : [{
        id: "vector-li-admittance-homogeneous-spectrum-residual",
        label: "Vector Li admittance inherited homogeneous spectrum residual",
        value: diagnostic.residuals.liModeBasisExpectedEigenvalueResidual,
        tolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance ?? 1e-10,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.liModeBasisExpectedEigenvalueMatchingResidual === null ? [] : [{
        id: "vector-li-admittance-homogeneous-spectrum-matching-residual",
        label: "Vector Li admittance inherited homogeneous spectrum one-to-one matching residual",
        value: diagnostic.residuals.liModeBasisExpectedEigenvalueMatchingResidual,
        tolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.liOperatorTolerance ?? input.spec.liFactorizationTolerance ?? input.spec.tolerance ?? 1e-10,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-li-admittance-patterned-production-blocker",
        label: "Patterned Li admittance basis production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dLiAdmittanceBasis(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dLiSourceProjectionResidualArtifact(input: VectorRcwa2dLiSourceProjectionResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dLiSourceProjection({
    ...input.spec,
    sourceProjectionTolerance: input.tolerance ?? input.spec.sourceProjectionTolerance ?? input.spec.admittanceTolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance
    ?? input.spec.sourceProjectionTolerance
    ?? input.spec.admittanceTolerance
    ?? input.spec.eigensolverTolerance
    ?? input.spec.liOperatorTolerance
    ?? input.spec.liFactorizationTolerance
    ?? input.spec.tolerance
    ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-li-source-projection-electric-residual",
        label: "Vector Li source-projection electric residual",
        value: diagnostic.residuals.electricProjectionResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-source-projection-magnetic-residual",
        label: "Vector Li source-projection magnetic residual",
        value: diagnostic.residuals.magneticProjectionResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-source-projection-boundary-residual",
        label: "Vector Li source-projection combined E/H boundary residual",
        value: diagnostic.residuals.combinedBoundaryProjectionResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-source-projection-transversality-residual",
        label: "Vector Li source-projection k dot E residual",
        value: diagnostic.residuals.transversalityResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-source-projection-positive-flux-residual",
        label: "Vector Li source-projection positive incident flux residual",
        value: diagnostic.residuals.incidentPowerFluxPositiveResidual,
        tolerance: 0,
        unit: "boolean"
      },
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-li-source-projection-patterned-production-blocker",
        label: "Patterned Li source-projection production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dLiSourceProjection(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dLiBiorthogonalModeTrackingResidualArtifact(input: VectorRcwa2dLiBiorthogonalModeTrackingResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalModeTracking({
    ...input.spec,
    biorthogonalTrackingTolerance: input.tolerance ?? input.spec.biorthogonalTrackingTolerance
  });
  const tolerance = input.tolerance ?? input.spec.biorthogonalTrackingTolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-li-biorthogonal-mode-tracking-permutation-residual",
        label: "Vector Li biorthogonal mode tracking permutation residual",
        value: diagnostic.residuals.permutationResidual,
        tolerance: 0,
        unit: "permutation"
      },
      ...(diagnostic.residuals.selfIdentityPermutationResidual === null ? [] : [{
        id: "vector-li-biorthogonal-mode-tracking-self-identity-residual",
        label: "Vector Li biorthogonal self-tracking identity residual",
        value: diagnostic.residuals.selfIdentityPermutationResidual,
        tolerance: 0,
        unit: "permutation"
      }]),
      ...(diagnostic.residuals.electricSelfOverlapIdentityResidual === null ? [] : [{
        id: "vector-li-biorthogonal-electric-self-overlap-residual",
        label: "Vector Li biorthogonal electric self-overlap residual",
        value: diagnostic.residuals.electricSelfOverlapIdentityResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.magneticSelfOverlapIdentityResidual === null ? [] : [{
        id: "vector-li-biorthogonal-magnetic-self-overlap-residual",
        label: "Vector Li biorthogonal magnetic self-overlap residual",
        value: diagnostic.residuals.magneticSelfOverlapIdentityResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.combinedSelfOverlapIdentityResidual === null ? [] : [{
        id: "vector-li-biorthogonal-combined-self-overlap-residual",
        label: "Vector Li biorthogonal combined self-overlap residual",
        value: diagnostic.residuals.combinedSelfOverlapIdentityResidual,
        tolerance,
        unit: "normalized"
      }]),
      {
        id: "vector-li-biorthogonal-mode-tracking-overlap-deficit",
        label: "Vector Li biorthogonal mode tracking maximum overlap deficit",
        value: diagnostic.residuals.maxCombinedOverlapDeficit,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-li-biorthogonal-mode-tracking-patterned-production-blocker",
        label: "Patterned Li biorthogonal mode tracking production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dLiBiorthogonalModeTracking(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dModeBasisResidualArtifact(input: VectorRcwa2dModeBasisResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dModeBasis({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance,
    eigensolverTolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance ?? 1e-10;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-mode-basis-eigenpair-residual",
        label: "Vector mode-basis eigenpair residual",
        value: diagnostic.residuals.maxModeEigenResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-mode-basis-gram-identity-residual",
        label: "Vector mode-basis Gram identity residual",
        value: diagnostic.residuals.gramIdentityResidual,
        tolerance: Math.max(1e-9, tolerance * 10),
        unit: "normalized"
      },
      {
        id: "vector-mode-basis-electric-condition-number",
        label: "Vector mode-basis electric condition number",
        value: diagnostic.residuals.maxElectricModeConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-mode-basis-ill-conditioned-mode-count",
        label: "Vector mode-basis ill-conditioned mode count",
        value: diagnostic.residuals.illConditionedElectricModeCount,
        tolerance: 0,
        unit: "count"
      },
      {
        id: "vector-mode-propagation-passivity-excess",
        label: "Vector mode propagation passivity excess",
        value: Math.max(0, diagnostic.residuals.maxPropagationMagnitude - 1),
        tolerance: input.spec.propagationTolerance ?? 1e-12,
        unit: "normalized"
      },
      ...(diagnostic.residuals.maxExpectedEigenvalueResidual === null ? [] : [{
        id: "vector-mode-basis-homogeneous-spectrum-residual",
        label: "Vector mode-basis homogeneous spectrum residual",
        value: diagnostic.residuals.maxExpectedEigenvalueResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.maxExpectedEigenvalueMatchingResidual === null ? [] : [{
        id: "vector-mode-basis-homogeneous-spectrum-matching-residual",
        label: "Vector mode-basis homogeneous spectrum one-to-one matching residual",
        value: diagnostic.residuals.maxExpectedEigenvalueMatchingResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.operatorHomogeneousResidual === null ? [{
        id: "vector-mode-basis-patterned-production-blocker",
        label: "Patterned mode basis production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [{
        id: "vector-mode-basis-homogeneous-operator-residual",
        label: "Vector mode-basis homogeneous operator residual",
        value: diagnostic.residuals.operatorHomogeneousResidual,
        tolerance,
        unit: "normalized"
      }])
    ],
    diagnostics: [diagnosticsForVector2dModeBasis(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dBiorthogonalEigenbasisResidualArtifact(input: VectorRcwa2dBiorthogonalEigenbasisResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dBiorthogonalEigenbasis({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance,
    eigensolverTolerance: input.spec.eigensolverTolerance ?? input.spec.tolerance,
    biorthogonalTolerance: input.tolerance ?? input.spec.biorthogonalTolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.biorthogonalTolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-biorthogonal-eigenbasis-left-inverse-residual",
        label: "Vector biorthogonal eigenbasis left inverse residual",
        value: diagnostic.residuals.leftInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-eigenbasis-right-inverse-residual",
        label: "Vector biorthogonal eigenbasis right inverse residual",
        value: diagnostic.residuals.rightInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-eigenbasis-diagonalization-residual",
        label: "Vector biorthogonal eigenbasis diagonalization residual",
        value: diagnostic.residuals.diagonalizationResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-eigenbasis-left-eigen-residual",
        label: "Vector biorthogonal eigenbasis left eigen residual",
        value: diagnostic.residuals.leftEigenResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-eigenbasis-right-eigen-residual",
        label: "Vector biorthogonal eigenbasis right eigen residual",
        value: diagnostic.residuals.rightEigenResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-eigenbasis-max-modal-condition-number",
        label: "Vector biorthogonal eigenbasis maximum modal condition number",
        value: diagnostic.residuals.maxModalConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-biorthogonal-eigenbasis-patterned-production-blocker",
        label: "Patterned biorthogonal eigenbasis production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dBiorthogonalEigenbasis(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dBoundaryBasisResidualArtifact(input: VectorRcwa2dBoundaryBasisResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dBoundaryBasis({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance,
    eigensolverTolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance,
    inverseTolerance: input.tolerance ?? input.spec.inverseTolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.inverseTolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-boundary-basis-left-inverse-residual",
        label: "Vector boundary-basis left inverse residual",
        value: diagnostic.residuals.leftInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-boundary-basis-right-inverse-residual",
        label: "Vector boundary-basis right inverse residual",
        value: diagnostic.residuals.rightInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-boundary-basis-propagation-similarity-residual",
        label: "Vector boundary-basis propagation similarity residual",
        value: diagnostic.residuals.modalPropagationSimilarityResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-boundary-basis-electric-condition-number",
        label: "Vector boundary-basis electric condition number",
        value: diagnostic.residuals.maxElectricBasisConditionNumber,
        tolerance: 1 / Math.sqrt(Math.max(tolerance, 1e-15)),
        unit: "condition-number"
      },
      {
        id: "vector-boundary-basis-ill-conditioned-mode-count",
        label: "Vector boundary-basis ill-conditioned mode count",
        value: diagnostic.residuals.illConditionedElectricModeCount,
        tolerance: 0,
        unit: "count"
      },
      {
        id: "vector-boundary-basis-eigenpair-residual",
        label: "Vector boundary-basis eigenpair residual",
        value: diagnostic.residuals.modalBasisEigenResidual,
        tolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance ?? 1e-10,
        unit: "normalized"
      },
      ...(diagnostic.residuals.modalBasisExpectedEigenvalueResidual === null ? [] : [{
        id: "vector-boundary-basis-homogeneous-spectrum-residual",
        label: "Vector boundary-basis homogeneous spectrum residual",
        value: diagnostic.residuals.modalBasisExpectedEigenvalueResidual,
        tolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance ?? 1e-10,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.modalBasisExpectedEigenvalueMatchingResidual === null ? [] : [{
        id: "vector-boundary-basis-homogeneous-spectrum-matching-residual",
        label: "Vector boundary-basis homogeneous spectrum one-to-one matching residual",
        value: diagnostic.residuals.modalBasisExpectedEigenvalueMatchingResidual,
        tolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance ?? 1e-10,
        unit: "normalized"
      }]),
      ...(diagnostic.assemblyKind === "patterned-or-truncated" ? [{
        id: "vector-boundary-basis-patterned-production-blocker",
        label: "Patterned boundary basis production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dBoundaryBasis(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dAdmittanceBasisResidualArtifact(input: VectorRcwa2dAdmittanceBasisResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dAdmittanceBasis({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance,
    eigensolverTolerance: input.spec.eigensolverTolerance ?? input.spec.tolerance,
    admittanceTolerance: input.spec.admittanceTolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.admittanceTolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-admittance-qw-vkz-residual",
        label: "Vector admittance QW minus V kz residual",
        value: diagnostic.residuals.qElectricToMagneticResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-admittance-pv-plus-wkz-residual",
        label: "Vector admittance P V plus W kz residual",
        value: diagnostic.residuals.pMagneticToElectricResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-admittance-electric-left-inverse-residual",
        label: "Vector admittance electric left inverse residual",
        value: diagnostic.residuals.electricLeftInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-admittance-electric-right-inverse-residual",
        label: "Vector admittance electric right inverse residual",
        value: diagnostic.residuals.electricRightInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-admittance-magnetic-left-inverse-residual",
        label: "Vector admittance magnetic left inverse residual",
        value: diagnostic.residuals.magneticLeftInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-admittance-magnetic-right-inverse-residual",
        label: "Vector admittance magnetic right inverse residual",
        value: diagnostic.residuals.magneticRightInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-admittance-electric-basis-condition-number",
        label: "Vector admittance electric basis maximum condition number",
        value: diagnostic.residuals.maxElectricBasisConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-admittance-magnetic-basis-condition-number",
        label: "Vector admittance magnetic basis maximum condition number",
        value: diagnostic.residuals.maxMagneticBasisConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      ...(diagnostic.residuals.modalBasisExpectedEigenvalueResidual === null ? [] : [{
        id: "vector-admittance-homogeneous-spectrum-residual",
        label: "Vector admittance inherited homogeneous spectrum residual",
        value: diagnostic.residuals.modalBasisExpectedEigenvalueResidual,
        tolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance ?? 1e-10,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.modalBasisExpectedEigenvalueMatchingResidual === null ? [] : [{
        id: "vector-admittance-homogeneous-spectrum-matching-residual",
        label: "Vector admittance inherited homogeneous spectrum one-to-one matching residual",
        value: diagnostic.residuals.modalBasisExpectedEigenvalueMatchingResidual,
        tolerance: input.tolerance ?? input.spec.eigensolverTolerance ?? input.spec.tolerance ?? 1e-10,
        unit: "normalized"
      }]),
      ...(diagnostic.assemblyKind === "patterned-or-truncated" ? [{
        id: "vector-admittance-patterned-production-blocker",
        label: "Patterned admittance basis production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dAdmittanceBasis(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dInterfaceMatchingResidualArtifact(input: VectorRcwa2dInterfaceMatchingResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dInterfaceMatching({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "boundary-continuity",
    metrics: [
      {
        id: "vector-interface-equation-residual",
        label: "Vector interface continuity equation residual",
        value: diagnostic.residuals.interfaceEquationResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-interface-system-condition-number",
        label: "Vector interface system condition number",
        value: diagnostic.residuals.interfaceSystemConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      ...(diagnostic.residuals.selfInterfaceReflectionResidual === null ? [] : [{
        id: "vector-interface-self-reflection-residual",
        label: "Vector self-interface reflection residual",
        value: diagnostic.residuals.selfInterfaceReflectionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfInterfaceTransmissionResidual === null ? [] : [{
        id: "vector-interface-self-transmission-residual",
        label: "Vector self-interface transmission residual",
        value: diagnostic.residuals.selfInterfaceTransmissionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.assemblyKind === "patterned-or-truncated-interface" ? [{
        id: "vector-interface-patterned-production-blocker",
        label: "Patterned interface production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dInterfaceMatching(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dBiorthogonalInterfaceMatchingResidualArtifact(
  input: VectorRcwa2dBiorthogonalInterfaceMatchingResidualInput
): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dBiorthogonalInterfaceMatching({
    ...input.spec,
    biorthogonalInterfaceTolerance: input.tolerance ?? input.spec.biorthogonalInterfaceTolerance
  });
  const tolerance = input.tolerance ?? input.spec.biorthogonalInterfaceTolerance ?? input.spec.left.admittanceTolerance ?? input.spec.left.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "boundary-continuity",
    metrics: [
      {
        id: "vector-biorthogonal-interface-left-projected-residual",
        label: "Vector biorthogonal interface left-projected residual",
        value: diagnostic.residuals.leftProjectedEquationResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-interface-right-projected-residual",
        label: "Vector biorthogonal interface right-projected residual",
        value: diagnostic.residuals.rightProjectedEquationResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-interface-dual-projection-agreement",
        label: "Vector biorthogonal interface dual-projection agreement residual",
        value: diagnostic.residuals.dualProjectionAgreementResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-interface-direct-solve-agreement",
        label: "Vector biorthogonal interface direct-solve agreement residual",
        value: diagnostic.residuals.referenceScatteringResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-interface-direct-reference-condition-number",
        label: "Vector biorthogonal interface direct-reference condition number",
        value: diagnostic.residuals.directReferenceSystemConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-biorthogonal-interface-left-system-condition-number",
        label: "Vector biorthogonal interface left-projected system condition number",
        value: diagnostic.residuals.leftProjectedSystemConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-biorthogonal-interface-right-system-condition-number",
        label: "Vector biorthogonal interface right-projected system condition number",
        value: diagnostic.residuals.rightProjectedSystemConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      ...(diagnostic.residuals.selfInterfaceReflectionResidual === null ? [] : [{
        id: "vector-biorthogonal-interface-self-reflection-residual",
        label: "Vector biorthogonal interface self-reflection residual",
        value: diagnostic.residuals.selfInterfaceReflectionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfInterfaceTransmissionResidual === null ? [] : [{
        id: "vector-biorthogonal-interface-self-transmission-residual",
        label: "Vector biorthogonal interface self-transmission residual",
        value: diagnostic.residuals.selfInterfaceTransmissionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.assemblyKind === "patterned-or-truncated-interface" ? [{
        id: "vector-biorthogonal-interface-patterned-production-blocker",
        label: "Patterned biorthogonal interface production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dBiorthogonalInterfaceMatching(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dLiBiorthogonalInterfaceMatchingResidualArtifact(
  input: VectorRcwa2dLiBiorthogonalInterfaceMatchingResidualInput
): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalInterfaceMatching({
    ...input.spec,
    biorthogonalInterfaceTolerance: input.tolerance ?? input.spec.biorthogonalInterfaceTolerance
  });
  const tolerance = input.tolerance
    ?? input.spec.biorthogonalInterfaceTolerance
    ?? input.spec.left.admittanceTolerance
    ?? input.spec.left.liOperatorTolerance
    ?? input.spec.left.tolerance
    ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "boundary-continuity",
    metrics: [
      {
        id: "vector-li-biorthogonal-interface-direct-reference-residual",
        label: "Vector Li biorthogonal interface direct-reference residual",
        value: diagnostic.residuals.directReferenceEquationResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-interface-left-projected-residual",
        label: "Vector Li biorthogonal interface left-projected residual",
        value: diagnostic.residuals.leftProjectedEquationResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-interface-right-projected-residual",
        label: "Vector Li biorthogonal interface right-projected residual",
        value: diagnostic.residuals.rightProjectedEquationResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-interface-dual-projection-agreement",
        label: "Vector Li biorthogonal interface dual-projection agreement residual",
        value: diagnostic.residuals.dualProjectionAgreementResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-interface-direct-solve-agreement",
        label: "Vector Li biorthogonal interface direct-solve agreement residual",
        value: diagnostic.residuals.referenceScatteringResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-interface-direct-reference-condition-number",
        label: "Vector Li biorthogonal interface direct-reference condition number",
        value: diagnostic.residuals.directReferenceSystemConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-li-biorthogonal-interface-left-system-condition-number",
        label: "Vector Li biorthogonal interface left-projected system condition number",
        value: diagnostic.residuals.leftProjectedSystemConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-li-biorthogonal-interface-right-system-condition-number",
        label: "Vector Li biorthogonal interface right-projected system condition number",
        value: diagnostic.residuals.rightProjectedSystemConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      ...(diagnostic.residuals.selfInterfaceReflectionResidual === null ? [] : [{
        id: "vector-li-biorthogonal-interface-self-reflection-residual",
        label: "Vector Li biorthogonal interface self-reflection residual",
        value: diagnostic.residuals.selfInterfaceReflectionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfInterfaceTransmissionResidual === null ? [] : [{
        id: "vector-li-biorthogonal-interface-self-transmission-residual",
        label: "Vector Li biorthogonal interface self-transmission residual",
        value: diagnostic.residuals.selfInterfaceTransmissionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.assemblyKind === "patterned-or-truncated-interface" ? [{
        id: "vector-li-biorthogonal-interface-patterned-production-blocker",
        label: "Patterned Li biorthogonal interface production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dLiBiorthogonalInterfaceMatching(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dLayerSMatrixResidualArtifact(input: VectorRcwa2dLayerSMatrixResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dLayerSMatrix({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "boundary-continuity",
    metrics: [
      {
        id: "vector-layer-left-interface-residual",
        label: "Vector layer left-interface residual",
        value: diagnostic.residuals.leftInterfaceResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-layer-right-interface-residual",
        label: "Vector layer right-interface residual",
        value: diagnostic.residuals.rightInterfaceResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-layer-interface-condition-number",
        label: "Vector layer max interface system condition number",
        value: diagnostic.residuals.maxInterfaceSystemConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-layer-redheffer-denominator-condition-number",
        label: "Vector layer max Redheffer denominator condition number",
        value: diagnostic.residuals.maxRedhefferDenominatorConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-layer-mode-sorting-permutation-residual",
        label: "Vector layer mode-sorting permutation residual",
        value: diagnostic.residuals.maxModeSortingPermutationResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-layer-mode-sorting-eigen-residual",
        label: "Vector layer mode-sorting eigen residual",
        value: diagnostic.residuals.maxModeSortingEigenResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.maxModeSortingHomogeneousTwoModesResidual === null ? [] : [{
        id: "vector-layer-mode-sorting-homogeneous-two-modes-residual",
        label: "Vector layer mode-sorting homogeneous two-modes residual",
        value: diagnostic.residuals.maxModeSortingHomogeneousTwoModesResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.maxModeSortingHomogeneousSpectrumMatchingResidual === null ? [] : [{
        id: "vector-layer-mode-sorting-homogeneous-spectrum-matching-residual",
        label: "Vector layer mode-sorting homogeneous spectrum matching residual",
        value: diagnostic.residuals.maxModeSortingHomogeneousSpectrumMatchingResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfLayerReflectionResidual === null ? [] : [{
        id: "vector-layer-self-reflection-residual",
        label: "Vector self-layer reflection residual",
        value: diagnostic.residuals.selfLayerReflectionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfLayerTransmissionResidual === null ? [] : [{
        id: "vector-layer-self-transmission-residual",
        label: "Vector self-layer transmission residual",
        value: diagnostic.residuals.selfLayerTransmissionResidual,
        tolerance,
        unit: "normalized"
      }]),
      {
        id: "vector-layer-propagation-passivity-excess",
        label: "Vector layer propagation passivity excess",
        value: diagnostic.residuals.propagationPassivityExcess,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.assemblyKind === "patterned-or-truncated-layer" ? [{
        id: "vector-layer-patterned-production-blocker",
        label: "Patterned layer S-matrix production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dLayerSMatrix(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dBiorthogonalLayerSMatrixResidualArtifact(
  input: VectorRcwa2dBiorthogonalLayerSMatrixResidualInput
): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dBiorthogonalLayerSMatrix({
    ...input.spec,
    biorthogonalLayerTolerance: input.tolerance ?? input.spec.biorthogonalLayerTolerance
  });
  const tolerance = input.tolerance ?? input.spec.biorthogonalLayerTolerance ?? input.spec.layer.admittanceTolerance ?? input.spec.layer.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "boundary-continuity",
    metrics: [
      {
        id: "vector-biorthogonal-layer-left-interface-residual",
        label: "Vector biorthogonal layer left interface residual",
        value: diagnostic.residuals.leftProjectedInterfaceResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-layer-right-interface-residual",
        label: "Vector biorthogonal layer right interface residual",
        value: diagnostic.residuals.rightProjectedInterfaceResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-layer-left-direct-agreement",
        label: "Vector biorthogonal layer left direct-interface agreement residual",
        value: diagnostic.residuals.leftInterfaceDirectAgreementResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-layer-right-direct-agreement",
        label: "Vector biorthogonal layer right direct-interface agreement residual",
        value: diagnostic.residuals.rightInterfaceDirectAgreementResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-layer-direct-reference-interface-condition-number",
        label: "Vector biorthogonal layer direct-reference interface condition number",
        value: diagnostic.residuals.maxDirectReferenceInterfaceConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-biorthogonal-layer-projected-interface-condition-number",
        label: "Vector biorthogonal layer projected interface condition number",
        value: diagnostic.residuals.maxProjectedInterfaceConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-biorthogonal-layer-redheffer-denominator-condition-number",
        label: "Vector biorthogonal layer Redheffer denominator condition number",
        value: diagnostic.residuals.maxRedhefferDenominatorConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-biorthogonal-layer-direct-smatrix-agreement",
        label: "Vector biorthogonal layer direct S-matrix agreement residual",
        value: diagnostic.residuals.directLayerScatteringResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.selfLayerReflectionResidual === null ? [] : [{
        id: "vector-biorthogonal-layer-self-reflection-residual",
        label: "Vector biorthogonal self-layer reflection residual",
        value: diagnostic.residuals.selfLayerReflectionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfLayerTransmissionResidual === null ? [] : [{
        id: "vector-biorthogonal-layer-self-transmission-residual",
        label: "Vector biorthogonal self-layer transmission residual",
        value: diagnostic.residuals.selfLayerTransmissionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.assemblyKind === "patterned-or-truncated-layer" ? [{
        id: "vector-biorthogonal-layer-patterned-production-blocker",
        label: "Patterned biorthogonal layer production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dBiorthogonalLayerSMatrix(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dBiorthogonalStackSMatrixResidualArtifact(
  input: VectorRcwa2dBiorthogonalStackSMatrixResidualInput
): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dBiorthogonalStackSMatrix({
    ...input.spec,
    biorthogonalStackTolerance: input.tolerance ?? input.spec.biorthogonalStackTolerance
  });
  const tolerance = input.tolerance ?? input.spec.biorthogonalStackTolerance ?? input.spec.leftExterior.admittanceTolerance ?? input.spec.leftExterior.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "boundary-continuity",
    metrics: [
      {
        id: "vector-biorthogonal-stack-interface-residual",
        label: "Vector biorthogonal stack projected interface residual",
        value: diagnostic.residuals.maxProjectedInterfaceResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-stack-interface-direct-agreement",
        label: "Vector biorthogonal stack direct-interface agreement residual",
        value: diagnostic.residuals.maxInterfaceDirectAgreementResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-stack-direct-reference-interface-condition-number",
        label: "Vector biorthogonal stack direct-reference interface condition number",
        value: diagnostic.residuals.maxDirectReferenceInterfaceConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-biorthogonal-stack-projected-interface-condition-number",
        label: "Vector biorthogonal stack projected interface condition number",
        value: diagnostic.residuals.maxProjectedInterfaceConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-biorthogonal-stack-redheffer-denominator-condition-number",
        label: "Vector biorthogonal stack Redheffer denominator condition number",
        value: diagnostic.residuals.maxRedhefferDenominatorConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-biorthogonal-stack-direct-smatrix-agreement",
        label: "Vector biorthogonal stack direct S-matrix agreement residual",
        value: diagnostic.residuals.directStackScatteringResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-stack-redheffer-associativity-residual",
        label: "Vector biorthogonal stack Redheffer associativity residual",
        value: diagnostic.residuals.cascadeAssociativityResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.selfStackReflectionResidual === null ? [] : [{
        id: "vector-biorthogonal-stack-self-reflection-residual",
        label: "Vector biorthogonal self-stack reflection residual",
        value: diagnostic.residuals.selfStackReflectionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackTransmissionResidual === null ? [] : [{
        id: "vector-biorthogonal-stack-self-transmission-residual",
        label: "Vector biorthogonal self-stack transmission residual",
        value: diagnostic.residuals.selfStackTransmissionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.stackKind === "patterned-or-truncated-stack" ? [{
        id: "vector-biorthogonal-stack-patterned-production-blocker",
        label: "Patterned biorthogonal stack production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dBiorthogonalStackSMatrix(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dPortNormalizationResidualArtifact(input: VectorRcwa2dPortNormalizationResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dPortNormalization({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.portTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-port-left-scale-inverse-residual",
        label: "Vector port left scale inverse residual",
        value: diagnostic.residuals.leftScaleInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-port-right-scale-inverse-residual",
        label: "Vector port right scale inverse residual",
        value: diagnostic.residuals.rightScaleInverseResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.selfLayerNormalizedReflectionResidual === null ? [] : [{
        id: "vector-port-self-layer-reflection-residual",
        label: "Vector port-normalized self-layer reflection residual",
        value: diagnostic.residuals.selfLayerNormalizedReflectionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfLayerNormalizedTransmissionResidual === null ? [] : [{
        id: "vector-port-self-layer-transmission-residual",
        label: "Vector port-normalized self-layer transmission residual",
        value: diagnostic.residuals.selfLayerNormalizedTransmissionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.assemblyKind === "patterned-or-truncated-layer" ? [{
        id: "vector-port-patterned-production-blocker",
        label: "Patterned port normalization production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dPortNormalization(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dPowerPortNormalizationResidualArtifact(input: VectorRcwa2dPowerPortNormalizationResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dPowerPortNormalization({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.powerTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "flux-balance",
    metrics: [
      {
        id: "vector-power-port-left-transform-inverse-residual",
        label: "Vector power-port left transform inverse residual",
        value: diagnostic.residuals.leftTransformInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-right-transform-inverse-residual",
        label: "Vector power-port right transform inverse residual",
        value: diagnostic.residuals.rightTransformInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-left-unit-power-residual",
        label: "Vector power-port left unit-power residual",
        value: diagnostic.residuals.leftPropagatingUnitPowerResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-right-unit-power-residual",
        label: "Vector power-port right unit-power residual",
        value: diagnostic.residuals.rightPropagatingUnitPowerResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-left-flux-offdiagonal-residual",
        label: "Vector power-port left flux off-diagonal residual",
        value: diagnostic.residuals.leftFluxOffDiagonalResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-right-flux-offdiagonal-residual",
        label: "Vector power-port right flux off-diagonal residual",
        value: diagnostic.residuals.rightFluxOffDiagonalResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.selfLayerPowerReflectionResidual === null ? [] : [{
        id: "vector-power-port-self-layer-reflection-residual",
        label: "Vector power-port self-layer reflection residual",
        value: diagnostic.residuals.selfLayerPowerReflectionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfLayerPowerTransmissionResidual === null ? [] : [{
        id: "vector-power-port-self-layer-transmission-residual",
        label: "Vector power-port self-layer transmission residual",
        value: diagnostic.residuals.selfLayerPowerTransmissionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.assemblyKind === "patterned-or-truncated-layer" ? [{
        id: "vector-power-port-patterned-production-blocker",
        label: "Patterned power-port normalization production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dPowerPortNormalization(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dPowerPortStackNormalizationResidualArtifact(input: VectorRcwa2dPowerPortStackNormalizationResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dPowerPortStackNormalization({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.powerTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "flux-balance",
    metrics: [
      {
        id: "vector-power-port-stack-left-transform-inverse-residual",
        label: "Vector power-port stack left transform inverse residual",
        value: diagnostic.residuals.leftTransformInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-stack-right-transform-inverse-residual",
        label: "Vector power-port stack right transform inverse residual",
        value: diagnostic.residuals.rightTransformInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-stack-left-unit-power-residual",
        label: "Vector power-port stack left unit-power residual",
        value: diagnostic.residuals.leftPropagatingUnitPowerResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-stack-right-unit-power-residual",
        label: "Vector power-port stack right unit-power residual",
        value: diagnostic.residuals.rightPropagatingUnitPowerResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-stack-left-flux-offdiagonal-residual",
        label: "Vector power-port stack left flux off-diagonal residual",
        value: diagnostic.residuals.leftFluxOffDiagonalResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-stack-right-flux-offdiagonal-residual",
        label: "Vector power-port stack right flux off-diagonal residual",
        value: diagnostic.residuals.rightFluxOffDiagonalResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.selfStackPowerReflectionResidual === null ? [] : [{
        id: "vector-power-port-stack-self-reflection-residual",
        label: "Vector power-port stack self-stack reflection residual",
        value: diagnostic.residuals.selfStackPowerReflectionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackPowerTransmissionResidual === null ? [] : [{
        id: "vector-power-port-stack-self-transmission-residual",
        label: "Vector power-port stack self-stack transmission residual",
        value: diagnostic.residuals.selfStackPowerTransmissionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.stackKind === "patterned-or-truncated-stack" ? [{
        id: "vector-power-port-stack-patterned-production-blocker",
        label: "Patterned power-port stack normalization production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dPowerPortStackNormalization(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dLiPowerPortStackNormalizationResidualArtifact(input: VectorRcwa2dLiPowerPortStackNormalizationResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dLiPowerPortStackNormalization({
    ...input.spec,
    powerTolerance: input.tolerance ?? input.spec.powerTolerance
  });
  const tolerance = input.tolerance ?? input.spec.powerTolerance ?? input.spec.liBiorthogonalStackTolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "flux-balance",
    metrics: [
      {
        id: "vector-power-port-li-stack-left-transform-inverse-residual",
        label: "Vector Li power-port stack left transform inverse residual",
        value: diagnostic.residuals.leftTransformInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-li-stack-right-transform-inverse-residual",
        label: "Vector Li power-port stack right transform inverse residual",
        value: diagnostic.residuals.rightTransformInverseResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-li-stack-left-unit-power-residual",
        label: "Vector Li power-port stack left unit-power residual",
        value: diagnostic.residuals.leftPropagatingUnitPowerResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-li-stack-right-unit-power-residual",
        label: "Vector Li power-port stack right unit-power residual",
        value: diagnostic.residuals.rightPropagatingUnitPowerResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-li-stack-left-flux-offdiagonal-residual",
        label: "Vector Li power-port stack left flux off-diagonal residual",
        value: diagnostic.residuals.leftFluxOffDiagonalResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-power-port-li-stack-right-flux-offdiagonal-residual",
        label: "Vector Li power-port stack right flux off-diagonal residual",
        value: diagnostic.residuals.rightFluxOffDiagonalResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.selfStackPowerReflectionResidual === null ? [] : [{
        id: "vector-power-port-li-stack-self-reflection-residual",
        label: "Vector Li power-port stack self-stack reflection residual",
        value: diagnostic.residuals.selfStackPowerReflectionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackPowerTransmissionResidual === null ? [] : [{
        id: "vector-power-port-li-stack-self-transmission-residual",
        label: "Vector Li power-port stack self-stack transmission residual",
        value: diagnostic.residuals.selfStackPowerTransmissionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-power-port-li-stack-patterned-production-blocker",
        label: "Patterned Li power-port stack normalization production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dLiPowerPortStackNormalization(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dLiBiorthogonalLayerSMatrixResidualArtifact(
  input: VectorRcwa2dLiBiorthogonalLayerSMatrixResidualInput
): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalLayerSMatrix({
    ...input.spec,
    liBiorthogonalLayerTolerance: input.tolerance ?? input.spec.liBiorthogonalLayerTolerance
  });
  const tolerance = input.tolerance
    ?? input.spec.liBiorthogonalLayerTolerance
    ?? input.spec.layer.admittanceTolerance
    ?? input.spec.layer.liOperatorTolerance
    ?? input.spec.layer.tolerance
    ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "boundary-continuity",
    metrics: [
      {
        id: "vector-li-biorthogonal-layer-left-interface-residual",
        label: "Vector Li biorthogonal layer left interface residual",
        value: diagnostic.residuals.leftProjectedInterfaceResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-layer-right-interface-residual",
        label: "Vector Li biorthogonal layer right interface residual",
        value: diagnostic.residuals.rightProjectedInterfaceResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-layer-left-direct-agreement",
        label: "Vector Li biorthogonal layer left direct-interface agreement residual",
        value: diagnostic.residuals.leftInterfaceDirectAgreementResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-layer-right-direct-agreement",
        label: "Vector Li biorthogonal layer right direct-interface agreement residual",
        value: diagnostic.residuals.rightInterfaceDirectAgreementResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-layer-direct-reference-interface-condition-number",
        label: "Vector Li biorthogonal layer direct-reference interface condition number",
        value: diagnostic.residuals.maxDirectReferenceInterfaceConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-li-biorthogonal-layer-projected-interface-condition-number",
        label: "Vector Li biorthogonal layer projected interface condition number",
        value: diagnostic.residuals.maxProjectedInterfaceConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-li-biorthogonal-layer-redheffer-denominator-condition-number",
        label: "Vector Li biorthogonal layer Redheffer denominator condition number",
        value: diagnostic.residuals.maxRedhefferDenominatorConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      ...(diagnostic.residuals.selfLayerReflectionResidual === null ? [] : [{
        id: "vector-li-biorthogonal-layer-self-reflection-residual",
        label: "Vector Li biorthogonal self-layer reflection residual",
        value: diagnostic.residuals.selfLayerReflectionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfLayerTransmissionResidual === null ? [] : [{
        id: "vector-li-biorthogonal-layer-self-transmission-residual",
        label: "Vector Li biorthogonal self-layer transmission residual",
        value: diagnostic.residuals.selfLayerTransmissionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.assemblyKind === "patterned-or-truncated-layer" ? [{
        id: "vector-li-biorthogonal-layer-patterned-production-blocker",
        label: "Patterned Li biorthogonal layer production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dLiBiorthogonalLayerSMatrix(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dStackSMatrixResidualArtifact(input: VectorRcwa2dStackSMatrixResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dStackSMatrix({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "boundary-continuity",
    metrics: [
      {
        id: "vector-stack-max-interface-residual",
        label: "Vector stack max interface residual",
        value: diagnostic.residuals.maxInterfaceResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-stack-interface-condition-number",
        label: "Vector stack max interface system condition number",
        value: diagnostic.residuals.maxInterfaceSystemConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-stack-redheffer-denominator-condition-number",
        label: "Vector stack Redheffer denominator condition number",
        value: diagnostic.residuals.maxRedhefferDenominatorConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-stack-mode-sorting-permutation-residual",
        label: "Vector stack mode-sorting permutation residual",
        value: diagnostic.residuals.maxModeSortingPermutationResidual,
        tolerance: 0,
        unit: "permutation"
      },
      {
        id: "vector-stack-mode-sorting-eigen-residual",
        label: "Vector stack mode-sorting inherited eigen residual",
        value: diagnostic.residuals.maxModeSortingEigenResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.maxModeSortingHomogeneousTwoModesResidual === null ? [] : [{
        id: "vector-stack-mode-sorting-homogeneous-two-modes-residual",
        label: "Vector stack mode-sorting homogeneous two-modes residual",
        value: diagnostic.residuals.maxModeSortingHomogeneousTwoModesResidual,
        tolerance: 0,
        unit: "count"
      }]),
      ...(diagnostic.residuals.maxModeSortingHomogeneousSpectrumMatchingResidual === null ? [] : [{
        id: "vector-stack-mode-sorting-homogeneous-spectrum-matching-residual",
        label: "Vector stack mode-sorting homogeneous spectrum matching residual",
        value: diagnostic.residuals.maxModeSortingHomogeneousSpectrumMatchingResidual,
        tolerance,
        unit: "normalized"
      }]),
      {
        id: "vector-stack-redheffer-associativity-residual",
        label: "Vector stack Redheffer associativity residual",
        value: diagnostic.residuals.cascadeAssociativityResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-stack-propagation-passivity-excess",
        label: "Vector stack propagation passivity excess",
        value: diagnostic.residuals.propagationPassivityExcess,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.selfStackReflectionResidual === null ? [] : [{
        id: "vector-stack-self-reflection-residual",
        label: "Vector self-stack reflection residual",
        value: diagnostic.residuals.selfStackReflectionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackTransmissionResidual === null ? [] : [{
        id: "vector-stack-self-transmission-residual",
        label: "Vector self-stack transmission residual",
        value: diagnostic.residuals.selfStackTransmissionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.stackKind === "patterned-or-truncated-stack" ? [{
        id: "vector-stack-patterned-production-blocker",
        label: "Patterned stack S-matrix production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dStackSMatrix(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dLiBiorthogonalStackSMatrixResidualArtifact(
  input: VectorRcwa2dLiBiorthogonalStackSMatrixResidualInput
): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalStackSMatrix({
    ...input.spec,
    liBiorthogonalStackTolerance: input.tolerance ?? input.spec.liBiorthogonalStackTolerance
  });
  const tolerance = input.tolerance
    ?? input.spec.liBiorthogonalStackTolerance
    ?? input.spec.layers[0]?.admittanceTolerance
    ?? input.spec.layers[0]?.liOperatorTolerance
    ?? input.spec.layers[0]?.tolerance
    ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "boundary-continuity",
    metrics: [
      {
        id: "vector-li-biorthogonal-stack-interface-residual",
        label: "Vector Li biorthogonal stack projected interface residual",
        value: diagnostic.residuals.maxProjectedInterfaceResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-stack-interface-direct-agreement",
        label: "Vector Li biorthogonal stack direct-interface agreement residual",
        value: diagnostic.residuals.maxInterfaceDirectAgreementResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-stack-direct-reference-interface-condition-number",
        label: "Vector Li biorthogonal stack direct-reference interface condition number",
        value: diagnostic.residuals.maxDirectReferenceInterfaceConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-li-biorthogonal-stack-projected-interface-condition-number",
        label: "Vector Li biorthogonal stack projected interface condition number",
        value: diagnostic.residuals.maxProjectedInterfaceConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-li-biorthogonal-stack-redheffer-denominator-condition-number",
        label: "Vector Li biorthogonal stack Redheffer denominator condition number",
        value: diagnostic.residuals.maxRedhefferDenominatorConditionNumber,
        tolerance: modalConditionMetricTolerance(tolerance),
        unit: "condition-number"
      },
      {
        id: "vector-li-biorthogonal-stack-redheffer-associativity-residual",
        label: "Vector Li biorthogonal stack Redheffer associativity residual",
        value: diagnostic.residuals.cascadeAssociativityResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.selfStackReflectionResidual === null ? [] : [{
        id: "vector-li-biorthogonal-stack-self-reflection-residual",
        label: "Vector Li biorthogonal self-stack reflection residual",
        value: diagnostic.residuals.selfStackReflectionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackTransmissionResidual === null ? [] : [{
        id: "vector-li-biorthogonal-stack-self-transmission-residual",
        label: "Vector Li biorthogonal self-stack transmission residual",
        value: diagnostic.residuals.selfStackTransmissionResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.stackKind === "patterned-or-truncated-stack" ? [{
        id: "vector-li-biorthogonal-stack-patterned-production-blocker",
        label: "Patterned Li biorthogonal stack production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dLiBiorthogonalStackSMatrix(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsResidualArtifact(
  input: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsResidualInput
): FieldResidualArtifact {
  const tolerance = input.tolerance
    ?? input.spec.liSourceDrivenOrderFieldTolerance
    ?? input.spec.liBiorthogonalStackTolerance
    ?? input.spec.leftExterior.admittanceTolerance
    ?? input.spec.leftExterior.liOperatorTolerance
    ?? input.spec.leftExterior.liFactorizationTolerance
    ?? input.spec.leftExterior.tolerance
    ?? 1e-9;
  const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalSourceDrivenOrderFields({
    ...input.spec,
    liSourceDrivenOrderFieldTolerance: tolerance,
    liBiorthogonalStackTolerance: input.spec.liBiorthogonalStackTolerance ?? tolerance
  });
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "flux-balance",
    metrics: [
      {
        id: "vector-li-biorthogonal-source-driven-order-source-projection-residual",
        label: "Vector Li biorthogonal source-driven order Li source-projection residual",
        value: diagnostic.residuals.liSourceProjectionResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-source-driven-order-power-port-amplitude-residual",
        label: "Vector Li biorthogonal source-driven order power-port amplitude residual",
        value: diagnostic.residuals.liPowerPortAmplitudeResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-source-driven-order-reference-direct-power-port-amplitude-residual",
        label: "Vector Li biorthogonal source-driven inherited reference direct power-port amplitude residual",
        value: diagnostic.residuals.referenceDirectPowerPortAmplitudeResidual,
        tolerance,
        unit: "field-amplitude"
      },
      {
        id: "vector-li-biorthogonal-source-driven-order-transversality-residual",
        label: "Vector Li biorthogonal source-driven order transversality residual",
        value: diagnostic.residuals.maxOrderTransversalityResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-source-driven-order-reference-agreement",
        label: "Vector Li biorthogonal source-driven reference order-power agreement residual",
        value: diagnostic.residuals.referenceOrderPowerResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-li-biorthogonal-source-driven-order-reference-field-residual",
        label: "Vector Li biorthogonal source-driven reference complex order-field residual",
        value: diagnostic.residuals.referenceOrderFieldResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.referencePlanarJonesPowerResidual === null ? [] : [{
        id: "vector-li-biorthogonal-source-driven-order-planar-jones-power-residual",
        label: "Vector Li biorthogonal source-driven inherited planar Jones power residual",
        value: diagnostic.residuals.referencePlanarJonesPowerResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.referencePlanarJonesFieldResidual === null ? [] : [{
        id: "vector-li-biorthogonal-source-driven-order-planar-jones-field-residual",
        label: "Vector Li biorthogonal source-driven inherited planar Jones complex E/H field residual",
        value: diagnostic.residuals.referencePlanarJonesFieldResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackReflectedPowerResidual === null ? [] : [{
        id: "vector-li-biorthogonal-source-driven-order-self-reflected-power-residual",
        label: "Vector Li biorthogonal source-driven self-stack reflected power residual",
        value: diagnostic.residuals.selfStackReflectedPowerResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackTransmittedPowerResidual === null ? [] : [{
        id: "vector-li-biorthogonal-source-driven-order-self-transmitted-power-residual",
        label: "Vector Li biorthogonal source-driven self-stack transmitted power residual",
        value: diagnostic.residuals.selfStackTransmittedPowerResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackEnergyResidual === null ? [] : [{
        id: "vector-li-biorthogonal-source-driven-order-self-energy-residual",
        label: "Vector Li biorthogonal source-driven self-stack energy residual",
        value: diagnostic.residuals.selfStackEnergyResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-li-biorthogonal-source-driven-order-patterned-production-blocker",
        label: "Patterned Li biorthogonal source-driven order-field production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dLiBiorthogonalSourceDrivenOrderFields(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dModeSortingResidualArtifact(input: VectorRcwa2dModeSortingResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dModeSorting({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.sortingTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-mode-sorting-permutation-residual",
        label: "Vector mode sorting permutation residual",
        value: diagnostic.residuals.sortedPermutationResidual,
        tolerance: 0,
        unit: "permutation"
      },
      ...(diagnostic.residuals.homogeneousTwoModesPerHarmonicResidual === null ? [] : [{
        id: "vector-mode-sorting-homogeneous-two-modes-residual",
        label: "Vector homogeneous two-modes-per-harmonic residual",
        value: diagnostic.residuals.homogeneousTwoModesPerHarmonicResidual,
        tolerance: 0,
        unit: "count"
      }]),
      {
        id: "vector-mode-sorting-eigen-residual",
        label: "Vector mode sorting inherited eigen residual",
        value: diagnostic.residuals.maxModeEigenResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.maxExpectedEigenvalueResidual === null ? [] : [{
        id: "vector-mode-sorting-homogeneous-spectrum-residual",
        label: "Vector mode sorting inherited homogeneous eigenspectrum residual",
        value: diagnostic.residuals.maxExpectedEigenvalueResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.maxExpectedEigenvalueMatchingResidual === null ? [] : [{
        id: "vector-mode-sorting-homogeneous-spectrum-matching-residual",
        label: "Vector mode sorting inherited homogeneous eigenspectrum matching residual",
        value: diagnostic.residuals.maxExpectedEigenvalueMatchingResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.assemblyKind === "patterned-or-truncated" ? [{
        id: "vector-mode-sorting-patterned-production-blocker",
        label: "Patterned mode sorting production blocker",
        value: 1,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dModeSorting(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dModeTrackingResidualArtifact(input: VectorRcwa2dModeTrackingResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dModeTracking({
    ...input.spec,
    trackingTolerance: input.tolerance ?? input.spec.trackingTolerance
  });
  const tolerance = input.tolerance ?? input.spec.trackingTolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-mode-tracking-permutation-residual",
        label: "Vector mode tracking permutation residual",
        value: diagnostic.residuals.permutationResidual,
        tolerance: 0,
        unit: "permutation"
      },
      ...(diagnostic.residuals.selfIdentityPermutationResidual === null ? [] : [{
        id: "vector-mode-tracking-self-identity-residual",
        label: "Vector self mode-tracking identity residual",
        value: diagnostic.residuals.selfIdentityPermutationResidual,
        tolerance: 0,
        unit: "permutation"
      }]),
      {
        id: "vector-mode-tracking-overlap-deficit",
        label: "Vector mode tracking maximum overlap deficit",
        value: diagnostic.residuals.maxOverlapDeficit,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-mode-tracking-patterned-production-blocker",
        label: "Patterned mode tracking production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dModeTracking(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dBiorthogonalModeTrackingResidualArtifact(input: VectorRcwa2dBiorthogonalModeTrackingResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dBiorthogonalModeTracking({
    ...input.spec,
    biorthogonalTrackingTolerance: input.tolerance ?? input.spec.biorthogonalTrackingTolerance
  });
  const tolerance = input.tolerance ?? input.spec.biorthogonalTrackingTolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-biorthogonal-mode-tracking-permutation-residual",
        label: "Vector biorthogonal mode tracking permutation residual",
        value: diagnostic.residuals.permutationResidual,
        tolerance: 0,
        unit: "permutation"
      },
      ...(diagnostic.residuals.selfIdentityPermutationResidual === null ? [] : [{
        id: "vector-biorthogonal-mode-tracking-self-identity-residual",
        label: "Vector biorthogonal self-tracking identity residual",
        value: diagnostic.residuals.selfIdentityPermutationResidual,
        tolerance: 0,
        unit: "permutation"
      }]),
      ...(diagnostic.residuals.electricSelfOverlapIdentityResidual === null ? [] : [{
        id: "vector-biorthogonal-electric-self-overlap-residual",
        label: "Vector biorthogonal electric self-overlap residual",
        value: diagnostic.residuals.electricSelfOverlapIdentityResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.magneticSelfOverlapIdentityResidual === null ? [] : [{
        id: "vector-biorthogonal-magnetic-self-overlap-residual",
        label: "Vector biorthogonal magnetic self-overlap residual",
        value: diagnostic.residuals.magneticSelfOverlapIdentityResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.combinedSelfOverlapIdentityResidual === null ? [] : [{
        id: "vector-biorthogonal-combined-self-overlap-residual",
        label: "Vector biorthogonal combined self-overlap residual",
        value: diagnostic.residuals.combinedSelfOverlapIdentityResidual,
        tolerance,
        unit: "normalized"
      }]),
      {
        id: "vector-biorthogonal-mode-tracking-overlap-deficit",
        label: "Vector biorthogonal mode tracking maximum overlap deficit",
        value: diagnostic.residuals.maxCombinedOverlapDeficit,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-biorthogonal-mode-tracking-patterned-production-blocker",
        label: "Patterned biorthogonal mode tracking production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dBiorthogonalModeTracking(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dSourceProjectionResidualArtifact(input: VectorRcwa2dSourceProjectionResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dSourceProjection({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.sourceProjectionTolerance ?? input.spec.admittanceTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-source-projection-electric-residual",
        label: "Vector source-projection electric residual",
        value: diagnostic.residuals.electricProjectionResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-source-projection-magnetic-residual",
        label: "Vector source-projection magnetic residual",
        value: diagnostic.residuals.magneticProjectionResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-source-projection-boundary-residual",
        label: "Vector source-projection combined E/H boundary residual",
        value: diagnostic.residuals.combinedBoundaryProjectionResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-source-projection-transversality-residual",
        label: "Vector source-projection k dot E residual",
        value: diagnostic.residuals.transversalityResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-source-projection-positive-flux-residual",
        label: "Vector source-projection positive incident flux residual",
        value: diagnostic.residuals.incidentPowerFluxPositiveResidual,
        tolerance: 0,
        unit: "boolean"
      },
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-source-projection-patterned-production-blocker",
        label: "Patterned source-projection production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dSourceProjection(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dSourceDrivenOrderFieldsResidualArtifact(input: VectorRcwa2dSourceDrivenOrderFieldsResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dSourceDrivenOrderFields({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.sourceDrivenOrderFieldTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "flux-balance",
    metrics: [
      {
        id: "vector-source-driven-order-source-projection-residual",
        label: "Vector source-driven order source-projection residual",
        value: diagnostic.residuals.sourceProjectionResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-source-driven-order-power-port-amplitude-residual",
        label: "Vector source-driven order power-port amplitude residual",
        value: diagnostic.residuals.powerPortAmplitudeResidual,
        tolerance,
        unit: "field-amplitude"
      },
      ...(diagnostic.residuals.stackModeSortingPermutationResidual === null ? [] : [{
        id: "vector-source-driven-order-stack-mode-sorting-permutation-residual",
        label: "Vector source-driven stack mode-sorting permutation residual",
        value: diagnostic.residuals.stackModeSortingPermutationResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.stackModeSortingEigenResidual === null ? [] : [{
        id: "vector-source-driven-order-stack-mode-sorting-eigen-residual",
        label: "Vector source-driven stack mode-sorting eigen residual",
        value: diagnostic.residuals.stackModeSortingEigenResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.stackModeSortingHomogeneousTwoModesResidual === null ? [] : [{
        id: "vector-source-driven-order-stack-mode-sorting-homogeneous-two-modes-residual",
        label: "Vector source-driven stack mode-sorting homogeneous two-modes residual",
        value: diagnostic.residuals.stackModeSortingHomogeneousTwoModesResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.stackModeSortingHomogeneousSpectrumMatchingResidual === null ? [] : [{
        id: "vector-source-driven-order-stack-mode-sorting-homogeneous-spectrum-matching-residual",
        label: "Vector source-driven stack mode-sorting homogeneous spectrum matching residual",
        value: diagnostic.residuals.stackModeSortingHomogeneousSpectrumMatchingResidual,
        tolerance,
        unit: "normalized"
      }]),
      {
        id: "vector-source-driven-order-transversality-residual",
        label: "Vector source-driven order transversality residual",
        value: diagnostic.residuals.maxOrderTransversalityResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.selfStackReflectedPowerResidual === null ? [] : [{
        id: "vector-source-driven-order-self-reflected-power-residual",
        label: "Vector source-driven self-stack reflected power residual",
        value: diagnostic.residuals.selfStackReflectedPowerResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackTransmittedPowerResidual === null ? [] : [{
        id: "vector-source-driven-order-self-transmitted-power-residual",
        label: "Vector source-driven self-stack transmitted power residual",
        value: diagnostic.residuals.selfStackTransmittedPowerResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackEnergyResidual === null ? [] : [{
        id: "vector-source-driven-order-self-energy-residual",
        label: "Vector source-driven self-stack energy residual",
        value: diagnostic.residuals.selfStackEnergyResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.planarJonesPowerResidual === null ? [] : [{
        id: "vector-source-driven-order-planar-jones-power-residual",
        label: "Vector source-driven planar Jones power residual",
        value: diagnostic.residuals.planarJonesPowerResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.planarJonesFieldResidual === null ? [] : [{
        id: "vector-source-driven-order-planar-jones-field-residual",
        label: "Vector source-driven planar Jones complex E/H field residual",
        value: diagnostic.residuals.planarJonesFieldResidual,
        tolerance,
        unit: "field-amplitude"
      }]),
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-source-driven-order-patterned-production-blocker",
        label: "Patterned source-driven order-field production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dSourceDrivenOrderFields(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createSharedVectorRcwa2dNearFieldResidualArtifact(input: VectorRcwa2dNearFieldResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dNearField({
    id: input.id,
    label: input.label,
    spec: input.spec,
    zSamplesM: input.zSamplesM,
    xSampleCount: input.xSampleCount,
    ySampleCount: input.ySampleCount,
    tolerance: input.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.sourceDrivenOrderFieldTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "field-equation",
    metrics: [
      {
        id: "vector-2d-near-field-electric-transversality-residual",
        label: "2D vector near-field electric transversality residual",
        value: diagnostic.residuals.maxElectricTransversalityResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-2d-near-field-magnetic-transversality-residual",
        label: "2D vector near-field magnetic transversality residual",
        value: diagnostic.residuals.maxMagneticTransversalityResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-2d-near-field-finite-sample-residual",
        label: "2D vector near-field finite sample residual",
        value: diagnostic.residuals.maxFiniteFieldResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-2d-near-field-flux-consistency-residual",
        label: "2D vector near-field flux consistency residual",
        value: diagnostic.residuals.maxFluxConsistencyResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.outputOrderFieldResidual === null ? [] : [{
        id: "vector-2d-near-field-output-order-field-residual",
        label: "2D vector near-field output order-field residual",
        value: diagnostic.residuals.outputOrderFieldResidual,
        tolerance,
        unit: "field-amplitude"
      }]),
      ...(diagnostic.residuals.nonSelfStackProductionBlocker > 0 ? [{
        id: "vector-2d-near-field-nonself-stack-production-blocker",
        label: "Non-self homogeneous 2D vector near-field production blocker",
        value: diagnostic.residuals.nonSelfStackProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : []),
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-2d-near-field-patterned-production-blocker",
        label: "Patterned 2D vector near-field production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dNearField(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dBiorthogonalSourceDrivenOrderFieldsResidualArtifact(
  input: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsResidualInput
): FieldResidualArtifact {
  const tolerance = input.tolerance
    ?? input.spec.biorthogonalSourceDrivenOrderFieldTolerance
    ?? input.spec.biorthogonalStackTolerance
    ?? input.spec.leftExterior.admittanceTolerance
    ?? input.spec.leftExterior.tolerance
    ?? 1e-9;
  const diagnostic = diagnoseVectorRcwa2dBiorthogonalSourceDrivenOrderFields({
    ...input.spec,
    biorthogonalSourceDrivenOrderFieldTolerance: tolerance,
    biorthogonalStackTolerance: input.spec.biorthogonalStackTolerance ?? tolerance
  });
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "flux-balance",
    metrics: [
      {
        id: "vector-biorthogonal-source-driven-order-source-projection-residual",
        label: "Vector biorthogonal source-driven order source-projection residual",
        value: diagnostic.residuals.sourceProjectionResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-source-driven-order-transversality-residual",
        label: "Vector biorthogonal source-driven order transversality residual",
        value: diagnostic.residuals.maxOrderTransversalityResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-source-driven-order-direct-power-port-amplitude-residual",
        label: "Vector biorthogonal source-driven inherited direct power-port amplitude residual",
        value: diagnostic.residuals.directPowerPortAmplitudeResidual,
        tolerance,
        unit: "field-amplitude"
      },
      {
        id: "vector-biorthogonal-source-driven-order-direct-agreement",
        label: "Vector biorthogonal source-driven direct order-power agreement residual",
        value: diagnostic.residuals.directOrderPowerResidual,
        tolerance,
        unit: "normalized"
      },
      {
        id: "vector-biorthogonal-source-driven-order-direct-field-residual",
        label: "Vector biorthogonal source-driven direct complex order-field residual",
        value: diagnostic.residuals.directOrderFieldResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.directPlanarJonesPowerResidual === null ? [] : [{
        id: "vector-biorthogonal-source-driven-order-planar-jones-power-residual",
        label: "Vector biorthogonal source-driven inherited planar Jones power residual",
        value: diagnostic.residuals.directPlanarJonesPowerResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.directPlanarJonesFieldResidual === null ? [] : [{
        id: "vector-biorthogonal-source-driven-order-planar-jones-field-residual",
        label: "Vector biorthogonal source-driven inherited planar Jones complex E/H field residual",
        value: diagnostic.residuals.directPlanarJonesFieldResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackReflectedPowerResidual === null ? [] : [{
        id: "vector-biorthogonal-source-driven-order-self-reflected-power-residual",
        label: "Vector biorthogonal source-driven self-stack reflected power residual",
        value: diagnostic.residuals.selfStackReflectedPowerResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackTransmittedPowerResidual === null ? [] : [{
        id: "vector-biorthogonal-source-driven-order-self-transmitted-power-residual",
        label: "Vector biorthogonal source-driven self-stack transmitted power residual",
        value: diagnostic.residuals.selfStackTransmittedPowerResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackEnergyResidual === null ? [] : [{
        id: "vector-biorthogonal-source-driven-order-self-energy-residual",
        label: "Vector biorthogonal source-driven self-stack energy residual",
        value: diagnostic.residuals.selfStackEnergyResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-biorthogonal-source-driven-order-patterned-production-blocker",
        label: "Patterned biorthogonal source-driven order-field production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dBiorthogonalSourceDrivenOrderFields(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createVectorRcwa2dOrderFieldsResidualArtifact(input: VectorRcwa2dOrderFieldsResidualInput): FieldResidualArtifact {
  const diagnostic = diagnoseVectorRcwa2dOrderFields({
    ...input.spec,
    tolerance: input.tolerance ?? input.spec.tolerance
  });
  const tolerance = input.tolerance ?? input.spec.orderFieldTolerance ?? input.spec.tolerance ?? 1e-9;
  return createFieldResidualArtifact({
    id: input.id,
    label: input.label,
    solverKind: "rigorous-rcwa",
    residualKind: "flux-balance",
    metrics: [
      {
        id: "vector-order-field-transversality-residual",
        label: "Vector order-field transversality residual",
        value: diagnostic.residuals.maxOrderTransversalityResidual,
        tolerance,
        unit: "normalized"
      },
      ...(diagnostic.residuals.selfStackReflectedPowerResidual === null ? [] : [{
        id: "vector-order-field-self-reflected-power-residual",
        label: "Vector order-field self-stack reflected power residual",
        value: diagnostic.residuals.selfStackReflectedPowerResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackTransmittedPowerResidual === null ? [] : [{
        id: "vector-order-field-self-transmitted-power-residual",
        label: "Vector order-field self-stack transmitted power residual",
        value: diagnostic.residuals.selfStackTransmittedPowerResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.selfStackEnergyResidual === null ? [] : [{
        id: "vector-order-field-self-energy-residual",
        label: "Vector order-field self-stack energy residual",
        value: diagnostic.residuals.selfStackEnergyResidual,
        tolerance,
        unit: "normalized"
      }]),
      ...(diagnostic.residuals.patternedProductionBlocker > 0 ? [{
        id: "vector-order-field-patterned-production-blocker",
        label: "Patterned order-field production blocker",
        value: diagnostic.residuals.patternedProductionBlocker,
        tolerance: 0,
        unit: "blocked"
      }] : [])
    ],
    diagnostics: [diagnosticsForVector2dOrderFields(diagnostic)],
    warnings: diagnostic.warnings
  });
}

export function createRigorousRcwa1dCoreComparisonArtifacts(input: {
  flatLayer: RigorousRcwa1dComparisonInput;
  losslessEnergy: RigorousRcwa1dComparisonInput;
  lossyEnergy: RigorousRcwa1dComparisonInput;
}): SolverComparisonArtifact[] {
  return [
    createRigorousRcwa1dFlatLayerTmmComparison(input.flatLayer),
    createRigorousRcwa1dEnergyClosureComparison(input.losslessEnergy),
    createRigorousRcwa1dEnergyClosureComparison(input.lossyEnergy)
  ];
}

function metric(observableId: string, candidateValue: number, referenceValue: number, tolerance: number) {
  return {
    observableId,
    candidateValue,
    referenceValue,
    residual: Math.abs(candidateValue - referenceValue),
    tolerance
  };
}

function planarLayerMaterial(spec: RigorousRcwa1dSpec): MaxwellMaterialSample {
  if (sameMaterial(spec.gratingMaterial, spec.backgroundMaterial)) return spec.gratingMaterial;
  if (spec.dutyCycle === 1) return spec.gratingMaterial;
  if (spec.dutyCycle === 0) return spec.backgroundMaterial;
  throw new Error("flat-layer RCWA/TMM comparison requires dutyCycle 0, dutyCycle 1, or matching grating/background materials");
}

function validateLossyTmGratingSpec(spec: RigorousRcwa1dSpec): void {
  if (spec.polarization !== "TM") throw new Error("lossy TM grating evidence requires TM polarization");
  if (spec.dutyCycle <= 0 || spec.dutyCycle >= 1) throw new Error("lossy TM grating evidence requires a nontrivial patterned dutyCycle between 0 and 1");
  if (sameMaterial(spec.gratingMaterial, spec.backgroundMaterial)) throw new Error("lossy TM grating evidence requires distinct grating/background materials");
  if (spec.gratingMaterial.refractiveIndex.k <= 1e-14 && spec.backgroundMaterial.refractiveIndex.k <= 1e-14) {
    throw new Error("lossy TM grating evidence requires lossy grating or background material");
  }
}

function planarStackLayer(layer: RigorousRcwa1dStackLayer): PlanarTmmLayer {
  if (layer.kind === "homogeneous-spacer") {
    return { id: layer.id, label: layer.label, material: layer.material, thicknessM: layer.thicknessM };
  }
  return {
    id: layer.id,
    label: layer.label,
    material: planarPatternedStackLayerMaterial(layer),
    thicknessM: layer.thicknessM
  };
}

function planarPatternedStackLayerMaterial(layer: RigorousRcwa1dPatternedStackLayer): MaxwellMaterialSample {
  if (sameMaterial(layer.gratingMaterial, layer.backgroundMaterial)) return layer.gratingMaterial;
  if (layer.dutyCycle === 1) return layer.gratingMaterial;
  if (layer.dutyCycle === 0) return layer.backgroundMaterial;
  throw new Error("flat stack RCWA/TMM comparison requires patterned stack layers with dutyCycle 0, dutyCycle 1, or matching grating/background materials");
}

function sameMaterial(a: MaxwellMaterialSample, b: MaxwellMaterialSample): boolean {
  return Math.abs(a.refractiveIndex.n - b.refractiveIndex.n) < 1e-14
    && Math.abs(a.refractiveIndex.k - b.refractiveIndex.k) < 1e-14;
}

function modalConditionMetricTolerance(tolerance: number): number {
  return 1 / Math.sqrt(Math.max(tolerance, 1e-15));
}

function diagnosticsFor(rcwa: RigorousRcwa1dResult) {
  const truncationOrder = Math.floor(rcwa.harmonicCount / 2);
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: rcwa.solverVersion,
    energyResidual: rcwa.energyBalanceError,
    boundaryResidual: rcwa.boundaryResidual.maxRelativeResidual,
    harmonicTruncation: [-truncationOrder, truncationOrder],
    warnings: rcwa.warnings.map((warning) => `${warning.code}: ${warning.message}`),
    approximationLabels: rcwa.limitations
  });
}

function diagnosticsForStack(rcwa: RigorousRcwa1dStackComputedResult) {
  const truncationOrder = Math.floor(rcwa.harmonicCount / 2);
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: rcwa.solverVersion,
    energyResidual: rcwa.energyBalanceError,
    boundaryResidual: boundaryResidualForStack(rcwa),
    harmonicTruncation: [-truncationOrder, truncationOrder],
    warnings: rcwa.warnings.map((warning) => `${warning.code}: ${warning.message}`),
    approximationLabels: rcwa.limitations
  });
}

function diagnosticsForVector2dPlanar(rcwa: VectorRcwa2dPlanarResult) {
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: rcwa.solverVersion,
    energyResidual: rcwa.energyBalanceError,
    harmonicTruncation: [rcwa.lattice.truncationOrderX, rcwa.lattice.truncationOrderY],
    warnings: rcwa.warnings.map((warning) => `${warning.code}: ${warning.message}`),
    approximationLabels: rcwa.limitations
  });
}

function diagnosticsForVector2dJonesPlanar(rcwa: VectorRcwa2dJonesPlanarResult) {
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: rcwa.solverVersion,
    energyResidual: rcwa.energyBalanceError,
    harmonicTruncation: [rcwa.lattice.truncationOrderX, rcwa.lattice.truncationOrderY],
    warnings: rcwa.warnings.map((warning) => `${warning.code}: ${warning.message}`),
    approximationLabels: rcwa.limitations
  });
}

function diagnosticsForVector2dHomogeneousModes(modes: VectorRcwa2dHomogeneousLayerModes) {
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: modes.solverVersion,
    boundaryResidual: modes.maxTransversalityResidual,
    harmonicTruncation: [modes.lattice.truncationOrderX, modes.lattice.truncationOrderY],
    warnings: [],
    approximationLabels: modes.limitations
  });
}

function diagnosticsForVector2dFactorization(diagnostic: VectorRcwa2dFactorizationDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.epsilonTimesInverseResidual,
    diagnostic.residuals.inverseTimesEpsilonResidual,
    diagnostic.residuals.kxEpsilonCommutatorResidual,
    diagnostic.residuals.kyEpsilonCommutatorResidual,
    diagnostic.residuals.kxInverseEpsilonCommutatorResidual,
    diagnostic.residuals.kyInverseEpsilonCommutatorResidual
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dNormalVector(diagnostic: VectorRcwa2dNormalVectorDiagnostic) {
  const maxResidual = Math.max(diagnostic.residuals.closedBoundaryNormalResidual, diagnostic.residuals.conjugateSymmetryResidual);
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    harmonicTruncation: [diagnostic.lattice.truncationOrderX, diagnostic.lattice.truncationOrderY],
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dLiFactorization(diagnostic: VectorRcwa2dLiFactorizationDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.normalProjectorIdempotenceResidual,
    diagnostic.residuals.tangentProjectorIdempotenceResidual,
    diagnostic.residuals.normalTangentOrthogonalityResidual,
    diagnostic.residuals.normalUnitMagnitudeResidual ?? 0,
    diagnostic.residuals.liHomogeneousDirectResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dOperator(assembly: VectorRcwa2dOperatorAssembly) {
  const maxResidual = Math.max(
    assembly.residuals.homogeneousEigenvalueResidual ?? 0,
    assembly.residuals.pqQpCommutatorResidual
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: assembly.solverVersion,
    boundaryResidual: maxResidual,
    warnings: assembly.warnings,
    approximationLabels: assembly.limitations
  });
}

function diagnosticsForVector2dLiOperator(diagnostic: VectorRcwa2dLiOperatorDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.liQDirectResidual,
    diagnostic.residuals.homogeneousEigenvalueResidual ?? 0,
    diagnostic.residuals.pqQpCommutatorResidual,
    diagnostic.residuals.inheritedNormalUnitMagnitudeResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dEigensystem(diagnostic: VectorRcwa2dEigensystemDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.maxEigenResidual,
    diagnostic.residuals.maxExpectedEigenvalueResidual ?? 0,
    diagnostic.residuals.maxExpectedEigenvalueMatchingResidual ?? 0,
    diagnostic.residuals.operatorHomogeneousResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dLiEigensystem(diagnostic: VectorRcwa2dLiEigensystemDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.maxEigenResidual,
    diagnostic.residuals.maxExpectedEigenvalueResidual ?? 0,
    diagnostic.residuals.maxExpectedEigenvalueMatchingResidual ?? 0,
    diagnostic.residuals.liOperatorHomogeneousResidual ?? 0,
    diagnostic.residuals.liOperatorDirectResidual
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dLiModeBasis(diagnostic: VectorRcwa2dLiModeBasisDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.maxModeEigenResidual,
    diagnostic.residuals.gramIdentityResidual,
    diagnostic.residuals.maxExpectedEigenvalueResidual ?? 0,
    diagnostic.residuals.maxExpectedEigenvalueMatchingResidual ?? 0,
    diagnostic.residuals.liOperatorHomogeneousResidual ?? 0,
    diagnostic.assemblyKind === "homogeneous" ? diagnostic.residuals.liOperatorDirectResidual : 0,
    diagnostic.residuals.illConditionedElectricModeCount,
    Math.max(0, diagnostic.residuals.maxPropagationMagnitude - 1)
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dLiBiorthogonalEigenbasis(diagnostic: VectorRcwa2dLiBiorthogonalEigenbasisDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.leftInverseResidual,
    diagnostic.residuals.rightInverseResidual,
    diagnostic.residuals.diagonalizationResidual,
    diagnostic.residuals.leftEigenResidual,
    diagnostic.residuals.rightEigenResidual
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dLiAdmittanceBasis(diagnostic: VectorRcwa2dLiAdmittanceBasisDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.liQElectricToMagneticResidual,
    diagnostic.residuals.pMagneticToElectricResidual,
    diagnostic.residuals.electricLeftInverseResidual,
    diagnostic.residuals.electricRightInverseResidual,
    diagnostic.residuals.magneticLeftInverseResidual,
    diagnostic.residuals.magneticRightInverseResidual,
    diagnostic.residuals.liModeBasisEigenResidual,
    diagnostic.residuals.liModeBasisExpectedEigenvalueResidual ?? 0,
    diagnostic.residuals.liModeBasisExpectedEigenvalueMatchingResidual ?? 0,
    Math.max(0, diagnostic.residuals.maxPropagationMagnitude - 1)
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dLiSourceProjection(diagnostic: VectorRcwa2dLiSourceProjectionDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.electricProjectionResidual,
    diagnostic.residuals.magneticProjectionResidual,
    diagnostic.residuals.combinedBoundaryProjectionResidual,
    diagnostic.residuals.transversalityResidual,
    diagnostic.residuals.incidentPowerFluxPositiveResidual
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    harmonicTruncation: [diagnostic.lattice.truncationOrderX, diagnostic.lattice.truncationOrderY],
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dLiBiorthogonalModeTracking(diagnostic: VectorRcwa2dLiBiorthogonalModeTrackingDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.permutationResidual,
    diagnostic.residuals.selfIdentityPermutationResidual ?? 0,
    diagnostic.residuals.electricSelfOverlapIdentityResidual ?? 0,
    diagnostic.residuals.magneticSelfOverlapIdentityResidual ?? 0,
    diagnostic.residuals.combinedSelfOverlapIdentityResidual ?? 0,
    diagnostic.residuals.maxCombinedOverlapDeficit
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dLiBiorthogonalInterfaceMatching(diagnostic: VectorRcwa2dLiBiorthogonalInterfaceMatchingDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.directReferenceEquationResidual,
    diagnostic.residuals.leftProjectedEquationResidual,
    diagnostic.residuals.rightProjectedEquationResidual,
    diagnostic.residuals.dualProjectionAgreementResidual,
    diagnostic.residuals.referenceScatteringResidual,
    diagnostic.residuals.selfInterfaceReflectionResidual ?? 0,
    diagnostic.residuals.selfInterfaceTransmissionResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dModeBasis(diagnostic: VectorRcwa2dModeBasisDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.maxModeEigenResidual,
    diagnostic.residuals.gramIdentityResidual,
    diagnostic.residuals.maxExpectedEigenvalueResidual ?? 0,
    diagnostic.residuals.maxExpectedEigenvalueMatchingResidual ?? 0,
    diagnostic.residuals.operatorHomogeneousResidual ?? 0,
    diagnostic.residuals.illConditionedElectricModeCount,
    Math.max(0, diagnostic.residuals.maxPropagationMagnitude - 1)
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dBiorthogonalEigenbasis(diagnostic: VectorRcwa2dBiorthogonalEigenbasisDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.leftInverseResidual,
    diagnostic.residuals.rightInverseResidual,
    diagnostic.residuals.diagonalizationResidual,
    diagnostic.residuals.leftEigenResidual,
    diagnostic.residuals.rightEigenResidual
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dBoundaryBasis(diagnostic: VectorRcwa2dBoundaryBasisDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.leftInverseResidual,
    diagnostic.residuals.rightInverseResidual,
    diagnostic.residuals.modalPropagationSimilarityResidual,
    diagnostic.residuals.modalBasisEigenResidual,
    diagnostic.residuals.modalBasisGramIdentityResidual,
    diagnostic.residuals.modalBasisExpectedEigenvalueResidual ?? 0,
    diagnostic.residuals.modalBasisExpectedEigenvalueMatchingResidual ?? 0,
    diagnostic.residuals.illConditionedElectricModeCount,
    Math.max(0, diagnostic.residuals.maxPropagationMagnitude - 1)
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dAdmittanceBasis(diagnostic: VectorRcwa2dAdmittanceBasisDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.qElectricToMagneticResidual,
    diagnostic.residuals.pMagneticToElectricResidual,
    diagnostic.residuals.electricLeftInverseResidual,
    diagnostic.residuals.electricRightInverseResidual,
    diagnostic.residuals.magneticLeftInverseResidual,
    diagnostic.residuals.magneticRightInverseResidual,
    diagnostic.residuals.modalBasisEigenResidual,
    diagnostic.residuals.modalBasisExpectedEigenvalueResidual ?? 0,
    diagnostic.residuals.modalBasisExpectedEigenvalueMatchingResidual ?? 0,
    Math.max(0, diagnostic.residuals.maxPropagationMagnitude - 1)
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dInterfaceMatching(diagnostic: VectorRcwa2dInterfaceMatchingDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.interfaceEquationResidual,
    diagnostic.residuals.selfInterfaceReflectionResidual ?? 0,
    diagnostic.residuals.selfInterfaceTransmissionResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dBiorthogonalInterfaceMatching(diagnostic: VectorRcwa2dBiorthogonalInterfaceMatchingDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.leftProjectedEquationResidual,
    diagnostic.residuals.rightProjectedEquationResidual,
    diagnostic.residuals.dualProjectionAgreementResidual,
    diagnostic.residuals.referenceScatteringResidual,
    diagnostic.residuals.selfInterfaceReflectionResidual ?? 0,
    diagnostic.residuals.selfInterfaceTransmissionResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dLayerSMatrix(diagnostic: VectorRcwa2dLayerSMatrixDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.leftInterfaceResidual,
    diagnostic.residuals.rightInterfaceResidual,
    diagnostic.residuals.selfLayerReflectionResidual ?? 0,
    diagnostic.residuals.selfLayerTransmissionResidual ?? 0,
    diagnostic.residuals.propagationPassivityExcess
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dBiorthogonalLayerSMatrix(diagnostic: VectorRcwa2dBiorthogonalLayerSMatrixDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.leftProjectedInterfaceResidual,
    diagnostic.residuals.rightProjectedInterfaceResidual,
    diagnostic.residuals.leftInterfaceDirectAgreementResidual,
    diagnostic.residuals.rightInterfaceDirectAgreementResidual,
    diagnostic.residuals.directLayerScatteringResidual,
    diagnostic.residuals.selfLayerReflectionResidual ?? 0,
    diagnostic.residuals.selfLayerTransmissionResidual ?? 0,
    diagnostic.residuals.propagationPassivityExcess
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dLiBiorthogonalLayerSMatrix(diagnostic: VectorRcwa2dLiBiorthogonalLayerSMatrixDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.leftProjectedInterfaceResidual,
    diagnostic.residuals.rightProjectedInterfaceResidual,
    diagnostic.residuals.leftInterfaceDirectAgreementResidual,
    diagnostic.residuals.rightInterfaceDirectAgreementResidual,
    diagnostic.residuals.selfLayerReflectionResidual ?? 0,
    diagnostic.residuals.selfLayerTransmissionResidual ?? 0,
    diagnostic.residuals.propagationPassivityExcess
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dPortNormalization(diagnostic: VectorRcwa2dPortNormalizationDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.leftScaleInverseResidual,
    diagnostic.residuals.rightScaleInverseResidual,
    diagnostic.residuals.selfLayerNormalizedReflectionResidual ?? 0,
    diagnostic.residuals.selfLayerNormalizedTransmissionResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dPowerPortNormalization(diagnostic: VectorRcwa2dPowerPortNormalizationDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.leftTransformInverseResidual,
    diagnostic.residuals.rightTransformInverseResidual,
    diagnostic.residuals.leftPropagatingUnitPowerResidual,
    diagnostic.residuals.rightPropagatingUnitPowerResidual,
    diagnostic.residuals.leftFluxOffDiagonalResidual,
    diagnostic.residuals.rightFluxOffDiagonalResidual,
    diagnostic.residuals.selfLayerPowerReflectionResidual ?? 0,
    diagnostic.residuals.selfLayerPowerTransmissionResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    energyResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dPowerPortStackNormalization(diagnostic: VectorRcwa2dPowerPortStackNormalizationDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.leftTransformInverseResidual,
    diagnostic.residuals.rightTransformInverseResidual,
    diagnostic.residuals.leftPropagatingUnitPowerResidual,
    diagnostic.residuals.rightPropagatingUnitPowerResidual,
    diagnostic.residuals.leftFluxOffDiagonalResidual,
    diagnostic.residuals.rightFluxOffDiagonalResidual,
    diagnostic.residuals.selfStackPowerReflectionResidual ?? 0,
    diagnostic.residuals.selfStackPowerTransmissionResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    energyResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dLiPowerPortStackNormalization(diagnostic: VectorRcwa2dLiPowerPortStackNormalizationDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.leftTransformInverseResidual,
    diagnostic.residuals.rightTransformInverseResidual,
    diagnostic.residuals.leftPropagatingUnitPowerResidual,
    diagnostic.residuals.rightPropagatingUnitPowerResidual,
    diagnostic.residuals.leftFluxOffDiagonalResidual,
    diagnostic.residuals.rightFluxOffDiagonalResidual,
    diagnostic.residuals.selfStackPowerReflectionResidual ?? 0,
    diagnostic.residuals.selfStackPowerTransmissionResidual ?? 0,
    diagnostic.residuals.patternedProductionBlocker
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    energyResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dStackSMatrix(diagnostic: VectorRcwa2dStackSMatrixDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.maxInterfaceResidual,
    diagnostic.residuals.cascadeAssociativityResidual,
    diagnostic.residuals.propagationPassivityExcess,
    diagnostic.residuals.selfStackReflectionResidual ?? 0,
    diagnostic.residuals.selfStackTransmissionResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dBiorthogonalStackSMatrix(diagnostic: VectorRcwa2dBiorthogonalStackSMatrixDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.maxProjectedInterfaceResidual,
    diagnostic.residuals.maxInterfaceDirectAgreementResidual,
    diagnostic.residuals.directStackScatteringResidual,
    diagnostic.residuals.cascadeAssociativityResidual,
    diagnostic.residuals.propagationPassivityExcess,
    diagnostic.residuals.selfStackReflectionResidual ?? 0,
    diagnostic.residuals.selfStackTransmissionResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dLiBiorthogonalStackSMatrix(diagnostic: VectorRcwa2dLiBiorthogonalStackSMatrixDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.maxProjectedInterfaceResidual,
    diagnostic.residuals.maxInterfaceDirectAgreementResidual,
    diagnostic.residuals.cascadeAssociativityResidual,
    diagnostic.residuals.propagationPassivityExcess,
    diagnostic.residuals.selfStackReflectionResidual ?? 0,
    diagnostic.residuals.selfStackTransmissionResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dModeSorting(diagnostic: VectorRcwa2dModeSortingDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.sortedPermutationResidual,
    diagnostic.residuals.homogeneousTwoModesPerHarmonicResidual ?? 0,
    diagnostic.residuals.maxModeEigenResidual,
    diagnostic.residuals.maxExpectedEigenvalueResidual ?? 0,
    diagnostic.residuals.maxExpectedEigenvalueMatchingResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dModeTracking(diagnostic: VectorRcwa2dModeTrackingDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.permutationResidual,
    diagnostic.residuals.selfIdentityPermutationResidual ?? 0,
    diagnostic.residuals.maxOverlapDeficit
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dBiorthogonalModeTracking(diagnostic: VectorRcwa2dBiorthogonalModeTrackingDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.permutationResidual,
    diagnostic.residuals.selfIdentityPermutationResidual ?? 0,
    diagnostic.residuals.electricSelfOverlapIdentityResidual ?? 0,
    diagnostic.residuals.magneticSelfOverlapIdentityResidual ?? 0,
    diagnostic.residuals.combinedSelfOverlapIdentityResidual ?? 0,
    diagnostic.residuals.maxCombinedOverlapDeficit
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dSourceProjection(diagnostic: VectorRcwa2dSourceProjectionDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.electricProjectionResidual,
    diagnostic.residuals.magneticProjectionResidual,
    diagnostic.residuals.combinedBoundaryProjectionResidual,
    diagnostic.residuals.transversalityResidual,
    diagnostic.residuals.incidentPowerFluxPositiveResidual
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    boundaryResidual: maxResidual,
    harmonicTruncation: [diagnostic.lattice.truncationOrderX, diagnostic.lattice.truncationOrderY],
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dSourceDrivenOrderFields(diagnostic: VectorRcwa2dSourceDrivenOrderFieldsDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.sourceProjectionResidual,
    diagnostic.residuals.powerPortAmplitudeResidual,
    diagnostic.residuals.maxOrderTransversalityResidual,
    diagnostic.residuals.selfStackReflectedPowerResidual ?? 0,
    diagnostic.residuals.selfStackTransmittedPowerResidual ?? 0,
    diagnostic.residuals.selfStackEnergyResidual ?? 0,
    diagnostic.residuals.planarJonesPowerResidual ?? 0,
    diagnostic.residuals.planarJonesFieldResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    energyResidual: maxResidual,
    harmonicTruncation: [diagnostic.lattice.truncationOrderX, diagnostic.lattice.truncationOrderY],
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dNearField(diagnostic: VectorRcwa2dNearFieldDiagnostic) {
  const maxBoundaryResidual = Math.max(
    diagnostic.residuals.maxElectricTransversalityResidual,
    diagnostic.residuals.maxMagneticTransversalityResidual,
    diagnostic.residuals.maxFiniteFieldResidual,
    diagnostic.residuals.outputOrderFieldResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    energyResidual: diagnostic.residuals.maxFluxConsistencyResidual,
    boundaryResidual: maxBoundaryResidual,
    harmonicTruncation: [diagnostic.harmonicCountX, diagnostic.harmonicCountY],
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dBiorthogonalSourceDrivenOrderFields(
  diagnostic: VectorRcwa2dBiorthogonalSourceDrivenOrderFieldsDiagnostic
) {
  const maxResidual = Math.max(
    diagnostic.residuals.sourceProjectionResidual,
    diagnostic.residuals.maxOrderTransversalityResidual,
    diagnostic.residuals.directPowerPortAmplitudeResidual,
    diagnostic.residuals.directOrderPowerResidual,
    diagnostic.residuals.directOrderFieldResidual,
    diagnostic.residuals.directPlanarJonesPowerResidual ?? 0,
    diagnostic.residuals.directPlanarJonesFieldResidual ?? 0,
    diagnostic.residuals.selfStackReflectedPowerResidual ?? 0,
    diagnostic.residuals.selfStackTransmittedPowerResidual ?? 0,
    diagnostic.residuals.selfStackEnergyResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    energyResidual: maxResidual,
    harmonicTruncation: [diagnostic.lattice.truncationOrderX, diagnostic.lattice.truncationOrderY],
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dLiBiorthogonalSourceDrivenOrderFields(
  diagnostic: VectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic
) {
  const maxResidual = Math.max(
    diagnostic.residuals.liSourceProjectionResidual,
    diagnostic.residuals.liPowerPortAmplitudeResidual,
    diagnostic.residuals.referenceDirectPowerPortAmplitudeResidual,
    diagnostic.residuals.maxOrderTransversalityResidual,
    diagnostic.residuals.referenceOrderPowerResidual,
    diagnostic.residuals.referenceOrderFieldResidual,
    diagnostic.residuals.referencePlanarJonesPowerResidual ?? 0,
    diagnostic.residuals.referencePlanarJonesFieldResidual ?? 0,
    diagnostic.residuals.selfStackReflectedPowerResidual ?? 0,
    diagnostic.residuals.selfStackTransmittedPowerResidual ?? 0,
    diagnostic.residuals.selfStackEnergyResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    energyResidual: maxResidual,
    harmonicTruncation: [diagnostic.lattice.truncationOrderX, diagnostic.lattice.truncationOrderY],
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function diagnosticsForVector2dOrderFields(diagnostic: VectorRcwa2dOrderFieldsDiagnostic) {
  const maxResidual = Math.max(
    diagnostic.residuals.maxOrderTransversalityResidual,
    diagnostic.residuals.selfStackReflectedPowerResidual ?? 0,
    diagnostic.residuals.selfStackTransmittedPowerResidual ?? 0,
    diagnostic.residuals.selfStackEnergyResidual ?? 0
  );
  return createSolverDiagnostics({
    solverKind: "rigorous-rcwa",
    solverVersion: diagnostic.solverVersion,
    energyResidual: maxResidual,
    warnings: diagnostic.warnings,
    approximationLabels: diagnostic.limitations
  });
}

function boundaryResidualForStack(rcwa: RigorousRcwa1dStackComputedResult): number {
  if (rcwa.stackBoundaryResidual) return rcwa.stackBoundaryResidual.maxRelativeResidual;
  return rcwa.patternedLayerResults.reduce((max, layer) => Math.max(max, layer.boundaryResidual?.maxRelativeResidual ?? 0), 0);
}

function requireComputedStack(result: ReturnType<typeof runRigorousRcwa1dStack>): RigorousRcwa1dStackComputedResult {
  if (result.status === "blocked") throw new Error(`RCWA stack validation requires a computed stack: ${result.blockers.join("; ")}`);
  return result;
}
