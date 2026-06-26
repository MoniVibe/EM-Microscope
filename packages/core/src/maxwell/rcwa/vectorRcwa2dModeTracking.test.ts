import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dModeTracking } from "./vectorRcwa2dModeTracking";

const homogeneousLayer = {
  id: "vector-2d-mode-tracking-homogeneous",
  label: "Vector 2D mode tracking homogeneous",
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
};

describe("2D vector RCWA mode tracking diagnostic", () => {
  it("tracks identical homogeneous bases as an identity permutation", () => {
    const diagnostic = diagnoseVectorRcwa2dModeTracking({
      id: "vector-2d-mode-tracking-self",
      label: "Vector 2D mode tracking self",
      reference: homogeneousLayer,
      candidate: homogeneousLayer,
      trackingTolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dModeTrackingDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.trackingKind).toBe("homogeneous-self-tracking");
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.trackedModePairs).toHaveLength(18);
    expect(diagnostic.candidatePermutationByReference).toEqual(Array.from({ length: 18 }, (_, index) => index));
    expect(diagnostic.residuals.permutationResidual).toBe(0);
    expect(diagnostic.residuals.selfIdentityPermutationResidual).toBe(0);
    expect(diagnostic.residuals.minOverlapMagnitude).toBeGreaterThan(1 - 1e-10);
    expect(diagnostic.residuals.maxOverlapDeficit).toBeLessThan(1e-10);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(0);
  });

  it("keeps patterned mode tracking diagnostic-only", () => {
    const patterned = {
      ...homogeneousLayer,
      id: "vector-2d-mode-tracking-patterned",
      label: "Vector 2D mode tracking patterned",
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
    const diagnostic = diagnoseVectorRcwa2dModeTracking({
      id: "vector-2d-mode-tracking-patterned-diagnostic",
      label: "Vector 2D mode tracking patterned diagnostic",
      reference: patterned,
      candidate: patterned,
      trackingTolerance: 1e-6
    });

    expect(diagnostic.trackingKind).toBe("patterned-or-truncated-tracking");
    expect(diagnostic.vectorBlockSize).toBe(2);
    expect(diagnostic.residuals.permutationResidual).toBe(0);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(1);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-237-li-factorized-mode-tracking");
    expect(diagnostic.limitations.join(" ")).toContain("Patterned mode tracking remains diagnostic-only");
  });
});
