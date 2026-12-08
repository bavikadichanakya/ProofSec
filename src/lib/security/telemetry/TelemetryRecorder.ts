import { AnalysisContext } from "../context/AnalysisContext";
import { ScanEvent } from "./ScanEvent";

export class TelemetryRecorder {
  record(context: AnalysisContext, stage: string, status: "STARTED" | "COMPLETED" | "FAILED", payload?: unknown) {
    const event: ScanEvent = {
      id: crypto.randomUUID(),
      timestamp: Date.now(),
      stage,
      status,
      payload
    };
    context.scanEvents.push(event);
  }
}
