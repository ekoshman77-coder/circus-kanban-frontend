import { inject, Injectable, Signal, signal } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { map, catchError, finalize } from 'rxjs/operators';
import { BaseQueueDataManager } from '../../central-queue/base-queue-data-manager';
import { TodoRepository } from '../../../repositories/todo-repository';
import { UserService } from '../../user/user-service';
import { ConnectionService } from '../../connection/connection-service';
import { QueueHandlerName } from '../../../enums/queue-handler-name';
import { Todo } from '../../../models/todo';
import { QueueItem } from '../../../models/queue-items/queue-item';
import { AdminTodoFilter } from '../../../repositories/dto/admin-todo-filter';
import { SanitizationFeedbackPayload, TodoAction, TodoSanitizationPayload } from '../../../models/queue-items/todo-queue-payload';
import { SanitizationFeedback } from '../../../models/sanitiziation-feedback';
import { AdminTodosState, AdminTodoStateProvider } from './admin-todo-state-rpovider';
import { ISanitizationFeedbackDTO } from '../../../repositories/dto/senisitive-feedback-dto';

@Injectable({
  providedIn: 'root',
})
export class AdminTodoDataManagerService extends BaseQueueDataManager<AdminTodoStateProvider> {
  private todoRepository = inject(TodoRepository);
  private userService = inject(UserService);

  public connectionService = inject(ConnectionService);

  public activeFilter = signal<AdminTodoFilter | null>(null);
  public isLoading = signal<boolean>(false);

  constructor() {
    super(QueueHandlerName.ADMIN_TODO);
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

public updateTodo(updatedTodo: Todo, options?: { isSanitization?: boolean }): void {
    const isSanitization = Boolean(options?.isSanitization);
    const existingTodo = this.findTodoById(updatedTodo.id);

    if (this.isTodoDeleted(updatedTodo.id) && !isSanitization) {
      console.warn(
        `⚠️ [AdminTodoDataManager] Reguläres Update für gelöschtes Todo "${updatedTodo.id}" blockiert.`
      );
      return;
    }

    const previousTodo = existingTodo ? existingTodo.cloneWith({}) : undefined;
    const taskTitle = updatedTodo.task || existingTodo?.task || 'Unbenanntes Ticket';

    this.stateProvider.applyActionPayload('UPDATE', {
      todo: updatedTodo,
      isSanitization,
    });

    const payload: TodoSanitizationPayload = {
      id: updatedTodo.id,
      todo: updatedTodo,
      previousTodo,
      isSanitization,
      displayInfo: {
        category: isSanitization ? 'Sensible Daten bereinigen' : 'Aufgabe bearbeiten',
        title: taskTitle,
      },
    }

    // Kein Full-List-Snapshot: nur das betroffene Item + vorherigen Stand für gezieltes Rollback mitgeben
    this.queueService.enqueue(this.serviceName, 'UPDATE', payload);
  }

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
      case 'UPDATE': {
        // Update fehlgeschlagen -> nur dieses eine Todo auf den vorherigen Stand zurücksetzen
        const prev = payload.previousTodo;
        if (prev) {
          const restoredTodo = prev instanceof Todo ? prev : Todo.fromJson(prev);
          this.stateProvider.applyActionPayload('UPDATE', {
            todo: restoredTodo,
            isSanitization: true, // Rollback darf den vorherigen Stand auch bei gelöschtem Todo wiederherstellen
          });
        }
        break;
      }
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

public saveSanitizationFeedback(feedbackDto: ISanitizationFeedbackDTO, todoId: string): void {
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
        return this.todoRepository.sendSanitizationFeedback(sanPayload.feedbackDto);
      }
      case 'UPDATE': {
        const updatePayload = payload as TodoSanitizationPayload;
        const todoModel =
          updatePayload.todo instanceof Todo
            ? updatePayload.todo
            : Todo.fromJson(updatePayload.todo);
        return this.todoRepository.updateTodo(todoModel);
      }

      default:
        return throwError(() => new Error(`[AdminTodoDataManager] Unbekannte Action: ${action}`));
    }
  }

}