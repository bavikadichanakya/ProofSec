import { SecurityAnalysisOrchestrator } from "./SecurityAnalysisOrchestrator";
import { TelemetryRecorder } from "../telemetry/TelemetryRecorder";
import { SemgrepEngine } from "../engines/SemgrepEngine";
import { GeminiProvider } from "../providers/GeminiProvider";
import { LocalCyberRagProvider } from "../providers/LocalCyberRagProvider";
import { FileDiscoveryStage } from "../pipeline/stages/FileDiscoveryStage";
import { StaticAnalysisStage } from "../pipeline/stages/StaticAnalysisStage";
import { AIFallbackAnalysisStage } from "../pipeline/stages/AIFallbackAnalysisStage";
import { EvidenceExtractionStage } from "../pipeline/stages/EvidenceExtractionStage";
import { EvidenceVerificationStage } from "../pipeline/stages/EvidenceVerificationStage";
import { FindingNormalizationStage } from "../pipeline/stages/FindingNormalizationStage";
import { AISecurityAnalysisStage } from "../pipeline/stages/AISecurityAnalysisStage";
import { CanonicalFindingBuilderStage } from "../pipeline/stages/CanonicalFindingBuilderStage";
import { AIProvider } from "../providers/AIProvider";
import { SecurityEnginePlugin } from "../engines/SecurityEnginePlugin";

export class PipelineFactory {
  static createStandardPipeline(telemetry: TelemetryRecorder): SecurityAnalysisOrchestrator {
    const orchestrator = new SecurityAnalysisOrchestrator(telemetry);
    
    // Instantiate concrete providers (In a full DI setup, these would be injected)
    const staticEngine: SecurityEnginePlugin = new SemgrepEngine();
    const aiProvider: AIProvider =
      process.env.AI_PROVIDER === "local"
        ? new LocalCyberRagProvider()
        : new GeminiProvider();

    // Register stages in order
    orchestrator.registerStage(new FileDiscoveryStage());
    orchestrator.registerStage(new StaticAnalysisStage([staticEngine]));
    orchestrator.registerStage(new AIFallbackAnalysisStage(aiProvider));
    orchestrator.registerStage(new EvidenceExtractionStage());
    orchestrator.registerStage(new EvidenceVerificationStage());
    orchestrator.registerStage(new FindingNormalizationStage());
    orchestrator.registerStage(new AISecurityAnalysisStage(aiProvider));
    orchestrator.registerStage(new CanonicalFindingBuilderStage());

    return orchestrator;
  }
}
