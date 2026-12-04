import { inject } from '@angular/core';
import { Todo } from '../../../models/todo';
import { ITodoJSON } from '../../../repositories/dto/todo-json';
import { StateProvider } from '../../central-queue/state-providers/base-state-provider';
import { DbService } from '../../db-service/db-service';
import { TodoAction } from '../../../models/queue-items/todo-queue-payload';

export interface AdminTodosState {
  active: Todo[];
  deleted: Todo[];
}

interface AdminTodosDbRecord {
  id: string;
  active: ITodoJSON[];
  deleted: ITodoJSON[];
}

const ADMIN_TODOS_STATE_KEY = '__admin_todos_state__';
const EMPTY_ADMIN_TODOS_STATE: AdminTodosState = {
  active: [],
  deleted: [],
};

export class AdminTodoStateProvider extends StateProvider<AdminTodosState> {
  protected override storageKey = '';
  private dbService = inject(DbService);
  private hasWrittenFromState = false;

  constructor() {
    super({
      active: [],
      deleted: [],
    });
  }

  public override createSnapshot(): { active: ITodoJSON[]; deleted: ITodoJSON[] } {
    const state = this.getState();
    return {
      active: state.active.map((t) => t.toJson()),
      deleted: state.deleted.map((t) => t.toJson()),
    };
  }

  public override restoreFromSnapshot(snapshot: unknown): void {
    if (!snapshot || typeof snapshot !== 'object') return;
    const snap = snapshot as { active?: ITodoJSON[]; deleted?: ITodoJSON[] };

    this.setRawState({
      active: Array.isArray(snap.active) ? snap.active.map((j) => Todo.fromJson(j)) : [],
      deleted: Array.isArray(snap.deleted) ? snap.deleted.map((j) => Todo.fromJson(j)) : [],
    });
  }

  protected override saveToCache(): void {
    this.hasWrittenFromState = true;
    const snap = this.createSnapshot();
    const record: AdminTodosDbRecord = {
      id: ADMIN_TODOS_STATE_KEY,
      active: snap.active,
      deleted: snap.deleted,
    };

    void this.dbService.put('adminTodos', record).catch((err) => {
      console.warn('⚠️ [AdminTodoStateProvider] Konnte Zwei-Listen-State nicht in IndexedDB speichern:', err);
    });
  }

  public override resetState(): void {
    this.hasWrittenFromState = true;
    void this.dbService.deleteByKey('adminTodos', ADMIN_TODOS_STATE_KEY).catch((err) => {
      console.warn('⚠️ [AdminTodoStateProvider] Konnte State in IndexedDB nicht löschen:', err);
    });
    this.setRawStateWithoutCache({
      active: [...EMPTY_ADMIN_TODOS_STATE.active],
      deleted: [...EMPTY_ADMIN_TODOS_STATE.deleted],
    });
  }

  public override loadFromCache(): void {
    if (!this.dbService) return;

    void this.dbService
      .getByKey<AdminTodosDbRecord>('adminTodos', ADMIN_TODOS_STATE_KEY)
      .then((record) => {
        if (this.hasWrittenFromState || !record) return;

        const restored: AdminTodosState = {
          active: Array.isArray(record.active) ? record.active.map((j) => Todo.fromJson(j)) : [],
          deleted: Array.isArray(record.deleted) ? record.deleted.map((j) => Todo.fromJson(j)) : [],
        };

        this.rawState = restored;
        if (!this.isInShadowMode()) {
          this.uiSignal.set(this.rawState);
        }
      })
      .catch((err) => {
        console.warn('⚠️ [AdminTodoStateProvider] Konnte Cache aus IndexedDB nicht laden:', err);
      });
  }

  public override applyActionPayload(action: string, payload: any): void {
    const todoAction = action as TodoAction;
    const current = this.getState();

    switch (todoAction) {
      case 'SET_TODOS': {
        // Unterstützt sowohl { active, deleted } als auch vorerst ein einzelnes Array `todos`
        if (payload?.active || payload?.deleted) {
          const active = Array.isArray(payload.active)
            ? payload.active.map((t: any) => (t instanceof Todo ? t : Todo.fromJson(t)))
            : [];
          const deleted = Array.isArray(payload.deleted)
            ? payload.deleted.map((t: any) => (t instanceof Todo ? t : Todo.fromJson(t)))
            : [];
          this.setRawState({ active, deleted });
          break;
        }

        const todos = Array.isArray(payload?.todos)
          ? payload.todos.map((t: any) => (t instanceof Todo ? t : Todo.fromJson(t)))
          : [];

        if (payload?.targetGroup === 'deleted') {
          this.setRawState({ active: current.active, deleted: todos });
        } else {
          this.setRawState({ active: todos, deleted: current.deleted });
        }
        break;
      }

      case 'DELETE': {
        // Todo von `active` nach `deleted` verschieben
        const id = payload?.id;
        if (!id) break;

        const todoToMove = current.active.find((t) => t.id === id);
        if (!todoToMove) break;

        this.setRawState({
          active: current.active.filter((t) => t.id !== id),
          deleted: [...current.deleted.filter((t) => t.id !== id), todoToMove],
        });
        break;
      }

      case 'RESTORE': {
        // Todo von `deleted` nach `active` verschieben
        const id = payload?.id;
        if (!id) break;

        const todoToRestore = current.deleted.find((t) => t.id === id);
        if (!todoToRestore) break;

        this.setRawState({
          deleted: current.deleted.filter((t) => t.id !== id),
          active: [...current.active.filter((t) => t.id !== id), todoToRestore],
        });
        break;
      }

      case 'UPDATE': {
        if (!payload?.todo) break;
        const updated = payload.todo instanceof Todo ? payload.todo : Todo.fromJson(payload.todo);
        const isSanitization = Boolean(payload?.isSanitization);

        const inDeleted = current.deleted.some((t) => t.id === updated.id);
        if (inDeleted && !isSanitization) {
          console.warn(
            `⚠️ [AdminTodoStateProvider] Reguläres Update für gelöschtes Todo "${updated.id}" blockiert.`
          );
          break;
        }

        if (inDeleted) {
          this.setRawState({
            active: current.active,
            deleted: this.upsertInArray(current.deleted, updated),
          });
        } else {
          this.setRawState({
            active: this.upsertInArray(current.active, updated),
            deleted: current.deleted,
          });
        }
        break;
      }

      case 'SANITIZE_FEEDBACK': {
        break;
      }
    }
  }

  private upsertInArray(list: Todo[], item: Todo): Todo[] {
    const idx = list.findIndex((t) => t.id === item.id);
    if (idx >= 0) {
      const copy = [...list];
      copy[idx] = item;
      return copy;
    }
    return [...list, item];
  }

  private setRawStateWithoutCache(newState: AdminTodosState): void {
    this.rawState = newState;
    if (!this.isInShadowMode()) {
      this.uiSignal.set(this.rawState);
    }
  }
}