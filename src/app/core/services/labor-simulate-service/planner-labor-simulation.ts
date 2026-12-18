import { Todo } from '../../models/todo';
import {
  BlueprintSlotDto,
  DailyBlueprintResponse,
  MorningRecommendationsResponse,
  PlannerRecommendationDetail,
  PlannerRecommendationItem,
  PlannerRecommendationsResponse
} from '../../repositories/dto/planner-recommendation-response';

export class PlannerLaborSimulation {
  private static readonly LABOR_ROUND_ID = 'labor-sim-round';

  public static buildSmartRecommendation(
    todos: Todo[],
    energy: 'LOW' | 'MEDIUM' | 'HIGH',
    timeLeft: number
  ): PlannerRecommendationsResponse {
    const openTodos = this.filterOpenTodos(todos);
    const sorted = [...openTodos].sort((a, b) => {
      const effortA = a.effort ?? 1;
      const effortB = b.effort ?? 1;

      if (energy === 'LOW') {
        return effortA - effortB;
      }
      if (energy === 'HIGH') {
        return effortB - effortA;
      }
      return Math.abs(effortA - 2) - Math.abs(effortB - 2);
    });

    const picked = sorted.slice(0, 2);
    return {
      roundId: this.LABOR_ROUND_ID,
      recommendations: picked.map((todo, idx) =>
        this.toRecommendationItem(
          todo.id,
          0.9 - idx * 0.1,
          `LABOR_${energy}_${timeLeft}H`,
          'STANDARD'
        )
      )
    };
  }

  public static buildGroupRecommendation(
    todos: Todo[],
    desiredGroup: string
  ): PlannerRecommendationsResponse {
    const openTodos = this.filterOpenTodos(todos);
    const normalized = desiredGroup.toUpperCase();

    let filtered = openTodos;
    if (normalized === 'BREAK') {
      filtered = openTodos.filter(t => (t.effort ?? 0) === 0);
    } else if (normalized === 'LIGHT') {
      filtered = openTodos.filter(t => (t.effort ?? 1) <= 1);
    } else if (normalized === 'HEAVY') {
      filtered = openTodos.filter(t => (t.effort ?? 0) >= 3);
    }

    const pool = filtered.length > 0 ? filtered : openTodos;
    return {
      roundId: this.LABOR_ROUND_ID,
      recommendations: pool.slice(0, 2).map((todo, idx) =>
        this.toRecommendationItem(
          todo.id,
          0.85 - idx * 0.1,
          `LABOR_GROUP_${normalized}`,
          'STANDARD'
        )
      )
    };
  }

  public static buildMorningRecommendation(todos: Todo[]): MorningRecommendationsResponse {
    const openTodos = this.filterOpenTodos(todos)
      .sort((a, b) => (a.effort ?? 1) - (b.effort ?? 1))
      .slice(0, 2);

    return {
      roundId: this.LABOR_ROUND_ID,
      recommendations: openTodos.map((todo, idx) => ({
        todo: todo.toJson(),
        plannerDetails: [this.detail(0.8 - idx * 0.1, 'LABOR_MORNING_START')],
        modeCode: 'STANDARD'
      }))
    };
  }

  public static buildDailyBlueprint(todos: Todo[], userId: string): DailyBlueprintResponse {
    const openTodos = this.filterOpenTodos(todos);
    const currentHour = new Date().getHours();

    const rawSlots: Array<{
      startTime: string;
      endTime: string;
      energyLevel: 'LOW' | 'MEDIUM' | 'HIGH';
      reason: string;
      items: Todo[];
    }> = [
      {
        startTime: '09:00',
        endTime: '12:00',
        energyLevel: 'MEDIUM',
        reason: 'Labor-Vormittag: Einstieg mit überschaubaren Aufgaben.',
        items: openTodos.slice(0, 1)
      },
      {
        startTime: '12:00',
        endTime: '16:00',
        energyLevel: 'HIGH',
        reason: 'Labor-Fokusphase: Zeit für wichtigere To-Dos.',
        items: openTodos.slice(1, 3)
      },
      {
        startTime: '16:00',
        endTime: '18:00',
        energyLevel: 'LOW',
        reason: 'Labor-Ausklang: Ruhiger Abschluss des Tages.',
        items: openTodos.slice(3, 4)
      }
    ];

    const slots: BlueprintSlotDto[] = rawSlots
      .filter(s => s.items.length > 0)
      .map(s => ({
        startTime: s.startTime,
        endTime: s.endTime,
        energyLevel: s.energyLevel,
        reason: s.reason,
        recommendations: s.items.map((t, idx) => ({
          todoId: t.id,
          plannerDetails: [this.detail(0.85 - idx * 0.05, 'LABOR_BLUEPRINT')],
          modeCode: 'STANDARD'
        }))
      }));

    return {
      roundId: this.LABOR_ROUND_ID,
      userId,
      generatedAtHour: currentHour,
      slots
    };
  }

  private static filterOpenTodos(todos: Todo[]): Todo[] {
    return todos.filter(t => !t.done);
  }

  private static toRecommendationItem(
    todoId: string,
    score: number,
    reasonCode: string,
    modeCode: 'STANDARD' | 'ALL_SNOOZED'
  ): PlannerRecommendationItem {
    return {
      todoId,
      plannerDetails: [this.detail(score, reasonCode)],
      modeCode
    };
  }

  private static detail(score: number, reasonCode: string): PlannerRecommendationDetail {
    return {
      plannerType: 'BAYES',
      score,
      reasonCode
    };
  }
}
