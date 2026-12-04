import { inject, Injectable, computed, signal } from '@angular/core';
import { AdminTodoDataManagerService } from './admin-todo-data-manager';
import { BaseDataManager } from '../../abstract-base-data-manager/base-data-manager';
import { DepartmentService } from '../department-service';
import { AdminProjectService } from '../projects/admin-project-service';
import { AdminTeamService } from '../admin-team-service';
import { AdminTodoFilter } from '../../../repositories/dto/admin-todo-filter';
import { SensitiveMatch } from '../../../models/sensitive-match';
import { SanitizationFeedback } from '../../../models/sanitiziation-feedback';
import { SanitizationDataManager } from '../../ai/sanitization/sanitization-data-manager';

@Injectable({
  providedIn: 'root'
})
export class AdminTodoService extends BaseDataManager {
  private adminDataManager = inject(AdminTodoDataManagerService);

  // 🔗 Fassaden-Services für die Dropdowns einbinden
  private departmentService = inject(DepartmentService);
  private adminProjectService = inject(AdminProjectService);
  private adminTeamService = inject(AdminTeamService);
  private sanitizationDataManager = inject(SanitizationDataManager);

  // 🎛️ Öffentliche Signals & Status für die UI
  public readonly isOnline = this.adminDataManager.connectionService.isOnline;
  public readonly isLoading = this.adminDataManager.isLoading;

  // Lokaler Filter-Signal im Service/UI-Kontext (anstatt DataManager.applyFilter)
  public readonly activeFilter = signal<AdminTodoFilter | null>(null);

  // 📋 Reflektiert die Zwei-Listen-Struktur aus dem DataManager
  public readonly adminTodosState = this.adminDataManager.adminTodosState;
  public readonly activeTodos = computed(() => this.adminTodosState().active);
  public readonly deletedTodos = computed(() => this.adminTodosState().deleted);

  // Falls irgendwo noch eine Gesamtliste gelesen wird:
  public readonly rawAdminTodos = computed(() => [
    ...this.adminTodosState().active,
    ...this.adminTodosState().deleted,
  ]);

  // 🏢 Dropdown-Daten aus den Partner-Services weiterleiten
  public readonly departmentOptions = this.departmentService.departmentsSorted;
  public readonly projectOptions = this.adminProjectService.activeProjects;
  public readonly userOptions = this.adminTeamService.adminUsersSignal;

  // 🛡️ Hilfs-Computed: Prüft, ob ein Filter aktiv gesetzt wurde
  public readonly hasActiveFilter = computed(() => {
    const filter = this.activeFilter();
    return !!(filter && (filter.projectId || filter.targetUserId || filter.isArchived || filter.departmentId));
  });

  // 📊 Statistik-Computed fürs Admin-Dashboard (auf aktive Todos bezogen)
  public readonly todoStats = computed(() => {
    const todos = this.activeTodos();
    return {
      total: todos.length,
      completed: todos.filter(t => t.done).length,
      open: todos.filter(t => !t.done).length
    };
  });

  constructor() {
    super();

    // 🎧 Lausche auf globale Muster-Änderungen
    this.sanitizationDataManager.patternCreated$.subscribe(() => {
      console.log('🔄 [AdminTodoService] Neues Sanitization-Muster erkannt.');
    });
  }

  // ==========================================
  // 📝 ACTIONS
  // ==========================================

  public applyFilter(filter: AdminTodoFilter): void {
    this.activeFilter.set(filter);
  }

  public sanitizeTodo(todoId: string): void {
    throw new Error('Method not implemented.');
  }

  public archiveTodo(todoId: string): void {
    this.adminDataManager.archiveTodo(todoId);
  }

  public restoreTodo(todoId: string): void {
    this.adminDataManager.restoreTodo(todoId);
  }

  public saveSanitizationFeedback(
    todoId: string,
    matches: SensitiveMatch[],
    feedbackMap: Map<string, boolean | null>
  ): void {
    const feedback = SanitizationFeedback.fromFeedbackMap(todoId, matches, feedbackMap);

    if (feedback.feedbacks.length === 0) {
      return; // Keine Änderungen vom Admin getroffen
    }

    // 🔄 Domain-Model ins DTO wandeln und an den Queue-DataManager übergeben
    this.adminDataManager.saveSanitizationFeedback(feedback.toJson(), todoId);
  }

  // ==========================================
  // 🧹 BASE DATA MANAGER OVERRIDES
  // ==========================================

  public override checkUnsavedData(): string | null {
    return null;
  }

  public override resetData(): void {
    this.activeFilter.set(null);
  }
}