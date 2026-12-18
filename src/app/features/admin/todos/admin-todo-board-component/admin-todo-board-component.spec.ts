import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { AdminTodoBoardComponent } from './admin-todo-board-component';
import { AdminTodoService } from '../../../../core/services/admin/todos/admin-todo-service';
import { ConnectionService } from '../../../../core/services/connection/connection-service';
import { AdminTeamService } from '../../../../core/services/admin/admin-team-service';
import { ProjectService } from '../../../../core/services/project/project-service';
import { createMockAdminTodoService } from '@tests/helpers/admin-todo-service-factory';
import { createMockConnectionService } from '@tests/helpers/connection-service-factory';
import { createMockAdminTeamService } from '@tests/helpers/admin-team-service-factory';
import { createMockProjectService } from '@tests/helpers/project-service-factory';

describe('AdminTodoBoardComponent', () => {
  let component: AdminTodoBoardComponent;
  let fixture: ComponentFixture<AdminTodoBoardComponent>;

  const adminTodoServiceMock = createMockAdminTodoService();
  const connectionServiceMock = createMockConnectionService();
  const adminTeamServiceMock = createMockAdminTeamService();
  const projectServiceMock = createMockProjectService();

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminTodoBoardComponent],
      providers: [
        { provide: AdminTodoService, useValue: adminTodoServiceMock },
        { provide: ConnectionService, useValue: connectionServiceMock },
        { provide: AdminTeamService, useValue: adminTeamServiceMock },
        { provide: ProjectService, useValue: projectServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminTodoBoardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});