import { SanitizationPatternType } from "./sanitization-pattern-type";

export interface CreatePattern {
  selectedText: string;
  patternType: SanitizationPatternType;
  reason: string;
}