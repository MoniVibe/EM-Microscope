import { describe, expect, it } from "vitest";
import { cabs } from "../complex";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dLiModeBasis } from "./vectorRcwa2dLiModeBasis";

describe("2D vector RCWA Li modal basis diagnostic", () => {
  it("normalizes homogeneous Li electric eigenvectors and computes layer propagation factors", () => {
    const diagnostic = diagnoseVectorRcwa2dLiModeBasis({
      id: "vector-2d-li-mode-basis-homogeneous",
      label: "Vector 2D Li mode basis homogeneous",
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
      liOperatorTolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dLiModeBasisDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.assemblyKind).toBe("homogeneous");
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.modes).toHaveLength(18);
    expect(diagnostic.matrices.normalizedElectricEigenvectors).toHaveLength(18);
    expect(diagnostic.matrices.propagationDiagonal).toHaveLength(18);
    expect(diagnostic.residuals.maxModeEigenResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.gramIdentityResidual).toBeLessThan(1e-12);
    expect(diagnostic.residuals.maxExpectedEigenvalueResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxExpectedEigenvalueMatchingResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.liOperatorHomogeneousResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.liOperatorDirectResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxElectricModeConditionNumber).toBeLessThan(2);
    expect(diagnostic.residuals.illConditionedElectricModeCount).toBe(0);
    for (const mode of diagnostic.modes) {
      expect(mode.vectorL2Norm).toBeCloseTo(1, 12);
      expect(mode.propagationMagnitude).toBeLessThanOrEqual(1 + 1e-12);
      expect(cabs(diagnostic.matrices.propagationDiagonal[mode.modeIndex]![mode.modeIndex]!)).toBeCloseTo(mode.propagationMagnitude, 12);
    }
  });

  it("emits patterned Li modal-basis diagnostics with production blockers still active", () => {
    const diagnostic = diagnoseVectorRcwa2dLiModeBasis({
      id: "vector-2d-li-mode-basis-patterned",
      label: "Vector 2D Li mode basis patterned",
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
    });

    expect(diagnostic.status).toBe("warning");
    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated");
    expect(diagnostic.modes).toHaveLength(18);
    expect(Number.isFinite(diagnostic.residuals.maxModeEigenResidual)).toBe(true);
    expect(diagnostic.residuals.maxExpectedEigenvalueResidual).toBeNull();
    expect(diagnostic.residuals.maxExpectedEigenvalueMatchingResidual).toBeNull();
    expect(diagnostic.residuals.liOperatorHomogeneousResidual).toBeNull();
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(1);
    expect(diagnostic.residuals.maxElectricModeConditionNumber).toBeGreaterThan(0);
    expect(diagnostic.residuals.illConditionedElectricModeCount).toBeGreaterThanOrEqual(0);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-237-li-factorized-mode-tracking");
    expect(diagnostic.limitations.join(" ")).toContain("biorthogonal mode tracking");
  });

  it("rejects negative layer thickness", () => {
    expect(() => diagnoseVectorRcwa2dLiModeBasis({
      id: "vector-2d-li-mode-basis-negative",
      label: "Vector 2D Li mode basis negative",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0,
      phiRad: 0,
      harmonicCountX: 3,
      harmonicCountY: 3,
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.bk7,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 1,
      fillFactorY: 1,
      thicknessM: -1e-9
    })).toThrow("thicknessM");
  });
});
