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

const DEFAULT_TEAM_LOG_DAYS = 60;
const DAY_IN_MS = 24 * 60 * 60 * 1000;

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

  public addWorkLog(workLog: WorkLog, todoTitle: string): void {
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

    this.stateProvider.applyActionPayload('CREATE_WORK_LOG', { workLog });
    this.queueService.enqueue(this.serviceName, 'CREATE_WORK_LOG', payload);
  }

  protected override fetchRawDataFromServer(): Observable<WorkLog[]> {
    console.log('🧪 [WorkLogDataManager] repo da?', !!this.workLogRepository);
    const to = Date.now();
    const from = to - DEFAULT_TEAM_LOG_DAYS * DAY_IN_MS;

    return this.workLogRepository.getTeamWorkLogs({ from, to }).pipe(
      catchError((err) => {
        console.warn('⚠️ [WorkLogDataManager] Team-Logs Fetch fehlgeschlagen:', err);
        return of([]);
      })
    );
  }

  protected override writeFetchedData(logs: WorkLog[]): void {
    this.stateProvider.applyActionPayload('SET_LOGS', { logs });
  }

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

  public override rollbackItem(item: QueueItem): void {
    if (item.action === 'CREATE_WORK_LOG') {
      if (item.payload?.id) {
        this.stateProvider.applyActionPayload('REMOVE_WORK_LOG', { id: item.payload.id });
      }
    }
  }
}