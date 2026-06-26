import { describe, expect, it } from "vitest";
import { cabs, csub } from "../complex";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dModeBasis } from "./vectorRcwa2dModeBasis";
import { diagnoseVectorRcwa2dStackSMatrix } from "./vectorRcwa2dStackSMatrix";
import { multiplyComplexMatrices } from "./scatteringMatrix";

const homogeneousExterior = {
  id: "vector-2d-stack-exterior",
  label: "Vector 2D stack exterior",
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

const firstLayer = {
  ...homogeneousExterior,
  id: "vector-2d-stack-layer-a",
  label: "Vector 2D stack layer A",
  thicknessM: 80e-9
};

const secondLayer = {
  ...homogeneousExterior,
  id: "vector-2d-stack-layer-b",
  label: "Vector 2D stack layer B",
  thicknessM: 40e-9
};

describe("2D vector RCWA stack S-matrix diagnostic", () => {
  it("cascades a homogeneous self-stack as propagation-only scattering", () => {
    const diagnostic = diagnoseVectorRcwa2dStackSMatrix({
      id: "vector-2d-stack-smatrix-homogeneous",
      label: "Vector 2D stack S-matrix homogeneous",
      leftExterior: homogeneousExterior,
      layers: [firstLayer, secondLayer],
      rightExterior: homogeneousExterior,
      tolerance: 1e-10
    });
    const first = diagnoseVectorRcwa2dModeBasis(firstLayer);
    const second = diagnoseVectorRcwa2dModeBasis(secondLayer);
    const expectedTransmission = multiplyComplexMatrices(first.matrices.propagationDiagonal, second.matrices.propagationDiagonal);

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dStackSMatrixDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.stackKind).toBe("homogeneous-self-stack");
    expect(diagnostic.layerCount).toBe(2);
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.modeSortingHashes).toHaveLength(4);
    expect(diagnostic.residuals.maxInterfaceResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxModeSortingPermutationResidual).toBe(0);
    expect(diagnostic.residuals.maxModeSortingEigenResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxModeSortingHomogeneousTwoModesResidual).toBe(0);
    expect(diagnostic.residuals.maxModeSortingHomogeneousSpectrumMatchingResidual).toBeLessThan(1e-10);
    expect(Number.isFinite(diagnostic.residuals.maxInterfaceSystemConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxRedhefferDenominatorConditionNumber)).toBe(true);
    expect(diagnostic.residuals.cascadeAssociativityResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfStackReflectionResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfStackTransmissionResidual).toBeLessThan(1e-10);
    for (let index = 0; index < diagnostic.vectorBlockSize; index += 1) {
      expect(cabs(diagnostic.scattering.s11[index]![index]!)).toBeLessThan(1e-10);
      expect(cabs(diagnostic.scattering.s22[index]![index]!)).toBeLessThan(1e-10);
      expect(cabs(csub(diagnostic.scattering.s12[index]![index]!, expectedTransmission[index]![index]!))).toBeLessThan(1e-10);
      expect(cabs(csub(diagnostic.scattering.s21[index]![index]!, expectedTransmission[index]![index]!))).toBeLessThan(1e-10);
    }
  });

  it("keeps patterned stack S-matrices diagnostic-only", () => {
    const exterior = {
      ...homogeneousExterior,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...firstLayer,
      id: "vector-2d-stack-patterned",
      label: "Vector 2D stack patterned",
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
    const diagnostic = diagnoseVectorRcwa2dStackSMatrix({
      id: "vector-2d-stack-smatrix-patterned",
      label: "Vector 2D stack S-matrix patterned",
      leftExterior: exterior,
      layers: [patterned],
      rightExterior: exterior,
      tolerance: 1e-6
    });

    expect(diagnostic.stackKind).toBe("patterned-or-truncated-stack");
    expect(diagnostic.scattering.s11).toHaveLength(2);
    expect(diagnostic.modeSortingHashes).toHaveLength(3);
    expect(diagnostic.residuals.maxModeSortingPermutationResidual).toBe(0);
    expect(Number.isFinite(diagnostic.residuals.maxModeSortingEigenResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxInterfaceResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxInterfaceSystemConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxRedhefferDenominatorConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.cascadeAssociativityResidual)).toBe(true);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-240-patterned-order-fields");
    expect(diagnostic.limitations.join(" ")).toContain("Patterned stacks consume deterministic mode-sorting diagnostics");
  });

  it("rejects empty stacks", () => {
    expect(() => diagnoseVectorRcwa2dStackSMatrix({
      id: "vector-2d-stack-smatrix-empty",
      label: "Vector 2D stack S-matrix empty",
      leftExterior: homogeneousExterior,
      layers: [],
      rightExterior: homogeneousExterior
    })).toThrow("at least one layer");
  });
});
