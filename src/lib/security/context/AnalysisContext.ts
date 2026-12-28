import { RawEngineResult } from "../models/RawEngineResult";
import { CanonicalFinding } from "../models/CanonicalFinding";
import { ScanEvent } from "../telemetry/ScanEvent";

export type VerificationStatus = "CONFIRMED" | "LIKELY" | "UNVERIFIED" | "FAILED";

export interface VerifiedEvidence {
  rawResult: RawEngineResult;
  isValid: boolean;
  verificationStatus?: VerificationStatus;
  dataFlowStatus?: "ESTABLISHED" | "NOT_ESTABLISHED";
  reason?: string;
  verifiedTrace: any[];
}

export type SkippedFileReason = "MAX_FILES_LIMIT" | "SIZE_LIMIT" | "BINARY_OR_UNREADABLE";

export interface SkippedFile {
  path: string;
  reason: SkippedFileReason;
}

export class AnalysisContext {
  public repositoryPath: string;
  public files: string[] = [];
  public skippedFiles: SkippedFile[] = [];
  public rawEngineResults: RawEngineResult[] = [];
  public verifiedEvidence: VerifiedEvidence[] = [];
  public canonicalFindings: CanonicalFinding[] = [];
  public scanEvents: ScanEvent[] = [];
  public errors: any[] = [];
  public aiAnalysisResults: any[] = [];
  
  public fileContents: Record<string, string> = {}; 
  public originalFileName: string = "";
  public tempFilePath: string = "";

  constructor(repoPath: string = "", originalFileName: string = "", tempFilePath: string = "") {
    this.repositoryPath = repoPath;
    this.originalFileName = originalFileName;
    this.tempFilePath = tempFilePath;
  }
}
