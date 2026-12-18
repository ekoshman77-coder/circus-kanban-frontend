import { inject, Injectable, computed, Signal } from '@angular/core';
import { WorkLogDataManagerService } from './work-log-data-manager';
import { WorkLog } from '../../../models/work-log';

@Injectable({
  providedIn: 'root'
})
export class WorkLogService {
  private dataManager = inject(WorkLogDataManagerService);

  public readonly allLogs = this.dataManager.allWorkLogsPool;

  public readonly sortedLogs = computed(() => {
    const logs = this.allLogs();
    return [...logs].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  });

  public getLogsForTodo(todoId: string): Signal<WorkLog[]> {
    return computed(() =>
      this.sortedLogs().filter((log) => log.todoId === todoId)
    );
  }

  public getLogsForUser(userId: string): Signal<WorkLog[]> {
    return computed(() =>
      this.sortedLogs().filter((log) => log.userId === userId)
    );
  }

  public getLogsForTodoAndUser(todoId: string, userId: string): Signal<WorkLog[]> {
    return computed(() =>
      this.sortedLogs().filter((log) => log.todoId === todoId && log.userId === userId)
    );
  }

  public addWorkLog(workLog: WorkLog, todoTitle: string): void {
    this.dataManager.addWorkLog(workLog, todoTitle);
  }
}