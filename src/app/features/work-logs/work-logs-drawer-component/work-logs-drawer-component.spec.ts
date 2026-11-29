import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { WorkLogsDrawerComponent } from './work-logs-drawer-component';

import { WorkLogService } from '../../../core/services/todo/worklog/work-log-service';
import { TodoService } from '../../../core/services/todo/todo-service';
import { ProjectService } from '../../../core/services/project/project-service';
import { TeamService } from '../../../core/services/team/team-service';
import { MasterDataService } from '../../../core/services/admin/master-data-service';
import { createMockWorkLogService } from '@tests/helpers/work-log-sevice-factory';
import { createMockTodoService } from '@tests/helpers/todo-mock-factory';
import { createMockProjectService } from '@tests/helpers/project-service-factory';
import { createMockTeamService } from '@tests/helpers/team-service-factory';
import { createMockMasterDataService } from '@tests/helpers/master-data-service-factory';
import { getCoreTestProviders } from '@tests/helpers/test-providers';

describe('WorkLogsDrawerComponent', () => {
  let component: WorkLogsDrawerComponent;
  let fixture: ComponentFixture<WorkLogsDrawerComponent>;

  const mockWorkLogService = createMockWorkLogService();
  const mockTodoService = createMockTodoService();
  const mockProjectService = createMockProjectService();
  const mockTeamService = createMockTeamService();
  const mockMasterDataService = createMockMasterDataService();

  beforeEach(async () => {
    vi.clearAllMocks();

    await TestBed.configureTestingModule({
      imports: [WorkLogsDrawerComponent],
      providers: [
        ...getCoreTestProviders(),
        { provide: WorkLogService, useValue: mockWorkLogService },
        { provide: TodoService, useValue: mockTodoService },
        { provide: ProjectService, useValue: mockProjectService },
        { provide: TeamService, useValue: mockTeamService },
        { provide: MasterDataService, useValue: mockMasterDataService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(WorkLogsDrawerComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});