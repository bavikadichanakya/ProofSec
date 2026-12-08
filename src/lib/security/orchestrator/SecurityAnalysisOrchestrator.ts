import { AnalysisContext } from "../context/AnalysisContext";
import { PipelineStage } from "../pipeline/interfaces/PipelineStage";
import { TelemetryRecorder } from "../telemetry/TelemetryRecorder";
import { logger } from "@/lib/logger";

export class SecurityAnalysisOrchestrator {
  private stages: PipelineStage[] = [];

  constructor(private telemetry: TelemetryRecorder) {}

  registerStage(stage: PipelineStage) {
    this.stages.push(stage);
  }

  async run(context: AnalysisContext): Promise<AnalysisContext> {
    logger.info("Starting security analysis pipeline", { stageCount: this.stages.length });

    for (const stage of this.stages) {
      const startMs = Date.now();
      logger.debug("Executing pipeline stage", { stage: stage.name, isCritical: stage.isCritical });
      this.telemetry.record(context, stage.name, "STARTED");

      try {
        await stage.execute(context);
        const durationMs = Date.now() - startMs;
        logger.info("Completed pipeline stage", { stage: stage.name, durationMs });
        this.telemetry.record(context, stage.name, "COMPLETED");
      } catch (error: unknown) {
        const durationMs = Date.now() - startMs;
        const err = error instanceof Error ? error : new Error(String(error));
        logger.error("Pipeline stage failed", err, {
          stage: stage.name,
          isCritical: stage.isCritical,
          durationMs,
        });
        this.telemetry.record(context, stage.name, "FAILED", err.message);
        context.errors.push({ stage: stage.name, error: err, message: err.message });

        if (stage.isCritical) {
          throw new Error(`[Pipeline] Critical stage '${stage.name}' failed: ${err.message}`);
        }
        logger.warn("Non-critical stage failed; continuing pipeline", { stage: stage.name });
      }
    }

    logger.info("Security analysis pipeline complete", {
      findings: context.canonicalFindings.length,
      errors: context.errors.length,
    });
    return context;
  }
}
