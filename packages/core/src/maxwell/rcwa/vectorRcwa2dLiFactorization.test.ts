import { describe, expect, it } from "vitest";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dLiFactorization } from "./vectorRcwa2dLiFactorization";

const baseSpec = {
  id: "vector-2d-li-factorization-base",
  label: "Vector 2D Li factorization base",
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
  fillFactorY: 1,
  liFactorizationTolerance: 1e-12
};

describe("2D vector RCWA normal-vector Li factorization diagnostic", () => {
  it("reduces to the direct vector permittivity product in the homogeneous limit", () => {
    const diagnostic = diagnoseVectorRcwa2dLiFactorization({
      ...baseSpec,
      id: "vector-2d-li-factorization-homogeneous",
      label: "Vector 2D Li factorization homogeneous"
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dLiFactorizationDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.assemblyKind).toBe("homogeneous");
    expect(diagnostic.scalarMatrixSize).toBe(9);
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.normalVectorEdgeCount).toBe(0);
    expect(diagnostic.matrices.liFactorizedVectorPermittivity).toHaveLength(18);
    expect(diagnostic.residuals.directInverseRuleResidual).toBeLessThan(1e-12);
    expect(diagnostic.residuals.liHomogeneousDirectResidual).toBeLessThan(1e-12);
    expect(diagnostic.residuals.liDirectDifferenceResidual).toBeLessThan(1e-12);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(0);
  });

  it("assembles patterned normal-vector Li blocks but keeps them production-blocked", () => {
    const diagnostic = diagnoseVectorRcwa2dLiFactorization({
      ...baseSpec,
      id: "vector-2d-li-factorization-patterned",
      label: "Vector 2D Li factorization patterned",
      harmonicCountX: 5,
      harmonicCountY: 5,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      liFactorizationTolerance: 1e-12
    });

    expect(diagnostic.status).toBe("warning");
    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated");
    expect(diagnostic.scalarMatrixSize).toBe(25);
    expect(diagnostic.vectorBlockSize).toBe(50);
    expect(diagnostic.normalVectorEdgeCount).toBe(4);
    expect(diagnostic.residuals.directInverseRuleResidual).toBeGreaterThan(1e-6);
    expect(diagnostic.residuals.liDirectDifferenceResidual).toBeGreaterThan(1e-6);
    expect(diagnostic.residuals.normalUnitMagnitudeResidual).not.toBeNull();
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(1);
    expect(diagnostic.warnings.join(" ")).toContain("candidate only");
    expect(diagnostic.blockedUntil).toContain("RCWA-237-li-factorized-mode-tracking");
    expect(diagnostic.limitations.join(" ")).toContain("Patterned Li-factorized operator use remains blocked");
  });

  it("preserves deterministic hashing for identical candidate inputs", () => {
    const input = {
      ...baseSpec,
      id: "vector-2d-li-factorization-hash",
      label: "Vector 2D Li factorization hash",
      fillFactorX: 0.5,
      fillFactorY: 0.5
    };

    expect(diagnoseVectorRcwa2dLiFactorization(input).resultHash).toBe(diagnoseVectorRcwa2dLiFactorization(input).resultHash);
  });
});
