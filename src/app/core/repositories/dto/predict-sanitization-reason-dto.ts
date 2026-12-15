import { SanitizationPatternType } from "../../models/sanitization-pattern-type";

export interface PredictSanitizationReasonDto {
  selectedText: string;
  patternType: SanitizationPatternType;
}

export interface ReasonPredictResponseDto {
    "reason": string;
}