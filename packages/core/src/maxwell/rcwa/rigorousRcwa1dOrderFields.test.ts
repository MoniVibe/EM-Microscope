import { describe, expect, it } from "vitest";
import { createRigorousRcwaHandoff } from "../rigorousRcwaHandoff";
import { createRcwaValidationGateReport } from "../rcwaValidationGate";
import { l4MaterialSamples } from "../materials";
import {
  createRigorousRcwa1dOrderFieldsResidualArtifact,
  diagnoseRigorousRcwa1dOrderFields,
  diagnoseRigorousRcwa1dStackOrderFields
} from "./rigorousRcwa1dOrderFields";
import { runRigorousRcwa1d, type RigorousRcwa1dSpec } from "./rigorousRcwa1d";
import { runRigorousRcwa1dStack, type RigorousRcwa1dStackSpec } from "./rigorousRcwa1dStack";

describe("rigorous 1D RCWA complex order-field handoff", () => {
  const singleSpec: RigorousRcwa1dSpec = {
    id: "rcwa-1d-order-fields-single",
    label: "RCWA 1D order fields single",
    wavelengthM: 550e-9,
    periodM: 1.2e-6,
    dutyCycle: 0.5,
    thicknessM: 150e-9,
    angleRad: 0,
    polarization: "TE",
    harmonicCount: 5,
    superstrate: l4MaterialSamples.air,
    gratingMaterial: l4MaterialSamples.sio2,
    backgroundMaterial: l4MaterialSamples.air,
    substrate: l4MaterialSamples.air,
    tolerance: 1e-8
  };

  it("reconstructs TE complex E/H fields whose flux powers match single-layer RCWA orders", () => {
    const result = runRigorousRcwa1d(singleSpec);
    const diagnostic = diagnoseRigorousRcwa1dOrderFields({
      id: "rcwa-1d-order-fields",
      label: "RCWA 1D order fields",
      spec: singleSpec,
      result,
      tolerance: 1e-8
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.rigorous1dOrderFieldsDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.sourceKind).toBe("single-layer");
    expect(diagnostic.reflectedOrders).toHaveLength(result.orders.length);
    expect(diagnostic.transmittedOrders).toHaveLength(result.orders.length);
    expect(diagnostic.residuals.maxOrderPowerFractionResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxTransversalityResidual).toBeLessThan(1e-10);
    expect(diagnostic.totals.reflectedPower).toBeCloseTo(result.totalReflectance, 10);
    expect(diagnostic.totals.transmittedPower).toBeCloseTo(result.totalTransmittance, 10);
    expect(diagnostic.transmittedOrders.find((order) => order.order === 0)?.electricField[1].re).not.toBe(0);
  });

  it("reconstructs TM complex E/H fields for stack RCWA orders", () => {
    const stackSpec: RigorousRcwa1dStackSpec = {
      id: "rcwa-1d-order-fields-stack",
      label: "RCWA 1D order fields stack",
      wavelengthM: 550e-9,
      periodM: 1.2e-6,
      angleRad: 0.08,
      polarization: "TM",
      harmonicCount: 5,
      superstrate: l4MaterialSamples.air,
      substrate: l4MaterialSamples.air,
      layers: [
        { kind: "patterned-layer", id: "top", label: "Top", dutyCycle: 0.45, thicknessM: 90e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air },
        { kind: "homogeneous-spacer", id: "gap", label: "Gap", material: l4MaterialSamples.air, thicknessM: 120e-9 },
        { kind: "patterned-layer", id: "bottom", label: "Bottom", dutyCycle: 0.55, thicknessM: 80e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air }
      ],
      tolerance: 1e-8
    };
    const result = runRigorousRcwa1dStack(stackSpec);
    if (result.status !== "computed") throw new Error("expected computed stack");

    const diagnostic = diagnoseRigorousRcwa1dStackOrderFields({
      id: "rcwa-1d-stack-order-fields",
      label: "RCWA 1D stack order fields",
      spec: stackSpec,
      result,
      tolerance: 1e-8
    });

    expect(diagnostic.sourceKind).toBe("stack");
    expect(diagnostic.polarization).toBe("TM");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.residuals.maxOrderPowerFractionResidual).toBeLessThan(1e-10);
    expect(diagnostic.residuals.maxTransversalityResidual).toBeLessThan(1e-10);
    expect(diagnostic.reflectedOrders.some((order) => order.magneticField[1].re !== 0 || order.magneticField[1].im !== 0)).toBe(true);
    expect(diagnostic.totals.reflectedPower).toBeCloseTo(result.totalReflectance, 10);
    expect(diagnostic.totals.transmittedPower).toBeCloseTo(result.totalTransmittance, 10);
  });

  it("emits a flux-balance residual artifact that satisfies the complex order-field gate item", () => {
    const artifact = createRigorousRcwa1dOrderFieldsResidualArtifact({
      id: "rcwa-1d-order-fields-residual",
      label: "RCWA 1D order fields residual",
      spec: singleSpec,
      tolerance: 1e-8
    });
    const gate = createRcwaValidationGateReport({
      id: "gate",
      label: "Gate",
      handoff: createRigorousRcwaHandoff({
        id: "rcwa",
        label: "RCWA",
        target: {
          schema: "emmicro.geometry.periodicTarget.v1",
          id: "grating",
          label: "Grating",
          latticeA1M: [1.2e-6, 0],
          latticeA2M: [0, 1.2e-6],
          superstrateMaterialId: "air",
          substrateMaterialId: "air",
          layers: []
        }
      }),
      fieldResidualArtifacts: [artifact]
    });

    expect(artifact.status).toBe("pass");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("rcwa-1d-order-field-power-residual");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rigorous-rcwa-1d.order-fields.v0");
    expect(gate.benchmarkPlan.find((item) => item.id === "complex-order-fields")?.status).toBe("available");
  });
});
