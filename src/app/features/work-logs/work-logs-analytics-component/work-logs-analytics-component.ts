import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormatMinutesPipe } from '../../../core/shared/pipes/format-minutes/format-minutes-pipe';
import { WorkLogService } from '../../../core/services/todo/worklog/work-log-service';
import { TodoService } from '../../../core/services/todo/todo-service';
import { ProjectService } from '../../../core/services/project/project-service';
import { TeamService } from '../../../core/services/team/team-service';
import { UserService } from '../../../core/services/user/user-service';
import { WorkLog } from '../../../core/models/work-log';
import { SortDirection } from '../work-logs-component/work-logs-component';

export type AnalyticsScope = 'MINE' | 'TEAM';
export type AnalyticsTimeFilter = 'ALL' | 'TODAY' | 'WEEK' | 'MONTH';
export type AnalyticsSortField = 'roleType' | 'totalMinutes' | 'logCount' | 'sharePercent';

export interface RoleSummaryRow {
  roleType: string;
  totalMinutes: number;
  logCount: number;
  todoCount: number;
  sharePercent: number;
  topUserName: string | null;
}

@Component({
  selector: 'app-work-log-analytics',
  imports: [CommonModule, FormatMinutesPipe],
  templateUrl: './work-logs-analytics-component.html',
  styleUrl: './work-logs-analytics-component.css',
})
export class WorkLogAnalyticsComponent {
  private workLogService = inject(WorkLogService);
  private todoService = inject(TodoService);
  private projectService = inject(ProjectService);
  private teamService = inject(TeamService);
  private userService = inject(UserService);

  // Filter-State
  protected scope = signal<AnalyticsScope>('MINE');
  protected timeFilter = signal<AnalyticsTimeFilter>('ALL');
  protected selectedProjectId = signal<string>('ALL');
  protected selectedUserId = signal<string>('ALL'); // relevant bei scope === 'TEAM'

  // Sortier-State
  protected sortField = signal<AnalyticsSortField>('totalMinutes');
  protected sortDirection = signal<SortDirection>('desc');

  private todoToProjectMap = computed(() => {
    const milestoneToProject = new Map<string, string>();
    for (const project of this.projectService.allProjectsPool()) {
      for (const ms of project.milestones ?? []) {
        milestoneToProject.set(ms.id, project.id);
      }
    }

    const todoToProject = new Map<string, string>();
    for (const todo of this.todoService.allTodos()) {
      if (todo.milestoneId) {
        const projId = milestoneToProject.get(todo.milestoneId);
        if (projId) todoToProject.set(todo.id, projId);
      }
    }
    return todoToProject;
  });

  private userNameMap = computed(() => {
    const map = new Map<string, string>();
    for (const member of this.teamService.globalMembersSignal()) {
      const u = member.user;
      map.set(u.id, u.fullName || u.username || 'Teammitglied');
    }
    const current = this.userService.currentUser();
    if (current && !map.has(current.id)) {
      map.set(current.id, current.fullName || current.username || 'Ich');
    }
    return map;
  });

  protected projectOptions = computed(() =>
    this.projectService.allProjectsPool().map(p => ({ id: p.id, title: p.title }))
  );

  protected teamMemberOptions = computed(() => {
    const entries = Array.from(this.userNameMap().entries()).map(([id, name]) => ({ id, name }));
    return entries.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  });

  private filteredRawLogs = computed<WorkLog[]>(() => {
    const currentScope = this.scope();
    const currentUserId = this.userService.getCurrentUserId();
    const time = this.timeFilter();
    const projectId = this.selectedProjectId();
    const userId = this.selectedUserId();
    const todoProjMap = this.todoToProjectMap();

    const now = Date.now();
    const startOfToday = new Date().setHours(0, 0, 0, 0);
    const startOfWeek = this.getStartOfWeek(now);
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();

    return this.workLogService.sortedLogs().filter(log => {
      if (currentScope === 'MINE') {
        if (!currentUserId || log.userId !== currentUserId) return false;
      } else if (userId !== 'ALL' && log.userId !== userId) {
        return false;
      }

      const createdAt = log.createdAt || 0;
      if (time === 'TODAY' && createdAt < startOfToday) return false;
      if (time === 'WEEK' && createdAt < startOfWeek) return false;
      if (time === 'MONTH' && createdAt < startOfMonth) return false;

      if (projectId !== 'ALL') {
        const logProjId = todoProjMap.get(log.todoId);
        if (logProjId !== projectId) return false;
      }

      return true;
    });
  });

  protected totalMinutes = computed(() =>
    this.filteredRawLogs().reduce((sum, log) => sum + (log.timeSpentMinutes || 0), 0)
  );

  protected totalLogsCount = computed(() => this.filteredRawLogs().length);

  protected roleRows = computed<RoleSummaryRow[]>(() => {
    const logs = this.filteredRawLogs();
    const totalMins = this.totalMinutes();
    const uNames = this.userNameMap();
    const isTeam = this.scope() === 'TEAM';

    interface Bucket {
      roleType: string;
      totalMinutes: number;
      logCount: number;
      todos: Set<string>;
      userMinutes: Map<string, number>;
    }

    const buckets = new Map<string, Bucket>();

    for (const log of logs) {
      const role = log.roleType || 'Allgemein';
      let bucket = buckets.get(role);
      if (!bucket) {
        bucket = {
          roleType: role,
          totalMinutes: 0,
          logCount: 0,
          todos: new Set<string>(),
          userMinutes: new Map<string, number>(),
        };
        buckets.set(role, bucket);
      }

      const mins = log.timeSpentMinutes || 0;
      bucket.totalMinutes += mins;
      bucket.logCount += 1;
      if (log.todoId) bucket.todos.add(log.todoId);
      bucket.userMinutes.set(log.userId, (bucket.userMinutes.get(log.userId) ?? 0) + mins);
    }

    const rows: RoleSummaryRow[] = Array.from(buckets.values()).map(b => {
      let topUserName: string | null = null;
      if (isTeam) {
        let bestId = '';
        let bestMins = 0;
        for (const [uId, uMins] of b.userMinutes.entries()) {
          if (uMins > bestMins) {
            bestId = uId;
            bestMins = uMins;
          }
        }
        if (bestId) topUserName = uNames.get(bestId) ?? 'Teammitglied';
      }

      const sharePercent = totalMins > 0 ? Math.round((b.totalMinutes / totalMins) * 1000) / 10 : 0;

      return {
        roleType: b.roleType,
        totalMinutes: b.totalMinutes,
        logCount: b.logCount,
        todoCount: b.todos.size,
        sharePercent,
        topUserName,
      };
    });

    const field = this.sortField();
    const dir = this.sortDirection() === 'asc' ? 1 : -1;

    return rows.sort((a, b) => {
      let cmp = 0;
      switch (field) {
        case 'roleType':
          cmp = a.roleType.localeCompare(b.roleType, 'de', { sensitivity: 'base' });
          break;
        case 'totalMinutes':
          cmp = a.totalMinutes - b.totalMinutes;
          break;
        case 'logCount':
          cmp = a.logCount - b.logCount;
          break;
        case 'sharePercent':
          cmp = a.sharePercent - b.sharePercent;
          break;
      }
      return cmp * dir;
    });
  });

  protected topRole = computed<RoleSummaryRow | null>(() => {
    const byTime = [...this.roleRows()].sort((a, b) => b.totalMinutes - a.totalMinutes);
    return byTime[0] ?? null;
  });

  protected hasActiveFilters = computed(() =>
    this.timeFilter() !== 'ALL' ||
    this.selectedProjectId() !== 'ALL' ||
    (this.scope() === 'TEAM' && this.selectedUserId() !== 'ALL')
  );

  protected onScopeChange(newScope: AnalyticsScope): void {
    this.scope.set(newScope);
    if (newScope === 'MINE') {
      this.selectedUserId.set('ALL');
    }
  }

  protected resetFilters(): void {
    this.timeFilter.set('ALL');
    this.selectedProjectId.set('ALL');
    this.selectedUserId.set('ALL');
  }

  protected toggleSort(field: AnalyticsSortField): void {
    if (this.sortField() === field) {
      this.sortDirection.update(d => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortField.set(field);
      this.sortDirection.set(field === 'roleType' ? 'asc' : 'desc');
    }
  }

  protected getSortIcon(field: AnalyticsSortField): string {
    if (this.sortField() !== field) return '↕';
    return this.sortDirection() === 'asc' ? '↑' : '↓';
  }

  private getStartOfWeek(timestamp: number): number {
    const date = new Date(timestamp);
    const day = date.getDay();
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(date.setDate(diff)).setHours(0, 0, 0, 0);
  }
}