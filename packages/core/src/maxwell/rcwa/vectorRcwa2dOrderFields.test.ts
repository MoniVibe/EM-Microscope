import { describe, expect, it } from "vitest";
import { cabs } from "../complex";
import { l4MaterialSamples } from "../materials";
import { diagnoseVectorRcwa2dOrderFields } from "./vectorRcwa2dOrderFields";

const homogeneousExterior = {
  id: "vector-2d-order-fields-exterior",
  label: "Vector 2D order fields exterior",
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
  id: "vector-2d-order-fields-layer-a",
  label: "Vector 2D order fields layer A",
  thicknessM: 80e-9
};

const secondLayer = {
  ...homogeneousExterior,
  id: "vector-2d-order-fields-layer-b",
  label: "Vector 2D order fields layer B",
  thicknessM: 40e-9
};

describe("2D vector RCWA order-field diagnostic", () => {
  it("reconstructs homogeneous self-stack order fields with flux closure", () => {
    const diagnostic = diagnoseVectorRcwa2dOrderFields({
      id: "vector-2d-order-fields-homogeneous",
      label: "Vector 2D order fields homogeneous",
      leftExterior: homogeneousExterior,
      layers: [firstLayer, secondLayer],
      rightExterior: homogeneousExterior,
      tolerance: 1e-10
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.vector2dOrderFieldsDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.stackKind).toBe("homogeneous-self-stack");
    expect(diagnostic.reflectedOrders).toHaveLength(9);
    expect(diagnostic.transmittedOrders).toHaveLength(9);
    expect(diagnostic.incidentPowerFlux).toBeGreaterThan(0);
    expect(diagnostic.totals.reflectedPower).toBeLessThan(1e-10);
    expect(diagnostic.totals.transmittedPower).toBeCloseTo(1, 10);
    expect(Math.max(...diagnostic.transmittedOrders.map((order) => cabs(order.magneticField[2])))).toBeGreaterThan(0);
    expect(diagnostic.residuals.maxOrderTransversalityResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.selfStackEnergyResidual).toBeLessThan(1e-10);
  });

  it("keeps patterned order fields diagnostic-only", () => {
    const exterior = {
      ...homogeneousExterior,
      harmonicCountX: 1,
      harmonicCountY: 1
    };
    const patterned = {
      ...firstLayer,
      id: "vector-2d-order-fields-patterned",
      label: "Vector 2D order fields patterned",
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
    const diagnostic = diagnoseVectorRcwa2dOrderFields({
      id: "vector-2d-order-fields-patterned-diagnostic",
      label: "Vector 2D order fields patterned diagnostic",
      leftExterior: exterior,
      layers: [patterned],
      rightExterior: exterior,
      tolerance: 1e-6
    });

    expect(diagnostic.stackKind).toBe("patterned-or-truncated-stack");
    expect(diagnostic.reflectedOrders).toHaveLength(1);
    expect(diagnostic.transmittedOrders).toHaveLength(1);
    expect(diagnostic.residuals.patternedProductionBlocker).toBe(1);
    expect(diagnostic.warnings.join(" ")).toContain("diagnostic-only");
    expect(diagnostic.blockedUntil).toContain("RCWA-240-patterned-order-fields");
    expect(diagnostic.limitations.join(" ")).toContain("Patterned order fields remain diagnostic-only");
  });
});
