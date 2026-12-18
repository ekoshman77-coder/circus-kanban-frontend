import { computed, signal } from "@angular/core";
import { Todo, VisualStatus } from "../models/todo";
import { TodoService } from "../services/todo/todo-service";
import { NotificationService } from "../services/notification/notification-service";
import { PlannerService } from "../services/ai/planner-service";

export class TodoViewModel {
  public showAssigneePopup = signal<boolean>(false);

  public estimationStatus = computed<'MATCH' | 'FASTER' | 'SLOWER' | 'NONE'>(() => {
    if (!this.todo.done || this.todo.usedEffort === 0) {
      return 'NONE';
    }
    if (this.todo.usedEffort === this.todo.effort) {
      return 'MATCH';
    }
    if (this.todo.usedEffort < this.todo.effort) {
      return 'FASTER';
    }
    return 'SLOWER';
  });

  constructor(
    public readonly todo: Todo,
    public readonly isDescriptionOpen: boolean,
    public readonly canEdit: boolean = false,
    public readonly canDelete: boolean = false
  ) {}

  get id(): string { return this.todo.id; }
  get task(): string { return this.todo.task; }
  get description(): string | null { return this.todo.description; }
  get effort(): number { return this.todo.effort; }
  get category(): string | null { return this.todo.category; }

  get visualStatus(): VisualStatus {
    return this.todo.getVisualStatus();
  }

  get done(): boolean {
    return this.todo.done;
  }

  get timestamp(): number {
    return this.todo.getTimeStamp();
  }

  get dateText(): string {
    return this.todo.done ? 'Erledigt ' : 'Fällig ';
  }

  public onTodoChecked(
    todoService: TodoService,
    notificationService?: NotificationService,
    plannerService?: PlannerService,
    currentUserId?: string,
    onReviewTriggered?: (todo: Todo) => void
  ): void {
    if (!this.todo.done) {
      // A) TEAM-TODO
      if (this.todo.milestoneId) {
        if (this.todo.teamStatus === 'IN_PROGRESS') {
          const updatedTodo = Todo.fromTodo(this.todo);
          updatedTodo.teamStatus = 'REVIEW';
          updatedTodo.assignedUserId = null;

          todoService.updateTodo(updatedTodo, true);

          if (onReviewTriggered) {
            onReviewTriggered(updatedTodo);
          }
          return;
        }

        if (this.todo.teamStatus === 'REVIEW') {
          const updatedTodo = Todo.fromTodo(this.todo);
          updatedTodo.teamStatus = 'DONE';
          updatedTodo.done = true;
          updatedTodo.completedAt = Date.now();
          updatedTodo.assignedUserId = null;

          todoService.updateTodo(updatedTodo, true);

          if (notificationService && plannerService) {
            notificationService.showActionNotification(
              `Starke Leistung! "${updatedTodo.task}" ist geschafft. Wie möchtest du weitermachen?`,
              [
                {
                  label: '☕ Pause',
                  value: 'BREAK',
                  variant: 'secondary',
                  onClick: () => plannerService.openPlannerModal('BREAK')
                },
                {
                  label: '🍃 Was Kleines',
                  value: 'LIGHT',
                  variant: 'primary',
                  onClick: () => plannerService.openPlannerModal('LIGHT')
                },
                {
                  label: '🚀 Nächster Brocken',
                  value: 'HEAVY',
                  variant: 'accent',
                  onClick: () => plannerService.openPlannerModal('HEAVY')
                }
              ]
            );
          }
          return;
        }
      }

// B) PRIVATES TODO: Direkt abschließen + Anschluss-Vorschlag (groupRecommendation)
      const updatedTodo = Todo.fromTodo(this.todo);
      updatedTodo.done = true;
      updatedTodo.completedAt = Date.now();
      todoService.updateTodo(updatedTodo, true);

      if (notificationService && plannerService) {
        notificationService.showActionNotification(
          `Super gemacht! "${updatedTodo.task}" ist erledigt. Wie möchtest du weitermachen?`,
          [
            {
              label: '☕ Pause',
              value: 'BREAK',
              variant: 'secondary',
              onClick: () => plannerService.openPlannerModal('BREAK')
            },
            {
              label: '🍃 Was Kleines',
              value: 'LIGHT',
              variant: 'primary',
              onClick: () => plannerService.openPlannerModal('LIGHT')
            },
            {
              label: '🚀 Nächster Brocken',
              value: 'HEAVY',
              variant: 'accent',
              onClick: () => plannerService.openPlannerModal('HEAVY')
            }
          ]
        );
      }
      return;
    }

    // Wieder öffnen (aus DONE zurücksetzen)
    todoService.toggleComplete(this.id, this.todo.usedEffort);
  }
}