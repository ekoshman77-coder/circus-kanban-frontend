import { Component, computed, inject, signal } from '@angular/core';
import { WorkLog } from '../../../core/models/work-log';
import { CommonModule } from '@angular/common';
import { FormatMinutesPipe } from '../../../core/shared/pipes/format-minutes/format-minutes-pipe';
import { WorkLogService } from '../../../core/services/todo/worklog/work-log-service';
import { TodoService } from '../../../core/services/todo/todo-service';
import { ProjectService } from '../../../core/services/project/project-service';
import { TeamService } from '../../../core/services/team/team-service';
import { UserService } from '../../../core/services/user/user-service';
import { SortDirection } from '../work-logs-component/work-logs-component';
import { WorkLogsDrawerComponent } from '../work-logs-drawer-component/work-logs-drawer-component';
import { StopwatchIconComponent } from '../../../core/shared/icons/stop-watch/stop-watch-icon';

export type TaskStatusFilter = 'ALL' | 'OPEN' | 'DONE';
export type TeamSortField = 'createdAt' | 'userName' | 'todoTitle' | 'projectTitle' | 'roleType' | 'timeSpentMinutes';

export interface EnrichedTeamWorkLog {
  log: WorkLog;
  todoTitle: string;
  todoDone: boolean;
  todoCompletedAt: number | null;
  milestoneId: string;
  milestoneTitle: string;
  projectId: string;
  projectTitle: string;
  departmentId: string;
  departmentName: string;
  userName: string;
  userInitials: string;
  userColor: string;
};

@Component({
  selector: 'app-work-logs-team',
  imports: [CommonModule, FormatMinutesPipe, WorkLogsDrawerComponent, StopwatchIconComponent],
  templateUrl: './work-logs-team-component.html',
  styleUrl: './work-logs-team-component.css',
})
export class WorkLogTeamComponent {
  private workLogService = inject(WorkLogService);
  private todoService = inject(TodoService);
  private projectService = inject(ProjectService);
  private teamService = inject(TeamService);
  private userService = inject(UserService);

  // Filter-State
  protected selectedScope = signal<string>('ALL'); // 'ALL' | 'project:<id>' | 'dept:<id>'
  protected statusFilter = signal<TaskStatusFilter>('ALL');
  protected completedFrom = signal<string>(''); // YYYY-MM-DD
  protected completedTo = signal<string>('');   // YYYY-MM-DD
  protected selectedUserId = signal<string>('ALL');

  isDrawerOpen = signal(false);

  protected selectedTodoId = signal<string>('');
  protected selectedRole = signal<string>('');
  protected selectedDrawerUserId = signal<string>('');

  protected drawerProjectId = computed(() => {
    const scope = this.selectedScope();
    return scope.startsWith('project:') ? scope.replace('project:', '') : '';
  });

protected drawerUserId = computed(() => {
  if (this.selectedDrawerUserId()) {
    return this.selectedDrawerUserId();
  }
  const userId = this.selectedUserId();
  return userId !== 'ALL' ? userId : '';
});

  // Sortier-State
  protected sortField = signal<TeamSortField>('createdAt');
  protected sortDirection = signal<SortDirection>('desc');

  // Lookup: Todos
  private todoMap = computed(() => {
    const map = new Map<string, { task: string; milestoneId: string | null; done: boolean; completedAt: number | null }>();
    for (const todo of this.todoService.allTodos()) {
      map.set(todo.id, {
        task: todo.task,
        milestoneId: todo.milestoneId ?? null,
        done: todo.done,
        completedAt: todo.completedAt ?? null
      });
    }
    return map;
  });

  // Lookup: Milestones -> Projekte & Abteilungen
  private projectLookup = computed(() => {
    const milestoneMap = new Map<string, {
      milestoneTitle: string;
      projectId: string;
      projectTitle: string;
      departmentId: string;
    }>();

    for (const project of this.projectService.allProjectsPool()) {
      for (const ms of project.milestones ?? []) {
        milestoneMap.set(ms.id, {
          milestoneTitle: ms.title,
          projectId: project.id,
          projectTitle: project.title,
          departmentId: project.departmentId || ''
        });
      }
    }
    return milestoneMap;
  });

  // Lookup: Teammitglieder & Abteilungsnamen
  private memberAndDeptLookup = computed(() => {
    const memberMap = new Map<string, { name: string; initials: string; color: string }>();
    const deptNameMap = new Map<string, string>();

    for (const member of this.teamService.globalMembersSignal()) {
      const u = member.user;
      memberMap.set(u.id, {
        name: u.fullName || u.username || 'Unbekannt',
        initials: u.getInitials(),
        color: u.getColorHash()
      });
      if (u.department?.id && u.department?.name) {
        deptNameMap.set(u.department.id, u.department.name);
      }
    }

    const current = this.userService.currentUser();
    if (current) {
      if (!memberMap.has(current.id)) {
        memberMap.set(current.id, {
          name: current.fullName || current.username || 'Ich',
          initials: current.getInitials(),
          color: current.getColorHash()
        });
      }
      if (current.department?.id && current.department?.name) {
        deptNameMap.set(current.department.id, current.department.name);
      }
    }

    return { memberMap, deptNameMap };
  });

  // Alle Team-Logs (nur Aufgaben, die zu einem Milestone/Projekt gehören)
  protected teamLogs = computed<EnrichedTeamWorkLog[]>(() => {
    const tMap = this.todoMap();
    const msMap = this.projectLookup();
    const { memberMap, deptNameMap } = this.memberAndDeptLookup();

    const result: EnrichedTeamWorkLog[] = [];

    for (const log of this.workLogService.sortedLogs()) {
      const todoInfo = tMap.get(log.todoId);
      if (!todoInfo?.milestoneId) continue; // Private Todos ausblenden

      const msInfo = msMap.get(todoInfo.milestoneId);
      if (!msInfo) continue;

      const userInfo = memberMap.get(log.userId);
      const deptName = deptNameMap.get(msInfo.departmentId) || msInfo.departmentId || 'Allgemein';

      result.push({
        log,
        todoTitle: todoInfo.task,
        todoDone: todoInfo.done,
        todoCompletedAt: todoInfo.completedAt,
        milestoneId: todoInfo.milestoneId,
        milestoneTitle: msInfo.milestoneTitle,
        projectId: msInfo.projectId,
        projectTitle: msInfo.projectTitle,
        departmentId: msInfo.departmentId,
        departmentName: deptName,
        userName: userInfo?.name ?? 'Teammitglied',
        userInitials: userInfo?.initials ?? '?',
        userColor: userInfo?.color ?? '#cbd5e1'
      });
    }

    return result;
  });

  // Dropdown-Optionen: Projekte & Abteilungen
  protected projectOptions = computed(() =>
    this.projectService.allProjectsPool().map(p => ({ id: p.id, title: p.title }))
  );

  protected departmentOptions = computed(() => {
    const seen = new Map<string, string>();
    const { deptNameMap } = this.memberAndDeptLookup();
    for (const project of this.projectService.allProjectsPool()) {
      if (project.departmentId && !seen.has(project.departmentId)) {
        seen.set(project.departmentId, deptNameMap.get(project.departmentId) || project.departmentId);
      }
    }
    return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
  });

  // Dropdown-Optionen: Beteiligte Teammitglieder
  protected memberOptions = computed(() => {
    const seen = new Map<string, string>();
    for (const item of this.teamLogs()) {
      if (!seen.has(item.log.userId)) {
        seen.set(item.log.userId, item.userName);
      }
    }
    return Array.from(seen.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
  });

  // Gefilterte + sortierte Team-Logs
  protected filteredTeamLogs = computed<EnrichedTeamWorkLog[]>(() => {
    const scope = this.selectedScope();
    const status = this.statusFilter();
    const fromStr = this.completedFrom();
    const toStr = this.completedTo();
    const userId = this.selectedUserId();

    const fromTs = fromStr ? new Date(`${fromStr}T00:00:00`).getTime() : null;
    const toTs = toStr ? new Date(`${toStr}T23:59:59.999`).getTime() : null;

    const filtered = this.teamLogs().filter(item => {
      if (scope.startsWith('project:')) {
        if (item.projectId !== scope.replace('project:', '')) return false;
      } else if (scope.startsWith('dept:')) {
        if (item.departmentId !== scope.replace('dept:', '')) return false;
      }

      if (userId !== 'ALL' && item.log.userId !== userId) return false;

      if (status === 'OPEN' && item.todoDone) return false;
      if (status === 'DONE' && !item.todoDone) return false;

      // Datumsfilter für erledigte Aufgaben
      if (fromTs !== null || toTs !== null) {
        if (!item.todoDone || !item.todoCompletedAt) return false;
        if (fromTs !== null && item.todoCompletedAt < fromTs) return false;
        if (toTs !== null && item.todoCompletedAt > toTs) return false;
      }

      return true;
    });

    const field = this.sortField();
    const dir = this.sortDirection() === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      let comparison = 0;
      switch (field) {
        case 'timeSpentMinutes':
          comparison = (a.log.timeSpentMinutes || 0) - (b.log.timeSpentMinutes || 0);
          break;
        case 'createdAt':
          comparison = (a.log.createdAt || 0) - (b.log.createdAt || 0);
          break;
        case 'userName':
          comparison = a.userName.localeCompare(b.userName, 'de', { sensitivity: 'base' });
          break;
        case 'todoTitle':
          comparison = a.todoTitle.localeCompare(b.todoTitle, 'de', { sensitivity: 'base' });
          break;
        case 'projectTitle':
          comparison = `${a.projectTitle} ${a.milestoneTitle}`.localeCompare(
            `${b.projectTitle} ${b.milestoneTitle}`,
            'de',
            { sensitivity: 'base' }
          );
          break;
        case 'roleType':
          comparison = (a.log.roleType || '').localeCompare(b.log.roleType || '', 'de', { sensitivity: 'base' });
          break;
      }
      return comparison * dir;
    });
  });

  // Team-KPIs
  protected teamFilteredMinutes = computed(() =>
    this.filteredTeamLogs().reduce((sum, item) => sum + (item.log.timeSpentMinutes || 0), 0)
  );

  protected activeContributorsCount = computed(() =>
    new Set(this.filteredTeamLogs().map(item => item.log.userId)).size
  );

  protected completedTasksCount = computed(() =>
    new Set(this.filteredTeamLogs().filter(item => item.todoDone).map(item => item.log.todoId)).size
  );

  protected hasActiveFilters = computed(() =>
    this.selectedScope() !== 'ALL' ||
    this.statusFilter() !== 'ALL' ||
    this.completedFrom() !== '' ||
    this.completedTo() !== '' ||
    this.selectedUserId() !== 'ALL'
  );

  protected onStatusChange(newStatus: TaskStatusFilter): void {
    this.statusFilter.set(newStatus);
    if (newStatus === 'OPEN') {
      this.completedFrom.set('');
      this.completedTo.set('');
    }
  }

  protected resetFilters(): void {
    this.selectedScope.set('ALL');
    this.statusFilter.set('ALL');
    this.completedFrom.set('');
    this.completedTo.set('');
    this.selectedUserId.set('ALL');
  }

  protected toggleSort(field: TeamSortField): void {
    if (this.sortField() === field) {
      this.sortDirection.update(dir => (dir === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortField.set(field);
      this.sortDirection.set(field === 'createdAt' || field === 'timeSpentMinutes' ? 'desc' : 'asc');
    }
  }

  protected getSortIcon(field: TeamSortField): string {
    if (this.sortField() !== field) return '↕';
    return this.sortDirection() === 'asc' ? '↑' : '↓';
  }

  protected openDrawerForLog(item: EnrichedTeamWorkLog): void {
    this.selectedTodoId.set(item.log.todoId);
    this.selectedRole.set(item.log.roleType || '');
    this.selectedDrawerUserId.set(item.log.userId || '');
    this.isDrawerOpen.set(true);
  }

  protected onDrawerClosed(open: boolean) {
    console.log("Close drawer: ", this.isDrawerOpen())
    if (this.isDrawerOpen()) {
      return
    }
    this.selectedTodoId.set('');
    this.selectedRole.set('');
    this.selectedDrawerUserId.set('');
  }
}