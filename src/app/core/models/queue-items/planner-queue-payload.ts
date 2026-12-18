import { AcceptReason, FeedbackDecision, RejectReason } from "../../repositories/dto/planner-feedback-dto";
import { SnapshotPayload } from "./queue-item";

export type PlannerQueueAction = 'SEND_FEEDBACK' | 'SNOOZE_TODO' | 'RETRAIN_AI';


export interface PlannerFeedbackPayload extends SnapshotPayload {
  roundId: string;
  todoId: string;
  decision: FeedbackDecision;
  reason?: AcceptReason | RejectReason | null;
}

export interface SnoozePayload extends SnapshotPayload {
  // id entspricht der todoId!
  durationInMin: number;
}

export interface RetrainPlannerPayload extends SnapshotPayload {
  // Keine weiteren Spezialfelder nötig, da der Endpunkt parameterlos ist
}