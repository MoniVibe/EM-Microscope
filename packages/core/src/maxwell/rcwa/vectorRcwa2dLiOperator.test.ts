import { describe, expect, it } from "vitest";
import { cabs, csub } from "../complex";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dLiOperator } from "./vectorRcwa2dLiOperator";

const baseSpec = {
  id: "vector-2d-li-operator-base",
  label: "Vector 2D Li operator base",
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
  liOperatorTolerance: 1e-10
};

describe("2D vector RCWA Li-factorized P/Q operator diagnostic", () => {
  it("matches the direct operator and kz squared spectrum in the homogeneous limit", () => {
    const diagnostic = diagnoseVectorRcwa2dLiOperator({
      ...baseSpec,
      id: "vector-2d-li-operator-homogeneous",
      label: "Vector 2D Li operator homogeneous"
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dLiOperatorDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.assemblyKind).toBe("homogeneous");
    expect(diagnostic.scalarMatrixSize).toBe(9);
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.matrices.p).toHaveLength(18);
    expect(diagnostic.matrices.q).toHaveLength(18);
    expect(diagnostic.homogeneousLimit.kind).toBe("homogeneous");
    expect(diagnostic.residuals.liQDirectResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.liEigenOperatorDirectResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.homogeneousEigenvalueResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.pqQpCommutatorResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(0);
    if (diagnostic.homogeneousLimit.kind === "homogeneous") {
      for (let index = 0; index < diagnostic.scalarMatrixSize; index += 1) {
        const expected = diagnostic.homogeneousLimit.expectedEigenvalues[index]!;
        expect(cabs(csub(diagnostic.matrices.negativePqEigenOperator[index]![index]!, expected))).toBeLessThan(1e-10);
        expect(cabs(csub(diagnostic.matrices.negativePqEigenOperator[index + diagnostic.scalarMatrixSize]![index + diagnostic.scalarMatrixSize]!, expected))).toBeLessThan(1e-10);
      }
    }
  });

  it("assembles patterned Li P/Q matrices but keeps them diagnostic-only", () => {
    const diagnostic = diagnoseVectorRcwa2dLiOperator({
      ...baseSpec,
      id: "vector-2d-li-operator-patterned",
      label: "Vector 2D Li operator patterned",
      inclusionMaterial: l4MaterialSamples.sio2,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 5,
      harmonicCountY: 5,
      liOperatorTolerance: 1e-6
    });

    expect(diagnostic.status).toBe("warning");
    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated");
    expect(diagnostic.scalarMatrixSize).toBe(25);
    expect(diagnostic.vectorBlockSize).toBe(50);
    expect(diagnostic.matrices.negativePqEigenOperator).toHaveLength(50);
    expect(diagnostic.homogeneousLimit.kind).toBe("patterned-or-truncated");
    expect(diagnostic.residuals.liQDirectResidual).toBeGreaterThan(1e-6);
    expect(diagnostic.residuals.liEigenOperatorDirectResidual).toBeGreaterThan(1e-6);
    expect(diagnostic.residuals.inheritedLiDirectDifferenceResidual).toBeGreaterThan(1e-6);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(1);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic candidate");
    expect(diagnostic.blockedUntil).toContain("RCWA-211-li-factorized-eigensystem");
    expect(diagnostic.limitations.join(" ")).toContain("Patterned Li-operator use remains diagnostic-only");
  });

  it("preserves deterministic hashing for identical inputs", () => {
    const input = {
      ...baseSpec,
      id: "vector-2d-li-operator-hash",
      label: "Vector 2D Li operator hash",
      fillFactorX: 0.5,
      fillFactorY: 0.5
    };

    expect(diagnoseVectorRcwa2dLiOperator(input).resultHash).toBe(diagnoseVectorRcwa2dLiOperator(input).resultHash);
  });
});
