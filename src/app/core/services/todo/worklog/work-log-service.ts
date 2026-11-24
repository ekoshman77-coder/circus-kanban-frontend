import { inject, Injectable, computed, Signal } from '@angular/core';
import { WorkLogDataManagerService } from './work-log-data-manager';
import { WorkLog } from '../../../models/work-log';

@Injectable({
  providedIn: 'root'
})
export class WorkLogService {
  private dataManager = inject(WorkLogDataManagerService);

  // 1. Das rohe Basis-Signal aller WorkLogs aus dem DataManager
  public readonly allLogs = this.dataManager.allWorkLogsPool;

  // 2. Das zentrale, nach Zeit sortierte Basis-Signal (Neueste zuerst)
  public readonly sortedLogs = computed(() => {
    const logs = this.allLogs();
    return [...logs].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  });

  /**
   * Holt alle Logs für ein spezifisches Todo (automatisch nach Zeit sortiert)
   */
  public getLogsForTodo(todoId: string): Signal<WorkLog[]> {
    return computed(() => 
      this.sortedLogs().filter(log => log.todoId === todoId)
    );
  }

  /**
   * Holt alle Logs eines spezifischen Users (automatisch nach Zeit sortiert)
   */
  public getLogsForUser(userId: string): Signal<WorkLog[]> {
    return computed(() => 
      this.sortedLogs().filter(log => log.userId === userId)
    );
  }

  /**
   * Gefiltert nach Todo UND User (automatisch nach Zeit sortiert)
   */
  public getLogsForTodoAndUser(todoId: string, userId: string): Signal<WorkLog[]> {
    return computed(() => 
      this.sortedLogs().filter(log => log.todoId === todoId && log.userId === userId)
    );
  }

  /**
   * Neues WorkLog erfassen
   */
  public addWorkLog(workLog: WorkLog, todoTitle: string): WorkLog {
    return this.dataManager.addWorkLog(workLog, todoTitle);
  }

  /**
   * Initiales Laden für ein Todo triggern
   */
  public loadLogsForTodo(todoId: string) {
    return this.dataManager.getWorkLogsForTodo(todoId);
  }
}