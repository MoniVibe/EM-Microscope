import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dLiAdmittanceBasis } from "./vectorRcwa2dLiAdmittanceBasis";

describe("2D vector RCWA Li admittance-basis diagnostic", () => {
  it("constructs homogeneous Li magnetic basis with P/Q algebraic residuals", () => {
    const diagnostic = diagnoseVectorRcwa2dLiAdmittanceBasis({
      id: "vector-2d-li-admittance-basis-homogeneous",
      label: "Vector 2D Li admittance basis homogeneous",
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
      liOperatorTolerance: 1e-10,
      admittanceTolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dLiAdmittanceBasisDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.assemblyKind).toBe("homogeneous");
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.matrices.electricBoundaryBasis).toHaveLength(18);
    expect(diagnostic.matrices.inverseElectricBoundaryBasis).toHaveLength(18);
    expect(diagnostic.matrices.magneticBoundaryBasis).toHaveLength(18);
    expect(diagnostic.matrices.inverseMagneticBoundaryBasis).toHaveLength(18);
    expect(diagnostic.residuals.liQElectricToMagneticResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.pMagneticToElectricResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.electricLeftInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.electricRightInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.magneticLeftInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.magneticRightInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.liModeBasisExpectedEigenvalueResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.liModeBasisExpectedEigenvalueMatchingResidual).toBeLessThan(1e-10);
    expect(Number.isFinite(diagnostic.residuals.maxElectricBasisConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxMagneticBasisConditionNumber)).toBe(true);
    expect(diagnostic.residuals.illConditionedElectricModeCount).toBe(0);
    expect(diagnostic.residuals.illConditionedMagneticModeCount).toBe(0);
    expect(diagnostic.residuals.nearZeroKzModeCount).toBe(0);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(0);
  });

  it("keeps patterned Li admittance diagnostics blocked before interface S-matrix use", () => {
    const diagnostic = diagnoseVectorRcwa2dLiAdmittanceBasis({
      id: "vector-2d-li-admittance-basis-patterned",
      label: "Vector 2D Li admittance basis patterned",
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
    });

    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated");
    expect(Number.isFinite(diagnostic.residuals.liQElectricToMagneticResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.pMagneticToElectricResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.electricLeftInverseResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.magneticLeftInverseResidual)).toBe(true);
    expect(diagnostic.residuals.liModeBasisExpectedEigenvalueResidual).toBeNull();
    expect(diagnostic.residuals.liModeBasisExpectedEigenvalueMatchingResidual).toBeNull();
    expect(Number.isFinite(diagnostic.residuals.maxElectricBasisConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxMagneticBasisConditionNumber)).toBe(true);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(1);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-260-li-biorthogonal-interface-validation");
    expect(diagnostic.limitations.join(" ")).toContain("Patterned Li admittance use remains diagnostic-only");
  });
});
