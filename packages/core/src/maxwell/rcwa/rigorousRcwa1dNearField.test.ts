import { describe, expect, it } from "vitest";
import { createRigorousRcwaHandoff } from "../rigorousRcwaHandoff";
import { createRcwaValidationGateReport } from "../rcwaValidationGate";
import { l4MaterialSamples } from "../materials";
import {
  createRigorousRcwa1dNearFieldResidualArtifact,
  diagnoseRigorousRcwa1dNearField
} from "./rigorousRcwa1dNearField";
import type { RigorousRcwa1dSpec } from "./rigorousRcwa1d";

describe("rigorous 1D RCWA near-field monitor diagnostic", () => {
  const spec: RigorousRcwa1dSpec = {
    id: "rcwa-1d-near-field",
    label: "RCWA 1D near field",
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

  it("samples finite TE near fields and validates boundary monitor coefficients", () => {
    const diagnostic = diagnoseRigorousRcwa1dNearField({
      id: "rcwa-1d-near-field-diagnostic",
      label: "RCWA 1D near field diagnostic",
      spec,
      zSamplesM: [spec.thicknessM / 2],
      xSampleCount: 7,
      tolerance: 1e-8
    });

    expect(diagnostic.schema).toBe("emmicro.maxwell.rcwa.rigorous1dNearFieldDiagnostic.v1");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.planes).toHaveLength(3);
    expect(diagnostic.planes[0]?.zM).toBe(0);
    expect(diagnostic.planes[2]?.zM).toBe(spec.thicknessM);
    expect(diagnostic.planes.every((plane) => plane.spatialSamples.length === 7)).toBe(true);
    expect(diagnostic.residuals.leftBoundaryPrimaryResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.rightBoundaryPrimaryResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.leftBoundaryCompanionResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.rightBoundaryCompanionResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.maxFiniteFieldResidual).toBe(0);
    expect(diagnostic.planes[1]?.spatialSamples.some((sample) => sample.electricField[1].re !== 0 || sample.electricField[1].im !== 0)).toBe(true);
  });

  it("samples finite TM near fields with longitudinal electric harmonics", () => {
    const tmSpec: RigorousRcwa1dSpec = {
      ...spec,
      id: "rcwa-1d-near-field-tm",
      label: "RCWA 1D near field TM",
      polarization: "TM",
      angleRad: 0.08
    };
    const diagnostic = diagnoseRigorousRcwa1dNearField({
      id: "rcwa-1d-near-field-tm-diagnostic",
      label: "RCWA 1D near field TM diagnostic",
      spec: tmSpec,
      zSamplesM: [tmSpec.thicknessM / 3, 2 * tmSpec.thicknessM / 3],
      xSampleCount: 5,
      tolerance: 1e-8
    });

    expect(diagnostic.polarization).toBe("TM");
    expect(diagnostic.status).toBe("pass");
    expect(diagnostic.planes).toHaveLength(4);
    expect(diagnostic.residuals.maxFiniteFieldResidual).toBe(0);
    expect(diagnostic.residuals.leftBoundaryPrimaryResidual).toBeLessThan(1e-8);
    expect(diagnostic.residuals.rightBoundaryCompanionResidual).toBeLessThan(1e-8);
    expect(diagnostic.planes.some((plane) => plane.longitudinalHarmonics.some((value) => value.re !== 0 || value.im !== 0))).toBe(true);
  });

  it("emits a field-equation residual artifact that satisfies the near-field gate item", () => {
    const artifact = createRigorousRcwa1dNearFieldResidualArtifact({
      id: "rcwa-1d-near-field-residual",
      label: "RCWA 1D near field residual",
      spec,
      zSamplesM: [spec.thicknessM / 2],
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
    expect(artifact.metrics.map((metric) => metric.id)).toContain("rcwa-1d-near-field-left-boundary-primary-residual");
    expect(artifact.diagnostics[0]?.solverVersion).toBe("emmicro.rigorous-rcwa-1d.near-field-monitor.v0");
    expect(gate.benchmarkPlan.find((item) => item.id === "near-field-samples")?.status).toBe("available");
  });
});
