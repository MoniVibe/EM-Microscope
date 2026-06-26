import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dLiBiorthogonalLayerSMatrix } from "./vectorRcwa2dLiBiorthogonalLayerSMatrix";

const homogeneousExterior = {
  id: "vector-2d-li-biorthogonal-layer-exterior",
  label: "Vector 2D Li biorthogonal layer exterior",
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
  liOperatorTolerance: 1e-10,
  admittanceTolerance: 1e-10
};

const homogeneousLayer = {
  ...homogeneousExterior,
  id: "vector-2d-li-biorthogonal-layer-core",
  label: "Vector 2D Li biorthogonal layer core",
  thicknessM: 120e-9
};

describe("2D vector RCWA Li biorthogonal layer S-matrix diagnostic", () => {
  it("matches homogeneous self-layer Li propagation", () => {
    const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalLayerSMatrix({
      id: "vector-2d-li-biorthogonal-layer-smatrix-homogeneous",
      label: "Vector 2D Li biorthogonal layer S-matrix homogeneous",
      leftExterior: homogeneousExterior,
      layer: homogeneousLayer,
      rightExterior: homogeneousExterior,
      liBiorthogonalLayerTolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dLiBiorthogonalLayerSMatrixDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.assemblyKind).toBe("homogeneous-self-layer");
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.residuals.leftProjectedInterfaceResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.rightProjectedInterfaceResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.leftInterfaceDirectAgreementResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.rightInterfaceDirectAgreementResidual).toBeLessThan(1e-10);
    expect(Number.isFinite(diagnostic.residuals.maxDirectReferenceInterfaceConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxProjectedInterfaceConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxRedhefferDenominatorConditionNumber)).toBe(true);
    expect(diagnostic.residuals.selfLayerReflectionResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfLayerTransmissionResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(0);
  });

  it("keeps patterned Li biorthogonal layer S-matrices diagnostic-only", () => {
    const exterior = {
      ...homogeneousExterior,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...homogeneousLayer,
      id: "vector-2d-li-biorthogonal-layer-patterned",
      label: "Vector 2D Li biorthogonal layer patterned",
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
    const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalLayerSMatrix({
      id: "vector-2d-li-biorthogonal-layer-smatrix-patterned",
      label: "Vector 2D Li biorthogonal layer S-matrix patterned",
      leftExterior: exterior,
      layer: patterned,
      rightExterior: exterior,
      liBiorthogonalLayerTolerance: 1e-6
    });

    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated-layer");
    expect(diagnostic.vectorBlockSize).toBe(2);
    expect(Number.isFinite(diagnostic.residuals.leftProjectedInterfaceResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.rightProjectedInterfaceResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.leftInterfaceDirectAgreementResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxDirectReferenceInterfaceConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxProjectedInterfaceConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxRedhefferDenominatorConditionNumber)).toBe(true);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(1);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-270-li-layer-smatrix");
    expect(diagnostic.limitations.join(" ")).toContain("Patterned Li finite-layer S-matrices remain diagnostic-only");
  });

  it("rejects incompatible modal sizes", () => {
    expect(() => diagnoseVectorRcwa2dLiBiorthogonalLayerSMatrix({
      id: "vector-2d-li-biorthogonal-layer-smatrix-mismatch",
      label: "Vector 2D Li biorthogonal layer S-matrix mismatch",
      leftExterior: homogeneousExterior,
      layer: {
        ...homogeneousLayer,
        id: "vector-2d-li-biorthogonal-layer-larger",
        harmonicCountX: 5
      },
      rightExterior: homogeneousExterior
    })).toThrow("matching modal sizes");
  });
});
