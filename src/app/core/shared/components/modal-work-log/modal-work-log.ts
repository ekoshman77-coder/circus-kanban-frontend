import { Component, computed, inject, input, OnInit, output } from '@angular/core';
import { UserService } from '../../../services/user/user-service';
import { WorkLogService } from '../../../services/todo/worklog/work-log-service';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MasterDataService } from '../../../services/admin/master-data-service';
import { WorkLog } from '../../../models/work-log';
import { CommonModule } from '@angular/common';
import { FormatMinutesPipe } from '../../pipes/format-minutes/format-minutes-pipe';

@Component({
  selector: 'app-modal-work-log',
  imports: [ReactiveFormsModule, CommonModule, FormatMinutesPipe],
  templateUrl: './modal-work-log.html',
  styleUrl: './modal-work-log.css',
})
export class ModalWorkLogComponent implements OnInit {

  private userService = inject(UserService);
  private worklogService = inject(WorkLogService);
  private masterDataService = inject(MasterDataService);
  private fb = inject(FormBuilder);

  public todoId = input.required<string>();
  public todoTitle = input.required<string>();

  public close = output<Boolean>();

  protected todoRoles = this.masterDataService.todoRoles;
  protected minutes = Array.from(
    { length: 32 },
    (_, i) => (i + 1) * 15
  );

  ngOnInit(): void {
    this.worklogService.getLogsForTodo(this.todoId());
  }

  public todoWorkLogs = computed(() => {
    const userId = this.userService.getCurrentUserId();
    return this.worklogService.getLogsForTodoAndUser(this.todoId(), userId ?? "")();
  });

  protected totalMinutes = computed(() => {
    return this.todoWorkLogs().reduce((sum, log) => sum + log.timeSpentMinutes, 0);
  });

  public logForm = this.fb.group({
    role: ['', Validators.required],
    minutes: [15, Validators.required]
  });

  protected onSendClicked() {
    if (!this.logForm.valid) {
      return;
    }
    const values = this.logForm.getRawValue();
    const userId = this.userService.getCurrentUserId();
    if (!userId) {
      return;
    }

    const log = new WorkLog({
      todoId: this.todoId(),
      userId,
      timeSpentMinutes: Number(values.minutes) || 0,
      roleType: values.role || '',
      createdAt: Date.now()
    });

    this.worklogService.addWorkLog(log, this.todoTitle());
    this.close.emit(true);
  }

  protected onClose() {
    this.close.emit(false);
  }
}