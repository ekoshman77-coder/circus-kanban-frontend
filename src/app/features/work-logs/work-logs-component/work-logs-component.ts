import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormatMinutesPipe } from '../../../core/shared/pipes/format-minutes/format-minutes-pipe';
import { WorkLogService } from '../../../core/services/todo/worklog/work-log-service';
import { TodoService } from '../../../core/services/todo/todo-service';
import { ProjectService } from '../../../core/services/project/project-service';
import { UserService } from '../../../core/services/user/user-service';
import { TeamService } from '../../../core/services/team/team-service';
import { WorkLog } from '../../../core/models/work-log';

export type TimeFilterOption = 'ALL' | 'TODAY' | 'WEEK' | 'MONTH';
export type MineSortField = 'createdAt' | 'todoTitle' | 'contextLabel' | 'roleType' | 'timeSpentMinutes';
export type SortDirection = 'asc' | 'desc';

export interface EnrichedWorkLog {
  log: WorkLog;
  todoTitle: string;
  milestoneId: string | null;
  milestoneTitle: string | null;
  projectId: string | null;
  projectTitle: string | null;
  isPrivate: boolean;
  contextLabel: string;
  userName: string;
  userInitials: string;
}

@Component({
  selector: 'app-work-logs-mine',
  imports: [CommonModule, FormatMinutesPipe],
  templateUrl: './work-logs-component.html',
  styleUrl: './work-logs-component.css',
})
export class WorkLogMineComponent {
private workLogService = inject(WorkLogService);
  private todoService = inject(TodoService);
  private projectService = inject(ProjectService);
  private userService = inject(UserService);
  private teamService = inject(TeamService);

  // Filter-State für "Meine Logs"
  protected timeFilter = signal<TimeFilterOption>('ALL');
  protected selectedTodoId = signal<string>('ALL');
  protected selectedContextFilter = signal<string>('ALL'); // 'ALL' | 'PRIVATE' | 'milestone:<id>' | 'project:<id>'

  protected sortField = signal<MineSortField>('createdAt');
  protected sortDirection = signal<SortDirection>('desc');

  // Lookup-Maps für schnellen Zugriff
  private todoMap = computed(() => {
    const map = new Map<string, { task: string; milestoneId: string | null }>();
    for (const todo of this.todoService.allTodos()) {
      map.set(todo.id, { task: todo.task, milestoneId: todo.milestoneId ?? null });
    }
    return map;
  });

  private milestoneAndProjectMap = computed(() => {
    const milestoneMap = new Map<string, { milestoneTitle: string; projectId: string; projectTitle: string }>();
    const projectMap = new Map<string, string>();

    for (const project of this.projectService.allProjectsPool()) {
      projectMap.set(project.id, project.title);
      for (const ms of project.milestones ?? []) {
        milestoneMap.set(ms.id, {
          milestoneTitle: ms.title,
          projectId: project.id,
          projectTitle: project.title
        });
      }
    }
    return { milestoneMap, projectMap };
  });

  private memberMap = computed(() => {
    const map = new Map<string, { name: string; initials: string }>();
    for (const member of this.teamService.globalMembersSignal()) {
      const fullName = member.user.fullName || member.user.username || 'Unbekannt';
      map.set(member.user.id, {
        name: fullName,
        initials: member.user.getInitials()
      });
    }
    const current = this.userService.currentUser();
    if (current && !map.has(current.id)) {
      map.set(current.id, {
        name: current.fullName || current.username || 'Ich',
        initials: current.getInitials()
      });
    }
    return map;
  });

  // Alle Logs angereichert mit Todo-, Milestone-, Projekt- und User-Infos
  protected enrichedAllLogs = computed<EnrichedWorkLog[]>(() => {
    const tMap = this.todoMap();
    const { milestoneMap } = this.milestoneAndProjectMap();
    const uMap = this.memberMap();

    return this.workLogService.sortedLogs().map(log => {
      const todoInfo = tMap.get(log.todoId);
      const todoTitle = todoInfo?.task ?? 'Aufgabe';
      const milestoneId = todoInfo?.milestoneId ?? null;

      if (!milestoneId) {
        const userInfo = uMap.get(log.userId);
        return {
          log,
          todoTitle,
          milestoneId: null,
          milestoneTitle: null,
          projectId: null,
          projectTitle: null,
          isPrivate: true,
          contextLabel: 'Privat',
          userName: userInfo?.name ?? 'Unbekannt',
          userInitials: userInfo?.initials ?? '?'
        };
      }

      const msInfo = milestoneMap.get(milestoneId);
      const userInfo = uMap.get(log.userId);
      const contextLabel = msInfo
        ? `${msInfo.projectTitle} · ${msInfo.milestoneTitle}`
        : 'Milestone';

      return {
        log,
        todoTitle,
        milestoneId,
        milestoneTitle: msInfo?.milestoneTitle ?? null,
        projectId: msInfo?.projectId ?? null,
        projectTitle: msInfo?.projectTitle ?? null,
        isPrivate: false,
        contextLabel,
        userName: userInfo?.name ?? 'Unbekannt',
        userInitials: userInfo?.initials ?? '?'
      };
    });
  });

  // Nur meine eigenen Logs
  protected myEnrichedLogs = computed<EnrichedWorkLog[]>(() => {
    const currentUserId = this.userService.getCurrentUserId();
    if (!currentUserId) return [];
    return this.enrichedAllLogs().filter(item => item.log.userId === currentUserId);
  });

  // Optionen für den Todo-Filter (aus meinen eigenen Logs)
  protected myTodoOptions = computed(() => {
    const unique = new Map<string, string>();
    for (const item of this.myEnrichedLogs()) {
      if (!unique.has(item.log.todoId)) {
        unique.set(item.log.todoId, item.todoTitle);
      }
    }
    return Array.from(unique.entries()).map(([id, title]) => ({ id, title }));
  });

  // Optionen für Projekt / Milestone Filter (aus meinen eigenen Logs)
  protected myContextOptions = computed(() => {
    const options: { value: string; label: string }[] = [];
    const seen = new Set<string>();

    for (const item of this.myEnrichedLogs()) {
      if (item.isPrivate) {
        if (!seen.has('PRIVATE')) {
          seen.add('PRIVATE');
          options.push({ value: 'PRIVATE', label: '🔒 Privat' });
        }
      } else if (item.milestoneId && !seen.has(`ms:${item.milestoneId}`)) {
        seen.add(`ms:${item.milestoneId}`);
        options.push({ value: `ms:${item.milestoneId}`, label: `🎯 ${item.contextLabel}` });
      }
    }
    return options;
  });

  // Gefilterte eigene Logs
  protected filteredMyLogs = computed<EnrichedWorkLog[]>(() => {
    const time = this.timeFilter();
    const todoId = this.selectedTodoId();
    const context = this.selectedContextFilter();

    const now = Date.now();
    const startOfToday = new Date().setHours(0, 0, 0, 0);
    const startOfWeek = this.getStartOfWeek(now);
    const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();

    const filtered = this.myEnrichedLogs().filter(item => {
      const createdAt = item.log.createdAt || 0;

      if (time === 'TODAY' && createdAt < startOfToday) return false;
      if (time === 'WEEK' && createdAt < startOfWeek) return false;
      if (time === 'MONTH' && createdAt < startOfMonth) return false;

      if (todoId !== 'ALL' && item.log.todoId !== todoId) return false;

      if (context === 'PRIVATE' && !item.isPrivate) return false;
      if (context.startsWith('ms:')) {
        const targetMsId = context.replace('ms:', '');
        if (item.milestoneId !== targetMsId) return false;
      }

      return true;
    });

    const field = this.sortField();
    const dir = this.sortDirection() === 'asc' ? 1 : -1;

    return filtered.sort((a, b) => {
      let comparison = 0;

      switch (field) {
        case 'timeSpentMinutes':
          comparison = (a.log.timeSpentMinutes || 0) - (b.log.timeSpentMinutes || 0);
          break;
        case 'createdAt':
          comparison = (a.log.createdAt || 0) - (b.log.createdAt || 0);
          break;
        case 'todoTitle':
          comparison = a.todoTitle.localeCompare(b.todoTitle, 'de', { sensitivity: 'base' });
          break;
        case 'contextLabel':
          comparison = a.contextLabel.localeCompare(b.contextLabel, 'de', { sensitivity: 'base' });
          break;
        case 'roleType':
          comparison = (a.log.roleType || '').localeCompare(b.log.roleType || '', 'de', { sensitivity: 'base' });
          break;
      }

      return comparison * dir;
    });
  });

  // KPIs für "Meine Logs"
  protected myFilteredMinutes = computed(() =>
    this.filteredMyLogs().reduce((sum, item) => sum + (item.log.timeSpentMinutes || 0), 0)
  );

  protected hasActiveMyFilters = computed(() =>
    this.timeFilter() !== 'ALL' ||
    this.selectedTodoId() !== 'ALL' ||
    this.selectedContextFilter() !== 'ALL'
  );

  // 🏆 Top-Rolle aus den gefilterten Logs ermitteln
  protected topRoleSummary = computed(() => {
    const logs = this.filteredMyLogs();
    if (logs.length === 0) return { role: '–', minutes: 0 };

    const totals = new Map<string, number>();
    for (const item of logs) {
      const role = item.log.roleType || 'Allgemein';
      totals.set(role, (totals.get(role) ?? 0) + (item.log.timeSpentMinutes || 0));
    }

    let bestRole = '–';
    let bestMinutes = 0;
    for (const [role, mins] of totals.entries()) {
      if (mins > bestMinutes) {
        bestRole = role;
        bestMinutes = mins;
      }
    }
    return { role: bestRole, minutes: bestMinutes };
  })

  protected resetMyFilters(): void {
    this.timeFilter.set('ALL');
    this.selectedTodoId.set('ALL');
    this.selectedContextFilter.set('ALL');
  }

  private getStartOfWeek(timestamp: number): number {
    const date = new Date(timestamp);
    const day = date.getDay(); // 0 = Sonntag, 1 = Montag
    const diff = date.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(date.setDate(diff)).setHours(0, 0, 0, 0);
  }

  protected toggleSort(field: MineSortField): void {
    if (this.sortField() === field) {
      this.sortDirection.update(dir => (dir === 'asc' ? 'desc' : 'asc'));
    } else {
      this.sortField.set(field);
      // Bei Zeit & Datum startet "neueste/höchste zuerst" (desc), bei Texten A-Z (asc)
      this.sortDirection.set(field === 'createdAt' || field === 'timeSpentMinutes' ? 'desc' : 'asc');
    }
  }

  protected getSortIcon(field: MineSortField): string {
    if (this.sortField() !== field) return '↕';
    return this.sortDirection() === 'asc' ? '↑' : '↓';
  }
}