import { inject, Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { BaseQueueDataManager } from '../central-queue/base-queue-data-manager';
import { QueueItem } from '../../models/queue-items/queue-item';
import { EmptyStateProvider } from '../central-queue/state-providers/empty-state-provider';
import { PlannerFeedbackPayload, PlannerQueueAction, RetrainPlannerPayload, SnoozePayload } from '../../models/queue-items/planner-queue-payload';
import { QueueHandlerName } from '../../enums/queue-handler-name';
import { AiRepository } from '../../repositories/ai-repository';
import { AcceptAction, AcceptReason, RejectAction, RejectReason } from '../../models/recommendation-actions';
import { FeedbackDecision, PlannerFeedbackDto } from '../../repositories/dto/planner-feedback-dto';
import { generateLocalId } from '../../shared/constants/id-const';

@Injectable({
  providedIn: 'root'
})
export class PlannerDataManagerService extends BaseQueueDataManager<EmptyStateProvider> {
  private aiRepository = inject(AiRepository);

  constructor() {
    super(QueueHandlerName.PLANNER);
  }

  protected override createStateProvider(): EmptyStateProvider {
    return new EmptyStateProvider();
  }

  // ==========================================
  // 🚀 QUEUE HANDLER IMPLEMENTIERUNG
  // ==========================================

  public override executeQueueItem(item: QueueItem): Observable<any> {
    const action = item.action as PlannerQueueAction;

    switch (action) {
      case 'SEND_FEEDBACK': {
        const payload = item.payload as PlannerFeedbackPayload;
        const dto: PlannerFeedbackDto = {
          roundId: payload.roundId,
          todoId: payload.todoId,
          decision: payload.decision,
          reason: payload.reason ?? null
        };
        return this.aiRepository.sendPlannerFeedback(dto);
      }

      case 'SNOOZE_TODO': {
        const payload = item.payload as SnoozePayload;
        const duration = payload.durationInMin;
        const ageInMinutes = (Date.now() - item.timestamp) / 1000 / 60;

        if (ageInMinutes < duration) {
          return this.aiRepository.snoozyTodo(payload.id, duration);
        }
        return of(null);
      }

      case 'RETRAIN_AI': {
        // Ruft den POST-Endpunkt /api/ai/planner/train über das Repository auf
        return this.aiRepository.retrainAi();
      }

      default:
        return throwError((): Error => new Error(`[PlannerDataManager] Unbekannte Action: ${item.action}`));
    }
  }

  // ==========================================
  // 🔄 REHYDRATION PATTERN
  // ==========================================

  protected override fetchRawDataFromServer(): Observable<void> {
    return of(undefined);
  }

  protected override writeFetchedData(_data: unknown): void {}

  // ==========================================
  // 📝 QUEUE AKTIONEN SCHIEBEN
  // ==========================================

  /**
   * 🎯 Schiebt ein explizites Runden-Feedback in die Queue (RoundId kommt direkt aus der UI-Aktion)
   */
  /**
     * 🎯 Schiebt ein Runden-Feedback basierend auf unseren sauberen Actions in die Queue
     */
  public queueFeedback(
    roundId: string,
    todoId: string,
    decision: FeedbackDecision,
    reason?: AcceptReason | RejectReason | null
  ): void {
    const payload: PlannerFeedbackPayload = {
      id: generateLocalId(),
      roundId,
      todoId,
      decision,
      reason: reason ?? null,
      displayInfo: {
        category: 'KI-Planer',
        title: decision === 'ACCEPT' ? 'Aufgabe angenommen' : 'Aufgabe abgelehnt'
      }
    };

    this.queueService.enqueue(this.serviceName, 'SEND_FEEDBACK', payload);
  }

  /**
   * 💤 Schiebt ein Snooze-Event unabhängig von Runden-IDs in die Queue
   */
  public queueSnooze(
    todoId: string,
    durationInMin: number,
    todoTitle?: string
  ): void {
    const payload: SnoozePayload = {
      id: todoId,
      durationInMin,
      displayInfo: {
        category: 'Aufgabe verschieben',
        title: todoTitle
          ? `"${todoTitle}" (${durationInMin} Min.)`
          : `Aufgabe für ${durationInMin} Min. pausieren`
      }
    };

    this.queueService.enqueue(this.serviceName, 'SNOOZE_TODO', payload);
  }

  /**
   * 🎓 Schiebt das Retraining des globalen neuronalen Netzes in die Queue
   */
  public queueRetrainAi(): void {
    const payload: RetrainPlannerPayload = {
      id: 'retrain-global-' + Date.now(),
      displayInfo: {
        category: 'KI-Planer',
        title: 'KI-Weiterbildung'
      }
    };

    this.queueService.enqueue(this.serviceName, 'RETRAIN_AI', payload);
  }

  // ==========================================
  // 🧹 BASE DATA MANAGER OVERRIDES
  // ==========================================

  public override resetData(): void {
    // Kein lokaler State zu bereinigen
  }

  public override checkUnsavedData(): string | null {
    return null;
  }
}