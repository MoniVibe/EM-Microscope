import { describe, expect, it } from "vitest";
import { createRigorousRcwaHandoff } from "../rigorousRcwaHandoff";
import { createRcwaValidationGateReport } from "../rcwaValidationGate";
import { l4MaterialSamples } from "../materials";
import {
  createRigorousRcwa1dStackNearFieldResidualArtifact,
  diagnoseRigorousRcwa1dStackNearField
} from "./rigorousRcwa1dStackNearField";
import type { RigorousRcwa1dStackSpec } from "./rigorousRcwa1dStack";

describe("rigorous 1D RCWA direct-stack near-field monitor diagnostic", () => {
  const spec: RigorousRcwa1dStackSpec = {
    id: "rcwa-1d-stack-near-field",
    label: "RCWA 1D stack near field",
    wavelengthM: 550e-9,
    periodM: 1.2e-6,
    angleRad: 0,
    polarization: "TE",
    harmonicCount: 5,
    superstrate: l4MaterialSamples.air,
    substrate: l4MaterialSamples.air,
    layers: [
      { kind: "patterned-layer", id: "top", label: "Top", dutyCycle: 0.45, thicknessM: 90e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air },
      { kind: "patterned-layer", id: "bottom", label: "Bottom", dutyCycle: 0.55, thicknessM: 80e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air }
    ],
    tolerance: 1e-8
  };

  it("samples finite TE near fields through a directly touching patterned stack", () => {
    const diagnostic = diagnoseRigorousRcwa1dStackNearField({
      id: "rcwa-1d-stack-near-field-diagnostic",
      label: "RCWA 1D stack near field diagnostic",
      spec,
      monitorPlanes: [{ layerId: "top", zOffsetM: spec.layers[0]!.thicknessM / 3 }],
      xSampleCount: 7,
      tolerance: 1e-8
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.rigorous1dStackNearFieldDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.layerCount).toBe(2);
    expect(diagnostic.planes).toHaveLength(7);
    expect(diagnostic.planes.every((plane) => plane.spatialSamples.length === 7)).toBe(true);
    expect(diagnostic.residuals.leftBoundaryPrimaryResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.rightBoundaryPrimaryResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.leftBoundaryCompanionResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.rightBoundaryCompanionResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.maxInterfacePrimaryResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.maxInterfaceCompanionResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.stackOrderAmplitudeResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.maxFiniteFieldResidual).toBe(0);
    expect(diagnostic.planes.some((plane) => plane.layerId === "bottom" && plane.globalZM > spec.layers[0]!.thicknessM)).toBe(true);
  });

  it("samples spacer-separated Redheffer stacks and verifies direct field amplitudes against stack orders", () => {
    const spacerSpec: RigorousRcwa1dStackSpec = {
      ...spec,
      id: "rcwa-1d-stack-near-field-spacer",
      label: "RCWA 1D stack near field spacer",
      layers: [
        { kind: "patterned-layer", id: "top", label: "Top", dutyCycle: 0.45, thicknessM: 90e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air },
        { kind: "homogeneous-spacer", id: "gap", label: "Gap", material: l4MaterialSamples.air, thicknessM: 120e-9 },
        { kind: "patterned-layer", id: "bottom", label: "Bottom", dutyCycle: 0.55, thicknessM: 80e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air }
      ]
    };
    const diagnostic = diagnoseRigorousRcwa1dStackNearField({
      id: "rcwa-1d-stack-near-field-spacer-diagnostic",
      label: "RCWA 1D stack near field spacer diagnostic",
      spec: spacerSpec,
      monitorPlanes: [{ layerId: "gap", zOffsetM: spacerSpec.layers[1]!.thicknessM / 2 }],
      xSampleCount: 5,
      tolerance: 1e-8
    });

    expect(diagnostic.sourceStackMethod).toBe("redheffer-star-product");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.layerCount).toBe(3);
    expect(diagnostic.planes.some((plane) => plane.layerId === "gap" && plane.layerKind === "homogeneous-spacer")).toBe(true);
    expect(diagnostic.residuals.maxInterfacePrimaryResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.maxInterfaceCompanionResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.stackOrderAmplitudeResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.maxFiniteFieldResidual).toBe(0);
  });

  it("samples finite TM near fields through a sidewall-like z-sliced stack", () => {
    const tmSpec: RigorousRcwa1dStackSpec = {
      ...spec,
      id: "rcwa-1d-stack-near-field-tm",
      label: "RCWA 1D stack near field TM",
      angleRad: 0.08,
      polarization: "TM",
      layers: [
        { kind: "patterned-layer", id: "slice-0", label: "Slice 0", dutyCycle: 0.62, thicknessM: 45e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air },
        { kind: "patterned-layer", id: "slice-1", label: "Slice 1", dutyCycle: 0.52, thicknessM: 45e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air },
        { kind: "patterned-layer", id: "slice-2", label: "Slice 2", dutyCycle: 0.42, thicknessM: 45e-9, gratingMaterial: l4MaterialSamples.sio2, backgroundMaterial: l4MaterialSamples.air }
      ],
      tolerance: 1e-8
    };
    const diagnostic = diagnoseRigorousRcwa1dStackNearField({
      id: "rcwa-1d-stack-near-field-tm-diagnostic",
      label: "RCWA 1D stack near field TM diagnostic",
      spec: tmSpec,
      monitorPlanes: [{ layerId: "slice-1", zOffsetM: tmSpec.layers[1]!.thicknessM / 4 }],
      xSampleCount: 5,
      tolerance: 1e-8
    });

    expect(diagnostic.polarization).toBe("TM");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.layerCount).toBe(3);
    expect(diagnostic.residuals.maxInterfacePrimaryResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.maxInterfaceCompanionResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.stackOrderAmplitudeResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.maxFiniteFieldResidual).toBe(0);
    expect(diagnostic.planes.some((plane) => plane.longitudinalHarmonics.some((value) => value.re !== 0 || value.im !== 0))).toBe(true);
  });

  it("emits a field-equation residual artifact that satisfies the near-field gate item", () => {
    const artifact = createRigorousRcwa1dStackNearFieldResidualArtifact({
      id: "rcwa-1d-stack-near-field-residual",
      label: "RCWA 1D stack near field residual",
      spec,
      xSampleCount: 5,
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
    expect(artifact.metrics.map((metric) => metric.id)).toContain("rcwa-1d-stack-near-field-interface-primary-residual");
    expect(artifact.metrics.map((metric) => metric.id)).toContain("rcwa-1d-stack-near-field-stack-order-amplitude-residual");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rigorous-rcwa-1d.stack-near-field-monitor.v0");
    expect(gate.benchmarkPlan.find((item) => item.id === "near-field-samples")?.status).toBe("available");
    expect(gate.benchmarkPlan.find((item) => item.id === "stack-near-field-samples")?.status).toBe("available");
  });
});
