import { AnalysisContext } from "../context/AnalysisContext";
import { PipelineStage } from "../pipeline/interfaces/PipelineStage";
import { TelemetryRecorder } from "../telemetry/TelemetryRecorder";

export class SecurityAnalysisOrchestrator {
  private stages: PipelineStage[] = [];

  constructor(private telemetry: TelemetryRecorder) {}

  registerStage(stage: PipelineStage) {
    this.stages.push(stage);
  }

  async run(context: AnalysisContext): Promise<AnalysisContext> {
    console.log(`[Pipeline] Starting ${this.stages.length}-stage pipeline.`);

    for (const stage of this.stages) {
      const startMs = Date.now();
      console.log(`[Pipeline] ▶ Stage: ${stage.name} | Critical: ${stage.isCritical}`);
      this.telemetry.record(context, stage.name, "STARTED");

      try {
        await stage.execute(context);
        const durationMs = Date.now() - startMs;
        console.log(`[Pipeline] ✓ Stage: ${stage.name} | Duration: ${durationMs}ms`);
        this.telemetry.record(context, stage.name, "COMPLETED");
      } catch (error: any) {
        const durationMs = Date.now() - startMs;
        const msg = error?.message || String(error);
        console.error(
          JSON.stringify({
            stage: stage.name,
            isCritical: stage.isCritical,
            duration: durationMs,
            error: msg,
            stack: error?.stack,
          })
        );
        this.telemetry.record(context, stage.name, "FAILED", msg);
        context.errors.push({ stage: stage.name, error, message: msg });

        if (stage.isCritical) {
          throw new Error(`[Pipeline] Critical stage '${stage.name}' failed: ${msg}`);
        }
        // Non-critical: log and continue
        console.warn(`[Pipeline] ⚠ Non-critical stage '${stage.name}' failed, continuing pipeline.`);
      }
    }

    console.log(
      `[Pipeline] Complete. Findings: ${context.canonicalFindings.length}. Errors: ${context.errors.length}.`
    );
    return context;
  }
}
