import type { CoherentFieldContribution } from "../microscope/coherenceAccumulator";
import type { CoherentMode } from "../physics/modes";
import {
  compilePhysicalSourceToCoherentModes,
  type CompiledSourceModeSet,
  type PhysicalSource,
  type SourceAverageAxis
} from "./sourceModel";

export type SourceProgramInput = {
  source: PhysicalSource;
  coherenceGroupId?: string;
  averageAxes?: SourceAverageAxis[];
};

export type CompiledSourceProgram = {
  schema: "emmicro.sources.compiledProgram.v1";
  id: string;
  label: string;
  sources: Array<{
    sourceId: string;
    sourceKind: PhysicalSource["kind"];
    coherenceGroupId: string;
    modeCount: number;
    averageAxes: SourceAverageAxis[];
    warnings: string[];
  }>;
  modes: CoherentMode[];
  averageAxes: SourceAverageAxis[];
  warnings: string[];
};

export function compileSourceProgram(input: {
  id: string;
  label: string;
  sources: SourceProgramInput[];
}): CompiledSourceProgram {
  if (input.sources.length === 0) throw new Error("source program requires at least one source");
  const sourceSummaries: CompiledSourceProgram["sources"] = [];
  const warnings: string[] = [];
  const allModes: CoherentMode[] = [];
  const groupIndexMap = new Map<string, number>();
  let nextStatisticalModeIndex = 0;

  for (const entry of input.sources) {
    const compiled = compilePhysicalSourceToCoherentModes(entry.source);
    const averageAxes = mergeAverageAxes(compiled.coherence.averageAxes, entry.averageAxes ?? []);
    const coherenceGroupId = entry.coherenceGroupId ?? `${entry.source.id}:independent`;

    for (const mode of compiled.modes) {
      const globalKey = `${coherenceGroupId}:${mode.statisticalModeIndex}`;
      let globalStatisticalModeIndex = groupIndexMap.get(globalKey);
      if (globalStatisticalModeIndex === undefined) {
        globalStatisticalModeIndex = nextStatisticalModeIndex;
        groupIndexMap.set(globalKey, globalStatisticalModeIndex);
        nextStatisticalModeIndex += 1;
      }
      allModes.push({
        ...mode,
        id: `${entry.source.id}/${mode.id}`,
        statisticalModeIndex: globalStatisticalModeIndex
      });
    }

    sourceSummaries.push({
      sourceId: compiled.sourceId,
      sourceKind: compiled.sourceKind,
      coherenceGroupId,
      modeCount: compiled.modes.length,
      averageAxes,
      warnings: [...compiled.warnings]
    });
    warnings.push(...compiled.warnings.map((warning) => `${entry.source.id}: ${warning}`));
  }

  const averageAxes = mergeAverageAxes(...sourceSummaries.map((summary) => summary.averageAxes));
  if (new Set(allModes.map((mode) => mode.statisticalModeIndex)).size > 1 && averageAxes.length === 0) {
    averageAxes.push("detector-exposure");
    warnings.push("Multiple independent source statistical modes are labelled as detector-exposure averaging.");
  }

  return {
    schema: "emmicro.sources.compiledProgram.v1",
    id: input.id,
    label: input.label,
    sources: sourceSummaries,
    modes: allModes,
    averageAxes,
    warnings: uniqueSorted(warnings)
  };
}

export function sourceProgramContributions(program: CompiledSourceProgram): CoherentFieldContribution[] {
  return program.modes.map((mode) => ({
    id: mode.id,
    statisticalModeIndex: mode.statisticalModeIndex,
    weight: mode.weight,
    electricField: mode.electricField,
    averageAxes: program.averageAxes
  }));
}

export function mergeCompiledSourceSets(input: {
  id: string;
  label: string;
  sourceSets: CompiledSourceModeSet[];
  averageAxes?: SourceAverageAxis[];
}): CompiledSourceProgram {
  return compileSourceProgram({
    id: input.id,
    label: input.label,
    sources: input.sourceSets.map((sourceSet) => ({
      source: sourceSetToMeasuredSource(sourceSet),
      averageAxes: input.averageAxes ?? sourceSet.coherence.averageAxes
    }))
  });
}

function sourceSetToMeasuredSource(sourceSet: CompiledSourceModeSet): PhysicalSource {
  return {
    kind: "measured-illumination",
    id: sourceSet.sourceId,
    label: sourceSet.sourceId,
    referencePlaneId: sourceSet.modes[0]?.referencePlaneId ?? "unknown",
    coherence: sourceSet.coherence.kind,
    averageAxes: sourceSet.coherence.averageAxes,
    samples: sourceSet.modes.map((mode) => ({
      wavelengthM: mode.wavelengthM,
      weight: mode.weight,
      kHat: mode.kHat,
      statisticalModeIndex: mode.statisticalModeIndex,
      polarization: { kind: "jones-sp", s: mode.electricField[0], p: mode.electricField[1] }
    }))
  };
}

function mergeAverageAxes(...axisGroups: SourceAverageAxis[][]): SourceAverageAxis[] {
  return uniqueSorted(axisGroups.flat());
}

function uniqueSorted<T extends string>(values: readonly T[]): T[] {
  return Array.from(new Set(values)).sort();
}
