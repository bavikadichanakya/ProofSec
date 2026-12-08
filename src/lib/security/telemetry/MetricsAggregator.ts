import { AnalysisContext } from "../context/AnalysisContext";
import { ScanEvent } from "./ScanEvent";

export interface ScanMetrics {
  filesScanned: number;
  filesIgnored: number;
  findings: number;
  verifiedFindings: number;
  aiFindings: number;
  falsePositivesRemoved: number;
  pipelineDuration: number;
  semgrepDuration: number;
  aiDuration: number;
}

export class MetricsAggregator {
  static calculateMetrics(context: AnalysisContext): ScanMetrics {
    const events = context.scanEvents;
    const t0 = events.length > 0 ? events[0].timestamp : Date.now();
    const tEnd = events.length > 0 ? events[events.length - 1].timestamp : Date.now();

    const staticEvents = events.filter(e => e.stage === 'StaticAnalysisStage');
    const semgrepDuration = staticEvents.length >= 2 ? staticEvents[1].timestamp - staticEvents[0].timestamp : 0;
    
    const aiEvents = events.filter(e => e.stage === 'AISecurityAnalysisStage');
    const aiDuration = aiEvents.length >= 2 ? aiEvents[1].timestamp - aiEvents[0].timestamp : 0;

    return {
      filesScanned: context.files.length || 1,
      filesIgnored: 0,
      findings: context.rawEngineResults.length,
      verifiedFindings: context.verifiedEvidence.filter(e => e.isValid).length,
      aiFindings: context.canonicalFindings.filter(f => f.metadata.source === 'AI_DISCOVERED').length,
      falsePositivesRemoved: context.verifiedEvidence.filter(e => !e.isValid).length,
      pipelineDuration: tEnd - t0,
      semgrepDuration,
      aiDuration
    };
  }
}
