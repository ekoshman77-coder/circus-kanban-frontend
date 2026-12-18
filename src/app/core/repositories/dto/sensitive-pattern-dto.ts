import { SanitizationPatternType } from "../../models/sanitization-pattern-type";

export interface SensitivePatternDto {
  id: string;
  patternValue: string;
  patternType: SanitizationPatternType;
  reason: string;
}