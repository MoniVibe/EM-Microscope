import { describe, expect, it } from "vitest";
import { cabs } from "../complex";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dBoundaryBasis } from "./vectorRcwa2dBoundaryBasis";

describe("2D vector RCWA boundary-basis diagnostic", () => {
  it("computes homogeneous modal-basis inverse and propagation similarity residuals", () => {
    const diagnostic = diagnoseVectorRcwa2dBoundaryBasis({
      id: "vector-2d-boundary-basis-homogeneous",
      label: "Vector 2D boundary basis homogeneous",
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
      inverseTolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dBoundaryBasisDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.assemblyKind).toBe("homogeneous");
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.matrices.electricBoundaryBasis).toHaveLength(18);
    expect(diagnostic.matrices.inverseElectricBoundaryBasis).toHaveLength(18);
    expect(diagnostic.matrices.electricFieldPropagationOperator).toHaveLength(18);
    expect(diagnostic.residuals.leftInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.rightInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.modalPropagationSimilarityResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.modalBasisExpectedEigenvalueResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.modalBasisExpectedEigenvalueMatchingResidual).toBeLessThan(1e-10);
    expect(Number.isFinite(diagnostic.residuals.maxElectricBasisConditionNumber)).toBe(true);
    expect(diagnostic.residuals.illConditionedElectricModeCount).toBe(0);
    for (let index = 0; index < diagnostic.vectorBlockSize; index += 1) {
      expect(cabs(diagnostic.matrices.electricFieldPropagationOperator[index]![index]!)).toBeLessThanOrEqual(1 + 1e-12);
    }
  });

  it("keeps patterned boundary basis diagnostics blocked before interface S-matrix use", () => {
    const diagnostic = diagnoseVectorRcwa2dBoundaryBasis({
      id: "vector-2d-boundary-basis-patterned",
      label: "Vector 2D boundary basis patterned",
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
    });

    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated");
    expect(diagnostic.matrices.electricBoundaryBasis).toHaveLength(18);
    expect(diagnostic.matrices.inverseElectricBoundaryBasis).toHaveLength(18);
    expect(Number.isFinite(diagnostic.residuals.leftInverseResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.rightInverseResidual)).toBe(true);
    expect(diagnostic.residuals.modalBasisExpectedEigenvalueResidual).toBeNull();
    expect(diagnostic.residuals.modalBasisExpectedEigenvalueMatchingResidual).toBeNull();
    expect(Number.isFinite(diagnostic.residuals.maxElectricBasisConditionNumber)).toBe(true);
    expect(diagnostic.residuals.illConditionedElectricModeCount).toBeGreaterThanOrEqual(0);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-215-interface-boundary-matching");
    expect(diagnostic.limitations.join(" ")).toContain("not a complete 2D layer S-matrix");
  });
});
