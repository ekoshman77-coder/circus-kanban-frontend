import { Component, OnInit, inject, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UniversalTagInputComponent } from '../../../../core/shared/components/universal-tag-input-component/universal-tag-input-component';
import { MasterDataService } from '../../../../core/services/admin/master-data-service';
import { SanitizationService } from '../../../../core/services/ai/sanitization/sanitization-service';
import { UniversalPredictorService } from '../../../../core/services/ai/universal-predictor-service';
import { UserService } from '../../../../core/services/user/user-service';
import { NotificationService } from '../../../../core/services/notification/notification-service';
import { CreatePatternFromSelectionDto } from '../../../../core/repositories/dto/create-pattern-from-selection';

@Component({
  selector: 'app-pattern-sandbox-modal-component',
  standalone: true,
  imports: [CommonModule, FormsModule, UniversalTagInputComponent],
  templateUrl: './pattern-sandbox-modal.html',
  styleUrl: './pattern-sandbox-modal.css',
})
export class PatternSandboxModalComponent implements OnInit {
  private masterDataService = inject(MasterDataService);
  private sanitizationService = inject(SanitizationService);
  private predictorService = inject(UniversalPredictorService);
  private userService = inject(UserService);
  private notificationService = inject(NotificationService);

  public patternCreated = output<CreatePatternFromSelectionDto>();
  public cancelled = output<void>();

  public patternTypes = this.masterDataService.patternTypes;
  public availableReasons = signal<string[]>([]);

  // Sandbox-Signals
  public sampleText = signal<string>('');
  public selectedText = signal<string>('');
  public selectedPatternType = signal<string>('KEYWORD_VALUE_BEFORE');
  public patternReason = signal<string>('SENSITIVE_DATA');

  ngOnInit(): void {
    this.loadExistingReasons();
  }

  private loadExistingReasons(): void {
    const userId = this.userService.getCurrentUserId();
    if (!userId) return;

    this.predictorService
      .getAvailableCategories(userId, 'sanitization', [])
      .then((reasons) => this.availableReasons.set(reasons))
      .catch((err) => console.error('Fehler beim Laden der Reasons:', err));
  }

  // Übernimmt automatisch markierten Text aus dem <textarea>
  public onTextareaSelect(textarea: HTMLTextAreaElement): void {
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    if (start === end) return;

    const marked = textarea.value.substring(start, end).trim();
    if (marked.length >= 2) {
      this.selectedText.set(marked);
      this.fetchReasonPrediction(marked, this.selectedPatternType());
    }
  }

  public onPatternTypeChange(newType: string): void {
    this.selectedPatternType.set(newType);
    const current = this.selectedText().trim();
    if (current.length >= 2) {
      this.fetchReasonPrediction(current, newType);
    }
  }

  private fetchReasonPrediction(text: string, type: string): void {
    const userId = this.userService.getCurrentUserId();
    if (!userId) return;

    this.predictorService
      .predict(text, userId, 'sanitization', type)
      .then((prediction) => {
        if (prediction) {
          this.patternReason.set(prediction);
        }
      })
      .catch((err) => console.error('Fehler bei Reason-Vorhersage:', err));
  }

  public submitPattern(): void {
    const text = this.selectedText().trim();
    if (!text) return;

    const type = this.selectedPatternType();
    const reason = this.patternReason().trim() || 'SENSITIVE_DATA';

    this.sanitizationService.createPattern(text, type, reason);

    this.notificationService.showNotification(
      'Neues Muster aus der Sandbox in die Warteschlange eingereiht.',
      'success'
    );

    this.patternCreated.emit({
      selectedText: text,
      patternType: type,
      reason,
    });
  }

  public close(): void {
    this.cancelled.emit();
  }
}