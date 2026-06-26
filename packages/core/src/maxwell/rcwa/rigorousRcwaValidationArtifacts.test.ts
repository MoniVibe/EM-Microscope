import { describe, expect, it } from "vitest";
import { complex } from "../complex";
import { createRigorousRcwaHandoff } from "../rigorousRcwaHandoff";
import { createRcwaValidationGateReport } from "../rcwaValidationGate";
import { l4MaterialSamples } from "../materials";
import {
  createRigorousRcwa1dCoreComparisonArtifacts,
  createRigorousRcwa1dEnergyClosureComparison,
  createRigorousRcwa1dFlatLayerTmmComparison,
  createRigorousRcwa1dLossyTmGratingEvidence,
  createRigorousRcwa1dStackBoundaryResidualArtifact,
  createRigorousRcwa1dStackFlatLayerTmmComparison,
  createHomogeneousVectorRcwa2dEigensystemResidualArtifact,
  createHomogeneousVectorRcwa2dLiEigensystemResidualArtifact,
  createVectorRcwa2dAdmittanceBasisResidualArtifact,
  createVectorRcwa2dLiAdmittanceBasisResidualArtifact,
  createVectorRcwa2dBiorthogonalEigenbasisResidualArtifact,
  createVectorRcwa2dBiorthogonalInterfaceMatchingResidualArtifact,
  createVectorRcwa2dBiorthogonalLayerSMatrixResidualArtifact,
  createVectorRcwa2dBiorthogonalModeTrackingResidualArtifact,
  createVectorRcwa2dBiorthogonalSourceDrivenOrderFieldsResidualArtifact,
  createVectorRcwa2dBiorthogonalStackSMatrixResidualArtifact,
  createVectorRcwa2dBoundaryBasisResidualArtifact,
  createVectorRcwa2dEigensystemResidualArtifact,
  createVectorRcwa2dFactorizationResidualArtifact,
  createVectorRcwa2dHomogeneousModeResidualArtifact,
  createVectorRcwa2dInterfaceMatchingResidualArtifact,
  createVectorRcwa2dJonesPlanarComparison,
  createVectorRcwa2dLayerSMatrixResidualArtifact,
  createVectorRcwa2dLiBiorthogonalEigenbasisResidualArtifact,
  createVectorRcwa2dLiBiorthogonalInterfaceMatchingResidualArtifact,
  createVectorRcwa2dLiBiorthogonalLayerSMatrixResidualArtifact,
  createVectorRcwa2dLiBiorthogonalModeTrackingResidualArtifact,
  createVectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsResidualArtifact,
  createVectorRcwa2dLiBiorthogonalStackSMatrixResidualArtifact,
  createVectorRcwa2dLiFactorizationResidualArtifact,
  createVectorRcwa2dLiEigensystemResidualArtifact,
  createVectorRcwa2dLiModeBasisResidualArtifact,
  createVectorRcwa2dLiOperatorResidualArtifact,
  createVectorRcwa2dLiPowerPortStackNormalizationResidualArtifact,
  createVectorRcwa2dLiSourceProjectionResidualArtifact,
  createVectorRcwa2dModeBasisResidualArtifact,
  createVectorRcwa2dModeSortingResidualArtifact,
  createVectorRcwa2dModeTrackingResidualArtifact,
  createVectorRcwa2dNormalVectorResidualArtifact,
  createSharedVectorRcwa2dNearFieldResidualArtifact,
  createVectorRcwa2dOperatorResidualArtifact,
  createVectorRcwa2dOrderFieldsResidualArtifact,
  createVectorRcwa2dPlanarTmmComparison,
  createVectorRcwa2dPortNormalizationResidualArtifact,
  createVectorRcwa2dPowerPortNormalizationResidualArtifact,
  createVectorRcwa2dPowerPortStackNormalizationResidualArtifact,
  createVectorRcwa2dSourceDrivenOrderFieldsResidualArtifact,
  createVectorRcwa2dSourceProjectionResidualArtifact,
  createVectorRcwa2dStackSMatrixResidualArtifact
} from "./rigorousRcwaValidationArtifacts";

const heavyVector2dValidationArtifactTestTimeoutMs = 30000;

const vector2dHomogeneousInterfaceSide = {
  id: "rcwa-vector-2d-interface-side",
  label: "RCWA vector 2D interface side",
  wavelengthM: 550e-9,
  periodXM: 1.1e-6,
  periodYM: 900e-9,
  thetaRad: 0.12,
  phiRad: 0.35,
  harmonicCountX: 3,
  harmonicCountY: 3,
  superstrate: l4MaterialSamples.air,
  inclusionMaterial: l4MaterialSamples.bk7,
  backgroundMaterial: l4MaterialSamples.air,
  fillFactorX: 1,
  fillFactorY: 1,
  thicknessM: 0,
  tolerance: 1e-10,
  admittanceTolerance: 1e-10
};

const vector2dHomogeneousLayerCore = {
  ...vector2dHomogeneousInterfaceSide,
  id: "rcwa-vector-2d-layer-core",
  label: "RCWA vector 2D layer core",
  thicknessM: 120e-9
};

const vector2dHomogeneousStackLayerA = {
  ...vector2dHomogeneousInterfaceSide,
  id: "rcwa-vector-2d-stack-layer-a",
  label: "RCWA vector 2D stack layer A",
  thicknessM: 80e-9
};

const vector2dHomogeneousStackLayerB = {
  ...vector2dHomogeneousInterfaceSide,
  id: "rcwa-vector-2d-stack-layer-b",
  label: "RCWA vector 2D stack layer B",
  thicknessM: 40e-9
};

describe("rigorous 1D RCWA validation comparison artifacts", () => {
  it("emits a passing flat-layer solver comparison against planar TMM", () => {
    const artifact = createRigorousRcwa1dFlatLayerTmmComparison({
      id: "rcwa-flat-vs-tmm",
      label: "RCWA flat layer vs TMM",
      tolerance: 1e-8,
      spec: {
        id: "rcwa-flat-vs-tmm-base",
        label: "RCWA flat vs TMM base",
        wavelengthM: 550e-9,
        periodM: 1.2e-6,
        dutyCycle: 1,
        thicknessM: 120e-9,
        angleRad: 0.12,
        polarization: "TM",
        harmonicCount: 5,
        superstrate: l4MaterialSamples.air,
        gratingMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        substrate: l4MaterialSamples.bk7,
        tolerance: 1e-8
      }
    });

    expect(artifact.schema).toBe("emmicro.validation.solverComparison.v1");
    expect(artifact.candidateSolver).toBe("rigorous-rcwa");
    expect(artifact.referenceSolver).toBe("planar-tmm");
    expect(artifact.status).toBe("pass");
    expect(artifact.metrics.map((metric) => metric.observableId)).toEqual(["reflectance", "transmittance", "absorbance"]);
  });

  it("emits lossless and lossy energy closure artifacts", () => {
    const lossless = createRigorousRcwa1dEnergyClosureComparison({
      id: "rcwa-lossless-energy",
      label: "RCWA lossless energy",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-lossless-energy-base",
        label: "RCWA lossless energy base",
        wavelengthM: 550e-9,
        periodM: 1.2e-6,
        dutyCycle: 0.5,
        thicknessM: 150e-9,
        angleRad: 0,
        polarization: "TE",
        harmonicCount: 5,
        superstrate: l4MaterialSamples.air,
        gratingMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        substrate: l4MaterialSamples.air,
        tolerance: 1e-6
      }
    });
    const lossy = createRigorousRcwa1dEnergyClosureComparison({
      id: "rcwa-lossy-energy",
      label: "RCWA lossy energy",
      tolerance: 1e-5,
      spec: {
        id: "rcwa-lossy-energy-base",
        label: "RCWA lossy energy base",
        wavelengthM: 550e-9,
        periodM: 1e-6,
        dutyCycle: 1,
        thicknessM: 100e-9,
        angleRad: 0,
        polarization: "TE",
        harmonicCount: 5,
        superstrate: l4MaterialSamples.air,
        gratingMaterial: l4MaterialSamples.chromiumLossy,
        backgroundMaterial: l4MaterialSamples.air,
        substrate: l4MaterialSamples.air,
        tolerance: 1e-5
      }
    });

    expect(lossless.referenceSolver).toBe("analytic");
    expect(lossless.status).toBe("pass");
    expect(lossy.status).toBe("pass");
    expect(lossy.metrics.find((metric) => metric.observableId === "energy-closure")?.residual).toBeLessThan(1e-5);
  });

  it("emits internal evidence for a nontrivial lossy TM grating", () => {
    const evidence = createRigorousRcwa1dLossyTmGratingEvidence({
      id: "rcwa-lossy-tm-grating-evidence",
      label: "RCWA lossy TM grating evidence",
      harmonicCounts: [3, 5],
      convergenceTolerance: 0.5,
      energyTolerance: 1e-5,
      boundaryTolerance: 1e-8,
      spec: {
        id: "rcwa-lossy-tm-grating-base",
        label: "RCWA lossy TM grating base",
        wavelengthM: 550e-9,
        periodM: 1.2e-6,
        dutyCycle: 0.45,
        thicknessM: 80e-9,
        angleRad: 0,
        polarization: "TM",
        harmonicCount: 5,
        superstrate: l4MaterialSamples.air,
        gratingMaterial: l4MaterialSamples.chromiumLossy,
        backgroundMaterial: l4MaterialSamples.air,
        substrate: l4MaterialSamples.air,
        tolerance: 1e-6
      }
    });

    expect(evidence.schema).toBe("emmicro.maxwell.rcwa.lossyTmGratingEvidence.v1");
    expect(evidence.status).not.toBe("fail");
    expect(evidence.energyClosureArtifact.status).toBe("pass");
    expect(evidence.boundaryResidualArtifact.status).toBe("pass");
    expect(evidence.harmonicConvergence.report.rows).toHaveLength(2);
    expect(evidence.report.schema).toBe("emmicro.validation.convergenceReport.v1");
    expect(evidence.blockers.join(" ")).toContain("External S4");
  });

  it("rejects planar lossy TM inputs for nontrivial grating evidence", () => {
    expect(() => createRigorousRcwa1dLossyTmGratingEvidence({
      id: "rcwa-lossy-tm-planar-evidence",
      label: "RCWA lossy TM planar evidence",
      spec: {
        id: "rcwa-lossy-tm-planar-base",
        label: "RCWA lossy TM planar base",
        wavelengthM: 550e-9,
        periodM: 1e-6,
        dutyCycle: 1,
        thicknessM: 100e-9,
        angleRad: 0,
        polarization: "TM",
        harmonicCount: 5,
        superstrate: l4MaterialSamples.air,
        gratingMaterial: l4MaterialSamples.chromiumLossy,
        backgroundMaterial: l4MaterialSamples.air,
        substrate: l4MaterialSamples.air
      }
    })).toThrow("nontrivial patterned dutyCycle");
  });

  it("emits stack-level validation artifacts for directly touching planar-equivalent patterned layers", () => {
    const spec = {
      id: "rcwa-stack-validation-base",
      label: "RCWA stack validation base",
      wavelengthM: 550e-9,
      periodM: 1.2e-6,
      angleRad: 0.1,
      polarization: "TM" as const,
      harmonicCount: 5,
      superstrate: l4MaterialSamples.air,
      substrate: l4MaterialSamples.bk7,
      layers: [
        { kind: "patterned-layer" as const, id: "sio2", label: "SiO2", dutyCycle: 1, thicknessM: 90e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air },
        { kind: "patterned-layer" as const, id: "mgf2", label: "MgF2", dutyCycle: 1, thicknessM: 80e-9, gratingMaterial: l4MaterialSamples.mgf2, backgroundMaterial: l4MaterialSamples.air }
      ],
      tolerance: 1e-8
    };
    const comparison = createRigorousRcwa1dStackFlatLayerTmmComparison({
      id: "rcwa-stack-flat-vs-tmm",
      label: "RCWA stack flat vs TMM",
      spec,
      tolerance: 1e-8
    });
    const residual = createRigorousRcwa1dStackBoundaryResidualArtifact({
      id: "rcwa-stack-boundary",
      label: "RCWA stack boundary",
      spec,
      tolerance: 1e-8
    });

    expect(comparison.status).toBe("pass");
    expect(comparison.diagnostics[0]?.solverVersion).toBe("emmicro.rigorous-rcwa-1d.stack.direct-modal-boundary.v0");
    expect(residual.status).toBe("pass");
    expect(residual.metrics[0]?.value).toBeLessThan(1e-8);
  });

  it("emits a 2D vector planar order-contract comparison against TMM", () => {
    const artifact = createVectorRcwa2dPlanarTmmComparison({
      id: "rcwa-vector-2d-planar-vs-tmm",
      label: "RCWA vector 2D planar vs TMM",
      tolerance: 1e-8,
      spec: {
        id: "rcwa-vector-2d-planar-base",
        label: "RCWA vector 2D planar base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.14,
        phiRad: 0.4,
        polarization: "TE",
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        substrate: l4MaterialSamples.bk7,
        layers: [{ id: "sio2", label: "SiO2", material: l4MaterialSamples.sio2, thicknessM: 100e-9 }],
        tolerance: 1e-8
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.planar-order-contract.v0");
    expect(artifact.metrics.find((metric) => metric.observableId === "nonzero-planar-order-power")?.candidateValue).toBe(0);
  });

  it("emits a Jones planar comparison with zero cross-polarization leakage", () => {
    const artifact = createVectorRcwa2dJonesPlanarComparison({
      id: "rcwa-vector-2d-jones-planar",
      label: "RCWA vector 2D Jones planar",
      tolerance: 1e-8,
      spec: {
        id: "rcwa-vector-2d-jones-planar-base",
        label: "RCWA vector 2D Jones planar base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.16,
        phiRad: 0.7,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        substrate: l4MaterialSamples.bk7,
        layers: [{ id: "mgf2", label: "MgF2", material: l4MaterialSamples.mgf2, thicknessM: 110e-9 }],
        incidentJones: { s: complex(1, 0.25), p: complex(0.4, -0.5) },
        tolerance: 1e-8
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.planar-jones-smatrix.v0");
    expect(artifact.metrics.find((metric) => metric.observableId === "planar-cross-polarization-leakage")?.candidateValue).toBe(0);
  });

  it("emits a homogeneous 2D vector-mode transversality residual artifact", () => {
    const artifact = createVectorRcwa2dHomogeneousModeResidualArtifact({
      id: "rcwa-vector-2d-mode-residual",
      label: "RCWA vector 2D mode residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-mode-residual-base",
        label: "RCWA vector 2D mode residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.17,
        phiRad: 0.4,
        harmonicCountX: 3,
        harmonicCountY: 3,
        incidentMedium: l4MaterialSamples.air,
        layerMaterial: l4MaterialSamples.bk7
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.metrics[0]?.id).toBe("max-k-dot-e-transversality-residual");
    expect(artifact.metrics[0]?.value).toBeLessThan(1e-10);
  });

  it("emits a homogeneous 2D factorization residual artifact", () => {
    const artifact = createVectorRcwa2dFactorizationResidualArtifact({
      id: "rcwa-vector-2d-factorization-residual",
      label: "RCWA vector 2D factorization residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-factorization-residual-base",
        label: "RCWA vector 2D factorization residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.12,
        phiRad: 0.35,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 1,
        fillFactorY: 1
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("epsilon-times-inverse-residual");
    expect(artifact.metrics.every((metric) => metric.value < 1e-10)).toBe(true);
  });

  it("emits a 2D normal-vector geometry residual artifact", () => {
    const artifact = createVectorRcwa2dNormalVectorResidualArtifact({
      id: "rcwa-vector-2d-normal-vector-residual",
      label: "RCWA vector 2D normal-vector residual",
      tolerance: 1e-12,
      spec: {
        id: "normal-vector-residual-base",
        label: "Normal vector residual base",
        fillFactorX: 0.4,
        fillFactorY: 0.6,
        harmonicCountX: 5,
        harmonicCountY: 5
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("geometry-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("closed-boundary-normal-residual");
    expect(artifact.metrics.every((metric) => metric.value < 1e-12)).toBe(true);
  });

  it("emits a homogeneous 2D vector Li-factorization residual artifact", () => {
    const artifact = createVectorRcwa2dLiFactorizationResidualArtifact({
      id: "rcwa-vector-2d-li-factorization-residual",
      label: "RCWA vector 2D Li factorization residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-li-factorization-residual-base",
        label: "RCWA vector 2D Li factorization residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.12,
        phiRad: 0.35,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 1,
        fillFactorY: 1
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-li-factorization-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-homogeneous-direct-residual");
    expect(artifact.metrics.every((metric) => metric.status === "pass")).toBe(true);
  });

  it("keeps patterned 2D vector Li-factorization artifacts blocked before operator use", () => {
    const artifact = createVectorRcwa2dLiFactorizationResidualArtifact({
      id: "rcwa-vector-2d-patterned-li-factorization-residual",
      label: "RCWA vector 2D patterned Li factorization residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-li-factorization-residual-base",
        label: "RCWA vector 2D patterned Li factorization residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.12,
        phiRad: 0.35,
        harmonicCountX: 5,
        harmonicCountY: 5,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 0.4,
        fillFactorY: 0.6
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-patterned-production-blocker");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-normal-unit-magnitude-residual");
    expect(artifact.metrics.find((metric) => metric.id === "vector-li-direct-difference-diagnostic")?.status).toBe("pass");
    expect(artifact.warnings.join(" ")).toContain("candidate only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned Li-factorized operator use remains blocked");
  });

  it("emits a homogeneous 2D vector Li-operator residual artifact", () => {
    const artifact = createVectorRcwa2dLiOperatorResidualArtifact({
      id: "rcwa-vector-2d-li-operator-residual",
      label: "RCWA vector 2D Li operator residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-li-operator-residual-base",
        label: "RCWA vector 2D Li operator residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.12,
        phiRad: 0.35,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.bk7,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 1,
        fillFactorY: 1
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-li-operator-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-operator-homogeneous-eigenvalue-residual");
    expect(artifact.metrics.every((metric) => metric.status === "pass")).toBe(true);
  });

  it("keeps patterned 2D vector Li-operator artifacts blocked before eigensystem use", () => {
    const artifact = createVectorRcwa2dLiOperatorResidualArtifact({
      id: "rcwa-vector-2d-patterned-li-operator-residual",
      label: "RCWA vector 2D patterned Li operator residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-li-operator-residual-base",
        label: "RCWA vector 2D patterned Li operator residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.12,
        phiRad: 0.35,
        harmonicCountX: 5,
        harmonicCountY: 5,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 0.4,
        fillFactorY: 0.6
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-operator-patterned-production-blocker");
    expect(artifact.metrics.find((metric) => metric.id === "vector-li-operator-direct-eigenoperator-diagnostic")?.status).toBe("pass");
    expect(artifact.warnings.join(" ")).toContain("diagnostic candidate");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned Li-operator use remains diagnostic-only");
  });

  it("emits a homogeneous 2D vector operator residual artifact", () => {
    const artifact = createVectorRcwa2dOperatorResidualArtifact({
      id: "rcwa-vector-2d-operator-residual",
      label: "RCWA vector 2D operator residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-operator-residual-base",
        label: "RCWA vector 2D operator residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.12,
        phiRad: 0.35,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.bk7,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 1,
        fillFactorY: 1
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-operator-assembly.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("homogeneous-vector-operator-eigenvalue-residual");
    expect(artifact.metrics.every((metric) => metric.value < 1e-10)).toBe(true);
  });

  it("emits a strict homogeneous 2D vector eigensystem residual artifact", () => {
    const artifact = createHomogeneousVectorRcwa2dEigensystemResidualArtifact({
      id: "rcwa-vector-2d-eigensystem-residual",
      label: "RCWA vector 2D eigensystem residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-eigensystem-residual-base",
        label: "RCWA vector 2D eigensystem residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.12,
        phiRad: 0.35,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.bk7,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 1,
        fillFactorY: 1,
        eigensolverTolerance: 1e-10
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-operator-eigensystem-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("homogeneous-vector-eigenpair-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("homogeneous-vector-pq-qp-spectrum-matching-residual");
    expect(artifact.metrics.every((metric) => metric.value < 1e-10)).toBe(true);
  });

  it("emits a patterned 2D vector eigensystem diagnostic artifact without closing layer-solve blockers", () => {
    const artifact = createVectorRcwa2dEigensystemResidualArtifact({
      id: "rcwa-vector-2d-patterned-eigensystem-residual",
      label: "RCWA vector 2D patterned eigensystem residual",
      tolerance: 1,
      spec: {
        id: "rcwa-vector-2d-patterned-eigensystem-residual-base",
        label: "RCWA vector 2D patterned eigensystem residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.08,
        phiRad: 0.3,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 0.4,
        fillFactorY: 0.6,
        eigensolverTolerance: 1e-8,
        maxIterations: 1000
      }
    });

    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.metrics.map((metric) => metric.id)).toEqual([
      "vector-operator-eigenpair-residual",
      "vector-operator-pq-qp-spectrum-matching-residual"
    ]);
    expect(Number.isFinite(artifact.metrics[0]?.value)).toBe(true);
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned 2D vector eigensolving still requires");
  });

  it("emits a strict homogeneous 2D vector Li eigensystem residual artifact", () => {
    const artifact = createHomogeneousVectorRcwa2dLiEigensystemResidualArtifact({
      id: "rcwa-vector-2d-li-eigensystem-residual",
      label: "RCWA vector 2D Li eigensystem residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-li-eigensystem-residual-base",
        label: "RCWA vector 2D Li eigensystem residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.12,
        phiRad: 0.35,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.bk7,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 1,
        fillFactorY: 1,
        eigensolverTolerance: 1e-10
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-li-eigensystem-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("homogeneous-vector-li-eigenpair-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("homogeneous-vector-li-pq-qp-spectrum-matching-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("homogeneous-vector-li-direct-operator-residual");
    expect(artifact.metrics.every((metric) => metric.value < 1e-10)).toBe(true);
  });

  it("keeps patterned 2D vector Li eigensystem artifacts blocked for production", () => {
    const artifact = createVectorRcwa2dLiEigensystemResidualArtifact({
      id: "rcwa-vector-2d-patterned-li-eigensystem-residual",
      label: "RCWA vector 2D patterned Li eigensystem residual",
      tolerance: 1,
      spec: {
        id: "rcwa-vector-2d-patterned-li-eigensystem-residual-base",
        label: "RCWA vector 2D patterned Li eigensystem residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.08,
        phiRad: 0.3,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 0.4,
        fillFactorY: 0.6,
        eigensolverTolerance: 1e-8,
        maxIterations: 1000
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-eigensystem-pq-qp-spectrum-matching-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-eigensystem-patterned-production-blocker");
    expect(artifact.metrics.find((metric) => metric.id === "vector-li-eigensystem-direct-operator-diagnostic")?.status).toBe("pass");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("patterned mode sorting");
  });

  it("emits a homogeneous 2D vector Li mode-basis residual artifact", () => {
    const artifact = createVectorRcwa2dLiModeBasisResidualArtifact({
      id: "rcwa-vector-2d-li-mode-basis-residual",
      label: "RCWA vector 2D Li mode basis residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-li-mode-basis-residual-base",
        label: "RCWA vector 2D Li mode basis residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.12,
        phiRad: 0.35,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.bk7,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 1,
        fillFactorY: 1,
        thicknessM: 120e-9
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-li-mode-basis-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-mode-basis-eigenpair-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-mode-basis-electric-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-mode-basis-ill-conditioned-mode-count");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-mode-basis-homogeneous-spectrum-matching-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-mode-basis-homogeneous-operator-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector Li mode-basis residual artifacts blocked for production", () => {
    const artifact = createVectorRcwa2dLiModeBasisResidualArtifact({
      id: "rcwa-vector-2d-patterned-li-mode-basis-residual",
      label: "RCWA vector 2D patterned Li mode basis residual",
      tolerance: 1,
      spec: {
        id: "rcwa-vector-2d-patterned-li-mode-basis-residual-base",
        label: "RCWA vector 2D patterned Li mode basis residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.08,
        phiRad: 0.3,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 0.4,
        fillFactorY: 0.6,
        thicknessM: 90e-9,
        eigensolverTolerance: 1e-8,
        maxIterations: 1000
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-mode-basis-patterned-production-blocker");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-mode-basis-ill-conditioned-mode-count");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("biorthogonal mode tracking");
  });

  it("emits a homogeneous 2D vector Li biorthogonal eigenbasis residual artifact", () => {
    const artifact = createVectorRcwa2dLiBiorthogonalEigenbasisResidualArtifact({
      id: "rcwa-vector-2d-li-biorthogonal-eigenbasis-residual",
      label: "RCWA vector 2D Li biorthogonal eigenbasis residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-li-biorthogonal-eigenbasis-residual-base",
        label: "RCWA vector 2D Li biorthogonal eigenbasis residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.12,
        phiRad: 0.35,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.bk7,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 1,
        fillFactorY: 1,
        thicknessM: 120e-9,
        biorthogonalTolerance: 1e-10
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-li-biorthogonal-eigenbasis-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-eigenbasis-diagonalization-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-eigenbasis-max-modal-condition-number");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector Li biorthogonal eigenbasis residual artifacts blocked for production", () => {
    const artifact = createVectorRcwa2dLiBiorthogonalEigenbasisResidualArtifact({
      id: "rcwa-vector-2d-patterned-li-biorthogonal-eigenbasis-residual",
      label: "RCWA vector 2D patterned Li biorthogonal eigenbasis residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-li-biorthogonal-eigenbasis-residual-base",
        label: "RCWA vector 2D patterned Li biorthogonal eigenbasis residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.08,
        phiRad: 0.3,
        harmonicCountX: 1,
        harmonicCountY: 1,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 0.4,
        fillFactorY: 0.6,
        thicknessM: 90e-9,
        eigensolverTolerance: 1e-8,
        liOperatorTolerance: 1e-8,
        biorthogonalTolerance: 1e-6,
        maxIterations: 1000
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-eigenbasis-max-modal-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-eigenbasis-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Li-factorized mode tracking");
  });

  it("emits a homogeneous 2D vector Li admittance-basis residual artifact", () => {
    const artifact = createVectorRcwa2dLiAdmittanceBasisResidualArtifact({
      id: "rcwa-vector-2d-li-admittance-basis-residual",
      label: "RCWA vector 2D Li admittance basis residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-li-admittance-basis-residual-base",
        label: "RCWA vector 2D Li admittance basis residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.12,
        phiRad: 0.35,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.bk7,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 1,
        fillFactorY: 1,
        thicknessM: 120e-9,
        admittanceTolerance: 1e-10
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-li-admittance-basis-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-admittance-qw-vkz-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-admittance-electric-left-inverse-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-admittance-magnetic-left-inverse-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-admittance-electric-basis-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-admittance-magnetic-basis-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-admittance-homogeneous-spectrum-matching-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector Li admittance-basis residual artifacts blocked before S-matrix use", () => {
    const artifact = createVectorRcwa2dLiAdmittanceBasisResidualArtifact({
      id: "rcwa-vector-2d-patterned-li-admittance-basis-residual",
      label: "RCWA vector 2D patterned Li admittance basis residual",
      tolerance: 1,
      spec: {
        id: "rcwa-vector-2d-patterned-li-admittance-basis-residual-base",
        label: "RCWA vector 2D patterned Li admittance basis residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.08,
        phiRad: 0.3,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 0.4,
        fillFactorY: 0.6,
        thicknessM: 90e-9,
        eigensolverTolerance: 1e-8,
        liOperatorTolerance: 1e-8,
        admittanceTolerance: 1e-6,
        maxIterations: 1000
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-admittance-electric-basis-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-admittance-magnetic-basis-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-admittance-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Li-factorized mode tracking");
  });

  it("emits a homogeneous 2D vector Li biorthogonal mode-tracking residual artifact", () => {
    const artifact = createVectorRcwa2dLiBiorthogonalModeTrackingResidualArtifact({
      id: "rcwa-vector-2d-li-biorthogonal-mode-tracking-residual",
      label: "RCWA vector 2D Li biorthogonal mode tracking residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-li-biorthogonal-mode-tracking-residual-base",
        label: "RCWA vector 2D Li biorthogonal mode tracking residual base",
        reference: {
          ...vector2dHomogeneousLayerCore,
          liOperatorTolerance: 1e-10,
          admittanceTolerance: 1e-10
        },
        candidate: {
          ...vector2dHomogeneousLayerCore,
          liOperatorTolerance: 1e-10,
          admittanceTolerance: 1e-10
        },
        biorthogonalTrackingTolerance: 1e-10
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-li-biorthogonal-mode-tracking-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-combined-self-overlap-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector Li biorthogonal mode-tracking artifacts blocked before production use", () => {
    const patterned = {
      ...vector2dHomogeneousLayerCore,
      id: "rcwa-vector-2d-patterned-li-biorthogonal-mode-tracking-core",
      label: "RCWA vector 2D patterned Li biorthogonal mode tracking core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      liOperatorTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dLiBiorthogonalModeTrackingResidualArtifact({
      id: "rcwa-vector-2d-patterned-li-biorthogonal-mode-tracking-residual",
      label: "RCWA vector 2D patterned Li biorthogonal mode tracking residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-li-biorthogonal-mode-tracking-residual-base",
        label: "RCWA vector 2D patterned Li biorthogonal mode tracking residual base",
        reference: patterned,
        candidate: patterned,
        biorthogonalTrackingTolerance: 1e-6
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-mode-tracking-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned Li biorthogonal tracking remains diagnostic-only");
  });

  it("emits a homogeneous 2D vector Li biorthogonal interface residual artifact", () => {
    const artifact = createVectorRcwa2dLiBiorthogonalInterfaceMatchingResidualArtifact({
      id: "rcwa-vector-2d-li-biorthogonal-interface-residual",
      label: "RCWA vector 2D Li biorthogonal interface residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-li-biorthogonal-interface-residual-base",
        label: "RCWA vector 2D Li biorthogonal interface residual base",
        left: {
          ...vector2dHomogeneousInterfaceSide,
          liOperatorTolerance: 1e-10,
          admittanceTolerance: 1e-10
        },
        right: {
          ...vector2dHomogeneousInterfaceSide,
          liOperatorTolerance: 1e-10,
          admittanceTolerance: 1e-10
        }
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("boundary-continuity");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-li-biorthogonal-interface-matching-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-interface-dual-projection-agreement");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-interface-direct-solve-agreement");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-interface-direct-reference-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-interface-left-system-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-interface-right-system-condition-number");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector Li biorthogonal interface artifacts blocked before order-field use", () => {
    const patterned = {
      ...vector2dHomogeneousInterfaceSide,
      id: "rcwa-vector-2d-patterned-li-biorthogonal-interface-side",
      label: "RCWA vector 2D patterned Li biorthogonal interface side",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      liOperatorTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dLiBiorthogonalInterfaceMatchingResidualArtifact({
      id: "rcwa-vector-2d-patterned-li-biorthogonal-interface-residual",
      label: "RCWA vector 2D patterned Li biorthogonal interface residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-li-biorthogonal-interface-residual-base",
        label: "RCWA vector 2D patterned Li biorthogonal interface residual base",
        left: patterned,
        right: patterned
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-interface-left-system-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-interface-right-system-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-interface-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned Li interface matching remains diagnostic-only");
  });

  it("emits a homogeneous 2D vector Li biorthogonal layer S-matrix residual artifact", () => {
    const liInterfaceSide = {
      ...vector2dHomogeneousInterfaceSide,
      liOperatorTolerance: 1e-10,
      admittanceTolerance: 1e-10
    };
    const liLayerCore = {
      ...vector2dHomogeneousLayerCore,
      liOperatorTolerance: 1e-10,
      admittanceTolerance: 1e-10
    };
    const artifact = createVectorRcwa2dLiBiorthogonalLayerSMatrixResidualArtifact({
      id: "rcwa-vector-2d-li-biorthogonal-layer-smatrix-residual",
      label: "RCWA vector 2D Li biorthogonal layer S-matrix residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-li-biorthogonal-layer-smatrix-residual-base",
        label: "RCWA vector 2D Li biorthogonal layer S-matrix residual base",
        leftExterior: liInterfaceSide,
        layer: liLayerCore,
        rightExterior: liInterfaceSide
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("boundary-continuity");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-li-biorthogonal-layer-smatrix-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-layer-left-direct-agreement");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-layer-direct-reference-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-layer-projected-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-layer-redheffer-denominator-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-layer-self-transmission-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector Li biorthogonal layer artifacts blocked before order-field use", () => {
    const exterior = {
      ...vector2dHomogeneousInterfaceSide,
      harmonicCountX: 1,
      harmonicCountY: 1,
      liOperatorTolerance: 1e-8,
      admittanceTolerance: 1e-6
    };
    const patterned = {
      ...vector2dHomogeneousLayerCore,
      id: "rcwa-vector-2d-patterned-li-biorthogonal-layer-core",
      label: "RCWA vector 2D patterned Li biorthogonal layer core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      liOperatorTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dLiBiorthogonalLayerSMatrixResidualArtifact({
      id: "rcwa-vector-2d-patterned-li-biorthogonal-layer-smatrix-residual",
      label: "RCWA vector 2D patterned Li biorthogonal layer S-matrix residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-li-biorthogonal-layer-smatrix-residual-base",
        label: "RCWA vector 2D patterned Li biorthogonal layer S-matrix residual base",
        leftExterior: exterior,
        layer: patterned,
        rightExterior: exterior
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-layer-projected-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-layer-redheffer-denominator-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-layer-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned Li finite-layer S-matrices remain diagnostic-only");
  });

  it("emits a homogeneous 2D vector Li biorthogonal stack S-matrix residual artifact", () => {
    const liInterfaceSide = {
      ...vector2dHomogeneousInterfaceSide,
      liOperatorTolerance: 1e-10,
      admittanceTolerance: 1e-10
    };
    const layerA = {
      ...vector2dHomogeneousStackLayerA,
      liOperatorTolerance: 1e-10,
      admittanceTolerance: 1e-10
    };
    const layerB = {
      ...vector2dHomogeneousStackLayerB,
      liOperatorTolerance: 1e-10,
      admittanceTolerance: 1e-10
    };
    const artifact = createVectorRcwa2dLiBiorthogonalStackSMatrixResidualArtifact({
      id: "rcwa-vector-2d-li-biorthogonal-stack-smatrix-residual",
      label: "RCWA vector 2D Li biorthogonal stack S-matrix residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-li-biorthogonal-stack-smatrix-residual-base",
        label: "RCWA vector 2D Li biorthogonal stack S-matrix residual base",
        leftExterior: liInterfaceSide,
        layers: [layerA, layerB],
        rightExterior: liInterfaceSide
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("boundary-continuity");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-li-biorthogonal-stack-smatrix-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-stack-interface-direct-agreement");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-stack-direct-reference-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-stack-projected-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-stack-redheffer-denominator-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-stack-self-transmission-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector Li biorthogonal stack artifacts blocked before order-field use", () => {
    const exterior = {
      ...vector2dHomogeneousInterfaceSide,
      harmonicCountX: 1,
      harmonicCountY: 1,
      liOperatorTolerance: 1e-8,
      admittanceTolerance: 1e-6
    };
    const patterned = {
      ...vector2dHomogeneousStackLayerA,
      id: "rcwa-vector-2d-patterned-li-biorthogonal-stack-core",
      label: "RCWA vector 2D patterned Li biorthogonal stack core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      liOperatorTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dLiBiorthogonalStackSMatrixResidualArtifact({
      id: "rcwa-vector-2d-patterned-li-biorthogonal-stack-smatrix-residual",
      label: "RCWA vector 2D patterned Li biorthogonal stack S-matrix residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-li-biorthogonal-stack-smatrix-residual-base",
        label: "RCWA vector 2D patterned Li biorthogonal stack S-matrix residual base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-stack-projected-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-stack-redheffer-denominator-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-stack-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned Li stack S-matrices remain diagnostic-only");
  });

  it("emits a homogeneous 2D vector mode-basis residual artifact", () => {
    const artifact = createVectorRcwa2dModeBasisResidualArtifact({
      id: "rcwa-vector-2d-mode-basis-residual",
      label: "RCWA vector 2D mode basis residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-mode-basis-residual-base",
        label: "RCWA vector 2D mode basis residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.12,
        phiRad: 0.35,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.bk7,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 1,
        fillFactorY: 1,
        thicknessM: 120e-9
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-mode-basis-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-mode-basis-eigenpair-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-mode-basis-electric-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-mode-basis-ill-conditioned-mode-count");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-mode-basis-homogeneous-spectrum-matching-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-mode-basis-homogeneous-operator-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector mode-basis residual artifacts blocked for production", () => {
    const artifact = createVectorRcwa2dModeBasisResidualArtifact({
      id: "rcwa-vector-2d-patterned-mode-basis-residual",
      label: "RCWA vector 2D patterned mode basis residual",
      tolerance: 1,
      spec: {
        id: "rcwa-vector-2d-patterned-mode-basis-residual-base",
        label: "RCWA vector 2D patterned mode basis residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.08,
        phiRad: 0.3,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 0.4,
        fillFactorY: 0.6,
        thicknessM: 90e-9,
        eigensolverTolerance: 1e-8,
        maxIterations: 1000
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-mode-basis-patterned-production-blocker");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-mode-basis-ill-conditioned-mode-count");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("stable mode sorting");
  });

  it("emits a homogeneous 2D vector biorthogonal eigenbasis residual artifact", () => {
    const artifact = createVectorRcwa2dBiorthogonalEigenbasisResidualArtifact({
      id: "rcwa-vector-2d-biorthogonal-eigenbasis-residual",
      label: "RCWA vector 2D biorthogonal eigenbasis residual",
      tolerance: 1e-10,
      spec: {
        ...vector2dHomogeneousLayerCore,
        id: "rcwa-vector-2d-biorthogonal-eigenbasis-residual-base",
        label: "RCWA vector 2D biorthogonal eigenbasis residual base",
        biorthogonalTolerance: 1e-10
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-biorthogonal-eigenbasis-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-eigenbasis-diagonalization-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-eigenbasis-max-modal-condition-number");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector biorthogonal eigenbasis residual artifacts blocked before production use", () => {
    const artifact = createVectorRcwa2dBiorthogonalEigenbasisResidualArtifact({
      id: "rcwa-vector-2d-patterned-biorthogonal-eigenbasis-residual",
      label: "RCWA vector 2D patterned biorthogonal eigenbasis residual",
      tolerance: 1e-6,
      spec: {
        ...vector2dHomogeneousLayerCore,
        id: "rcwa-vector-2d-patterned-biorthogonal-eigenbasis-residual-base",
        label: "RCWA vector 2D patterned biorthogonal eigenbasis residual base",
        inclusionMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 0.4,
        fillFactorY: 0.6,
        harmonicCountX: 1,
        harmonicCountY: 1,
        thetaRad: 0.08,
        phiRad: 0.3,
        eigensolverTolerance: 1e-8,
        biorthogonalTolerance: 1e-6,
        maxIterations: 1000
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-eigenbasis-max-modal-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-eigenbasis-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned use remains diagnostic-only");
  });

  it("emits a homogeneous 2D vector boundary-basis residual artifact", () => {
    const artifact = createVectorRcwa2dBoundaryBasisResidualArtifact({
      id: "rcwa-vector-2d-boundary-basis-residual",
      label: "RCWA vector 2D boundary basis residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-boundary-basis-residual-base",
        label: "RCWA vector 2D boundary basis residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.12,
        phiRad: 0.35,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.bk7,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 1,
        fillFactorY: 1,
        thicknessM: 120e-9
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-boundary-basis-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-boundary-basis-left-inverse-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-boundary-basis-electric-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-boundary-basis-ill-conditioned-mode-count");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-boundary-basis-homogeneous-spectrum-matching-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector boundary-basis residual artifacts blocked before S-matrix use", () => {
    const artifact = createVectorRcwa2dBoundaryBasisResidualArtifact({
      id: "rcwa-vector-2d-patterned-boundary-basis-residual",
      label: "RCWA vector 2D patterned boundary basis residual",
      tolerance: 1,
      spec: {
        id: "rcwa-vector-2d-patterned-boundary-basis-residual-base",
        label: "RCWA vector 2D patterned boundary basis residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.08,
        phiRad: 0.3,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 0.4,
        fillFactorY: 0.6,
        thicknessM: 90e-9,
        eigensolverTolerance: 1e-8,
        inverseTolerance: 1e-6,
        maxIterations: 1000
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-boundary-basis-patterned-production-blocker");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-boundary-basis-electric-condition-number");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("not a complete 2D layer S-matrix");
  });

  it("emits a homogeneous 2D vector admittance-basis residual artifact", () => {
    const artifact = createVectorRcwa2dAdmittanceBasisResidualArtifact({
      id: "rcwa-vector-2d-admittance-basis-residual",
      label: "RCWA vector 2D admittance basis residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-admittance-basis-residual-base",
        label: "RCWA vector 2D admittance basis residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.12,
        phiRad: 0.35,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.bk7,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 1,
        fillFactorY: 1,
        thicknessM: 120e-9
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-admittance-basis-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-admittance-qw-vkz-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-admittance-electric-left-inverse-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-admittance-magnetic-left-inverse-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-admittance-electric-basis-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-admittance-magnetic-basis-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-admittance-homogeneous-spectrum-matching-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector admittance-basis residual artifacts blocked before S-matrix use", () => {
    const artifact = createVectorRcwa2dAdmittanceBasisResidualArtifact({
      id: "rcwa-vector-2d-patterned-admittance-basis-residual",
      label: "RCWA vector 2D patterned admittance basis residual",
      tolerance: 1,
      spec: {
        id: "rcwa-vector-2d-patterned-admittance-basis-residual-base",
        label: "RCWA vector 2D patterned admittance basis residual base",
        wavelengthM: 550e-9,
        periodXM: 1.1e-6,
        periodYM: 900e-9,
        thetaRad: 0.08,
        phiRad: 0.3,
        harmonicCountX: 3,
        harmonicCountY: 3,
        superstrate: l4MaterialSamples.air,
        inclusionMaterial: l4MaterialSamples.sio2,
        backgroundMaterial: l4MaterialSamples.air,
        fillFactorX: 0.4,
        fillFactorY: 0.6,
        thicknessM: 90e-9,
        eigensolverTolerance: 1e-8,
        admittanceTolerance: 1e-6,
        maxIterations: 1000
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-admittance-electric-basis-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-admittance-magnetic-basis-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-admittance-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("not a complete 2D layer S-matrix");
  });

  it("emits a homogeneous 2D vector mode-sorting residual artifact", () => {
    const artifact = createVectorRcwa2dModeSortingResidualArtifact({
      id: "rcwa-vector-2d-mode-sorting-residual",
      label: "RCWA vector 2D mode sorting residual",
      tolerance: 1e-10,
      spec: {
        ...vector2dHomogeneousLayerCore,
        id: "rcwa-vector-2d-mode-sorting-residual-base",
        label: "RCWA vector 2D mode sorting residual base"
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-mode-sorting-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-mode-sorting-homogeneous-two-modes-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-mode-sorting-homogeneous-spectrum-matching-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector mode-sorting artifacts blocked before production use", () => {
    const patterned = {
      ...vector2dHomogeneousLayerCore,
      id: "rcwa-vector-2d-patterned-mode-sorting-core",
      label: "RCWA vector 2D patterned mode sorting core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dModeSortingResidualArtifact({
      id: "rcwa-vector-2d-patterned-mode-sorting-residual",
      label: "RCWA vector 2D patterned mode sorting residual",
      tolerance: 1e-6,
      spec: {
        ...patterned,
        id: "rcwa-vector-2d-patterned-mode-sorting-residual-base",
        label: "RCWA vector 2D patterned mode sorting residual base"
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-mode-sorting-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned sorting remains diagnostic-only");
  });

  it("emits a homogeneous 2D vector mode-tracking residual artifact", () => {
    const artifact = createVectorRcwa2dModeTrackingResidualArtifact({
      id: "rcwa-vector-2d-mode-tracking-residual",
      label: "RCWA vector 2D mode tracking residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-mode-tracking-residual-base",
        label: "RCWA vector 2D mode tracking residual base",
        reference: vector2dHomogeneousLayerCore,
        candidate: vector2dHomogeneousLayerCore,
        trackingTolerance: 1e-10
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-mode-tracking-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-mode-tracking-self-identity-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector mode-tracking artifacts blocked before production use", () => {
    const patterned = {
      ...vector2dHomogeneousLayerCore,
      id: "rcwa-vector-2d-patterned-mode-tracking-core",
      label: "RCWA vector 2D patterned mode tracking core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dModeTrackingResidualArtifact({
      id: "rcwa-vector-2d-patterned-mode-tracking-residual",
      label: "RCWA vector 2D patterned mode tracking residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-mode-tracking-residual-base",
        label: "RCWA vector 2D patterned mode tracking residual base",
        reference: patterned,
        candidate: patterned,
        trackingTolerance: 1e-6
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-mode-tracking-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned mode tracking remains diagnostic-only");
  });

  it("emits a homogeneous 2D vector biorthogonal mode-tracking residual artifact", () => {
    const artifact = createVectorRcwa2dBiorthogonalModeTrackingResidualArtifact({
      id: "rcwa-vector-2d-biorthogonal-mode-tracking-residual",
      label: "RCWA vector 2D biorthogonal mode tracking residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-biorthogonal-mode-tracking-residual-base",
        label: "RCWA vector 2D biorthogonal mode tracking residual base",
        reference: vector2dHomogeneousLayerCore,
        candidate: vector2dHomogeneousLayerCore,
        biorthogonalTrackingTolerance: 1e-10
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-biorthogonal-mode-tracking-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-combined-self-overlap-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector biorthogonal mode-tracking artifacts blocked before production use", () => {
    const patterned = {
      ...vector2dHomogeneousLayerCore,
      id: "rcwa-vector-2d-patterned-biorthogonal-mode-tracking-core",
      label: "RCWA vector 2D patterned biorthogonal mode tracking core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dBiorthogonalModeTrackingResidualArtifact({
      id: "rcwa-vector-2d-patterned-biorthogonal-mode-tracking-residual",
      label: "RCWA vector 2D patterned biorthogonal mode tracking residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-biorthogonal-mode-tracking-residual-base",
        label: "RCWA vector 2D patterned biorthogonal mode tracking residual base",
        reference: patterned,
        candidate: patterned,
        biorthogonalTrackingTolerance: 1e-6
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-mode-tracking-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned biorthogonal tracking remains diagnostic-only");
  });

  it("emits a homogeneous 2D vector Li source-projection residual artifact", () => {
    const artifact = createVectorRcwa2dLiSourceProjectionResidualArtifact({
      id: "rcwa-vector-2d-li-source-projection-residual",
      label: "RCWA vector 2D Li source projection residual",
      tolerance: 1e-9,
      spec: {
        ...vector2dHomogeneousLayerCore,
        id: "rcwa-vector-2d-li-source-projection-residual-base",
        label: "RCWA vector 2D Li source projection residual base",
        liFactorizationTolerance: 1e-10,
        liOperatorTolerance: 1e-10,
        incidentJones: {
          s: complex(0.8, 0.1),
          p: complex(0.25, -0.2)
        },
        sourceProjectionTolerance: 1e-9
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-li-source-projection-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-source-projection-magnetic-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector Li source-projection artifacts blocked before production use", () => {
    const patterned = {
      ...vector2dHomogeneousLayerCore,
      id: "rcwa-vector-2d-patterned-li-source-projection-core",
      label: "RCWA vector 2D patterned Li source projection core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      liFactorizationTolerance: 1e-8,
      liOperatorTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dLiSourceProjectionResidualArtifact({
      id: "rcwa-vector-2d-patterned-li-source-projection-residual",
      label: "RCWA vector 2D patterned Li source projection residual",
      tolerance: 1e-6,
      spec: {
        ...patterned,
        id: "rcwa-vector-2d-patterned-li-source-projection-residual-base",
        label: "RCWA vector 2D patterned Li source projection residual base",
        incidentJones: {
          s: complex(1),
          p: complex(0.2, 0.1)
        },
        sourceProjectionTolerance: 1e-6
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-source-projection-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned Li source projection remains diagnostic-only");
  });

  it("emits a homogeneous 2D vector source-projection residual artifact", () => {
    const artifact = createVectorRcwa2dSourceProjectionResidualArtifact({
      id: "rcwa-vector-2d-source-projection-residual",
      label: "RCWA vector 2D source projection residual",
      tolerance: 1e-9,
      spec: {
        ...vector2dHomogeneousLayerCore,
        id: "rcwa-vector-2d-source-projection-residual-base",
        label: "RCWA vector 2D source projection residual base",
        incidentJones: {
          s: complex(0.8, 0.1),
          p: complex(0.25, -0.2)
        },
        sourceProjectionTolerance: 1e-9
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-source-projection-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-source-projection-magnetic-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector source-projection artifacts blocked before production use", () => {
    const patterned = {
      ...vector2dHomogeneousLayerCore,
      id: "rcwa-vector-2d-patterned-source-projection-core",
      label: "RCWA vector 2D patterned source projection core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dSourceProjectionResidualArtifact({
      id: "rcwa-vector-2d-patterned-source-projection-residual",
      label: "RCWA vector 2D patterned source projection residual",
      tolerance: 1e-6,
      spec: {
        ...patterned,
        id: "rcwa-vector-2d-patterned-source-projection-residual-base",
        label: "RCWA vector 2D patterned source projection residual base",
        incidentJones: {
          s: complex(1),
          p: complex(0.2, 0.1)
        },
        sourceProjectionTolerance: 1e-6
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-source-projection-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned source projection remains diagnostic-only");
  });

  it("emits a homogeneous 2D vector source-driven order-field residual artifact", () => {
    const airExterior = {
      ...vector2dHomogeneousInterfaceSide,
      id: "rcwa-vector-2d-source-driven-order-air-exterior",
      label: "RCWA vector 2D source-driven order air exterior",
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.air,
      backgroundMaterial: l4MaterialSamples.air
    };
    const sio2Film = {
      ...vector2dHomogeneousStackLayerA,
      id: "rcwa-vector-2d-source-driven-order-sio2-film",
      label: "RCWA vector 2D source-driven order SiO2 film",
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.sio2
    };
    const artifact = createVectorRcwa2dSourceDrivenOrderFieldsResidualArtifact({
      id: "rcwa-vector-2d-source-driven-order-residual",
      label: "RCWA vector 2D source-driven order residual",
      tolerance: 1e-8,
      spec: {
        id: "rcwa-vector-2d-source-driven-order-residual-base",
        label: "RCWA vector 2D source-driven order residual base",
        leftExterior: airExterior,
        layers: [sio2Film],
        rightExterior: airExterior,
        incidentJones: {
          s: complex(0.8, 0.1),
          p: complex(0.25, -0.2)
        },
        sourceDrivenOrderFieldTolerance: 1e-8
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("flux-balance");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-source-driven-order-fields-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-source-driven-order-power-port-amplitude-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-source-driven-order-stack-mode-sorting-permutation-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-source-driven-order-stack-mode-sorting-eigen-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-source-driven-order-stack-mode-sorting-homogeneous-two-modes-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-source-driven-order-stack-mode-sorting-homogeneous-spectrum-matching-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-source-driven-order-planar-jones-power-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-source-driven-order-planar-jones-field-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector source-driven order-field artifacts blocked before production use", () => {
    const exterior = {
      ...vector2dHomogeneousInterfaceSide,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...vector2dHomogeneousStackLayerA,
      id: "rcwa-vector-2d-patterned-source-driven-order-layer",
      label: "RCWA vector 2D patterned source-driven order layer",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dSourceDrivenOrderFieldsResidualArtifact({
      id: "rcwa-vector-2d-patterned-source-driven-order-residual",
      label: "RCWA vector 2D patterned source-driven order residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-source-driven-order-residual-base",
        label: "RCWA vector 2D patterned source-driven order residual base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior,
        incidentJones: {
          s: complex(1),
          p: complex(0.2, 0.1)
        },
        sourceDrivenOrderFieldTolerance: 1e-6
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-source-driven-order-power-port-amplitude-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-source-driven-order-stack-mode-sorting-permutation-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-source-driven-order-stack-mode-sorting-eigen-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-source-driven-order-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned source-driven order fields remain diagnostic-only");
  });

  it("emits a homogeneous 2D vector near-field residual artifact", () => {
    const artifact = createSharedVectorRcwa2dNearFieldResidualArtifact({
      id: "rcwa-vector-2d-near-field-residual",
      label: "RCWA vector 2D near-field residual",
      tolerance: 1e-9,
      xSampleCount: 1,
      ySampleCount: 1,
      spec: {
        id: "rcwa-vector-2d-near-field-residual-base",
        label: "RCWA vector 2D near-field residual base",
        leftExterior: vector2dHomogeneousInterfaceSide,
        layers: [vector2dHomogeneousStackLayerA, vector2dHomogeneousStackLayerB],
        rightExterior: vector2dHomogeneousInterfaceSide,
        incidentJones: {
          s: complex(0.8, 0.1),
          p: complex(0.25, -0.2)
        },
        sourceDrivenOrderFieldTolerance: 1e-9
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-near-field-monitor.v0");
    expect(artifact.diagnostics[0]?.harmonicTruncation).toEqual([3, 3]);
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-2d-near-field-electric-transversality-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-2d-near-field-output-order-field-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("emits a TMM-backed homogeneous non-self 2D vector near-field residual artifact", () => {
    const airExterior = {
      ...vector2dHomogeneousInterfaceSide,
      id: "rcwa-vector-2d-near-field-air-exterior",
      label: "RCWA vector 2D near-field air exterior",
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.air,
      backgroundMaterial: l4MaterialSamples.air
    };
    const sio2Film = {
      ...vector2dHomogeneousStackLayerA,
      id: "rcwa-vector-2d-near-field-sio2-film",
      label: "RCWA vector 2D near-field SiO2 film",
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.sio2
    };
    const artifact = createSharedVectorRcwa2dNearFieldResidualArtifact({
      id: "rcwa-vector-2d-near-field-planar-residual",
      label: "RCWA vector 2D near-field planar residual",
      tolerance: 1e-8,
      xSampleCount: 1,
      ySampleCount: 1,
      spec: {
        id: "rcwa-vector-2d-near-field-planar-residual-base",
        label: "RCWA vector 2D near-field planar residual base",
        leftExterior: airExterior,
        layers: [sio2Film],
        rightExterior: airExterior,
        incidentJones: {
          s: complex(0.8, 0.1),
          p: complex(0.25, -0.2)
        },
        sourceDrivenOrderFieldTolerance: 1e-8
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-2d-near-field-output-order-field-residual");
    expect(artifact.metrics.map((metric) => metric.id)).not.toContain("vector-2d-near-field-nonself-stack-production-blocker");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector near-field artifacts blocked before production use", () => {
    const exterior = {
      ...vector2dHomogeneousInterfaceSide,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...vector2dHomogeneousStackLayerA,
      id: "rcwa-vector-2d-patterned-near-field-layer",
      label: "RCWA vector 2D patterned near-field layer",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createSharedVectorRcwa2dNearFieldResidualArtifact({
      id: "rcwa-vector-2d-patterned-near-field-residual",
      label: "RCWA vector 2D patterned near-field residual",
      tolerance: 1e-6,
      xSampleCount: 1,
      ySampleCount: 1,
      spec: {
        id: "rcwa-vector-2d-patterned-near-field-residual-base",
        label: "RCWA vector 2D patterned near-field residual base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior,
        incidentJones: {
          s: complex(1),
          p: complex(0.2, 0.1)
        },
        sourceDrivenOrderFieldTolerance: 1e-6
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-2d-near-field-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned 2D vector near fields remain diagnostic-only");
  });

  it("emits a transparent homogeneous 2D vector self-interface matching residual artifact", () => {
    const artifact = createVectorRcwa2dInterfaceMatchingResidualArtifact({
      id: "rcwa-vector-2d-interface-matching-residual",
      label: "RCWA vector 2D interface matching residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-interface-matching-residual-base",
        label: "RCWA vector 2D interface matching residual base",
        left: vector2dHomogeneousInterfaceSide,
        right: vector2dHomogeneousInterfaceSide
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("boundary-continuity");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-interface-matching-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-interface-self-reflection-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-interface-system-condition-number");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector interface matching residual artifacts blocked before layer S-matrix use", () => {
    const patterned = {
      ...vector2dHomogeneousInterfaceSide,
      id: "rcwa-vector-2d-patterned-interface-side",
      label: "RCWA vector 2D patterned interface side",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dInterfaceMatchingResidualArtifact({
      id: "rcwa-vector-2d-patterned-interface-matching-residual",
      label: "RCWA vector 2D patterned interface matching residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-interface-matching-residual-base",
        label: "RCWA vector 2D patterned interface matching residual base",
        left: patterned,
        right: patterned
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-interface-system-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-interface-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("not yet a production 2D layer S-matrix");
  }, heavyVector2dValidationArtifactTestTimeoutMs);

  it("emits a homogeneous 2D vector biorthogonal interface residual artifact", () => {
    const artifact = createVectorRcwa2dBiorthogonalInterfaceMatchingResidualArtifact({
      id: "rcwa-vector-2d-biorthogonal-interface-residual",
      label: "RCWA vector 2D biorthogonal interface residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-biorthogonal-interface-residual-base",
        label: "RCWA vector 2D biorthogonal interface residual base",
        left: vector2dHomogeneousInterfaceSide,
        right: vector2dHomogeneousInterfaceSide
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("boundary-continuity");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-biorthogonal-interface-matching-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-interface-dual-projection-agreement");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-interface-direct-solve-agreement");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-interface-direct-reference-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-interface-left-system-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-interface-right-system-condition-number");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector biorthogonal interface artifacts blocked before order-field use", () => {
    const patterned = {
      ...vector2dHomogeneousInterfaceSide,
      id: "rcwa-vector-2d-patterned-biorthogonal-interface-side",
      label: "RCWA vector 2D patterned biorthogonal interface side",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dBiorthogonalInterfaceMatchingResidualArtifact({
      id: "rcwa-vector-2d-patterned-biorthogonal-interface-residual",
      label: "RCWA vector 2D patterned biorthogonal interface residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-biorthogonal-interface-residual-base",
        label: "RCWA vector 2D patterned biorthogonal interface residual base",
        left: patterned,
        right: patterned
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-interface-left-system-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-interface-right-system-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-interface-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned use remains diagnostic-only");
  });

  it("emits a homogeneous 2D vector layer S-matrix residual artifact", () => {
    const artifact = createVectorRcwa2dLayerSMatrixResidualArtifact({
      id: "rcwa-vector-2d-layer-smatrix-residual",
      label: "RCWA vector 2D layer S-matrix residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-layer-smatrix-residual-base",
        label: "RCWA vector 2D layer S-matrix residual base",
        leftExterior: vector2dHomogeneousInterfaceSide,
        layer: vector2dHomogeneousLayerCore,
        rightExterior: vector2dHomogeneousInterfaceSide
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("boundary-continuity");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-layer-smatrix-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-layer-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-layer-redheffer-denominator-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-layer-mode-sorting-permutation-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-layer-mode-sorting-eigen-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-layer-mode-sorting-homogeneous-two-modes-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-layer-mode-sorting-homogeneous-spectrum-matching-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-layer-self-transmission-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector layer S-matrix residual artifacts blocked before production use", () => {
    const patterned = {
      ...vector2dHomogeneousLayerCore,
      id: "rcwa-vector-2d-patterned-layer-core",
      label: "RCWA vector 2D patterned layer core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dLayerSMatrixResidualArtifact({
      id: "rcwa-vector-2d-patterned-layer-smatrix-residual",
      label: "RCWA vector 2D patterned layer S-matrix residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-layer-smatrix-residual-base",
        label: "RCWA vector 2D patterned layer S-matrix residual base",
        leftExterior: vector2dHomogeneousInterfaceSide,
        layer: patterned,
        rightExterior: vector2dHomogeneousInterfaceSide
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-layer-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-layer-redheffer-denominator-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-layer-mode-sorting-permutation-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-layer-mode-sorting-eigen-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-layer-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("consume deterministic mode-sorting diagnostics");
  });

  it("emits a homogeneous 2D vector biorthogonal layer S-matrix residual artifact", () => {
    const artifact = createVectorRcwa2dBiorthogonalLayerSMatrixResidualArtifact({
      id: "rcwa-vector-2d-biorthogonal-layer-smatrix-residual",
      label: "RCWA vector 2D biorthogonal layer S-matrix residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-biorthogonal-layer-smatrix-residual-base",
        label: "RCWA vector 2D biorthogonal layer S-matrix residual base",
        leftExterior: vector2dHomogeneousInterfaceSide,
        layer: vector2dHomogeneousLayerCore,
        rightExterior: vector2dHomogeneousInterfaceSide
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("boundary-continuity");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-biorthogonal-layer-smatrix-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-layer-direct-smatrix-agreement");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-layer-direct-reference-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-layer-projected-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-layer-redheffer-denominator-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-layer-self-transmission-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector biorthogonal layer artifacts blocked before order-field use", () => {
    const exterior = {
      ...vector2dHomogeneousInterfaceSide,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...vector2dHomogeneousLayerCore,
      id: "rcwa-vector-2d-patterned-biorthogonal-layer-core",
      label: "RCWA vector 2D patterned biorthogonal layer core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dBiorthogonalLayerSMatrixResidualArtifact({
      id: "rcwa-vector-2d-patterned-biorthogonal-layer-smatrix-residual",
      label: "RCWA vector 2D patterned biorthogonal layer S-matrix residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-biorthogonal-layer-smatrix-residual-base",
        label: "RCWA vector 2D patterned biorthogonal layer S-matrix residual base",
        leftExterior: exterior,
        layer: patterned,
        rightExterior: exterior
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-layer-projected-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-layer-redheffer-denominator-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-layer-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned use remains diagnostic-only");
  });

  it("emits a homogeneous 2D vector port-normalization residual artifact", () => {
    const artifact = createVectorRcwa2dPortNormalizationResidualArtifact({
      id: "rcwa-vector-2d-port-normalization-residual",
      label: "RCWA vector 2D port normalization residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-port-normalization-residual-base",
        label: "RCWA vector 2D port normalization residual base",
        leftExterior: vector2dHomogeneousInterfaceSide,
        layer: vector2dHomogeneousLayerCore,
        rightExterior: vector2dHomogeneousInterfaceSide
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("field-equation");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-port-normalization-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-port-self-layer-transmission-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector port-normalization artifacts blocked before production use", () => {
    const exterior = {
      ...vector2dHomogeneousInterfaceSide,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...vector2dHomogeneousLayerCore,
      id: "rcwa-vector-2d-patterned-port-normalization-core",
      label: "RCWA vector 2D patterned port normalization core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dPortNormalizationResidualArtifact({
      id: "rcwa-vector-2d-patterned-port-normalization-residual",
      label: "RCWA vector 2D patterned port normalization residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-port-normalization-residual-base",
        label: "RCWA vector 2D patterned port normalization residual base",
        leftExterior: exterior,
        layer: patterned,
        rightExterior: exterior
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-port-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("not final physical power normalization");
  });

  it("emits a homogeneous 2D vector power-port normalization residual artifact", () => {
    const artifact = createVectorRcwa2dPowerPortNormalizationResidualArtifact({
      id: "rcwa-vector-2d-power-port-normalization-residual",
      label: "RCWA vector 2D power-port normalization residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-power-port-normalization-residual-base",
        label: "RCWA vector 2D power-port normalization residual base",
        leftExterior: vector2dHomogeneousInterfaceSide,
        layer: vector2dHomogeneousLayerCore,
        rightExterior: vector2dHomogeneousInterfaceSide
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("flux-balance");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-power-port-normalization-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-power-port-left-unit-power-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-power-port-self-layer-transmission-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector power-port normalization artifacts blocked before production use", () => {
    const exterior = {
      ...vector2dHomogeneousInterfaceSide,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...vector2dHomogeneousLayerCore,
      id: "rcwa-vector-2d-patterned-power-port-normalization-core",
      label: "RCWA vector 2D patterned power-port normalization core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dPowerPortNormalizationResidualArtifact({
      id: "rcwa-vector-2d-patterned-power-port-normalization-residual",
      label: "RCWA vector 2D patterned power-port normalization residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-power-port-normalization-residual-base",
        label: "RCWA vector 2D patterned power-port normalization residual base",
        leftExterior: exterior,
        layer: patterned,
        rightExterior: exterior
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-power-port-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Poynting-flux");
  });

  it("emits a homogeneous 2D vector stack power-port normalization residual artifact", () => {
    const artifact = createVectorRcwa2dPowerPortStackNormalizationResidualArtifact({
      id: "rcwa-vector-2d-power-port-stack-normalization-residual",
      label: "RCWA vector 2D power-port stack normalization residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-power-port-stack-normalization-residual-base",
        label: "RCWA vector 2D power-port stack normalization residual base",
        leftExterior: vector2dHomogeneousInterfaceSide,
        layers: [vector2dHomogeneousStackLayerA, vector2dHomogeneousStackLayerB],
        rightExterior: vector2dHomogeneousInterfaceSide
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("flux-balance");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-power-port-stack-normalization-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-power-port-stack-left-unit-power-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-power-port-stack-self-transmission-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector stack power-port normalization artifacts blocked before production use", () => {
    const exterior = {
      ...vector2dHomogeneousInterfaceSide,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...vector2dHomogeneousStackLayerA,
      id: "rcwa-vector-2d-patterned-power-port-stack-normalization-core",
      label: "RCWA vector 2D patterned power-port stack normalization core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dPowerPortStackNormalizationResidualArtifact({
      id: "rcwa-vector-2d-patterned-power-port-stack-normalization-residual",
      label: "RCWA vector 2D patterned power-port stack normalization residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-power-port-stack-normalization-residual-base",
        label: "RCWA vector 2D patterned power-port stack normalization residual base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-power-port-stack-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("exterior ports");
  });

  it("emits a homogeneous 2D vector Li stack power-port normalization residual artifact", () => {
    const artifact = createVectorRcwa2dLiPowerPortStackNormalizationResidualArtifact({
      id: "rcwa-vector-2d-li-power-port-stack-normalization-residual",
      label: "RCWA vector 2D Li power-port stack normalization residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-li-power-port-stack-normalization-residual-base",
        label: "RCWA vector 2D Li power-port stack normalization residual base",
        leftExterior: vector2dHomogeneousInterfaceSide,
        layers: [vector2dHomogeneousStackLayerA, vector2dHomogeneousStackLayerB],
        rightExterior: vector2dHomogeneousInterfaceSide,
        liBiorthogonalStackTolerance: 1e-10
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("flux-balance");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-li-power-port-stack-normalization-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-power-port-li-stack-left-unit-power-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-power-port-li-stack-self-transmission-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector Li stack power-port normalization artifacts blocked before production use", () => {
    const exterior = {
      ...vector2dHomogeneousInterfaceSide,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...vector2dHomogeneousStackLayerA,
      id: "rcwa-vector-2d-patterned-li-power-port-stack-normalization-core",
      label: "RCWA vector 2D patterned Li power-port stack normalization core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      liFactorizationTolerance: 1e-6,
      liOperatorTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dLiPowerPortStackNormalizationResidualArtifact({
      id: "rcwa-vector-2d-patterned-li-power-port-stack-normalization-residual",
      label: "RCWA vector 2D patterned Li power-port stack normalization residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-li-power-port-stack-normalization-residual-base",
        label: "RCWA vector 2D patterned Li power-port stack normalization residual base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior,
        liBiorthogonalStackTolerance: 1e-6
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-power-port-li-stack-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Li-factorized");
  });

  it("emits a homogeneous 2D vector stack S-matrix residual artifact", () => {
    const artifact = createVectorRcwa2dStackSMatrixResidualArtifact({
      id: "rcwa-vector-2d-stack-smatrix-residual",
      label: "RCWA vector 2D stack S-matrix residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-stack-smatrix-residual-base",
        label: "RCWA vector 2D stack S-matrix residual base",
        leftExterior: vector2dHomogeneousInterfaceSide,
        layers: [vector2dHomogeneousStackLayerA, vector2dHomogeneousStackLayerB],
        rightExterior: vector2dHomogeneousInterfaceSide
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("boundary-continuity");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-stack-smatrix-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-stack-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-stack-redheffer-denominator-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-stack-redheffer-associativity-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-stack-self-transmission-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector stack S-matrix artifacts blocked before production use", () => {
    const exterior = {
      ...vector2dHomogeneousInterfaceSide,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...vector2dHomogeneousStackLayerA,
      id: "rcwa-vector-2d-patterned-stack-smatrix-core",
      label: "RCWA vector 2D patterned stack S-matrix core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dStackSMatrixResidualArtifact({
      id: "rcwa-vector-2d-patterned-stack-smatrix-residual",
      label: "RCWA vector 2D patterned stack S-matrix residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-stack-smatrix-residual-base",
        label: "RCWA vector 2D patterned stack S-matrix residual base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-stack-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-stack-redheffer-denominator-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-stack-mode-sorting-permutation-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-stack-mode-sorting-eigen-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-stack-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned stacks consume deterministic mode-sorting diagnostics");
  });

  it("emits a homogeneous 2D vector biorthogonal stack S-matrix residual artifact", () => {
    const artifact = createVectorRcwa2dBiorthogonalStackSMatrixResidualArtifact({
      id: "rcwa-vector-2d-biorthogonal-stack-smatrix-residual",
      label: "RCWA vector 2D biorthogonal stack S-matrix residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-biorthogonal-stack-smatrix-residual-base",
        label: "RCWA vector 2D biorthogonal stack S-matrix residual base",
        leftExterior: vector2dHomogeneousInterfaceSide,
        layers: [vector2dHomogeneousStackLayerA, vector2dHomogeneousStackLayerB],
        rightExterior: vector2dHomogeneousInterfaceSide
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("boundary-continuity");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-biorthogonal-stack-smatrix-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-stack-direct-smatrix-agreement");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-stack-direct-reference-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-stack-projected-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-stack-redheffer-denominator-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-stack-self-transmission-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector biorthogonal stack artifacts blocked before order-field use", () => {
    const exterior = {
      ...vector2dHomogeneousInterfaceSide,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...vector2dHomogeneousStackLayerA,
      id: "rcwa-vector-2d-patterned-biorthogonal-stack-core",
      label: "RCWA vector 2D patterned biorthogonal stack core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dBiorthogonalStackSMatrixResidualArtifact({
      id: "rcwa-vector-2d-patterned-biorthogonal-stack-smatrix-residual",
      label: "RCWA vector 2D patterned biorthogonal stack S-matrix residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-biorthogonal-stack-smatrix-residual-base",
        label: "RCWA vector 2D patterned biorthogonal stack S-matrix residual base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-stack-projected-interface-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-stack-redheffer-denominator-condition-number");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-stack-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned stack use remains diagnostic-only");
  });

  it("emits a homogeneous 2D vector biorthogonal source-driven order-field residual artifact", () => {
    const artifact = createVectorRcwa2dBiorthogonalSourceDrivenOrderFieldsResidualArtifact({
      id: "rcwa-vector-2d-biorthogonal-source-driven-order-residual",
      label: "RCWA vector 2D biorthogonal source-driven order residual",
      tolerance: 1e-9,
      spec: {
        id: "rcwa-vector-2d-biorthogonal-source-driven-order-residual-base",
        label: "RCWA vector 2D biorthogonal source-driven order residual base",
        leftExterior: vector2dHomogeneousInterfaceSide,
        layers: [vector2dHomogeneousStackLayerA, vector2dHomogeneousStackLayerB],
        rightExterior: vector2dHomogeneousInterfaceSide,
        incidentJones: {
          s: complex(0.8, 0.1),
          p: complex(0.25, -0.2)
        },
        biorthogonalSourceDrivenOrderFieldTolerance: 1e-9
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("flux-balance");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-biorthogonal-source-driven-order-fields-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-source-driven-order-direct-power-port-amplitude-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-source-driven-order-direct-agreement");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-source-driven-order-direct-field-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-source-driven-order-self-energy-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("emits inherited planar Jones residuals for homogeneous 2D vector biorthogonal source-driven order artifacts", () => {
    const airExterior = {
      ...vector2dHomogeneousInterfaceSide,
      id: "rcwa-vector-2d-biorthogonal-source-driven-order-air-exterior",
      label: "RCWA vector 2D biorthogonal source-driven order air exterior",
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.air,
      backgroundMaterial: l4MaterialSamples.air
    };
    const sio2Film = {
      ...vector2dHomogeneousStackLayerA,
      id: "rcwa-vector-2d-biorthogonal-source-driven-order-sio2-film",
      label: "RCWA vector 2D biorthogonal source-driven order SiO2 film",
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.sio2
    };
    const artifact = createVectorRcwa2dBiorthogonalSourceDrivenOrderFieldsResidualArtifact({
      id: "rcwa-vector-2d-biorthogonal-source-driven-order-planar-residual",
      label: "RCWA vector 2D biorthogonal source-driven order planar residual",
      tolerance: 1e-8,
      spec: {
        id: "rcwa-vector-2d-biorthogonal-source-driven-order-planar-residual-base",
        label: "RCWA vector 2D biorthogonal source-driven order planar residual base",
        leftExterior: airExterior,
        layers: [sio2Film],
        rightExterior: airExterior,
        incidentJones: {
          s: complex(0.8, 0.1),
          p: complex(0.25, -0.2)
        },
        biorthogonalSourceDrivenOrderFieldTolerance: 1e-8
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-source-driven-order-planar-jones-power-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-source-driven-order-planar-jones-field-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector biorthogonal source-driven order artifacts blocked before production use", () => {
    const exterior = {
      ...vector2dHomogeneousInterfaceSide,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...vector2dHomogeneousStackLayerA,
      id: "rcwa-vector-2d-patterned-biorthogonal-source-driven-order-layer",
      label: "RCWA vector 2D patterned biorthogonal source-driven order layer",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dBiorthogonalSourceDrivenOrderFieldsResidualArtifact({
      id: "rcwa-vector-2d-patterned-biorthogonal-source-driven-order-residual",
      label: "RCWA vector 2D patterned biorthogonal source-driven order residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-biorthogonal-source-driven-order-residual-base",
        label: "RCWA vector 2D patterned biorthogonal source-driven order residual base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior,
        incidentJones: {
          s: complex(1),
          p: complex(0.2, 0.1)
        },
        biorthogonalSourceDrivenOrderFieldTolerance: 1e-6
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-source-driven-order-direct-power-port-amplitude-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-biorthogonal-source-driven-order-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned use remains diagnostic-only");
  });

  it("emits a homogeneous 2D vector Li biorthogonal source-driven order-field residual artifact", () => {
    const liExterior = {
      ...vector2dHomogeneousInterfaceSide,
      liFactorizationTolerance: 1e-10,
      liOperatorTolerance: 1e-10
    };
    const layerA = {
      ...vector2dHomogeneousStackLayerA,
      liFactorizationTolerance: 1e-10,
      liOperatorTolerance: 1e-10
    };
    const layerB = {
      ...vector2dHomogeneousStackLayerB,
      liFactorizationTolerance: 1e-10,
      liOperatorTolerance: 1e-10
    };
    const artifact = createVectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsResidualArtifact({
      id: "rcwa-vector-2d-li-biorthogonal-source-driven-order-residual",
      label: "RCWA vector 2D Li biorthogonal source-driven order residual",
      tolerance: 1e-9,
      spec: {
        id: "rcwa-vector-2d-li-biorthogonal-source-driven-order-residual-base",
        label: "RCWA vector 2D Li biorthogonal source-driven order residual base",
        leftExterior: liExterior,
        layers: [layerA, layerB],
        rightExterior: liExterior,
        incidentJones: {
          s: complex(0.8, 0.1),
          p: complex(0.25, -0.2)
        },
        liSourceDrivenOrderFieldTolerance: 1e-9
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("flux-balance");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-li-biorthogonal-source-driven-order-fields-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-source-driven-order-reference-agreement");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-source-driven-order-power-port-amplitude-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-source-driven-order-reference-direct-power-port-amplitude-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-source-driven-order-reference-field-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-source-driven-order-self-energy-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("emits inherited planar Jones residuals for homogeneous 2D vector Li biorthogonal source-driven order artifacts", () => {
    const airExterior = {
      ...vector2dHomogeneousInterfaceSide,
      id: "rcwa-vector-2d-li-biorthogonal-source-driven-order-air-exterior",
      label: "RCWA vector 2D Li biorthogonal source-driven order air exterior",
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.air,
      backgroundMaterial: l4MaterialSamples.air,
      liFactorizationTolerance: 1e-10,
      liOperatorTolerance: 1e-10
    };
    const sio2Film = {
      ...vector2dHomogeneousStackLayerA,
      id: "rcwa-vector-2d-li-biorthogonal-source-driven-order-sio2-film",
      label: "RCWA vector 2D Li biorthogonal source-driven order SiO2 film",
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.sio2,
      liFactorizationTolerance: 1e-10,
      liOperatorTolerance: 1e-10
    };
    const artifact = createVectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsResidualArtifact({
      id: "rcwa-vector-2d-li-biorthogonal-source-driven-order-planar-residual",
      label: "RCWA vector 2D Li biorthogonal source-driven order planar residual",
      tolerance: 1e-8,
      spec: {
        id: "rcwa-vector-2d-li-biorthogonal-source-driven-order-planar-residual-base",
        label: "RCWA vector 2D Li biorthogonal source-driven order planar residual base",
        leftExterior: airExterior,
        layers: [sio2Film],
        rightExterior: airExterior,
        incidentJones: {
          s: complex(0.8, 0.1),
          p: complex(0.25, -0.2)
        },
        liSourceDrivenOrderFieldTolerance: 1e-8
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-source-driven-order-planar-jones-power-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-source-driven-order-planar-jones-field-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector Li biorthogonal source-driven order artifacts blocked before production use", () => {
    const exterior = {
      ...vector2dHomogeneousInterfaceSide,
      harmonicCountX: 1,
      harmonicCountY: 1,
      liFactorizationTolerance: 1e-8,
      liOperatorTolerance: 1e-8
    };
    const patterned = {
      ...vector2dHomogeneousStackLayerA,
      id: "rcwa-vector-2d-patterned-li-biorthogonal-source-driven-order-layer",
      label: "RCWA vector 2D patterned Li biorthogonal source-driven order layer",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      liFactorizationTolerance: 1e-8,
      liOperatorTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dLiBiorthogonalSourceDrivenOrderFieldsResidualArtifact({
      id: "rcwa-vector-2d-patterned-li-biorthogonal-source-driven-order-residual",
      label: "RCWA vector 2D patterned Li biorthogonal source-driven order residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-li-biorthogonal-source-driven-order-residual-base",
        label: "RCWA vector 2D patterned Li biorthogonal source-driven order residual base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior,
        incidentJones: {
          s: complex(1),
          p: complex(0.2, 0.1)
        },
        liSourceDrivenOrderFieldTolerance: 1e-6
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-source-driven-order-reference-direct-power-port-amplitude-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-li-biorthogonal-source-driven-order-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned Li source-driven order fields remain diagnostic-only");
  });

  it("emits a homogeneous 2D vector order-field residual artifact", () => {
    const artifact = createVectorRcwa2dOrderFieldsResidualArtifact({
      id: "rcwa-vector-2d-order-fields-residual",
      label: "RCWA vector 2D order fields residual",
      tolerance: 1e-10,
      spec: {
        id: "rcwa-vector-2d-order-fields-residual-base",
        label: "RCWA vector 2D order fields residual base",
        leftExterior: vector2dHomogeneousInterfaceSide,
        layers: [vector2dHomogeneousStackLayerA, vector2dHomogeneousStackLayerB],
        rightExterior: vector2dHomogeneousInterfaceSide
      }
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.residualKind).toBe("flux-balance");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rcwa-2d.vector-order-fields-diagnostic.v0");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-order-field-transversality-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-order-field-self-energy-residual");
    expect(artifact.metrics.every((metric) => metric.value <= metric.tolerance)).toBe(true);
  });

  it("keeps patterned 2D vector order-field artifacts blocked before production use", () => {
    const exterior = {
      ...vector2dHomogeneousInterfaceSide,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...vector2dHomogeneousStackLayerA,
      id: "rcwa-vector-2d-patterned-order-fields-core",
      label: "RCWA vector 2D patterned order fields core",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const artifact = createVectorRcwa2dOrderFieldsResidualArtifact({
      id: "rcwa-vector-2d-patterned-order-fields-residual",
      label: "RCWA vector 2D patterned order fields residual",
      tolerance: 1e-6,
      spec: {
        id: "rcwa-vector-2d-patterned-order-fields-residual-base",
        label: "RCWA vector 2D patterned order fields residual base",
        leftExterior: exterior,
        layers: [patterned],
        rightExterior: exterior
      }
    });

    expect(artifact.status).toBe("fail");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("vector-order-field-patterned-production-blocker");
    expect(artifact.warnings.join(" ")).toContain("diagnostic-only");
    expect(artifact.diagnostics[0]?.approximationLabels.join(" ")).toContain("Patterned order fields remain diagnostic-only");
  });

  it("can supply comparison artifacts to the RCWA validation gate while external grating evidence remains missing", () => {
    const artifacts = createRigorousRcwa1dCoreComparisonArtifacts({
      flatLayer: {
        id: "gate-flat-vs-tmm",
        label: "Gate flat vs TMM",
        tolerance: 1e-8,
        spec: {
          id: "gate-flat-vs-tmm-base",
          label: "Gate flat vs TMM base",
          wavelengthM: 550e-9,
          periodM: 1.2e-6,
          dutyCycle: 1,
          thicknessM: 120e-9,
          angleRad: 0,
          polarization: "TE",
          harmonicCount: 5,
          superstrate: l4MaterialSamples.air,
          gratingMaterial: l4MaterialSamples.sio2,
          backgroundMaterial: l4MaterialSamples.air,
          substrate: l4MaterialSamples.bk7,
          tolerance: 1e-8
        }
      },
      losslessEnergy: {
        id: "gate-lossless-energy",
        label: "Gate lossless energy",
        tolerance: 1e-6,
        spec: {
          id: "gate-lossless-energy-base",
          label: "Gate lossless energy base",
          wavelengthM: 550e-9,
          periodM: 1.2e-6,
          dutyCycle: 0.5,
          thicknessM: 150e-9,
          angleRad: 0,
          polarization: "TE",
          harmonicCount: 5,
          superstrate: l4MaterialSamples.air,
          gratingMaterial: l4MaterialSamples.sio2,
          backgroundMaterial: l4MaterialSamples.air,
          substrate: l4MaterialSamples.air,
          tolerance: 1e-6
        }
      },
      lossyEnergy: {
        id: "gate-lossy-energy",
        label: "Gate lossy energy",
        tolerance: 1e-5,
        spec: {
          id: "gate-lossy-energy-base",
          label: "Gate lossy energy base",
          wavelengthM: 550e-9,
          periodM: 1e-6,
          dutyCycle: 1,
          thicknessM: 100e-9,
          angleRad: 0,
          polarization: "TE",
          harmonicCount: 5,
          superstrate: l4MaterialSamples.air,
          gratingMaterial: l4MaterialSamples.chromiumLossy,
          backgroundMaterial: l4MaterialSamples.air,
          substrate: l4MaterialSamples.air,
          tolerance: 1e-5
        }
      }
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "target",
          label: "Target",
          latticeA1M: [1e-6, 0],
          latticeA2M: [0, 1e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "glass",
          layers: []
        }
      }),
      comparisonArtifacts: artifacts
    });

    expect(artifacts.every((artifact) => artifact.status === "pass")).toBe(true);
    expect(gate.comparisonArtifacts).toHaveLength(3);
    expect(gate.benchmarkPlan.find((item) => item.id === "flat-layer-vs-tmm")?.status).toBe("available");
    expect(gate.benchmarkPlan.find((item) => item.id === "lossless-energy")?.status).toBe("available");
    expect(gate.benchmarkPlan.find((item) => item.id === "lossy-energy")?.status).toBe("available");
    expect(gate.blockers.join(" ")).toContain("binary-grating-reference");
  });
});
