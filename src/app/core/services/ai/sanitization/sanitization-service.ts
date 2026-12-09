import { Injectable, inject } from '@angular/core';
import { SanitizationDataManager } from './sanitization-data-manager';
import { NotificationService } from '../../notification/notification-service';

const MIN_PATTERN_TEXT_LENGTH = 2;
const MAX_EXACT_PATTERN_LENGTH = 500;
const MAX_KEYWORD_PATTERN_LENGTH = 600;
const MAX_REASON_LENGTH = 60;
const DEFAULT_PATTERN_REASON = 'SENSITIVE_DATA';

@Injectable({
  providedIn: 'root'
})
export class SanitizationService {
  private sanitizationDataManager = inject(SanitizationDataManager);
  private notificationService = inject(NotificationService);

  public createPattern(selectedText: string, patternType: string, reason: string): boolean {
    const cleanedText = (selectedText ?? '').trim();
    const cleanedType = (patternType ?? '').trim();
    const rawReason = (reason ?? '').trim();

    if (!cleanedText || cleanedText.length < MIN_PATTERN_TEXT_LENGTH) {
      this.notificationService.showNotification(
        `Muster wurde nicht angenommen: Bitte wähle mindestens ${MIN_PATTERN_TEXT_LENGTH} Zeichen aus.`,
        'error'
      );
      return false;
    }

    const maxAllowedLength = cleanedType === 'EXACT' ? MAX_EXACT_PATTERN_LENGTH : MAX_KEYWORD_PATTERN_LENGTH;

    if (cleanedText.length > maxAllowedLength) {
      this.notificationService.showNotification(
        `Muster wurde nicht angenommen: Der markierte Text darf für "${cleanedType}" maximal ${maxAllowedLength} Zeichen lang sein.`,
        'error'
      );
      return false;
    }

    if (!cleanedType) {
      this.notificationService.showNotification(
        'Muster wurde nicht angenommen: Es fehlt ein gültiger Muster-Typ.',
        'error'
      );
      return false;
    }

    const cleanedReason = (rawReason || DEFAULT_PATTERN_REASON).slice(0, MAX_REASON_LENGTH);

    this.sanitizationDataManager.queueCreatePattern(cleanedText, cleanedType, cleanedReason);
    return true;
  }
}