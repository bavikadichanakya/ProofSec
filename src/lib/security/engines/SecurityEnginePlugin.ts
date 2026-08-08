import { AnalysisContext } from "../context/AnalysisContext";
import { RawEngineResult } from "../models/RawEngineResult";

export interface SecurityEnginePlugin {
    initialize(): Promise<void>;
    scan(context: AnalysisContext): Promise<RawEngineResult[]>;
    shutdown(): Promise<void>;
}
