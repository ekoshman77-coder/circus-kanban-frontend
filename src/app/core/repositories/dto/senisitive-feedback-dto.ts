import { ISensitiveMatchInit } from '../../models/sensitive-match';

export interface ISanitizationFeedbackItemDTO {
  match: ISensitiveMatchInit;
  feedback: boolean;
}

export interface ISanitizationFeedbackDTO {
  todoId: string;
  feedbacks: ISanitizationFeedbackItemDTO[];
}