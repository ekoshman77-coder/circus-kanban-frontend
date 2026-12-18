export type FeedbackDecision = 'ACCEPT' | 'REJECT';

export type AcceptReason =
  | 'select_easy'
  | 'select_ontime'
  | 'select_motivated'
  | 'select_important';

export type RejectReason =
  | 'no_motivation'
  | 'too_heavy'
  | 'too_long'
  | 'snooze';

export interface PlannerFeedbackDto {
  roundId: string;
  todoId: string;
  decision: FeedbackDecision;
  reason?: AcceptReason | RejectReason | null;
}