import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { WorkLogsTabsComponent } from './work-logs-tabs-component';

import { WorkLogService } from '../../../core/services/todo/worklog/work-log-service';
import { TodoService } from '../../../core/services/todo/todo-service';
import { createMockWorkLogService } from '@tests/helpers/work-log-sevice-factory';
import { createMockTodoService } from '@tests/helpers/todo-mock-factory';
import { getCoreTestProviders } from '@tests/helpers/test-providers';

describe('WorkLogsTabsComponent', () => {
  let component: WorkLogsTabsComponent;
  let fixture: ComponentFixture<WorkLogsTabsComponent>;

  const mockWorkLogService = createMockWorkLogService();
  const mockTodoService = createMockTodoService();

  beforeEach(async () => {
    vi.clearAllMocks();

    await TestBed.configureTestingModule({
      imports: [WorkLogsTabsComponent],
      providers: [
        ...getCoreTestProviders(),
        { provide: WorkLogService, useValue: mockWorkLogService },
        { provide: TodoService, useValue: mockTodoService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(WorkLogsTabsComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});