import { SanitizationPatternType } from "../sanitization-pattern-type";
import { SnapshotPayload } from "./queue-item";

export type SanitizationQueueAction = 'CREATE_PATTERN';

export interface CreatePatternPayload extends SnapshotPayload {
  selectedText: string;
  patternType: SanitizationPatternType;
  reason: string;
}