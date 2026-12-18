import { WorkLogAction } from '../../../models/queue-items/work-log-queue-payload';
import { WorkLog } from '../../../models/work-log';
import { ArrayDbStateProvider } from '../../central-queue/state-providers/array-db-state-provider';
import { StoreName } from '../../db-service/db-service';

export class WorkLogStateProvider extends ArrayDbStateProvider<WorkLog> {
  protected override storageKey = '';
  protected override dbStoreName: StoreName = 'teamWorkLogs';
  protected modelStatic = WorkLog;

  constructor() {
    super([]);
  }

  public override applyActionPayload(action: WorkLogAction, payload: any): void {
    switch (action) {
      case 'SET_LOGS': {
        const logs = Array.isArray(payload?.logs)
          ? payload.logs.map((l: any) => (l instanceof WorkLog ? l : WorkLog.fromJson(l)))
          : [];
        this.setRawState(logs);
        break;
      }

      case 'CREATE_WORK_LOG': {
        if (payload?.workLog) {
          const newLog =
            payload.workLog instanceof WorkLog
              ? payload.workLog
              : WorkLog.fromJson(payload.workLog);
          this.addOrUpdateItem(newLog);
        }
        break;
      }

      case 'SET_LOGS_FOR_TODO': {
        if (payload?.todoId && Array.isArray(payload?.logs)) {
          const freshLogs = payload.logs.map((l: any) =>
            l instanceof WorkLog ? l : WorkLog.fromJson(l)
          );
          this.applyAction((items) => [
            ...items.filter((log) => log.todoId !== payload.todoId),
            ...freshLogs,
          ]);
        }
        break;
      }

      case 'REMOVE_WORK_LOG': {
        if (payload?.id) {
          this.applyAction((items) => items.filter((log) => log.id !== payload.id));
        }
        break;
      }
    }
  }
}