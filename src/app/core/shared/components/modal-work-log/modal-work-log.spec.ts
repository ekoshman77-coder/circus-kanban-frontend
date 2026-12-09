import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { vi, describe, it, expect, beforeEach } from 'vitest';
import { ModalWorkLogComponent } from './modal-work-log';
import { WorkLogService } from '../../../services/todo/worklog/work-log-service';
import { MasterDataService } from '../../../services/admin/master-data-service';
import { getCoreTestProviders } from '@tests/helpers/test-providers';

describe('ModalWorkLog', () => {
  let component: ModalWorkLogComponent;
  let fixture: ComponentFixture<ModalWorkLogComponent>;

  const mockWorkLogService = {
    getLogsForTodo: vi.fn().mockReturnValue(signal([])),
    getLogsForTodoAndUser: vi.fn().mockReturnValue(signal([])),
    addWorkLog: vi.fn()
  };

  const mockMasterDataService = {
    todoRoles: signal([])
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    await TestBed.configureTestingModule({
      imports: [ModalWorkLogComponent],
      providers: [
        ...getCoreTestProviders(),
        { provide: WorkLogService, useValue: mockWorkLogService },
        { provide: MasterDataService, useValue: mockMasterDataService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ModalWorkLogComponent);
    fixture.componentRef.setInput('todoId', 'todo-1');
    fixture.componentRef.setInput('todoTitle', 'Test-Aufgabe');
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});