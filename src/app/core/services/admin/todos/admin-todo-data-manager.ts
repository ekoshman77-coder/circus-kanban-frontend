import { DestroyRef, inject, Injectable, Signal, signal } from '@angular/core';
import { Observable, of, Subject, throwError } from 'rxjs';
import { map, catchError, finalize, tap, takeUntil } from 'rxjs/operators';
import { BaseQueueDataManager } from '../../central-queue/base-queue-data-manager';
import { TodoRepository } from '../../../repositories/todo-repository';
import { UserService } from '../../user/user-service';
import { ConnectionService } from '../../connection/connection-service';
import { QueueHandlerName } from '../../../enums/queue-handler-name';
import { Todo } from '../../../models/todo';
import { QueueItem } from '../../../models/queue-items/queue-item';
import { AdminTodoFilter } from '../../../repositories/dto/admin-todo-filter';
import { SanitizationFeedbackPayload, TodoAction, TodoSanitizationPayload } from '../../../models/queue-items/todo-queue-payload';
import { AdminTodosState, AdminTodoStateProvider } from './admin-todo-state-rpovider';
import { ISanitizationFeedbackDTO, ISanitizationFeedbackItemDTO } from '../../../repositories/dto/senisitive-feedback-dto';
import { SanitizationDataManager } from '../../ai/sanitization/sanitization-data-manager';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SensitiveMatch } from '../../../models/sensitive-match';

@Injectable({
  providedIn: 'root',
})
export class AdminTodoDataManagerService extends BaseQueueDataManager<AdminTodoStateProvider> {
  private todoRepository = inject(TodoRepository);
  private userService = inject(UserService);
  private sanitizationDataManager = inject(SanitizationDataManager);

  public connectionService = inject(ConnectionService);

  public activeFilter = signal<AdminTodoFilter | null>(null);
  public isLoading = signal<boolean>(false);

  private destroyRef = inject(DestroyRef);
  

  constructor() {
    super(QueueHandlerName.ADMIN_TODO);

    this.sanitizationDataManager.patternCreated$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        setTimeout(() => {
          if (this.queueService.hasPendingItems()) return;
          this.forceFetchFromServer().subscribe({
            error: (err) =>
              console.error('❌ [AdminTodoDataManager] Refresh nach Muster-Erstellung fehlgeschlagen:', err),
          });
        }, 0);
      });
  }

  protected override createStateProvider(): AdminTodoStateProvider {
    return new AdminTodoStateProvider();
  }

  public get adminTodosState(): Signal<AdminTodosState> {
    return this.getSignal() as Signal<AdminTodosState>;
  }

  private findTodoById(id: string): Todo | undefined {
    const state = this.adminTodosState();
    return state.active.find((t) => t.id === id) ?? state.deleted.find((t) => t.id === id);
  }

  private isTodoDeleted(id: string): boolean {
    return this.adminTodosState().deleted.some((t) => t.id === id);
  }

  private getAdminTodoTaskById(id: string): string {
    return this.findTodoById(id)?.task || 'Unbenanntes Ticket';
  }

  // ==========================================
  // FETCH LOGIK
  // ==========================================

  protected override fetchRawDataFromServer(): Observable<any> {
    if (!this.userService.isAdmin()) {
      return of({ active: [], deleted: [] });
    }

    this.isLoading.set(true);

    // Holt den gesamten Admin-Bestand auf einmal (ohne Filter-DTO)
    return this.todoRepository.getAllAdminTodos().pipe(
      catchError((err) => {
        console.error('❌ [AdminTodoDataManager] Fehler beim Laden der Admin-Todos:', err);
        return of({ active: [], deleted: [] });
      }),
      finalize(() => {
        this.isLoading.set(false);
      })
    );
  }

  protected override writeFetchedData(data: any): void {
    // Falls das Backend bereits { active, deleted } liefert, direkt übergeben;
    // falls noch ein einzelnes Array kommt, sauber in `active` schreiben:
    if (data && (Array.isArray(data.active) || Array.isArray(data.deleted))) {
      this.stateProvider.applyActionPayload('SET_TODOS', {
        active: data.active ?? [],
        deleted: data.deleted ?? [],
      });
      return;
    }

    const todos = Array.isArray(data) ? data : [];
    this.stateProvider.applyActionPayload('SET_TODOS', {
      active: todos,
      deleted: [],
    });
  }

  // ==========================================
  // PUBLIC ACTIONS (Optimistic Updates + Queue)
  // ==========================================

  protected override handleWithoutSnapshot(item: QueueItem): void {
    const payload = item.payload as TodoSanitizationPayload
    const id = item.payload?.id;
    if (!id) return;

    switch (item.action) {
      case 'DELETE':
        // Löschen fehlgeschlagen -> zurück von `deleted` nach `active`
        this.stateProvider.applyActionPayload('RESTORE', { id });
        break;
      case 'RESTORE':
        // Wiederherstellen fehlgeschlagen -> zurück von `active` nach `deleted`
        this.stateProvider.applyActionPayload('DELETE', { id });
        break;
    }
  }

  public archiveTodo(id: string): void {
    const taskTitle = this.getAdminTodoTaskById(id);

    // Kein Full-List-Snapshot: Verschiebt von `active` nach `deleted`
    this.stateProvider.applyActionPayload('DELETE', { id });

    this.queueService.enqueue(this.serviceName, 'DELETE', {
      id,
      displayInfo: {
        category: 'Admin-Verwaltung',
        title: `Löschen: ${taskTitle}`,
      },
    });
  }

  public restoreTodo(id: string): void {
    const taskTitle = this.getAdminTodoTaskById(id);

    // Kein Full-List-Snapshot: Verschiebt von `deleted` nach `active`
    this.stateProvider.applyActionPayload('RESTORE', { id });

    this.queueService.enqueue(this.serviceName, 'RESTORE', {
      id,
      displayInfo: {
        category: 'Admin-Verwaltung',
        title: `Wiederherstellen: ${taskTitle}`,
      },
    });
  }

// In AdminTodoDataManagerService:
public saveSanitizationFeedback(
  todoId: string,
  matches: SensitiveMatch[],
  feedbackMap: Map<string, boolean | null>
): void {
  const feedbacks: ISanitizationFeedbackItemDTO[] = [];

  for (const match of matches) {
    const userChoice = feedbackMap.get(match.id);
    if (userChoice !== null && userChoice !== undefined) {
      feedbacks.push({
        match: {
          id: match.id,
          startIndex: match.startIndex,
          endIndex: match.endIndex,
          patternId: match.patternId,
          reason: match.reason,
          isApproved: match.isApproved ?? null,
          source: match.source,
        },
        feedback: userChoice,
      });
    }
  }

  if (feedbacks.length === 0) {
    return;
  }

  const feedbackDto: ISanitizationFeedbackDTO = {
    todoId,
    feedbacks,
  };

  const taskTitle = this.getAdminTodoTaskById(todoId);
  const payload: SanitizationFeedbackPayload = {
    id: todoId,
    feedbackDto,
    displayInfo: {
      category: 'Admin-Verwaltung',
      title: `Sensible Daten prüfen: ${taskTitle}`,
    },
  };

  this.queueService.enqueue(this.serviceName, 'SANITIZE_FEEDBACK', payload);
}

  // ==========================================
  // QUEUE EXECUTION & ROLLBACK OHNE SNAPSHOT
  // ==========================================

  public override executeQueueItem(item: QueueItem): Observable<any> {
    const action = item.action as TodoAction;
    const payload = item.payload;

    switch (action) {
      case 'RESTORE': {
        return this.todoRepository.restoreAdminTodo(payload.id);
      }
      case 'DELETE': {
        return this.todoRepository.deleteTodo(payload.id);
      }
      case 'SANITIZE_FEEDBACK': {
        const sanPayload = payload as SanitizationFeedbackPayload;
        return this.todoRepository.sendSanitizationFeedback(sanPayload.feedbackDto).pipe(
          tap((updatedTodo: Todo) => {
            this.stateProvider.applyActionPayload('SANITIZE_FEEDBACK', { todo: updatedTodo });
          })
        );
      }

      default:
        return throwError(() => new Error(`[AdminTodoDataManager] Unbekannte Action: ${action}`));
    }
  }

}