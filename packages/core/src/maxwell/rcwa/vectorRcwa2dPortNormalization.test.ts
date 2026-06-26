import { describe, expect, it } from "vitest";
import { cabs, csub } from "../complex";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dLayerSMatrix } from "./vectorRcwa2dLayerSMatrix";
import { diagnoseVectorRcwa2dPortNormalization } from "./vectorRcwa2dPortNormalization";

const homogeneousExterior = {
  id: "vector-2d-port-exterior",
  label: "Vector 2D port exterior",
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
  id: "vector-2d-port-layer",
  label: "Vector 2D port layer",
  thicknessM: 120e-9
};

describe("2D vector RCWA port-normalization diagnostic", () => {
  it("preserves homogeneous self-layer scattering under modal port scaling", () => {
    const diagnostic = diagnoseVectorRcwa2dPortNormalization({
      id: "vector-2d-port-normalization-homogeneous",
      label: "Vector 2D port normalization homogeneous",
      leftExterior: homogeneousExterior,
      layer: homogeneousLayer,
      rightExterior: homogeneousExterior,
      tolerance: 1e-10
    });
    const layer = diagnoseVectorRcwa2dLayerSMatrix({
      id: "vector-2d-port-normalization-layer-reference",
      label: "Vector 2D port normalization layer reference",
      leftExterior: homogeneousExterior,
      layer: homogeneousLayer,
      rightExterior: homogeneousExterior,
      tolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dPortNormalizationDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.assemblyKind).toBe("homogeneous-self-layer");
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.residuals.minPortScale).toBeGreaterThan(0);
    expect(diagnostic.residuals.leftScaleInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.rightScaleInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfLayerNormalizedReflectionResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfLayerNormalizedTransmissionResidual).toBeLessThan(1e-10);
    for (let index = 0; index < diagnostic.vectorBlockSize; index += 1) {
      expect(cabs(csub(diagnostic.normalizedScattering.s12[index]![index]!, layer.scattering.s12[index]![index]!))).toBeLessThan(1e-10);
      expect(cabs(csub(diagnostic.normalizedScattering.s21[index]![index]!, layer.scattering.s21[index]![index]!))).toBeLessThan(1e-10);
    }
  });

  it("keeps patterned port normalization diagnostic-only", () => {
    const patterned = {
      ...homogeneousLayer,
      id: "vector-2d-port-patterned",
      label: "Vector 2D port patterned",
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
    const diagnostic = diagnoseVectorRcwa2dPortNormalization({
      id: "vector-2d-port-normalization-patterned",
      label: "Vector 2D port normalization patterned",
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
    expect(diagnostic.portScales.left).toHaveLength(2);
    expect(diagnostic.portScales.right).toHaveLength(2);
    expect(Number.isFinite(diagnostic.residuals.maxPortScale)).toBe(true);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-225-power-port-normalization");
    expect(diagnostic.limitations.join(" ")).toContain("not final physical power normalization");
  });
});
