import { describe, expect, it } from "vitest";
import { cabs, csub } from "../complex";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dAdmittanceBasis } from "./vectorRcwa2dAdmittanceBasis";
import { diagnoseVectorRcwa2dLayerSMatrix } from "./vectorRcwa2dLayerSMatrix";
import {
  diagnoseVectorRcwa2dLiPowerPortStackNormalization,
  diagnoseVectorRcwa2dPowerPortNormalization,
  diagnoseVectorRcwa2dPowerPortStackNormalization,
  diagnoseVectorRcwa2dPowerPortStackNormalizationFromDiagnostics
} from "./vectorRcwa2dPowerPortNormalization";
import { diagnoseVectorRcwa2dLiBiorthogonalStackSMatrix } from "./vectorRcwa2dLiBiorthogonalStackSMatrix";
import { diagnoseVectorRcwa2dStackSMatrix } from "./vectorRcwa2dStackSMatrix";

const homogeneousExterior = {
  id: "vector-2d-power-port-exterior",
  label: "Vector 2D power port exterior",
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
  id: "vector-2d-power-port-layer",
  label: "Vector 2D power port layer",
  thicknessM: 120e-9
};

const secondHomogeneousLayer = {
  ...homogeneousExterior,
  id: "vector-2d-power-port-layer-b",
  label: "Vector 2D power port layer B",
  thicknessM: 60e-9
};

describe("2D vector RCWA power-port normalization diagnostic", () => {
  it("scales homogeneous propagating modal columns to unit Poynting flux", () => {
    const diagnostic = diagnoseVectorRcwa2dPowerPortNormalization({
      id: "vector-2d-power-port-normalization-homogeneous",
      label: "Vector 2D power port normalization homogeneous",
      leftExterior: homogeneousExterior,
      layer: homogeneousLayer,
      rightExterior: homogeneousExterior,
      tolerance: 1e-10
    });
    const layer = diagnoseVectorRcwa2dLayerSMatrix({
      id: "vector-2d-power-port-normalization-layer-reference",
      label: "Vector 2D power port normalization layer reference",
      leftExterior: homogeneousExterior,
      layer: homogeneousLayer,
      rightExterior: homogeneousExterior,
      tolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dPowerPortNormalizationDiagnostic.v1");
    expect(diagnostic.assemblyKind).toBe("homogeneous-self-layer");
    expect(diagnostic.vectorBlockSize).toBe(18);
    expect(diagnostic.left.propagatingPowerModeCount).toBeGreaterThan(0);
    expect(diagnostic.left.propagatingUnitPowerResidual).toBeLessThan(1e-10);
    expect(diagnostic.right.propagatingUnitPowerResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.leftTransformInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.rightTransformInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfLayerPowerReflectionResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfLayerPowerTransmissionResidual).toBeLessThan(1e-10);
    for (let index = 0; index < diagnostic.vectorBlockSize; index += 1) {
      expect(cabs(csub(diagnostic.powerNormalizedScattering.s12[index]![index]!, layer.scattering.s12[index]![index]!))).toBeLessThan(1e-10);
      expect(cabs(csub(diagnostic.powerNormalizedScattering.s21[index]![index]!, layer.scattering.s21[index]![index]!))).toBeLessThan(1e-10);
    }
  });

  it("power-normalizes homogeneous stack exterior ports without changing propagation-only transmission", () => {
    const diagnostic = diagnoseVectorRcwa2dPowerPortStackNormalization({
      id: "vector-2d-power-port-stack-normalization-homogeneous",
      label: "Vector 2D power port stack normalization homogeneous",
      leftExterior: homogeneousExterior,
      layers: [homogeneousLayer, secondHomogeneousLayer],
      rightExterior: homogeneousExterior,
      tolerance: 1e-10
    });
    const stack = diagnoseVectorRcwa2dStackSMatrix({
      id: "vector-2d-power-port-stack-normalization-stack-reference",
      label: "Vector 2D power port stack normalization stack reference",
      leftExterior: homogeneousExterior,
      layers: [homogeneousLayer, secondHomogeneousLayer],
      rightExterior: homogeneousExterior,
      tolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dPowerPortStackNormalizationDiagnostic.v1");
    expect(diagnostic.stackKind).toBe("homogeneous-self-stack");
    expect(diagnostic.layerCount).toBe(2);
    expect(diagnostic.left.propagatingPowerModeCount).toBeGreaterThan(0);
    expect(diagnostic.residuals.leftPropagatingUnitPowerResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.rightPropagatingUnitPowerResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.leftTransformInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.rightTransformInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfStackPowerReflectionResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfStackPowerTransmissionResidual).toBeLessThan(1e-10);
    for (let index = 0; index < diagnostic.vectorBlockSize; index += 1) {
      expect(cabs(csub(diagnostic.powerNormalizedScattering.s12[index]![index]!, stack.scattering.s12[index]![index]!))).toBeLessThan(1e-10);
      expect(cabs(csub(diagnostic.powerNormalizedScattering.s21[index]![index]!, stack.scattering.s21[index]![index]!))).toBeLessThan(1e-10);
    }
  });

  it("reuses precomputed stack and admittance diagnostics for stack power-port normalization", () => {
    const spec = {
      id: "vector-2d-power-port-stack-normalization-reused",
      label: "Vector 2D power port stack normalization reused",
      leftExterior: homogeneousExterior,
      layers: [homogeneousLayer, secondHomogeneousLayer],
      rightExterior: homogeneousExterior,
      tolerance: 1e-10
    };
    const direct = diagnoseVectorRcwa2dPowerPortStackNormalization(spec);
    const stack = diagnoseVectorRcwa2dStackSMatrix({ ...spec, includeModeSortingEvidence: false });
    const reused = diagnoseVectorRcwa2dPowerPortStackNormalizationFromDiagnostics({
      id: spec.id,
      label: spec.label,
      stack,
      leftBasis: diagnoseVectorRcwa2dAdmittanceBasis(spec.leftExterior),
      rightBasis: diagnoseVectorRcwa2dAdmittanceBasis(spec.rightExterior),
      powerTolerance: spec.tolerance
    });

    expect(reused.resultHash).toBe(direct.resultHash);
    expect(reused.residuals.leftTransformInverseResidual).toBeLessThan(1e-10);
    expect(reused.residuals.rightTransformInverseResidual).toBeLessThan(1e-10);
  });

  it("power-normalizes homogeneous Li stack exterior ports without changing propagation-only transmission", () => {
    const diagnostic = diagnoseVectorRcwa2dLiPowerPortStackNormalization({
      id: "vector-2d-li-power-port-stack-normalization-homogeneous",
      label: "Vector 2D Li power port stack normalization homogeneous",
      leftExterior: homogeneousExterior,
      layers: [homogeneousLayer, secondHomogeneousLayer],
      rightExterior: homogeneousExterior,
      liBiorthogonalStackTolerance: 1e-10,
      powerTolerance: 1e-10
    });
    const stack = diagnoseVectorRcwa2dLiBiorthogonalStackSMatrix({
      id: "vector-2d-li-power-port-stack-normalization-stack-reference",
      label: "Vector 2D Li power port stack normalization stack reference",
      leftExterior: homogeneousExterior,
      layers: [homogeneousLayer, secondHomogeneousLayer],
      rightExterior: homogeneousExterior,
      liBiorthogonalStackTolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dLiPowerPortStackNormalizationDiagnostic.v1");
    expect(diagnostic.stackKind).toBe("homogeneous-self-stack");
    expect(diagnostic.layerCount).toBe(2);
    expect(diagnostic.left.propagatingPowerModeCount).toBeGreaterThan(0);
    expect(diagnostic.residuals.leftPropagatingUnitPowerResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.rightPropagatingUnitPowerResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.leftTransformInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.rightTransformInverseResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfStackPowerReflectionResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfStackPowerTransmissionResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(0);
    for (let index = 0; index < diagnostic.vectorBlockSize; index += 1) {
      expect(cabs(csub(diagnostic.powerNormalizedScattering.s12[index]![index]!, stack.scattering.s12[index]![index]!))).toBeLessThan(1e-10);
      expect(cabs(csub(diagnostic.powerNormalizedScattering.s21[index]![index]!, stack.scattering.s21[index]![index]!))).toBeLessThan(1e-10);
    }
  });

  it("keeps patterned power-port normalization diagnostic-only", () => {
    const exterior = {
      ...homogeneousExterior,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...homogeneousLayer,
      id: "vector-2d-power-port-patterned",
      label: "Vector 2D power port patterned",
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
    const diagnostic = diagnoseVectorRcwa2dPowerPortNormalization({
      id: "vector-2d-power-port-normalization-patterned",
      label: "Vector 2D power port normalization patterned",
      leftExterior: exterior,
      layer: patterned,
      rightExterior: exterior,
      tolerance: 1e-6
    });

    expect(diagnostic.assemblyKind).toBe("patterned-or-truncated-layer");
    expect(diagnostic.left.basisColumnScales).toHaveLength(2);
    expect(diagnostic.right.basisColumnScales).toHaveLength(2);
    expect(Number.isFinite(diagnostic.residuals.leftPropagatingUnitPowerResidual)).toBe(true);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-240-patterned-order-fields");
    expect(diagnostic.limitations.join(" ")).toContain("Poynting-flux");
  });

  it("keeps patterned stack power-port normalization diagnostic-only", () => {
    const exterior = {
      ...homogeneousExterior,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...homogeneousLayer,
      id: "vector-2d-power-port-stack-patterned",
      label: "Vector 2D power port stack patterned",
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
    const diagnostic = diagnoseVectorRcwa2dPowerPortStackNormalization({
      id: "vector-2d-power-port-stack-normalization-patterned",
      label: "Vector 2D power port stack normalization patterned",
      leftExterior: exterior,
      layers: [patterned],
      rightExterior: exterior,
      tolerance: 1e-6
    });

    expect(diagnostic.stackKind).toBe("patterned-or-truncated-stack");
    expect(diagnostic.left.basisColumnScales).toHaveLength(2);
    expect(diagnostic.right.basisColumnScales).toHaveLength(2);
    expect(Number.isFinite(diagnostic.residuals.leftPropagatingUnitPowerResidual)).toBe(true);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-240-patterned-order-fields");
    expect(diagnostic.limitations.join(" ")).toContain("exterior ports");
  });

  it("keeps patterned Li stack power-port normalization diagnostic-only", () => {
    const exterior = {
      ...homogeneousExterior,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...homogeneousLayer,
      id: "vector-2d-li-power-port-stack-patterned",
      label: "Vector 2D Li power port stack patterned",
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
      liFactorizationTolerance: 1e-6,
      liOperatorTolerance: 1e-6,
      maxIterations: 1000
    };
    const diagnostic = diagnoseVectorRcwa2dLiPowerPortStackNormalization({
      id: "vector-2d-li-power-port-stack-normalization-patterned",
      label: "Vector 2D Li power port stack normalization patterned",
      leftExterior: exterior,
      layers: [patterned],
      rightExterior: exterior,
      liBiorthogonalStackTolerance: 1e-6,
      powerTolerance: 1e-6
    });

    expect(diagnostic.stackKind).toBe("patterned-or-truncated-stack");
    expect(diagnostic.left.basisColumnScales).toHaveLength(2);
    expect(diagnostic.right.basisColumnScales).toHaveLength(2);
    expect(Number.isFinite(diagnostic.residuals.leftPropagatingUnitPowerResidual)).toBe(true);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(1);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-290-li-source-to-order-validation");
    expect(diagnostic.limitations.join(" ")).toContain("Li-factorized");
  });
});
