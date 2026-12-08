export interface RawEngineResult {
  engine: string;
  ruleId: string;
  file: string;
  line: number;
  endLine?: number;
  message: string;
  severity: string;
  snippet: string;
  cwe?: string;
  owasp?: string;
  extra?: any;
  source?: "STATIC" | "AI_DISCOVERED" | "HYBRID";
  dataFlow?: any[];
  sanitizer?: any;
}
