import { SecurityAnalysisOrchestrator } from './src/lib/security/orchestrator/SecurityAnalysisOrchestrator';
import { TelemetryRecorder } from './src/lib/security/telemetry/TelemetryRecorder';
import { AnalysisContext } from './src/lib/security/context/AnalysisContext';
import { GeminiProvider } from './src/lib/security/providers/GeminiProvider';
import { SemgrepEngine } from './src/lib/security/engines/SemgrepEngine';
import { FileDiscoveryStage } from './src/lib/security/pipeline/stages/FileDiscoveryStage';
import { StaticAnalysisStage } from './src/lib/security/pipeline/stages/StaticAnalysisStage';
import { EvidenceExtractionStage } from './src/lib/security/pipeline/stages/EvidenceExtractionStage';
import { EvidenceVerificationStage } from './src/lib/security/pipeline/stages/EvidenceVerificationStage';
import { FindingNormalizationStage } from './src/lib/security/pipeline/stages/FindingNormalizationStage';
import { AISecurityAnalysisStage } from './src/lib/security/pipeline/stages/AISecurityAnalysisStage';
import { CanonicalFindingBuilderStage } from './src/lib/security/pipeline/stages/CanonicalFindingBuilderStage';
import { AIFallbackAnalysisStage } from './src/lib/security/pipeline/stages/AIFallbackAnalysisStage';
import fs from 'fs';

async function run() {
  const telemetry = new TelemetryRecorder();
  const orchestrator = new SecurityAnalysisOrchestrator(telemetry);
  
  const context = new AnalysisContext('vulnerable-app.js', 'vulnerable-app.js', 'vulnerable-app.js');

  const semgrepEngine = new SemgrepEngine();
  const geminiProvider = new GeminiProvider();

  orchestrator.registerStage(new FileDiscoveryStage());
  orchestrator.registerStage(new StaticAnalysisStage([semgrepEngine]));
  orchestrator.registerStage(new AIFallbackAnalysisStage(geminiProvider));
  orchestrator.registerStage(new EvidenceExtractionStage());
  orchestrator.registerStage(new EvidenceVerificationStage());
  orchestrator.registerStage(new FindingNormalizationStage());
  orchestrator.registerStage(new AISecurityAnalysisStage(geminiProvider));
  orchestrator.registerStage(new CanonicalFindingBuilderStage());

  await orchestrator.run(context);
  
  fs.writeFileSync('final-scan.json', JSON.stringify({
    success: true,
    data: {
      issues: context.canonicalFindings,
      events: context.scanEvents,
      metrics: {}
    }
  }, null, 2));
}

run().then(() => console.log('Done')).catch(console.error);
