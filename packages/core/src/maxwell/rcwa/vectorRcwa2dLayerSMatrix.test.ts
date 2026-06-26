import { describe, expect, it } from "vitest";
import { cabs, csub } from "../complex";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dModeBasis } from "./vectorRcwa2dModeBasis";
import { diagnoseVectorRcwa2dLayerSMatrix } from "./vectorRcwa2dLayerSMatrix";

const homogeneousExterior = {
  id: "vector-2d-layer-exterior",
  label: "Vector 2D layer exterior",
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

const homogeneousLayer = {
  ...homogeneousExterior,
  id: "vector-2d-layer-core",
  label: "Vector 2D layer core",
  thicknessM: 120e-9
};

describe("2D vector RCWA layer S-matrix diagnostic", () => {
  it("reduces a homogeneous self-layer to propagation-only scattering", () => {
    const diagnostic = diagnoseVectorRcwa2dLayerSMatrix({
      id: "vector-2d-layer-smatrix-homogeneous",
      label: "Vector 2D layer S-matrix homogeneous",
      leftExterior: homogeneousExterior,
      layer: homogeneousLayer,
      rightExterior: homogeneousExterior,
      tolerance: 1e-10
    });
    const layerModeBasis = diagnoseVectorRcwa2dModeBasis(homogeneousLayer);

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dLayerSMatrixDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.assemblyKind).toBe("homogeneous-self-layer");
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.residuals.leftInterfaceResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.rightInterfaceResidual).toBeLessThan(1e-10);
    expect(Number.isFinite(diagnostic.residuals.maxInterfaceSystemConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxRedhefferDenominatorConditionNumber)).toBe(true);
    expect(diagnostic.modeSortingHashes).toHaveLength(3);
    expect(diagnostic.residuals.maxModeSortingPermutationResidual).toBe(0);
    expect(diagnostic.residuals.maxModeSortingEigenResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxModeSortingHomogeneousTwoModesResidual).toBe(0);
    expect(diagnostic.residuals.maxModeSortingHomogeneousSpectrumMatchingResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfLayerReflectionResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfLayerTransmissionResidual).toBeLessThan(1e-10);
    for (let index = 0; index < diagnostic.vectorBlockSize; index += 1) {
      expect(cabs(diagnostic.scattering.s11[index]![index]!)).toBeLessThan(1e-10);
      expect(cabs(diagnostic.scattering.s22[index]![index]!)).toBeLessThan(1e-10);
      expect(cabs(csub(diagnostic.scattering.s12[index]![index]!, layerModeBasis.matrices.propagationDiagonal[index]![index]!))).toBeLessThan(1e-10);
      expect(cabs(csub(diagnostic.scattering.s21[index]![index]!, layerModeBasis.matrices.propagationDiagonal[index]![index]!))).toBeLessThan(1e-10);
    }
  });

  it("keeps patterned finite-layer S-matrices diagnostic-only", () => {
    const patterned = {
      ...homogeneousLayer,
      id: "vector-2d-layer-patterned",
      label: "Vector 2D layer patterned",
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
    const diagnostic = diagnoseVectorRcwa2dLayerSMatrix({
      id: "vector-2d-layer-smatrix-patterned",
      label: "Vector 2D layer S-matrix patterned",
      leftExterior: {
        ...homogeneousExterior,
        harmonicCountX: 1,
        harmonicCountY: 1
      },
      layer: patterned,
      rightExterior: {
        ...homogeneousExterior,
        harmonicCountX: 1,
        harmonicCountY: 1
      },
      tolerance: 1e-6
    });

    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated-layer");
    expect(diagnostic.scattering.s11).toHaveLength(2);
    expect(Number.isFinite(diagnostic.residuals.leftInterfaceResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.rightInterfaceResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxInterfaceSystemConditionNumber)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.maxRedhefferDenominatorConditionNumber)).toBe(true);
    expect(diagnostic.modeSortingHashes).toHaveLength(3);
    expect(diagnostic.residuals.maxModeSortingPermutationResidual).toBe(0);
    expect(Number.isFinite(diagnostic.residuals.maxModeSortingEigenResidual)).toBe(true);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-240-patterned-order-fields");
    expect(diagnostic.limitations.join(" ")).toContain("consume deterministic mode-sorting diagnostics");
  });

  it("rejects incompatible modal sizes", () => {
    expect(() => diagnoseVectorRcwa2dLayerSMatrix({
      id: "vector-2d-layer-smatrix-mismatch",
      label: "Vector 2D layer S-matrix mismatch",
      leftExterior: homogeneousExterior,
      layer: {
        ...homogeneousLayer,
        id: "vector-2d-layer-core-larger",
        harmonicCountX: 5
      },
      rightExterior: homogeneousExterior
    })).toThrow("matching modal sizes");
  });
});
