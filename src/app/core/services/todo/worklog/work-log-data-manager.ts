import { inject, Injectable, Signal } from '@angular/core';
import { Observable, of, map, catchError } from 'rxjs';
import { WorkLogStateProvider } from './work-log-state-provider';
import { BaseQueueDataManager } from '../../central-queue/base-queue-data-manager';
import { WorkLogRepository } from '../../../repositories/work-log-repository';
import { QueueHandlerName } from '../../../enums/queue-handler-name';
import { WorkLog } from '../../../models/work-log';
import { generateLocalId } from '../../../shared/constants/id-const';
import { WorkLogPayload } from '../../../models/queue-items/work-log-queue-payload';
import { QueueItem } from '../../../models/queue-items/queue-item';

@Injectable({
  providedIn: 'root'
})
export class WorkLogDataManagerService extends BaseQueueDataManager<WorkLogStateProvider> {
  private workLogRepository = inject(WorkLogRepository);

  public get allWorkLogsPool(): Signal<WorkLog[]> {
    return this.getSignal() as Signal<WorkLog[]>;
  }
  
  constructor() {
    super(QueueHandlerName.WORK_LOG);
  }

  protected override createStateProvider(): WorkLogStateProvider {
    return new WorkLogStateProvider();
  }

  /**
   * 1. UI fordert Logs für ein spezifisches Todo an:
   * - Aus dem lokalen Cache, wenn vorhanden
   * - Einmalig vom Server, wenn der Cache für dieses Todo noch leer ist
   */
  public getWorkLogsForTodo(todoId: string): Observable<WorkLog[]> {
    const currentLogs = this.stateProvider.getState();
    const existingLogsForTodo = currentLogs.filter(log => log.todoId === todoId);

    if (existingLogsForTodo.length > 0) {
      return of(existingLogsForTodo);
    }

    return this.workLogRepository.getWorkLogs(todoId).pipe(
      map(serverLogs => {
        this.stateProvider.applyActionPayload('SET_LOGS_FOR_TODO', { todoId, logs: serverLogs });
        return serverLogs;
      }),
      catchError(err => {
        console.warn(`⚠️ [WorkLogDataManager] Konnte Logs für Todo ${todoId} nicht laden:`, err);
        return of([]);
      })
    );
  }

  /**
   * 2. Neues WorkLog erfassen (Wird vom Service mit dem Domain-Model aufgerufen):
   * - Setzt eine temporäre lokale ID (`local-...`), falls keine vorhanden ist
   * - Macht ein sofortiges Optimistic Update im State
   * - Schiebt die Anfrage in die zentrale Offline-Queue (inkl. displayInfo für die Draft-Box und userId für Delegation)
   */
  public addWorkLog(workLog: WorkLog, todoTitle: string): WorkLog {
    if (!workLog.id || !workLog.id.startsWith('local-')) {
      workLog.id = workLog.id || generateLocalId();
    }

    const payload: WorkLogPayload = {
      id: workLog.id,
      todoId: workLog.todoId,
      timeSpentMinutes: workLog.timeSpentMinutes,
      roleType: workLog.roleType,
      userId: workLog.userId,
      workLog: workLog,
      displayInfo: {
        category: 'Zeit buchen',
        title: todoTitle || 'Arbeitszeit'
      }
    };

    // A) Sofortiges Optimistic Update im State (UI aktualisiert sich augenblicklich)
    this.stateProvider.applyActionPayload('CREATE_WORK_LOG', { workLog });

    // B) In die zentrale Queue einreihen
    this.queueService.enqueue(
      this.serviceName,
      'CREATE_WORK_LOG',
      payload
    );

    return workLog;
  }

  /**
   * 3. Hintergrund-Fetch (läuft, wenn die Queue leer ist):
   * - Holt für alle Todos, die im Cache liegen, die frischen Daten gebatcht ab.
   */
  protected override fetchFromServer(): Observable<void> {
    const currentLogs = this.stateProvider.getState();
    const uniqueTodoIds = Array.from(new Set(currentLogs.map(log => log.todoId)));

    if (uniqueTodoIds.length === 0) {
      return of(void 0);
    }

    return this.workLogRepository.getWorkLogsForTodos(uniqueTodoIds).pipe(
      map(allFetchedLogs => {
        this.stateProvider.applyActionPayload('SET_LOGS', { logs: allFetchedLogs });
        return void 0;
      }),
      catchError(err => {
        console.warn('⚠️ [WorkLogDataManager] Batch-Refresh fehlgeschlagen:', err);
        return of(void 0);
      })
    );
  }

  // ==========================================
  // 4. QUEUE HANDLER IMPLEMENTIERUNG
  // ==========================================

  public override executeQueueItem(item: QueueItem): Observable<any> {
    if (item.action === 'CREATE_WORK_LOG') {
      const payload = item.payload as WorkLogPayload;
      return this.workLogRepository.addWorkLog(payload.todoId, {
        timeSpentMinutes: payload.timeSpentMinutes,
        roleType: payload.roleType,
        userId: payload.userId
      });
    }
    return of(null);
  }

  // Hinweis: handleSuccessResult / ID-Ersatz läuft vollautomatisch über 
  // die Basisklasse, da die Action mit 'CREATE_' beginnt!
  public override rollbackItem(item: QueueItem): void {
    if (item.action === 'CREATE_WORK_LOG') {
      if (item.payload?.id) {
        this.stateProvider.applyActionPayload('REMOVE_WORK_LOG', { id: item.payload.id });
      }
    }
  }
}