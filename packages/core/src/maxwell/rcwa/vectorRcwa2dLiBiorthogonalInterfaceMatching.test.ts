import { describe, expect, it } from "vitest";
import { cabs } from "../complex";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dLiBiorthogonalInterfaceMatching } from "./vectorRcwa2dLiBiorthogonalInterfaceMatching";

const homogeneousSide = {
  id: "vector-2d-li-biorthogonal-interface-side",
  label: "Vector 2D Li biorthogonal interface side",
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

describe("2D vector RCWA Li biorthogonal interface matching diagnostic", () => {
  it("matches a direct transparent homogeneous self-interface solve", () => {
    const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalInterfaceMatching({
      id: "vector-2d-li-biorthogonal-interface-self",
      label: "Vector 2D Li biorthogonal self interface",
      left: homogeneousSide,
      right: homogeneousSide,
      biorthogonalInterfaceTolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dLiBiorthogonalInterfaceMatchingDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.assemblyKind).toBe("homogeneous-self-interface");
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.matrices.electricLeftToRightDualOverlap).toHaveLength(18);
    expect(diagnostic.residuals.directReferenceEquationResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.leftProjectedEquationResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.rightProjectedEquationResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.dualProjectionAgreementResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.referenceScatteringResidual).toBeLessThan(1e-10);
    expect(Number.isFinite(diagnostic.residuals.directReferenceSystemConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.leftProjectedSystemConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.rightProjectedSystemConditionNumber)).toBe(true);
    expect(diagnostic.residuals.selfInterfaceReflectionResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfInterfaceTransmissionResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(0);
    for (let index = 0; index < diagnostic.vectorBlockSize; index += 1) {
      expect(cabs(diagnostic.scattering.s11[index]![index]!)).toBeLessThan(1e-10);
      expect(cabs(diagnostic.scattering.s22[index]![index]!)).toBeLessThan(1e-10);
      expect(diagnostic.scattering.s12[index]![index]!.re).toBeCloseTo(1, 12);
      expect(diagnostic.scattering.s21[index]![index]!.re).toBeCloseTo(1, 12);
    }
  });

  it("keeps patterned Li biorthogonal interface matching diagnostic-only and fail-closed", () => {
    const patterned = {
      ...homogeneousSide,
      id: "vector-2d-li-biorthogonal-interface-patterned",
      label: "Vector 2D Li biorthogonal interface patterned",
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
    const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalInterfaceMatching({
      id: "vector-2d-li-biorthogonal-interface-patterned-diagnostic",
      label: "Vector 2D Li biorthogonal patterned interface diagnostic",
      left: patterned,
      right: patterned,
      biorthogonalInterfaceTolerance: 1e-6
    });

    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated-interface");
    expect(diagnostic.vectorBlockSize).toBe(2);
    expect(Number.isFinite(diagnostic.residuals.leftProjectedEquationResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.rightProjectedEquationResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.referenceScatteringResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.directReferenceSystemConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.leftProjectedSystemConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.rightProjectedSystemConditionNumber)).toBe(true);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(1);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-260-li-biorthogonal-interface-validation");
    expect(diagnostic.limitations.join(" ")).toContain("Patterned Li interface matching remains diagnostic-only");
  });

  it("rejects incompatible modal sizes", () => {
    expect(() => diagnoseVectorRcwa2dLiBiorthogonalInterfaceMatching({
      id: "vector-2d-li-biorthogonal-interface-mismatch",
      label: "Vector 2D Li biorthogonal interface mismatch",
      left: homogeneousSide,
      right: {
        ...homogeneousSide,
        id: "vector-2d-li-biorthogonal-interface-side-larger",
        harmonicCountX: 5
      }
    })).toThrow("matching modal sizes");
  });
});
