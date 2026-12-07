import { Component, computed, effect, inject, input, model, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { WorkLogService } from '../../../core/services/todo/worklog/work-log-service';
import { TeamService } from '../../../core/services/team/team-service';
import { TodoService } from '../../../core/services/todo/todo-service';
import { MasterDataService } from '../../../core/services/admin/master-data-service';
import { UserService } from '../../../core/services/user/user-service';
import { ProjectService } from '../../../core/services/project/project-service';
import { WorkLog } from '../../../core/models/work-log';
import { Todo } from '../../../core/models/todo';
import { FormatMinutesPipe } from '../../../core/shared/pipes/format-minutes/format-minutes-pipe';
import { NotificationService } from '../../../core/services/notification/notification-service';

@Component({
  selector: 'app-work-logs-drawer',
  imports: [ReactiveFormsModule, FormatMinutesPipe],
  templateUrl: './work-logs-drawer-component.html',
  styleUrl: './work-logs-drawer-component.css',
})
export class WorkLogsDrawerComponent {
  private worklogService = inject(WorkLogService);
  private teamService = inject(TeamService);
  private todoService = inject(TodoService);
  private masterDataService = inject(MasterDataService);
  private userService = inject(UserService);
  private projectService = inject(ProjectService);
  private notificationService = inject(NotificationService)
  private fb = inject(FormBuilder);

  userId = input<string>('');
  todoId = input<string>('');
  role = input<string>('');
  projectId = input<string>('');
  milestoneId = input<string>('');

  close = output<boolean>();
  isShown = model<boolean>(false);

  protected todos = this.todoService.teamTodos;
  protected roles = this.masterDataService.todoRoles;
  protected currentUser = this.userService.currentUser;
  protected users = computed(() =>
    this.teamService.globalMembersSignal().map(member => member.user)
  );

  // Schnellauswahl-Werte in Minuten
  protected readonly quickMinutes = [15, 30, 45, 60];
  protected readonly minutes = Array.from({ length: 32 }, (_, i) => (i + 1) * 15);

  startTodoForForm = computed(() =>
    this.todoId() ? this.todos().find(todo => todo.id === this.todoId()) ?? null : null
  );

  startUserForForm = computed(() => {
    const targetId = this.userId() || this.currentUser()?.id;
    if (!targetId) {
      return null;
    }
    return this.users().find(user => user.id === targetId) ?? null;
  });

  filteredTodos = computed(() => {
    if (this.milestoneId()) {
      return this.todos().filter(todo => todo.milestoneId === this.milestoneId());
    }
    if (this.projectId()) {
      const project = this.projectService.allProjectsPool().find(p => p.id === this.projectId());
      if (!project) {
        return this.todos();
      }
      return this.todos().filter(todo => project.milestones.some(mil => todo.milestoneId === mil.id));
    }
    return this.todos();
  });

  protected inputForm = this.fb.group({
    todo: [null as Todo | null, Validators.required],
    user: [this.currentUser(), Validators.required],
    roleType: ['', Validators.required],
    time: [15, [Validators.required, Validators.min(1)]],
  });

  // Macht Formularänderungen für computed() reaktiv
  private formValues = toSignal(this.inputForm.valueChanges, {
    initialValue: this.inputForm.getRawValue(),
  });

  // Ermittelt Projekt & Milestone zur aktuell ausgewählten Aufgabe
  protected selectedTodoContext = computed(() => {
    const selectedTodo = this.formValues().todo;
    if (!selectedTodo?.milestoneId) {
      return null;
    }

    for (const project of this.projectService.allProjectsPool()) {
      const milestone = project.milestones?.find(ms => ms.id === selectedTodo.milestoneId);
      if (milestone) {
        return {
          projectTitle: project.title,
          milestoneTitle: milestone.title,
        };
      }
    }
    return null;
  });

  constructor() {
    effect(() => {
      const isOpen = this.isShown();
      const preselectedTodo = this.startTodoForForm();
      const preselectedUser = this.startUserForForm();
      const preselectedRole = this.role();

      if (!isOpen) {
        return;
      }

      this.inputForm.patchValue({
        ...(preselectedTodo ? { todo: preselectedTodo } : {}),
        ...(preselectedUser ? { user: preselectedUser } : {}),
        ...(preselectedRole ? { roleType: preselectedRole } : {}),
      });
    });
  }

  protected selectQuickTime(minutes: number): void {
    this.inputForm.controls.time.setValue(minutes);
    this.inputForm.controls.time.markAsDirty();
  }

  protected onSubmit(): void {
    if (this.inputForm.invalid) {
      this.inputForm.markAllAsTouched();
      return;
    }

    const data = this.inputForm.getRawValue();

    const selectedTodo = data.todo;
    if (!selectedTodo || selectedTodo.done || selectedTodo.teamStatus === 'DONE') {
      console.warn('⚠️ [WorkLogsDrawer] Geschlossene Todos erlauben keine neuen Work-Logs.');
      this.notificationService.showNotification('Für geschlossene Aufgaben können keine neuen Work-Logs erfasst werden.', 'error')
      return;
    }

    const log = new WorkLog({
      todoId: data.todo?.id ?? '',
      userId: data.user?.id ?? '',
      roleType: data.roleType ?? '',
      timeSpentMinutes: data.time ?? 0,
    });

    this.worklogService.addWorkLog(log, data.todo?.task ?? '');
    this.onClose();
  }

  protected onCancel(): void {
    this.onClose();
  }

  private onClose(): void {
    this.isShown.set(false);
    this.inputForm.reset({
      todo: null,
      user: this.currentUser(),
      roleType: this.role() || '',
      time: 15,
    });
    this.close.emit(true);
  }

  protected toggleDrawer(): void {
    if (this.isShown()) {
      this.onClose();
    } else {
      this.isShown.set(true);
    }
  }
}