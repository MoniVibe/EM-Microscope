import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dAdmittanceBasis } from "./vectorRcwa2dAdmittanceBasis";

describe("2D vector RCWA admittance-basis diagnostic", () => {
  it("constructs homogeneous magnetic basis with P/Q algebraic residuals", () => {
    const diagnostic = diagnoseVectorRcwa2dAdmittanceBasis({
      id: "vector-2d-admittance-basis-homogeneous",
      label: "Vector 2D admittance basis homogeneous",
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
      tolerance: 1e-10,
      admittanceTolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dAdmittanceBasisDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.assemblyKind).toBe("homogeneous");
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.matrices.electricBoundaryBasis).toHaveLength(18);
    expect(diagnostic.matrices.inverseElectricBoundaryBasis).toHaveLength(18);
    expect(diagnostic.matrices.magneticBoundaryBasis).toHaveLength(18);
    expect(diagnostic.matrices.inverseMagneticBoundaryBasis).toHaveLength(18);
    expect(diagnostic.residuals.qElectricToMagneticResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.pMagneticToElectricResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.electricLeftInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.electricRightInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.magneticLeftInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.magneticRightInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.modalBasisExpectedEigenvalueResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.modalBasisExpectedEigenvalueMatchingResidual).toBeLessThan(1e-10);
    expect(Number.isFinite(diagnostic.residuals.maxElectricBasisConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxMagneticBasisConditionNumber)).toBe(true);
    expect(diagnostic.residuals.illConditionedElectricModeCount).toBe(0);
    expect(diagnostic.residuals.illConditionedMagneticModeCount).toBe(0);
    expect(diagnostic.residuals.nearZeroKzModeCount).toBe(0);
  });

  it("keeps patterned admittance diagnostics blocked before interface S-matrix use", () => {
    const diagnostic = diagnoseVectorRcwa2dAdmittanceBasis({
      id: "vector-2d-admittance-basis-patterned",
      label: "Vector 2D admittance basis patterned",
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
    });

    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated");
    expect(Number.isFinite(diagnostic.residuals.qElectricToMagneticResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.pMagneticToElectricResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.electricLeftInverseResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.magneticLeftInverseResidual)).toBe(true);
    expect(diagnostic.residuals.modalBasisExpectedEigenvalueResidual).toBeNull();
    expect(diagnostic.residuals.modalBasisExpectedEigenvalueMatchingResidual).toBeNull();
    expect(Number.isFinite(diagnostic.residuals.maxElectricBasisConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxMagneticBasisConditionNumber)).toBe(true);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-215-interface-boundary-matching");
    expect(diagnostic.limitations.join(" ")).toContain("not a complete 2D layer S-matrix");
  });
});
