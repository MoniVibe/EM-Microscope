import { describe, expect, it } from "vitest";
import { planMaxwellBackendReadiness } from "./backendReadiness";

describe("Maxwell backend readiness planner", () => {
  it("routes homogeneous periodic targets to planar TMM readiness", () => {
    const report = planMaxwellBackendReadiness({
      id: "flat",
      label: "Flat periodic target",
      periodicTarget: {
        schema: "emmicro.geometry.periodicTarget.v1",
        id: "flat",
        label: "Flat",
        latticeA1M: [1e-6, 0],
        latticeA2M: [0, 1e-6],
        superstrateMaterialId: "air",
        substrateMaterialId: "glass",
        layers: [{ id: "film", label: "Film", thicknessM: 100e-9, backgroundMaterialId: "glass", shapes: [] }]
      }
    });

    expect(report.recommendedBackend).toBe("planar-tmm");
    expect(report.status).toBe("ready");
    expect(report.requiredNextTasks).toEqual([]);
  });

  it("routes patterned periodic targets to externally gated rigorous RCWA readiness", () => {
    const report = planMaxwellBackendReadiness({
      id: "grating",
      label: "Grating",
      periodicTarget: {
        schema: "emmicro.geometry.periodicTarget.v1",
        id: "grating",
        label: "Grating",
        latticeA1M: [1e-6, 0],
        latticeA2M: [0, 1e-6],
        superstrateMaterialId: "air",
        substrateMaterialId: "glass",
        layers: [
          {
            id: "pattern",
            label: "Pattern",
            thicknessM: 100e-9,
            backgroundMaterialId: "air",
            shapes: [{ kind: "rectangle", id: "bar", materialId: "glass", centerM: [0, 0], sizeM: [500e-9, 1e-6] }]
          }
        ]
      }
    });

    expect(report.recommendedBackend).toBe("rigorous-rcwa");
    expect(report.status).toBe("external-required");
    expect(report.blockers.join(" ")).toContain("production external/published benchmark evidence");
    expect(report.rcwaHandoff?.implementedStages).toContain("RCWA-220");
    expect(report.requiredNextTasks).toContain("RCWA-250");
  });

  it("requires pinned production FDTD runtime and convergence plan for finite targets", () => {
    const target = {
      schema: "emmicro.geometry.finiteTarget.v1" as const,
      id: "finite",
      label: "Finite",
      backgroundMaterialId: "air",
      domainSizeM: [2e-6, 2e-6, 2e-6] as const,
      objects: [{ kind: "sphere" as const, id: "sphere", materialId: "glass", centerM: [0, 0, 0] as const, radiusM: 100e-9 }]
    };
    const blocked = planMaxwellBackendReadiness({ id: "finite", label: "Finite", finiteTarget: target });
    const readyForExternal = planMaxwellBackendReadiness({
      id: "finite",
      label: "Finite",
      finiteTarget: target,
      fdtd: {
        runtime: { engine: "meep", solverVersion: "meep-1.x-pinned", executionMode: "external-container", licenseBoundary: "external-only-pending-review" },
        boundary: { pmlThicknessM: 500e-9, boundaryCondition: "pml" },
        convergence: {
          spatialResolutionM: 20e-9,
          resolutionSweepM: [30e-9, 20e-9],
          pmlThicknessSweepM: [300e-9, 500e-9],
          normalizationRunRequired: true,
          scatteredFieldSubtractionRequired: true
        }
      }
    });

    expect(blocked.status).toBe("blocked");
    expect(blocked.blockers.join(" ")).toContain("pinned runtime");
    expect(readyForExternal.status).toBe("external-required");
    expect(readyForExternal.fdtdManifest?.requiredEvidence.join(" ")).toContain("near-to-far complex E/H");
  });
});
