import { describe, expect, it } from "vitest";
import { cabs, csub } from "../complex";
import { l4MaterialSamples, relativePermittivityFromIndex } from "../materials";
import { assembleVectorRcwa2dOperator } from "./vectorRcwa2dOperator";

describe("2D vector RCWA operator assembly", () => {
  it("assembles P/Q vector operator matrices while preserving eigensolver blockers", () => {
    const assembly = assembleVectorRcwa2dOperator({
      id: "vector-2d-operator-patterned",
      label: "Vector 2D operator patterned",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0.1,
      phiRad: 0.25,
      harmonicCountX: 3,
      harmonicCountY: 3,
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6
    });

    expect(assembly.schema).toBe("emmicro.maxwell.rcwa.vector2dOperatorAssembly.v1");
    expect(assembly.status).toBe("operator-assembled");
    expect(assembly.scalarMatrixSize).toBe(9);
    expect(assembly.vectorBlockSize).toBe(18);
    expect(assembly.matrices.p).toHaveLength(18);
    expect(assembly.matrices.q).toHaveLength(18);
    expect(assembly.matrices.negativePqEigenOperator).toHaveLength(18);
    expect(assembly.homogeneousLimit.kind).toBe("patterned-or-truncated");
    expect(assembly.residuals.homogeneousEigenvalueResidual).toBeNull();
    expect(assembly.blockedUntil).toContain("RCWA-200-vector-eigensystem");
    expect(assembly.limitations.join(" ")).toContain("does not yet diagonalize patterned 2D layers");
  });

  it("reduces to the expected per-order kz squared operator in the homogeneous full-cell limit", () => {
    const assembly = assembleVectorRcwa2dOperator({
      id: "vector-2d-operator-homogeneous",
      label: "Vector 2D operator homogeneous",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0.13,
      phiRad: 0.4,
      harmonicCountX: 3,
      harmonicCountY: 3,
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.bk7,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 1,
      fillFactorY: 1,
      tolerance: 1e-10
    });
    const epsilon = relativePermittivityFromIndex(l4MaterialSamples.bk7.refractiveIndex);

    expect(assembly.homogeneousLimit.kind).toBe("homogeneous");
    expect(assembly.homogeneousLimit.maxEigenvalueResidual).toBeLessThan(1e-10);
    expect(assembly.residuals.pqQpCommutatorResidual).toBeLessThan(1e-10);
    expect(assembly.homogeneousLimit.expectedEigenvalues).toHaveLength(assembly.scalarMatrixSize);
    expect(assembly.homogeneousLimit.expectedEigenvalues[4]?.re).toBeCloseTo(epsilon.re - Math.sin(0.13) ** 2, 12);
    expect(assembly.homogeneousLimit.expectedEigenvalues[4]?.im).toBeCloseTo(epsilon.im, 12);
    for (let index = 0; index < assembly.scalarMatrixSize; index += 1) {
      const expected = assembly.homogeneousLimit.expectedEigenvalues[index]!;
      expect(cabs(csub(assembly.matrices.negativePqEigenOperator[index]![index]!, expected))).toBeLessThan(1e-10);
      expect(cabs(csub(assembly.matrices.negativePqEigenOperator[index + assembly.scalarMatrixSize]![index + assembly.scalarMatrixSize]!, expected))).toBeLessThan(1e-10);
    }
    expect(assembly.warnings).toEqual([]);
  });

  it("treats zero-area inclusions as the all-background homogeneous limit", () => {
    const assembly = assembleVectorRcwa2dOperator({
      id: "vector-2d-operator-empty",
      label: "Vector 2D operator empty",
      wavelengthM: 550e-9,
      periodXM: 1.1e-6,
      periodYM: 900e-9,
      thetaRad: 0,
      phiRad: 0,
      harmonicCountX: 3,
      harmonicCountY: 3,
      superstrate: l4MaterialSamples.air,
      inclusionMaterial: l4MaterialSamples.bk7,
      backgroundMaterial: l4MaterialSamples.sio2,
      fillFactorX: 0,
      fillFactorY: 0.6,
      tolerance: 1e-10
    });

    expect(assembly.homogeneousLimit.kind).toBe("homogeneous");
    expect(assembly.homogeneousLimit.materialId).toBe(l4MaterialSamples.sio2.id);
    expect(assembly.homogeneousLimit.maxEigenvalueResidual).toBeLessThan(1e-10);
    expect(assembly.residuals.normalVectorClosedBoundaryResidual).toBe(0);
  });
});
