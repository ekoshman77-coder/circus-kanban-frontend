// labor-simulation-service.ts
import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { GamificationResult } from '../../models/gamification';
import { CentralQueueService } from '../central-queue/central-queue-service';
import { UserService } from '../user/user-service';
import { TodoService } from '../todo/todo-service';
import { DraftService } from '../draft-chains/draft-service';
import { StreakInfoDto } from '../../models/streak.info-dto';
import { DailyBlueprintResponse, MorningRecommendationsResponse, PlannerRecommendationsResponse } from '../../repositories/dto/planner-recommendation-response';
import { PlannerLaborSimulation } from './planner-labor-simulation';

interface LaborLevelDefinition {
    minLevel: number;
    levelTitle: string;
    levelIcon: string;
}

const LABOR_LEVEL_DEFINITIONS: LaborLevelDefinition[] = [
    { minLevel: 16, levelTitle: 'Labor-Legende', levelIcon: '🏆' },
    { minLevel: 8, levelTitle: 'Labor-Meister', levelIcon: '🥋' },
    { minLevel: 4, levelTitle: 'Labor-Spezialist', levelIcon: '🥽' },
    { minLevel: 1, levelTitle: 'Labor-Lehrling', levelIcon: '👶' },
    { minLevel: 0, levelTitle: 'To-Do-Lehrling', levelIcon: '👶' }
];

@Injectable({
    providedIn: 'root'
})
export class LaborSimulationService {
    private draftService = inject(DraftService);
    private centralQueueService = inject(CentralQueueService);
    private userService = inject(UserService);
    private todoService = inject(TodoService);

    private baseXpSignal = signal<number>(this.userService.gamificationSignal().currentXp);
    private previousLevelSignal = signal<number>(this.userService.gamificationSignal().currentLevel);
    private baseStreakSignal = signal<StreakInfoDto | null>(this.todoService.streakState());

    constructor() {
        effect(() => {
            if (this.centralQueueService.isLaborMode()) {
                const liveGamification = this.userService.gamificationSignal();
                this.baseXpSignal.set(liveGamification.currentXp);
                this.previousLevelSignal.set(liveGamification.currentLevel);
                this.baseStreakSignal.set(this.todoService.streakState());
            }
        });
    }

    /** Summiert die Punkte aus allen Labor-Entwurfsketten */
    public readonly simulatedDeltaPoints = computed<number>(() => {
        const sortedChains = [...this.draftService.laborDrafts()].sort((a, b) => a.createdAt - b.createdAt);

        let deltaPoints = 0;
        for (const chain of sortedChains) {
            for (const draftItem of chain.items) {
                const queueItem = draftItem.queueItem;
                const handler = this.centralQueueService.getHandler(queueItem.serviceName);
                if (handler) {
                    deltaPoints += handler.extractSimulationPoints(queueItem);
                }
            }
        }

        return deltaPoints;
    });

    /** Simuliertes Gamification-Ergebnis (XP, Level, fester Ebenen-Titel) */
    public readonly simulatedGamification = computed<GamificationResult>(() => {
        const xp = Math.max(0, this.baseXpSignal() + this.simulatedDeltaPoints());
        const level = this.calculateLevel(xp);
        const prevLevel = this.previousLevelSignal();
        const levelDef = this.getLevelDefinition(level);

        return {
            currentXp: xp,
            currentLevel: level,
            levelUp: level > prevLevel,
            levelTitle: levelDef.levelTitle,
            levelIcon: levelDef.levelIcon,
            currentLevelXpStart: this.getXpForLevel(level),
            nextLevelXpRequired: this.getXpForLevel(level + 1)
        };
    });

    /** Simulierter Streak-Stand (1 Punkt = 10 % Akku-Schub) */
    public readonly simulatedStreak = computed<StreakInfoDto>(() => {
        const base = this.baseStreakSignal();
        const deltaPoints = this.simulatedDeltaPoints();

        const batteryPercentage = Math.min(100, Math.max(0, base?.batteryPercentage ?? 0 + deltaPoints * 10));
        const isShieldActive = batteryPercentage > 0;
        const pufferDaysRemaining = Number(((batteryPercentage / 100) * 10).toFixed(1));
        const streakDays = batteryPercentage > 0 ? Math.max(1, Math.round(pufferDaysRemaining)) : 0;

        const infoText =
            batteryPercentage >= 100
                ? '🌌 LABOR-OVERDRIVE! Dein Akku ist voll aufgeladen!'
                : batteryPercentage > 0
                    ? `🧪 Labor-Akku geladen (${batteryPercentage}%). Reicht für ca. ${streakDays} Tage.`
                    : '🧪 Labor-Akku leer. Schließe eine Aufgabe ab, um ihn aufzuladen!';

        return {
            streakDays,
            batteryPercentage,
            pufferDaysRemaining,
            isShieldActive,
            infoText
        };
    });

    private getXpForLevel(level: number): number {
        if (level <= 0) return 0;
        if (level === 1) return 1;
        return Math.floor(100 * Math.pow(level - 1, 1.8));
    }

    private calculateLevel(totalXp: number): number {
        if (totalXp <= 0) return 0;
        let level = 1;
        while (totalXp >= this.getXpForLevel(level + 1)) {
            level++;
        }
        return level;
    }

    private getLevelDefinition(level: number): LaborLevelDefinition {
        return (
            LABOR_LEVEL_DEFINITIONS.find((def) => level >= def.minLevel) ??
            LABOR_LEVEL_DEFINITIONS[LABOR_LEVEL_DEFINITIONS.length - 1]
        );
    }

    // In LaborSimulationService ergänzen:
    // (todoService und userService sind hier ohnehin schon injiziert!)

    public buildSmartRecommendation(
        energy: 'LOW' | 'MEDIUM' | 'HIGH',
        timeLeft: number
    ): PlannerRecommendationsResponse {
        return PlannerLaborSimulation.buildSmartRecommendation(
            this.todoService.allTodos(),
            energy,
            timeLeft
        );
    }

    public buildGroupRecommendation(desiredGroup: string): PlannerRecommendationsResponse {
        return PlannerLaborSimulation.buildGroupRecommendation(
            this.todoService.allTodos(),
            desiredGroup
        );
    }

    public buildMorningRecommendation(): MorningRecommendationsResponse {
        return PlannerLaborSimulation.buildMorningRecommendation(
            this.todoService.allTodos()
        );
    }

    public buildDailyBlueprint(): DailyBlueprintResponse {
        const userId = this.userService.getCurrentUserId() ?? '';
        return PlannerLaborSimulation.buildDailyBlueprint(
            this.todoService.allTodos(),
            userId
        );
    }
}