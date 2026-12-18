import { inject, Injectable, Signal } from '@angular/core';
import { map, Observable, throwError } from 'rxjs';
import { QueueHandlerName } from '../../enums/queue-handler-name';
import { QueueItem } from '../../models/queue-items/queue-item';
import { SensitivePattern } from '../../models/sensitive-pattern';
import { SanitizationRepository } from '../../repositories/sanitization-repository';
import { BaseQueueDataManager } from '../central-queue/base-queue-data-manager';
import { SensitivePatternStateProvider } from './sensitive-pattern-state-provider';

@Injectable({
  providedIn: 'root',
})
export class SensitivePatternDataManager extends BaseQueueDataManager<SensitivePatternStateProvider> {
  private sanitizationRepository = inject(SanitizationRepository);

  public get allPatterns(): Signal<SensitivePattern[]> {
    return this.getSignal() as Signal<SensitivePattern[]>;
  }

  constructor() {
    super(QueueHandlerName.SENSITIVE_PATTERN); // ggf. Enum-Wert prüfen/ergänzen
  }

  protected override createStateProvider(): SensitivePatternStateProvider {
    return new SensitivePatternStateProvider();
  }

  public deletePattern(pattern: SensitivePattern): void {
    const snapshot = this.stateProvider.createSnapshot();

    this.stateProvider.applyActionPayload('DELETE', { id: pattern.id });

    const payload = {
      id: pattern.id,
      snapshot,
      displayInfo: {
        category: 'Sensibles Muster löschen',
        title: `${pattern.reason}: ${pattern.patternValue}`,
      },
    };

    this.queueService.enqueue(this.serviceName, 'DELETE', payload);
  }

  public override executeQueueItem(item: QueueItem): Observable<any> {
    switch (item.action) {
      case 'DELETE': {
        const id = item.payload?.id;
        if (!id) {
          return throwError(() => new Error('[SensitivePatternDataManager] Fehlende ID bei DELETE'));
        }
        return this.sanitizationRepository.deletePattern(id);
      }
      default:
        return throwError(
          () => new Error(`[SensitivePatternDataManager] Unbekannte Action: ${item.action}`)
        );
    }
  }

  protected override fetchRawDataFromServer(): Observable<SensitivePattern[]> {
    return this.sanitizationRepository
      .getPatterns()
      .pipe(map((dtos) => dtos.map((dto) => SensitivePattern.fromJson(dto))));
  }

  protected override writeFetchedData(patterns: SensitivePattern[]): void {
    this.stateProvider.applyActionPayload('SET_PATTERNS', { patterns });
  }
}