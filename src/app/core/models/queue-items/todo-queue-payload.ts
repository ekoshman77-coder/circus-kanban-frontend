import { ISanitizationFeedbackDTO } from "../../repositories/dto/senisitive-feedback-dto";
import { ITodoJSON } from "../../repositories/dto/todo-json";
import { Todo } from "../todo";
import { SnapshotPayload } from "./queue-item";

export type TodoAction =
  | 'SET_TODOS' 
  | 'CREATE'
  | 'UPDATE'
  | 'DELETE'
  | 'BULK_DELETE_COMPLETED'
  | 'BULK_DELETE_ALL'
  | 'RESTORE'
  | 'SANITIZE_FEEDBACK';

export type AdminTodoAction = 
  | 'SET_TODOS' 
  | 'DELETE'
  | 'RESTORE'
  | 'SANITIZE_FEEDBACK';


export interface TodoSnapshotPayload extends SnapshotPayload<ITodoJSON> {}

export interface TodoPayload extends TodoSnapshotPayload {
  todo: Todo;
}

export interface TodoDeletePayload extends TodoSnapshotPayload {
}

export interface TodoBulkPayload extends TodoSnapshotPayload {
  userId: string;
}

// für AdminTodo

export type TodoArchiveRestorePayload = SnapshotPayload<ITodoJSON>;

export interface TodoSanitizationPayload extends SnapshotPayload<ITodoJSON> {
  todo: Todo;
  previousTodo?: Todo;
  isSanitization?: boolean;
}

export interface SanitizationFeedbackPayload extends SnapshotPayload<ITodoJSON> {
  feedbackDto: ISanitizationFeedbackDTO;
}