import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TeamBoardComponent } from './team-board-component';
import { TodoService } from '../../../core/services/todo/todo-service';
import { TeamService } from '../../../core/services/team/team-service';
import { ProjectService } from '../../../core/services/project/project-service';
import { FilterService } from '../../../core/services/filter/filter-service';
import { TodoQueryService } from '../../../core/services/todo/todo-query-service';
import { UserService } from '../../../core/services/user/user-service';
import { WorkLogService } from '../../../core/services/todo/worklog/work-log-service';
import { NotificationService } from '../../../core/services/notification/notification-service';
import { ModalManagerService, ModalType } from '../../../core/services/modal-service/modal-manager-service';
import { PlannerService } from '../../../core/services/ai/planner-service';
import { TabNavigationService } from '../tab-navigation-service';
import { signal } from '@angular/core';
import { Todo } from '../../../core/models/todo';
import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { TodoViewModel } from '../../../core/viewmodel/todo-view-model';
import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('TeamBoardComponent (Erweiterte Business-Regeln)', () => {
  let component: TeamBoardComponent;
  let fixture: ComponentFixture<TeamBoardComponent>;

  let mockTodoService: any;
  let mockTeamService: any;
  let mockProjectService: any;
  let mockFilterService: any;
  let mockTodoQueryService: any;
  let mockUserService: any;
  let mockWorkLogService: any;
  let mockNotificationService: any;
  let mockModalManager: any;
  let mockPlannerService: any;
  let mockNavigationService: any;

  beforeEach(async () => {
    mockTodoService = {
      teamTodos: signal<Todo[]>([]),
      updateTodo: vi.fn(),
      toggleComplete: vi.fn()
    };

    mockTeamService = {
      currentProjectMembersSignal: signal([]),
      currentProjectId: signal('project-123'),
      setCurrentProject: vi.fn(),
      hasPermission: vi.fn().mockReturnValue(true)
    };

    mockProjectService = {
      activeProjectId: signal<string | null>(null),
      currentProjectMembersSignal: signal([]),
      setActiveMilestoneId: vi.fn(),
      setActiveProjectId: vi.fn()
    };

    mockFilterService = {
      setInitialCategory: vi.fn(),
      searchTerm: signal('')
    };

    mockTodoQueryService = {
      getProjectIdByMilestoneId: vi.fn().mockReturnValue('project-123'),
      getTodosForProject: vi.fn().mockReturnValue([])
    };

    mockUserService = {
      getCurrentUserId: vi.fn().mockReturnValue('user-admin')
    };

    mockWorkLogService = {
      getLogsForTodo: vi.fn().mockReturnValue(signal([]))
    };

    mockNotificationService = {
      showActionNotification: vi.fn()
    };

    mockModalManager = {
      open: vi.fn()
    };

    mockPlannerService = {
      openPlannerModal: vi.fn()
    };

    mockNavigationService = {
      currentNavigationState: signal(null)
    };

    await TestBed.configureTestingModule({
      imports: [TeamBoardComponent],
      providers: [
        { provide: TodoService, useValue: mockTodoService },
        { provide: TeamService, useValue: mockTeamService },
        { provide: ProjectService, useValue: mockProjectService },
        { provide: FilterService, useValue: mockFilterService },
        { provide: TodoQueryService, useValue: mockTodoQueryService },
        { provide: UserService, useValue: mockUserService },
        { provide: WorkLogService, useValue: mockWorkLogService },
        { provide: NotificationService, useValue: mockNotificationService },
        { provide: ModalManagerService, useValue: mockModalManager },
        { provide: PlannerService, useValue: mockPlannerService },
        { provide: TabNavigationService, useValue: mockNavigationService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TeamBoardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  describe('Spalten-Workflows & Zuweisungen', () => {
    let testTodo: Todo;
    let testViewModel: TodoViewModel;

    beforeEach(() => {
      testTodo = new Todo({
        id: 'task-zirkus',
        task: 'Jonglieren üben',
        teamStatus: 'OPEN',
        assignedUserId: null
      });
      testViewModel = new TodoViewModel(testTodo, false, true, true);
    });

    it('sollte beim Schieben nach REVIEW den Status setzen und die Zuweisung löschen', () => {
      testTodo.assignedUserId = 'developer-elena';
      testTodo.teamStatus = 'IN_PROGRESS';

      const fakeEvent = {
        previousContainer: { data: [testViewModel], id: 'column-progress-list' },
        container: { id: 'column-review-list' },
        previousIndex: 0,
        currentIndex: 0
      } as unknown as CdkDragDrop<TodoViewModel[]>;

      component.onTodoDropped(fakeEvent);

      const updatedTodo = mockTodoService.updateTodo.mock.calls[0][0] as Todo;

      expect(updatedTodo.teamStatus).toBe('REVIEW');
      expect(updatedTodo.assignedUserId).toBeNull();
    });

    it('sollte beim Schieben nach IN_PROGRESS den aktuellen User zuweisen, wenn noch niemand zugewiesen ist', () => {
      testTodo.assignedUserId = null;
      testTodo.teamStatus = 'REVIEW';

      const fakeEvent = {
        previousContainer: { data: [testViewModel], id: 'column-review-list' },
        container: { id: 'column-progress-list' },
        previousIndex: 0,
        currentIndex: 0
      } as unknown as CdkDragDrop<TodoViewModel[]>;

      component.onTodoDropped(fakeEvent);

      const updatedTodo = mockTodoService.updateTodo.mock.calls[0][0] as Todo;

      expect(updatedTodo.teamStatus).toBe('IN_PROGRESS');
      expect(updatedTodo.assignedUserId).toBe('user-admin');
    });

    it('sollte die Zuweisung löschen, wenn das Ticket nach OPEN geschoben wird', () => {
      testTodo.assignedUserId = 'developer-elena';
      testTodo.teamStatus = 'IN_PROGRESS';

      const fakeEventToOpen = {
        previousContainer: { data: [testViewModel], id: 'column-progress-list' },
        container: { id: 'column-open-list' },
        previousIndex: 0,
        currentIndex: 0
      } as unknown as CdkDragDrop<TodoViewModel[]>;

      component.onTodoDropped(fakeEventToOpen);

      const updatedTodo = mockTodoService.updateTodo.mock.calls[0][0] as Todo;
      expect(updatedTodo.teamStatus).toBe('OPEN');
      expect(updatedTodo.assignedUserId).toBeNull();
    });
  });

  describe('DONE-Workflow & WorkLogs', () => {
    it('sollte beim Verschieben nach DONE ohne vorhandene Logs das WorkLog-Modal öffnen', () => {
      mockWorkLogService.getLogsForTodo.mockReturnValue(signal([]));

      const doneTodo = new Todo({
        id: 'task-done',
        task: 'Popcorn-Maschine reinigen',
        teamStatus: 'REVIEW',
        assignedUserId: 'developer-elena'
      });
      const doneViewModel = new TodoViewModel(doneTodo, false, true, true);

      const fakeEvent = {
        previousContainer: { data: [doneViewModel], id: 'column-review-list' },
        container: { id: 'column-done-list' },
        previousIndex: 0,
        currentIndex: 0
      } as unknown as CdkDragDrop<TodoViewModel[]>;

      component.onTodoDropped(fakeEvent);

      expect(mockModalManager.open).toHaveBeenCalledWith(
        ModalType.WORK_LOG,
        { todoId: 'task-done', todoTitle: 'Popcorn-Maschine reinigen' },
        expect.any(Function)
      );
    });

    it('sollte beim Verschieben nach DONE mit vorhandenen Logs eine Erinnerungs-Notification anzeigen', () => {
      mockWorkLogService.getLogsForTodo.mockReturnValue(signal([{ id: 'log-1', userId: 'developer-elena' }]));

      const doneTodo = new Todo({
        id: 'task-done-logs',
        task: 'Manege fegen',
        teamStatus: 'REVIEW'
      });
      const doneViewModel = new TodoViewModel(doneTodo, false, true, true);

      const fakeEvent = {
        previousContainer: { data: [doneViewModel], id: 'column-review-list' },
        container: { id: 'column-done-list' },
        previousIndex: 0,
        currentIndex: 0
      } as unknown as CdkDragDrop<TodoViewModel[]>;

      component.onTodoDropped(fakeEvent);

      expect(mockNotificationService.showActionNotification).toHaveBeenCalled();
    });
  });
});