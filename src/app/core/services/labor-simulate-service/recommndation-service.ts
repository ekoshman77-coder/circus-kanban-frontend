import { Observable, of } from "rxjs";
import { DailyBlueprintResponse, MorningRecommendationsResponse, PlannerRecommendationsResponse } from "../../repositories/dto/planner-recommendation-response";
import { inject, Injectable } from "@angular/core";
import { AiRepository } from "../../repositories/ai-repository";
import { CentralQueueService } from "../central-queue/central-queue-service";
import { LaborSimulationService } from "./labor-simulate-service";
import { PlannerRecommendationRequest } from "../../models/planner-recommendation-request";

@Injectable({
  providedIn: 'root'
})
export class RecommendationService {
  private aiRepository = inject(AiRepository);
  private centralQueueService = inject(CentralQueueService);
  private laborSimulationService = inject(LaborSimulationService);

  public getSmartRecommendation(
    payload: PlannerRecommendationRequest
  ): Observable<PlannerRecommendationsResponse> {
    if (this.centralQueueService.isLaborMode()) {
      return of(
        this.laborSimulationService.buildSmartRecommendation(
          payload.userEnergy,
          payload.workingTimeLeft
        )
      );
    }
    return this.aiRepository.getPlannerRecommendation(payload);
  }

  public getGroupRecommendation(
    desiredGroup: string
  ): Observable<PlannerRecommendationsResponse> {
    if (this.centralQueueService.isLaborMode()) {
      return of(this.laborSimulationService.buildGroupRecommendation(desiredGroup));
    }
    return this.aiRepository.getGroupRecommendation(desiredGroup);
  }

  public getMorningRecommendation(): Observable<MorningRecommendationsResponse> {
    if (this.centralQueueService.isLaborMode()) {
      return of(this.laborSimulationService.buildMorningRecommendation());
    }
    return this.aiRepository.getMorningRecommendation();
  }

  public getDailyBlueprint(): Observable<DailyBlueprintResponse> {
    if (this.centralQueueService.isLaborMode()) {
      return of(this.laborSimulationService.buildDailyBlueprint());
    }
    return this.aiRepository.getDailyBlueprint();
  }
}