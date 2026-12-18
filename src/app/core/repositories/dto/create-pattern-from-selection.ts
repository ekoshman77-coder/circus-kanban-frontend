import { SanitizationPatternType } from "../../models/sanitization-pattern-type";

export interface CreatePatternFromSelectionDto {
  selectedText: string;
  patternType: SanitizationPatternType;
  reason: string;
}