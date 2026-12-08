import { AnalysisContext } from "../../context/AnalysisContext";
import { PipelineStage } from "../interfaces/PipelineStage";
import { SecurityEnginePlugin } from "../../engines/SecurityEnginePlugin";

export class StaticAnalysisStage implements PipelineStage {
    name = "StaticAnalysisStage";
    isCritical = true;

    constructor(private engines: SecurityEnginePlugin[]) {}

    async execute(context: AnalysisContext): Promise<void> {
        for (const engine of this.engines) {
            await engine.initialize();
            const results = await engine.scan(context);
            context.rawEngineResults.push(...results);
            await engine.shutdown();
        }
    }
}
