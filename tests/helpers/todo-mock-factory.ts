import { computed, signal } from '@angular/core';
import { vi } from 'vitest';
import { of } from 'rxjs';
import { Effort, EffortType, Filter, Statistics, TodoService } from '../../src/app/core/services/todo/todo-service';
import { Todo } from '../../src/app/core/models/todo';

export interface MockTodoServiceOverrides {
  initialTodos?: Todo[];
  [key: string]: any;
}

export function createMockTodoService(overrides: MockTodoServiceOverrides = {}) {
  const allTodosPool = signal<Todo[]>(overrides.initialTodos ?? []);
  const filterSignal = signal<Filter>(Filter.ALL);
  const searchQuerySignal = signal<string>('');
  const gamificationState = signal<any>(null);
  const streakState = signal<any>(null);
  const globalError = signal<string | null>(null);
  const latestGamificationResult = signal<any>(null);

  const allTodos = computed(() => allTodosPool());
  const todosSignal = computed(() => allTodosPool());
  const privateTodos = computed(() => allTodos().filter(t => !t.milestoneId));
  const milestoneBoardTodos = computed(() => allTodos());
  const teamTodos = computed(() => allTodos().filter(t => !!t.milestoneId));
  const openTodosOnly = computed(() => todosSignal().filter(t => !t.done));
  const focusedTodos = computed(() => todosSignal());
  const completedTeamHistoryTodos = computed(() => []);
  const userContributionTodos = computed(() => todosSignal());
  const isListEmpty = computed(() => todosSignal().length === 0);
  const filteredFocusedTodos = computed(() => todosSignal());
  const statistics = computed(() => new Statistics());
  const totalEffort = computed(() => new Effort(0, EffortType.OPEN));

  const mock = {
    todosSignal,
    filterSignal,
    searchQuerySignal,
    gamificationState,
    streakState,
    fibonacciSequence: [1, 2, 3, 5, 8, 13, 21, 34],
    globalError,
    latestGamificationResult,
    privateTodos,
    milestoneBoardTodos,
    teamTodos,
    openTodosOnly,
    allTodos,
    focusedTodos,
    completedTeamHistoryTodos,
    userContributionTodos,
    isListEmpty,
    filteredFocusedTodos,
    statistics,
    totalEffort,
    getTodoById: vi.fn((id: string) => allTodosPool().find(t => t.id === id)),
    getQuickPredictions: vi.fn().mockReturnValue(of([])),
    createAndAddTodo: vi.fn(),
    createTodo: vi.fn((todo: Todo) => Todo.fromTodo(todo)),
    addDoneTodo: vi.fn(),
    updateTodo: vi.fn(),
    updateTodoEffort: vi.fn(),
    toggleComplete: vi.fn(),
    addPoint: vi.fn(),
    deleteTodoDirectly: vi.fn(),
    getTodosForMilestone: vi.fn().mockReturnValue([]),
    clearCompletedTodos: vi.fn(),
    clearAllTodos: vi.fn(),
    getAiCategorySuggestion: vi.fn().mockReturnValue(of({ suggestedCategory: '' })),
    getServerCategories: vi.fn().mockReturnValue(of([])),
    resetData: vi.fn(),
    ...overrides
  };

  return mock as unknown as TodoService & typeof mock;
}