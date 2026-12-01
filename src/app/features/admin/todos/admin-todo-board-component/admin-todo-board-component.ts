import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { AdminTodoService } from '../../../../core/services/admin/todos/admin-todo-service';
import { AdminTeamService } from '../../../../core/services/admin/admin-team-service';
import { Todo } from '../../../../core/models/todo';
import { UserModel } from '../../../../core/models/user-model';
import { SensitiveTextEditorComponent } from '../../../../core/shared/components/sensitive-text-editor/sensitive-text-editor-component/sensitive-text-editor-component';
import { CreatePatternFromSelectionDto } from '../../../../core/repositories/dto/create-pattern-from-selection';
import { ProjectService } from '../../../../core/services/project/project-service';
import { CreatePattern } from '../../../../core/models/create-pattern';
import { PatternSandboxModalComponent } from '../pattern-sandbox-modal/pattern-sandbox-modal';

@Component({
  selector: 'app-admin-todo-board-component',
  imports: [
    CommonModule, 
    FormsModule, 
    DragDropModule, 
    SensitiveTextEditorComponent, PatternSandboxModalComponent
  ],
  templateUrl: './admin-todo-board-component.html',
  styleUrl: './admin-todo-board-component.css',
})
export class AdminTodoBoardComponent {
  private adminTodoService = inject(AdminTodoService);
  private projectService = inject(ProjectService);
  private adminTeamService = inject(AdminTeamService);

  private expandedTodoId = signal<string | null>(null);
  private activeTodoIdForSanitization = signal<string | null>(null);

  public isSandboxOpen = signal<boolean>(false);
  public sandboxDraft = signal<Partial<CreatePattern> | null>(null);

  // Filter als Signals – startet mit onlySensitive = true auf aktiven Todos
  public selectedDepartmentId = signal('');
  public selectedProjectId = signal('');
  public selectedTargetUserId = signal('');
  public isArchived = signal(false);
  public onlySensitive = signal(true);

  public isLoading = this.adminTodoService.isLoading;

  private activeTodosSource = this.adminTodoService.activeTodos;
  private deletedTodosSource = this.adminTodoService.deletedTodos;

  private allTodos = computed(() => [
    ...this.activeTodosSource(),
    ...this.deletedTodosSource(),
  ]);

  // Hilfs-Map: projectId -> Project (für schnellen Zugriff auf departmentId)
  private projectsById = computed(() => {
    const map = new Map<string, string>(); // projectId -> departmentId
    for (const project of this.projectService.allProjectsPool()) {
      map.set(project.id, project.departmentId);
    }
    return map;
  });

  // Lokal gefilterte Liste – komplett typsicher ohne `as any`
  public todos = computed(() => {
    const baseList = this.isArchived()
      ? this.deletedTodosSource()
      : this.activeTodosSource();

    const deptId = this.selectedDepartmentId();
    const projectId = this.selectedProjectId();
    const userId = this.selectedTargetUserId();
    const sensitiveOnly = this.onlySensitive();
    const deptByProject = this.projectsById();

    console.log("Berechnung todos check sensitiveOnly ", sensitiveOnly)
    console.log("Berechnung todos check isArchived ", this.isArchived())
    console.log("Berechnung todos check deptId ", deptId)
    console.log("Berechnung todos check deptByProject ", deptByProject)
    console.log("Berechnung todos check projectId ", projectId)
    console.log("Berechnung todos check baseList ", baseList)


    return baseList.filter((todo) => {
      if (userId && todo.userId !== userId) {
        return false;
      }

      const todoProjectId = this.projectService.getProjectIdByMilestoneId(todo.milestoneId);

      if (projectId && todoProjectId !== projectId) {
        return false;
      }

      if (deptId) {
        const todoDepartmentId = todoProjectId ? deptByProject.get(todoProjectId) : undefined;
        if (todoDepartmentId !== deptId) {
          return false;
        }
      }

      if (sensitiveOnly) {
        if (todo.sensitiveMatches.length === 0) {
          return false;
        }
      }

      return true;
    });
  });

  public activeTodoForSanitization = computed(() => {
    const id = this.activeTodoIdForSanitization();
    if (!id) return null;
    return this.allTodos().find((t) => t.id === id) || null;
  });

  public departmentOptions = this.adminTodoService.departmentOptions;
  public projectOptions = this.adminTodoService.projectOptions;
  public userOptions = this.adminTodoService.userOptions;

  public onDropInTrash(event: CdkDragDrop<any>): void {
    const draggedTodo = event.item.data as Todo;
    if (!draggedTodo) return;

    if (this.isArchived()) {
      this.adminTodoService.restoreTodo(draggedTodo.id);
    } else {
      this.adminTodoService.archiveTodo(draggedTodo.id);
    }
  }

  public getUserForTodo(userId: string): UserModel | null {
    return this.adminTeamService.getUserById(userId);
  }

  public isTodoExpanded(todoId: string): boolean {
    return this.expandedTodoId() === todoId;
  }

  public toggleDescription(todoId: string): void {
    this.expandedTodoId.set(this.isTodoExpanded(todoId) ? null : todoId);
  }

  public openSanitizeModal(todo: Todo, event: MouseEvent): void {
    event.stopPropagation();
    this.activeTodoIdForSanitization.set(todo.id);
  }

  public closeSanitizeModal(): void {
    this.activeTodoIdForSanitization.set(null);
  }

  public onSanitizationFinished(feedbackMap: Map<string, boolean | null>): void {
    const activeTodo = this.activeTodoForSanitization();
    if (activeTodo) {
      this.adminTodoService.saveSanitizationFeedback(
        activeTodo.id,
        activeTodo.sensitiveMatches,
        feedbackMap
      );
    }
    this.closeSanitizeModal();
  }

  public openPatternSandbox(draft?: Partial<CreatePattern>): void {
    // Falls gerade das Sanitize-Modal offen ist, zuerst sauber schließen
    this.closeSanitizeModal?.(); // falls vorhanden, sonst activeTodoForSanitization.set(null)
    if (draft) {
      this.sandboxDraft.set(draft);
    }
    this.isSandboxOpen.set(true);
  }

  public closePatternSandbox(): void {
    this.isSandboxOpen.set(false);
    this.sandboxDraft.set(null);
  }

  public onSandboxPatternCreated(): void {
    this.closePatternSandbox();
    // Optional: falls du hier nach Muster-Anlage noch Board-Logik triggern willst
  }

}