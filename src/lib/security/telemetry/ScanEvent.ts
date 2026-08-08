export interface ScanEvent {
    id: string;
    timestamp: number;
    stage: string;
    status: "STARTED" | "COMPLETED" | "FAILED";
    payload?: unknown;
}
