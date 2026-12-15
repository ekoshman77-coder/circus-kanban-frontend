import { SanitizationPatternType } from "../../models/sanitization-pattern-type";

export interface TestSanitizationPatternRequestDto {
  text: string;
  pattern: string;
  patternType: SanitizationPatternType;
}

export interface PatternMatchRangeDto {
  startIndex: number;
  endIndex: number;
}

export interface TestSanitizationPatternResponseDto {
  isValidPattern: boolean;
  validationError: string | null;
  matchCount: number;
  matches: PatternMatchRangeDto[];
  previewText: string;
}