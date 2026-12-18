import { WorkLogEntryJson } from "../../repositories/dto/work-log-dto";
import { WorkLog } from "../work-log";
import { SnapshotPayload } from "./queue-item";

export type WorkLogAction = 
  'SET_LOGS'
  | 'SET_LOGS_FOR_TODO'
  | "REMOVE_WORK_LOG"
  | 'CREATE_WORK_LOG';

// Snapshot-Payload basierend auf dem generischen SnapshotPayload
export interface WorkLogSnapshotPayload extends SnapshotPayload<WorkLogEntryJson> {}

// Das konkrete Payload für das Hinzufügen einer Arbeitszeit
export interface WorkLogPayload extends WorkLogSnapshotPayload {
  todoId: string;
  timeSpentMinutes: number;
  roleType: string;
  workLog?: WorkLog;
  userId: string;
}