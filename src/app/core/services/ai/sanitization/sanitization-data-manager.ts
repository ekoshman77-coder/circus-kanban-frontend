import { inject, Injectable } from '@angular/core';
import { firstValueFrom, Observable, of, Subject, tap, throwError } from 'rxjs';
import { BaseQueueDataManager } from '../../central-queue/base-queue-data-manager';
import { EmptyStateProvider } from '../../central-queue/state-providers/empty-state-provider';
import { SanitizationRepository } from '../../../repositories/sanitization-repository';
import { QueueHandlerName } from '../../../enums/queue-handler-name';
import { QueueItem } from '../../../models/queue-items/queue-item';
import { CreatePatternPayload, SanitizationQueueAction } from '../../../models/queue-items/sanitization-pattern-payload';
import { generateLocalId } from '../../../shared/constants/id-const';
import { SanitizationPatternType } from '../../../models/sanitization-pattern-type';
import { TestSanitizationPatternRequestDto, TestSanitizationPatternResponseDto } from '../../../repositories/dto/test-sanitization-pattern.dto';

@Injectable({
  providedIn: 'root'
})
export class SanitizationDataManager extends BaseQueueDataManager<EmptyStateProvider> {
  private sanitizationRepository = inject(SanitizationRepository);

  private patternCreatedSubject = new Subject<void>();
  public patternCreated$ = this.patternCreatedSubject.asObservable();

  constructor() {
    super(QueueHandlerName.SANITIZATION);
  }

  protected override createStateProvider(): EmptyStateProvider {
    return new EmptyStateProvider();
  }

  public override executeQueueItem(item: QueueItem): Observable<any> {
    const action = item.action as SanitizationQueueAction;

    switch (action) {
      case 'CREATE_PATTERN': {
        const payload = item.payload as CreatePatternPayload;
        // Übergibt die Daten an das Repository
        return this.sanitizationRepository.createPattern({
          selectedText: payload.selectedText,
          patternType: payload.patternType,
          reason: payload.reason
        }).pipe(
           tap(() => {
              this.patternCreatedSubject.next()
           })
        );
      }

      default:
        return throwError((): Error => new Error(`[SanitizationDataManager] Unbekannte Action: ${item.action}`));
    }
  }

  protected override fetchRawDataFromServer(): Observable<void> {
    return of(undefined);
  }

  protected override writeFetchedData(_data: unknown): void {}

  // 📝 Queue-Methode mit dem typisierten Payload
  public queueCreatePattern(selectedText: string, patternType: SanitizationPatternType, reason: string): void {
    const shortTitle = selectedText.length > 50 ? `${selectedText.slice(0, 50)}…` : selectedText;

    const payload: CreatePatternPayload = {
      id: generateLocalId(),
      selectedText,
      patternType,
      reason,
      displayInfo: {
        category: 'Sensible Daten',
        title: `Muster anlegen: "${shortTitle}"`
      }
    };

    this.queueService.enqueue(this.serviceName, 'CREATE_PATTERN', payload);
  }

  public testPatternAgainstText( dto: TestSanitizationPatternRequestDto ): Promise<TestSanitizationPatternResponseDto> {
      return firstValueFrom(this.sanitizationRepository.testPatternAgainstText(dto));
  }

  public override resetData(): void {}
  public override checkUnsavedData(): string | null { return null; }
}