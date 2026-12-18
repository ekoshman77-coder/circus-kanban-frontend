import { computed, signal } from '@angular/core';
import { vi } from 'vitest';
import { WorkLogService } from '../../src/app/core/services/todo/worklog/work-log-service';
import { WorkLog } from '../../src/app/core/models/work-log';

export interface MockWorkLogServiceOverrides {
  initialLogs?: WorkLog[];
  [key: string]: any;
}

export function createMockWorkLogService(overrides: MockWorkLogServiceOverrides = {}) {
  const allLogsPool = signal<WorkLog[]>(overrides.initialLogs ?? []);
  const allLogs = computed(() => allLogsPool());
  const sortedLogs = computed(() =>
    [...allLogs()].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
  );

  const mock = {
    allLogs,
    sortedLogs,
    getLogsForTodo: vi.fn((todoId: string) =>
      computed(() => sortedLogs().filter(log => log.todoId === todoId))
    ),
    getLogsForUser: vi.fn((userId: string) =>
      computed(() => sortedLogs().filter(log => log.userId === userId))
    ),
    getLogsForTodoAndUser: vi.fn((todoId: string, userId: string) =>
      computed(() => sortedLogs().filter(log => log.todoId === todoId && log.userId === userId))
    ),
    addWorkLog: vi.fn(),
    ...overrides
  };

  return mock as unknown as WorkLogService & typeof mock;
}