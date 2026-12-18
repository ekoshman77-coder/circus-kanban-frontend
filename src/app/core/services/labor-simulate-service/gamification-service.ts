// gamification-service.ts
import { computed, inject, Injectable } from '@angular/core';
import { GamificationResult } from '../../models/gamification';
import { CentralQueueService } from '../central-queue/central-queue-service';
import { UserService } from '../user/user-service';
import { TodoService } from '../todo/todo-service';
import { LaborSimulationService } from './labor-simulate-service';
import { StreakInfoDto } from '../../models/streak.info-dto';

@Injectable({
  providedIn: 'root'
})
export class GamificationService {
  private centralQueueService = inject(CentralQueueService);
  private laborSimulationService = inject(LaborSimulationService);
  private userService = inject(UserService);
  private todoService = inject(TodoService);

  public readonly gamificationState = computed<GamificationResult>(() => {
    return this.centralQueueService.isLaborMode()
      ? this.laborSimulationService.simulatedGamification()
      : this.userService.gamificationSignal();
  });

  public readonly streakState = computed(() => {
    return this.centralQueueService.isLaborMode()
      ? this.laborSimulationService.simulatedStreak()
      : this.todoService.streakState();
  });

  public readonly currentXp = computed(() => this.gamificationState().currentXp);
  public readonly currentLevel = computed(() => this.gamificationState().currentLevel);
  public readonly levelTitle = computed(() => this.gamificationState().levelTitle);
  public readonly levelIcon = computed(() => this.gamificationState().levelIcon);
  public readonly levelUp = computed(() => this.gamificationState().levelUp);
  public readonly currentLevelXpStart = computed(() => this.gamificationState().currentLevelXpStart);
  public readonly nextLevelXpRequired = computed(() => this.gamificationState().nextLevelXpRequired);
}