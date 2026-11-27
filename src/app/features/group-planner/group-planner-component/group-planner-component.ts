import { ChangeDetectionStrategy, Component, effect, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PlannerRecommendationComponent } from '../../planner/planner-recommendation-component/planner-recommendation-component';
import { PlannerService } from '../../../core/services/ai/planner-service';
import { RecommendedTodoItem } from '../../../core/models/recommendation-view-models';
import { finalize } from 'rxjs';

@Component({
  selector: 'app-group-planner-modal',
  standalone: true,
  imports: [CommonModule, PlannerRecommendationComponent],
  templateUrl: './group-planner-component.html',
  styleUrl: './group-planner-component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class GroupPlannerModalComponent {
  public plannerService = inject(PlannerService);

  // Lokaler State für die Modal-Daten
  public isLoading = signal<boolean>(false);
  public currentRoundId = signal<string>('');
  public currentRecommendations = signal<RecommendedTodoItem[]>([]);
  public hasError = signal<boolean>(false);

  constructor() {
    // 🎯 Reagiert automatisch, sobald sich die Gruppe ändert oder das Modal getriggert wird
    effect(() => {
      const group = this.plannerService.currentPlannerGroup();
      if (group) {
        this.loadRecommendations(group);
      }
    });
  }

private loadRecommendations(group: string): void {
    this.isLoading.set(true);
    this.hasError.set(false);

    this.plannerService.loadRecommendationsByGroup(group).pipe(
      finalize(() => this.isLoading.set(false))
    ).subscribe({
      next: (vm) => {
        if (vm) {
          this.currentRoundId.set(vm.roundId);
          this.currentRecommendations.set(vm.recommendations);
        } else {
          this.currentRoundId.set('');
          this.currentRecommendations.set([]);
        }
      },
      error: (err) => {
        console.error('Fehler beim Laden im Modal:', err);
        this.hasError.set(true);
        this.currentRoundId.set('');
        this.currentRecommendations.set([]);
      }
    });
  }

  public closeModal(): void {
    // Lokale Daten beim Schließen aufräumen
    this.currentRecommendations.set([]);
    this.currentRoundId.set('');
    this.plannerService.closePlannerModal();
    this.hasError.set(false);
  }
}