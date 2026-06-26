import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dLiBiorthogonalEigenbasis } from "./vectorRcwa2dLiBiorthogonalEigenbasis";

const homogeneousLayer = {
  id: "vector-2d-li-biorthogonal-eigenbasis-homogeneous",
  label: "Vector 2D Li biorthogonal eigenbasis homogeneous",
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
  eigensolverTolerance: 1e-10,
  liOperatorTolerance: 1e-10,
  biorthogonalTolerance: 1e-10
};

describe("2D vector RCWA Li biorthogonal eigenbasis diagnostic", () => {
  it("validates a homogeneous Li left/right eigenbasis and diagonalized operator", () => {
    const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalEigenbasis(homogeneousLayer);

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dLiBiorthogonalEigenbasisDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.assemblyKind).toBe("homogeneous");
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.residuals.leftInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.rightInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.diagonalizationResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.offDiagonalDiagonalizationResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.leftEigenResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.rightEigenResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxModalConditionNumber).toBeGreaterThanOrEqual(1);
    expect(diagnostic.residuals.maxModalConditionNumber).toBeLessThan(2);
    expect(diagnostic.residuals.illConditionedModeCount).toBe(0);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(0);
  });

  it("keeps patterned Li biorthogonal eigenbasis diagnostic-only", () => {
    const patterned = {
      ...homogeneousLayer,
      id: "vector-2d-li-biorthogonal-eigenbasis-patterned",
      label: "Vector 2D Li biorthogonal eigenbasis patterned",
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
      biorthogonalTolerance: 1e-6,
      maxIterations: 1000
    };
    const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalEigenbasis(patterned);

    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated");
    expect(diagnostic.vectorBlockSize).toBe(2);
    expect(diagnostic.residuals.leftInverseResidual).toBeLessThan(1e-6);
    expect(diagnostic.residuals.rightInverseResidual).toBeLessThan(1e-6);
    expect(Number.isFinite(diagnostic.residuals.maxModalConditionNumber)).toBe(true);
    expect(diagnostic.residuals.illConditionedModeCount).toBe(0);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(1);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-237-li-factorized-mode-tracking");
    expect(diagnostic.limitations.join(" ")).toContain("Patterned Li biorthogonal use remains diagnostic-only");
  });
});
