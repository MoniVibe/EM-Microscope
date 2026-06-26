import { describe, expect, it } from "vitest";
import { cabs } from "../complex";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dInterfaceMatching } from "./vectorRcwa2dInterfaceMatching";

const homogeneousSide = {
  id: "vector-2d-interface-side",
  label: "Vector 2D interface side",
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

describe("2D vector RCWA interface matching diagnostic", () => {
  it("reduces an identical homogeneous interface to transparent scattering", () => {
    const diagnostic = diagnoseVectorRcwa2dInterfaceMatching({
      id: "vector-2d-interface-self",
      label: "Vector 2D self interface",
      left: homogeneousSide,
      right: homogeneousSide,
      tolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dInterfaceMatchingDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.assemblyKind).toBe("homogeneous-self-interface");
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.residuals.interfaceEquationResidual).toBeLessThan(1e-10);
    expect(Number.isFinite(diagnostic.residuals.interfaceSystemConditionNumber)).toBe(true);
    expect(diagnostic.residuals.interfaceSystemConditionNumber).toBeGreaterThan(0);
    expect(diagnostic.residuals.selfInterfaceReflectionResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfInterfaceTransmissionResidual).toBeLessThan(1e-10);
    for (let index = 0; index < diagnostic.vectorBlockSize; index += 1) {
      expect(cabs(diagnostic.scattering.s11[index]![index]!)).toBeLessThan(1e-10);
      expect(cabs(diagnostic.scattering.s22[index]![index]!)).toBeLessThan(1e-10);
      expect(diagnostic.scattering.s12[index]![index]!.re).toBeCloseTo(1, 12);
      expect(diagnostic.scattering.s21[index]![index]!.re).toBeCloseTo(1, 12);
    }
  });

  it("keeps patterned interface matching diagnostic-only", () => {
    const patterned = {
      ...homogeneousSide,
      id: "vector-2d-interface-patterned",
      label: "Vector 2D interface patterned",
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
    const diagnostic = diagnoseVectorRcwa2dInterfaceMatching({
      id: "vector-2d-interface-patterned-diagnostic",
      label: "Vector 2D patterned interface diagnostic",
      left: patterned,
      right: patterned,
      tolerance: 1e-6
    });

    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated-interface");
    expect(diagnostic.scattering.s11).toHaveLength(2);
    expect(Number.isFinite(diagnostic.residuals.interfaceEquationResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.interfaceSystemConditionNumber)).toBe(true);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-220-2d-layer-smatrix");
    expect(diagnostic.limitations.join(" ")).toContain("not yet a production 2D layer S-matrix");
  });

  it("rejects incompatible modal sizes", () => {
    expect(() => diagnoseVectorRcwa2dInterfaceMatching({
      id: "vector-2d-interface-mismatch",
      label: "Vector 2D interface mismatch",
      left: homogeneousSide,
      right: {
        ...homogeneousSide,
        id: "vector-2d-interface-side-larger",
        harmonicCountX: 5
      }
    })).toThrow("matching modal sizes");
  });
});
