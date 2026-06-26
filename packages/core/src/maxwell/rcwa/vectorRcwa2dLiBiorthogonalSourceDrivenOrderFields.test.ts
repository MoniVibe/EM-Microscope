import { describe, expect, it } from "vitest";
import { complex } from "../complex";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dLiBiorthogonalSourceDrivenOrderFields } from "./vectorRcwa2dLiBiorthogonalSourceDrivenOrderFields";

const liSourceDrivenOrderFieldsTestTimeoutMs = 15000;

const homogeneousExterior = {
  id: "vector-2d-li-biorthogonal-source-driven-order-fields-exterior",
  label: "Vector 2D Li biorthogonal source-driven order fields exterior",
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
  liFactorizationTolerance: 1e-10,
  liOperatorTolerance: 1e-10,
  admittanceTolerance: 1e-10
};

const firstLayer = {
  ...homogeneousExterior,
  id: "vector-2d-li-biorthogonal-source-driven-order-fields-layer-a",
  label: "Vector 2D Li biorthogonal source-driven order fields layer A",
  thicknessM: 80e-9
};

const secondLayer = {
  ...homogeneousExterior,
  id: "vector-2d-li-biorthogonal-source-driven-order-fields-layer-b",
  label: "Vector 2D Li biorthogonal source-driven order fields layer B",
  thicknessM: 40e-9
};

describe("2D vector RCWA Li biorthogonal source-driven order-field diagnostic", () => {
  it("drives a homogeneous self-stack from a Li-projected Jones source and matches the reference source-driven orders", () => {
    const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalSourceDrivenOrderFields({
      id: "vector-2d-li-biorthogonal-source-driven-order-fields-homogeneous",
      label: "Vector 2D Li biorthogonal source-driven order fields homogeneous",
      leftExterior: homogeneousExterior,
      layers: [firstLayer, secondLayer],
      rightExterior: homogeneousExterior,
      incidentJones: {
        s: complex(0.8, 0.1),
        p: complex(0.25, -0.2)
      },
      liSourceDrivenOrderFieldTolerance: 1e-9
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dLiBiorthogonalSourceDrivenOrderFieldsDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.method).toBe("li-source-projection-li-biorthogonal-stack-smatrix-order-fields");
    expect(diagnostic.stackKind).toBe("homogeneous-self-stack");
    expect(diagnostic.liPowerPortStackNormalizationHash).toMatch(/^[0-9a-f]+$/);
    expect(diagnostic.reflectedOrders).toHaveLength(9);
    expect(diagnostic.transmittedOrders).toHaveLength(9);
    expect(diagnostic.incidentPowerFlux).toBeGreaterThan(0);
    expect(diagnostic.totals.reflectedPower).toBeLessThan(1e-9);
    expect(diagnostic.totals.transmittedPower).toBeCloseTo(1, 9);
    expect(diagnostic.residuals.liSourceProjectionResidual).toBeLessThan(1e-9);
    expect(diagnostic.residuals.liPowerPortAmplitudeResidual).toBeLessThan(1e-9);
    expect(diagnostic.residuals.referenceDirectPowerPortAmplitudeResidual).toBeLessThan(1e-9);
    expect(diagnostic.residuals.maxOrderTransversalityResidual).toBeLessThan(1e-9);
    expect(diagnostic.residuals.referenceOrderPowerResidual).toBeLessThan(1e-9);
    expect(diagnostic.residuals.referenceOrderFieldResidual).toBeLessThan(1e-9);
    expect(diagnostic.residuals.selfStackEnergyResidual).toBeLessThan(1e-9);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(0);
  }, liSourceDrivenOrderFieldsTestTimeoutMs);

  it("inherits planar Jones power and complex field residuals through the source-driven reference chain", () => {
    const exterior = {
      ...homogeneousExterior,
      inclusionMaterial: l4MaterialSamples.air,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 1,
      fillFactorY: 1
    };
    const film = {
      ...firstLayer,
      id: "vector-2d-li-biorthogonal-source-driven-order-fields-sio2-film",
      label: "Vector 2D Li biorthogonal source-driven order fields SiO2 film",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.sio2,
      fillFactorX: 1,
      fillFactorY: 1
    };
    const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalSourceDrivenOrderFields({
      id: "vector-2d-li-biorthogonal-source-driven-order-fields-planar-reference",
      label: "Vector 2D Li biorthogonal source-driven order fields planar reference",
      leftExterior: exterior,
      layers: [film],
      rightExterior: exterior,
      incidentJones: {
        s: complex(1, 0.5),
        p: complex(0.25, -0.75)
      },
      liSourceDrivenOrderFieldTolerance: 1e-8
    });

    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.stackKind).toBe("homogeneous-stack");
    expect(diagnostic.residuals.referenceOrderPowerResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.referenceOrderFieldResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.referenceDirectPowerPortAmplitudeResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.referencePlanarJonesPowerResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.referencePlanarJonesFieldResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.selfStackEnergyResidual).toBeNull();
  });

  it("keeps patterned Li source-driven order fields diagnostic-only", () => {
    const exterior = {
      ...homogeneousExterior,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...firstLayer,
      id: "vector-2d-li-biorthogonal-source-driven-order-fields-patterned",
      label: "Vector 2D Li biorthogonal source-driven order fields patterned",
      inclusionMaterial: l4MaterialSamples.sio2,
      backgroundMaterial: l4MaterialSamples.air,
      fillFactorX: 0.4,
      fillFactorY: 0.6,
      harmonicCountX: 1,
      harmonicCountY: 1,
      thetaRad: 0.08,
      phiRad: 0.3,
      eigensolverTolerance: 1e-8,
      liFactorizationTolerance: 1e-8,
      liOperatorTolerance: 1e-8,
      admittanceTolerance: 1e-6,
      maxIterations: 1000
    };
    const diagnostic = diagnoseVectorRcwa2dLiBiorthogonalSourceDrivenOrderFields({
      id: "vector-2d-li-biorthogonal-source-driven-order-fields-patterned-diagnostic",
      label: "Vector 2D Li biorthogonal source-driven order fields patterned diagnostic",
      leftExterior: exterior,
      layers: [patterned],
      rightExterior: exterior,
      incidentJones: {
        s: complex(1),
        p: complex(0.2, 0.1)
      },
      liSourceDrivenOrderFieldTolerance: 1e-6
    });

    expect(diagnostic.stackKind).toBe("patterned-or-truncated-stack");
    expect(diagnostic.reflectedOrders).toHaveLength(1);
    expect(diagnostic.transmittedOrders).toHaveLength(1);
    expect(Number.isFinite(diagnostic.residuals.referenceOrderPowerResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.referenceOrderFieldResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.liPowerPortAmplitudeResidual)).toBe(true);
    expect(Number.isFinite(diagnostic.residuals.referenceDirectPowerPortAmplitudeResidual)).toBe(true);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(1);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-290-li-source-to-order-validation");
    expect(diagnostic.limitations.join(" ")).toContain("Patterned Li source-driven order fields remain diagnostic-only");
  });
});
