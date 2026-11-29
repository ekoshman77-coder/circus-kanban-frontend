import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { WorkLogTeamComponent } from './work-logs-team-component';
import { WorkLogService } from '../../../core/services/todo/worklog/work-log-service';
import { TodoService } from '../../../core/services/todo/todo-service';
import { ProjectService } from '../../../core/services/project/project-service';
import { TeamService } from '../../../core/services/team/team-service';
import { getCoreTestProviders, mockUserService } from '@tests/helpers/test-providers';
import { createMockTodoService } from '@tests/helpers/todo-mock-factory';

describe('WorkLogsTeamComponent', () => {
  let component: WorkLogTeamComponent;
  let fixture: ComponentFixture<WorkLogTeamComponent>;

  const mockWorkLogService = {
    sortedLogs: signal([])
  };

  const mockProjectService = {
    allProjectsPool: signal([])
  };

  const mockTeamService = {
    globalMembersSignal: signal([])
  };

  const mockTodoService = createMockTodoService();

  beforeEach(async () => {
    vi.clearAllMocks();
    mockUserService.currentUser.set({
      id: 'user-123',
      username: 'TestUser',
      fullName: 'Test User',
      getInitials: () => 'TU',
      getColorHash: () => '#3b82f6'
    } as any);

    await TestBed.configureTestingModule({
      imports: [WorkLogTeamComponent],
      providers: [
        ...getCoreTestProviders(),
        { provide: WorkLogService, useValue: mockWorkLogService },
        { provide: TodoService, useValue: mockTodoService },
        { provide: ProjectService, useValue: mockProjectService },
        { provide: TeamService, useValue: mockTeamService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(WorkLogTeamComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});