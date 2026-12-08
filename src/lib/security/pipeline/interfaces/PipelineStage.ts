import { AnalysisContext } from "../../context/AnalysisContext";

export interface PipelineStage {
    name: string;
    isCritical: boolean;
    execute(context: AnalysisContext): Promise<void>;
}
