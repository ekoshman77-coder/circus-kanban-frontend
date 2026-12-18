export interface WorkLogRequest {
  timeSpentMinutes: number;
  roleType: string; // z.B. "DEVELOPER", "REVIEWER", "TESTER", etc.
  userId: string
}

export interface WorkLogResponseItemDto {
  id: string;
  userId: string;
  timeSpentMinutes: number;
  roleType: string;
  createdAt: number;
}

export interface WorkLogResponseDto {
  worklogs: WorkLogResponseItemDto[];
  todoId: string;
}

// Das neue Batch-DTO für das Frontend
export interface WorkLogBatchResponseDto {
  workLogsByTodoId: Record<string, WorkLogResponseItemDto[]>;
}

export interface WorkLogEntryJson {
  id: string;
  userId: string;
  timeSpentMinutes: number;
  roleType: string;
  createdAt: number;
  todoId: string;
}
