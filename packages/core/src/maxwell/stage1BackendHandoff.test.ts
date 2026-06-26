import { describe, expect, it } from "vitest";
import { outstandingAdvisorTasks, advisorGuardrails } from "../architecture/advisorOutstandingPlan";
import { createProductionFdtdJobManifest } from "../fdtd/productionFdtdHandoff";
import { createRigorousRcwaHandoff, assertRigorousRcwaReady } from "./rigorousRcwaHandoff";

describe("advisor Stage 1 backend handoff scaffolds", () => {
  it("captures the next advisor tasks and guardrails", () => {
    expect(outstandingAdvisorTasks().map((task) => task.id)).toEqual(["SRC-100", "OPT-100", "RCWA-100", "FDTD-100"]);
    expect(advisorGuardrails.some((guardrail) => guardrail.includes("intensity-only"))).toBe(true);
  });

  it("keeps rigorous RCWA externally gated until production benchmark evidence exists", () => {
    const handoff = createRigorousRcwaHandoff({
      id: "rcwa",
      label: "Rigorous RCWA handoff",
      target: {
        schema: "emmicro.geometry.periodicTarget.v1",
        id: "grating",
        label: "Binary grating",
        latticeA1M: [500e-9, 0],
        latticeA2M: [0, 500e-9],
        superstrateMaterialId: "air",
        substrateMaterialId: "glass",
        layers: [
          {
            id: "layer",
            label: "Layer",
            thicknessM: 100e-9,
            backgroundMaterialId: "air",
            shapes: [{ kind: "rectangle", id: "bar", materialId: "glass", centerM: [0, 0], sizeM: [250e-9, 500e-9] }]
          }
        ]
      },
      harmonicTruncation: [5, 0]
    });

    expect(handoff.status).toBe("external-required");
    expect(handoff.formulation).toBe("vector-fourier-modal-validation-gated");
    expect(handoff.implementedStages).toContain("RCWA-220");
    expect(handoff.blockedUntil).toEqual(["RCWA-240", "RCWA-250", "RCWA-300"]);
    expect(handoff.requiredOutputs.join(" ")).toContain("complex reflected E/H");
    expect(handoff.forbiddenReuse.join(" ")).toContain("rcwaPreview");
    expect(() => assertRigorousRcwaReady(handoff)).toThrow(/external-required/);
  });

  it("creates deterministic production FDTD manifests with external evidence requirements", () => {
    const base = {
      id: "fdtd",
      label: "Production FDTD handoff",
      target: {
        schema: "emmicro.geometry.finiteTarget.v1" as const,
        id: "finite",
        label: "Finite box",
        backgroundMaterialId: "air",
        domainSizeM: [2e-6, 2e-6, 2e-6] as const,
        objects: [{ kind: "box" as const, id: "box", materialId: "glass", centerM: [0, 0, 0] as const, sizeM: [200e-9, 200e-9, 200e-9] as const }]
      },
      sourceModes: [],
      runtime: {
        engine: "meep" as const,
        solverVersion: "meep-1.x-pinned-by-user",
        executionMode: "external-container" as const,
        licenseBoundary: "external-only-pending-review" as const
      },
      boundary: { pmlThicknessM: 500e-9, boundaryCondition: "pml" as const },
      convergence: {
        spatialResolutionM: 20e-9,
        resolutionSweepM: [30e-9, 20e-9],
        pmlThicknessSweepM: [300e-9, 500e-9],
        normalizationRunRequired: true as const,
        scatteredFieldSubtractionRequired: true as const
      }
    };
    const a = createProductionFdtdJobManifest(base);
    const b = createProductionFdtdJobManifest(structuredClone(base));

    expect(a.status).toBe("external-required");
    expect(a.requiredEvidence.join(" ")).toContain("near-to-far complex E/H");
    expect(a.outputContracts.join(" ")).toContain("ComplexFieldMonitorSample");
    expect(a.manifestHash).toBe(b.manifestHash);
  });
});
