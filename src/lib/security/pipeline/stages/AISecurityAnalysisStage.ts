import { AnalysisContext } from "../../context/AnalysisContext";
import { PipelineStage } from "../interfaces/PipelineStage";
import { AIProvider, AIAnalysis } from "../../providers/AIProvider";

export class AISecurityAnalysisStage implements PipelineStage {
    name = "AISecurityAnalysisStage";
    isCritical = false;

    constructor(private aiProvider: AIProvider) {}

    async execute(context: AnalysisContext): Promise<void> {
        const validEvidence = context.verifiedEvidence.filter(e => e.isValid);
        
        if (validEvidence.length === 0) return;

        await this.aiProvider.initialize();
        const results = await this.aiProvider.analyze(validEvidence);
        
        context.aiAnalysisResults = results;

        await this.aiProvider.dispose();
    }
}
