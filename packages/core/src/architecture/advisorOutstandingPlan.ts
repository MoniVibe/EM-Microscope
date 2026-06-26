export type AdvisorTaskStatus = "complete" | "next" | "blocked" | "future";

export type AdvisorTask = {
  id: string;
  stage: number;
  status: AdvisorTaskStatus;
  title: string;
  deliverable: string;
  dependencies: string[];
  completionGate: string;
};

export const advisorOutstandingTasks: AdvisorTask[] = [
  {
    id: "SRC-100",
    stage: 1,
    status: "next",
    title: "Physical source contracts",
    deliverable: "Spectrum, angular distribution, polarization, and coherence schemas that compile to coherent modes.",
    dependencies: ["PHY-001", "PHY-002"],
    completionGate: "Collimated, angular, Gaussian, Kohler, measured, and unpolarized sources carry labelled coherence semantics."
  },
  {
    id: "OPT-100",
    stage: 1,
    status: "next",
    title: "Vector microscope core contracts",
    deliverable: "Complex pupil, Jones pupil, OPD, aperture, and vector diffraction handoff schemas.",
    dependencies: ["PHY-001", "PHY-002"],
    completionGate: "Pupil operations preserve complex vector fields and label synthetic versus physical fidelity."
  },
  {
    id: "RCWA-100",
    stage: 1,
    status: "next",
    title: "Rigorous 1D RCWA scaffold",
    deliverable: "A non-preview handoff for Maxwell TE/TM RCWA with complex diffraction orders and convergence metadata.",
    dependencies: ["PHY-001", "PHY-002", "GEO-001", "VAL-001"],
    completionGate: "Heuristic preview logic is blocked from the rigorous path, and required eigensystem/S-matrix outputs are explicit."
  },
  {
    id: "FDTD-100",
    stage: 1,
    status: "next",
    title: "Production FDTD handoff",
    deliverable: "Pinned external FDTD job manifest with source, monitor, near-to-far, convergence, and evidence requirements.",
    dependencies: ["PHY-001", "PHY-002", "GEO-001", "VAL-001"],
    completionGate: "External execution remains explicit, reproducible, and tied to complex E/H import contracts."
  },
  {
    id: "SRC-200",
    stage: 2,
    status: "blocked",
    title: "Coherent-mode compiler",
    deliverable: "Kohler, extended, partially coherent, and measured source compilers.",
    dependencies: ["SRC-100"],
    completionGate: "Coherent and incoherent limiting cases pass."
  },
  {
    id: "OPT-200",
    stage: 2,
    status: "blocked",
    title: "Aberration system",
    deliverable: "Zernike, coverslip/index mismatch, chromatic, and field-dependent pupil maps.",
    dependencies: ["OPT-100"],
    completionGate: "Expected PSF symmetries and sign behavior pass."
  },
  {
    id: "LENS-200",
    stage: 2,
    status: "blocked",
    title: "Optical prescription",
    deliverable: "Surfaces, glass, stops, coordinate breaks, decenter, tilt, spacing, and prescription backend adapter.",
    dependencies: ["OPT-100", "MAT-001"],
    completionGate: "Centered prescription matches the ideal-lens baseline before decenter is enabled."
  },
  {
    id: "RCWA-200",
    stage: 2,
    status: "blocked",
    title: "2D patterned RCWA layers",
    deliverable: "Fourier geometry, convolution matrices, factorization, normal vectors, and vector eigensystem.",
    dependencies: ["RCWA-100", "GEO-001"],
    completionGate: "Reference 1D/2D periodic benchmarks pass with convergence traces."
  },
  {
    id: "FDTD-200",
    stage: 2,
    status: "blocked",
    title: "Finite-source FDTD support",
    deliverable: "Dipoles, custom currents, pulsed and broadband sources.",
    dependencies: ["FDTD-100", "SRC-100"],
    completionGate: "Planar interface and finite analytic/reference cases converge."
  },
  {
    id: "INT-300",
    stage: 3,
    status: "blocked",
    title: "Periodic microscope integration",
    deliverable: "Source angular spectrum to RCWA to collection pupil to image field.",
    dependencies: ["SRC-200", "RCWA-300", "OPT-200"],
    completionGate: "Coherent and incoherent microscope limits pass."
  },
  {
    id: "INT-310",
    stage: 3,
    status: "blocked",
    title: "Finite-target microscope integration",
    deliverable: "FDTD near-to-far E/H output to the same collection pupil contract.",
    dependencies: ["FDTD-200", "OPT-200"],
    completionGate: "Finite-target microscope benchmark passes."
  },
  {
    id: "TOL-300",
    stage: 3,
    status: "blocked",
    title: "Lens tolerancing",
    deliverable: "Seeded sensitivity and Monte Carlo tolerancing for decenter, tilt, spacing, and material errors.",
    dependencies: ["LENS-300"],
    completionGate: "Seeded tolerance results are reproducible."
  }
];

export const advisorGuardrails = [
  "No intensity-only handoff between source, sample, objective, and pupil.",
  "No heuristic RCWA preview logic in a rigorous RCWA path.",
  "No physical decenter claim without optical-surface or group coordinate-frame perturbations.",
  "No unlabeled average; wavelength, source angle, polarization, temporal, orientation, and exposure averages must be explicit.",
  "No new phase, Fourier, unit, or polarization convention outside the canonical physics convention module.",
  "No rigorous solver label without convergence and benchmark evidence.",
  "Keep GPL solver code in external processes or containers unless licensing is reviewed."
] as const;

export function outstandingAdvisorTasks(status: AdvisorTaskStatus = "next"): AdvisorTask[] {
  return advisorOutstandingTasks.filter((task) => task.status === status);
}

export function blockedAdvisorTasksFor(dependencyId: string): AdvisorTask[] {
  return advisorOutstandingTasks.filter((task) => task.dependencies.includes(dependencyId) && task.status === "blocked");
}
