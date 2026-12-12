import { computed, signal } from '@angular/core';
import { vi } from 'vitest';
import { of } from 'rxjs';
import { AdminTodoService } from '../../src/app/core/services/admin/todos/admin-todo-service';
import { AdminTeamService } from '../../src/app/core/services/admin/admin-team-service';
import { ConnectionService, ConnectionStatus } from '../../src/app/core/services/connection/connection-service';
import { Todo } from '../../src/app/core/models/todo';
import { UserModel } from '../../src/app/core/models/user-model';
import { AdminTodoFilter } from '../../src/app/core/repositories/dto/admin-todo-filter';

export interface MockAdminTodoServiceOverrides {
  initialActiveTodos?: Todo[];
  initialDeletedTodos?: Todo[];
  [key: string]: any;
}

export function createMockAdminTodoService(overrides: MockAdminTodoServiceOverrides = {}) {
  const adminTodosState = signal<{ active: Todo[]; deleted: Todo[] }>({
    active: overrides.initialActiveTodos ?? [],
    deleted: overrides.initialDeletedTodos ?? [],
  });
  const activeTodos = computed(() => adminTodosState().active);
  const deletedTodos = computed(() => adminTodosState().deleted);
  const rawAdminTodos = computed(() => [...activeTodos(), ...deletedTodos()]);
  const isOnline = signal<boolean>(true);
  const isLoading = signal<boolean>(false);
  const activeFilter = signal<AdminTodoFilter | null>(null);
  const departmentOptions = signal<any[]>([]);
  const projectOptions = signal<any[]>([]);
  const userOptions = signal<UserModel[]>([]);
  const hasActiveFilter = computed(() => false);
  const todoStats = computed(() => ({
    total: activeTodos().length,
    completed: activeTodos().filter(t => t.done).length,
    open: activeTodos().filter(t => !t.done).length,
  }));

  const mock = {
    isOnline,
    isLoading,
    activeFilter,
    adminTodosState,
    activeTodos,
    deletedTodos,
    rawAdminTodos,
    departmentOptions,
    projectOptions,
    userOptions,
    hasActiveFilter,
    todoStats,
    applyFilter: vi.fn((filter: AdminTodoFilter) => activeFilter.set(filter)),
    sanitizeTodo: vi.fn(),
    archiveTodo: vi.fn(),
    restoreTodo: vi.fn(),
    saveSanitizationFeedback: vi.fn(),
    checkUnsavedData: vi.fn().mockReturnValue(null),
    resetData: vi.fn(),
    ...overrides,
  };

  return mock as unknown as AdminTodoService & typeof mock;
}
