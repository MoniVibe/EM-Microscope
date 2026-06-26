import { describe, expect, it } from "vitest";
import { createProductionFdtdJobManifest } from "./productionFdtdHandoff";
import { createProductionMeepArtifacts } from "./productionMeepArtifacts";

describe("production Meep artifact handoff", () => {
  it("generates deterministic external Meep helper artifacts from a production FDTD manifest", () => {
    const target = {
      schema: "emmicro.geometry.finiteTarget.v1" as const,
      id: "finite",
      label: "Finite",
      backgroundMaterialId: "air",
      domainSizeM: [2e-6, 2e-6, 2e-6] as const,
      objects: [{ kind: "box" as const, id: "box", materialId: "glass", centerM: [0, 0, 0] as const, sizeM: [200e-9, 200e-9, 200e-9] as const }]
    };
    const manifest = createProductionFdtdJobManifest({
      id: "job",
      label: "Job",
      target,
      sourceModes: [],
      runtime: {
        engine: "meep",
        solverVersion: "meep-1.x-pinned",
        containerImage: "ghcr.io/example/meep:pinned",
        executionMode: "external-container",
        licenseBoundary: "external-only-pending-review"
      },
      boundary: { pmlThicknessM: 500e-9, boundaryCondition: "pml" },
      convergence: {
        spatialResolutionM: 20e-9,
        resolutionSweepM: [30e-9, 20e-9],
        pmlThicknessSweepM: [300e-9, 500e-9],
        normalizationRunRequired: true,
        scatteredFieldSubtractionRequired: true
      }
    });
    const a = createProductionMeepArtifacts({ manifest, target });
    const b = createProductionMeepArtifacts({ manifest, target });

    expect(a.artifactHash).toBe(b.artifactHash);
    expect(a.python).toContain(`manifest_hash: ${manifest.manifestHash}`);
    expect(a.python).toContain("add_near2far");
    expect(a.runCommand).toContain("docker run");
    expect(a.evidenceChecklist).toContain("near-to-far complex E/H export");
    expect(a.warnings.join(" ")).toContain("external execution helpers");
  });
});
