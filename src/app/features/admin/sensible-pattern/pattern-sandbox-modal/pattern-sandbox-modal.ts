import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UniversalTagInputComponent } from '../../../../core/shared/components/universal-tag-input-component/universal-tag-input-component';
import { SanitizationService } from '../../../../core/services/ai/sanitization/sanitization-service';
import { UniversalPredictorService } from '../../../../core/services/ai/universal-predictor-service';
import { UserService } from '../../../../core/services/user/user-service';
import { NotificationService } from '../../../../core/services/notification/notification-service';
import { CreatePatternFromSelectionDto } from '../../../../core/repositories/dto/create-pattern-from-selection';
import { TestSanitizationPatternResponseDto } from '../../../../core/repositories/dto/test-sanitization-pattern.dto';
import { StandardPatternInputComponent, StandardPatternType } from '../standard-pattern-input/standard-pattern-input-component';
import { RegexPainterComponent, RegexPainterState } from '../regex-painter-component/regex-painter-component';

export type SandboxType = StandardPatternType | 'REGEX';
type SandboxStep = 'edit' | 'preview';

interface TypeChip {
  type: SandboxType;
  icon: string;
  label: string;
  tooltip: string;
}

@Component({
  selector: 'app-pattern-sandbox-modal-component',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    UniversalTagInputComponent,
    StandardPatternInputComponent,
    RegexPainterComponent,
  ],
  templateUrl: './pattern-sandbox-modal.html',
  styleUrl: './pattern-sandbox-modal.css',
})
export class PatternSandboxModalComponent implements OnInit {
  private sanitizationService = inject(SanitizationService);
  private predictorService = inject(UniversalPredictorService);
  private userService = inject(UserService);
  private notificationService = inject(NotificationService);

  public patternCreated = output<CreatePatternFromSelectionDto>();
  public cancelled = output<void>();

  public readonly typeChips: TypeChip[] = [
    {
      type: 'EXACT',
      icon: '🎯',
      label: 'Exakt',
      tooltip: 'Findet exakt dieses Wort oder Kürzel',
    },
    {
      type: 'KEYWORD_VALUE_AFTER',
      icon: '➡️',
      label: 'Nach Keyword',
      tooltip: 'Schwärzt den Wert nach dem Schlüsselwort',
    },
    {
      type: 'KEYWORD_VALUE_BEFORE',
      icon: '⬅️',
      label: 'Vor Keyword',
      tooltip: 'Schwärzt den Wert vor dem Schlüsselwort',
    },
    {
      type: 'REGEX',
      icon: '🧱',
      label: 'Regex',
      tooltip: 'Bausteine zusammensetzen & live testen',
    },
  ];

  public step = signal<SandboxStep>('edit');
  public availableReasons = signal<string[]>([]);
  public selectedType = signal<SandboxType>('EXACT');
  public standardValue = signal<string>('');
  public regexState = signal<RegexPainterState>({ regex: '', isValid: true });
  public patternReason = signal<string>('SENSITIVE_DATA');
  protected readonly showHelp = signal(false);

  // Getrennte Text-Quellen je nach aktiver Komponente
  public regexTestText = signal<string>('');
  public standardSampleText = signal<string>('');

  // Text & Ergebnis im Prüf-Schritt
  public checkText = signal<string>('');
  public isChecking = signal<boolean>(false);
  public checkError = signal<string | null>(null);
  public previewResult = signal<TestSanitizationPatternResponseDto | null>(null);

  public finalValue = computed<string>(() =>
    this.selectedType() === 'REGEX'
      ? this.regexState().regex
      : this.standardValue().trim()
  );

  public activeSourceText = computed<string>(() =>
    this.selectedType() === 'REGEX'
      ? this.regexTestText()
      : this.standardSampleText()
  );

  public regexLiteralTrigger = signal<number>(0);

  public sandboxExtraParams = computed<Record<string, unknown>>(() => ({
    patternType: this.selectedType(),
  }));

  public standardPatternType = computed<StandardPatternType>(() => {
    const current = this.selectedType();
    return current === 'REGEX' ? 'EXACT' : current;
  });

  public canProceedToCheck = computed<boolean>(() => {
    if (!this.finalValue()) return false;
    return this.selectedType() === 'REGEX' ? this.regexState().isValid : true;
  });

  public canConfirmSave = computed<boolean>(() => {
    const res = this.previewResult();
    return this.canProceedToCheck() && !this.isChecking() && !this.checkError() && (res?.isValidPattern ?? false);
  });

  protected readonly patternHelp = computed(() => {
    switch (this.selectedType()) {
      case 'KEYWORD_VALUE_AFTER':
        return {
          placeholder: 'z. B. API-Key oder Token',
          shortHint:
            'Nur das Schlüsselwort (z. B. API-Key) eingeben – Wörter wie „lautet“, „ist“ oder „:“ sowie der Wert bis zum Wortstopper werden automatisch erfasst.',
          exampleBefore: 'Mein neuer API-Key lautet: sk-live-987654321 und das Token ist tok_998877.',
          exampleAfter: 'Mein neuer ***************************** und das Token ist tok_998877.',
        };
      case 'KEYWORD_VALUE_BEFORE':
        return {
          placeholder: 'z. B. PIN oder Code',
          shortHint:
            'Nur das Schlüsselwort nach dem Wert eingeben – der Wert davor wird automatisch erkannt und geschwärzt.',
          exampleBefore: 'Der Code 482910 ist der PIN für das Konto.',
          exampleAfter: 'Der Code ************************** für das Konto.',
        };
      case 'EXACT':
        return {
          placeholder: 'z. B. sk-live-987654321',
          shortHint:
            'Exaktes Wort oder exakten Wert eingeben, der im Text geschwärzt werden soll.',
          exampleBefore: 'Bitte nutze den Schlüssel sk-live-987654321 heute.',
          exampleAfter: 'Bitte nutze den Schlüssel ***************** heute.',
        };
      case 'REGEX':
      default:
        return {
          placeholder: 'z. B. sk_[a-zA-Z0-9_-]{8,}',
          shortHint:
            'Regulären Ausdruck eingeben und im nächsten Schritt gegen echten Testtext prüfen.',
          exampleBefore: 'Token: tok_998877',
          exampleAfter: 'Token: *********',
        };
    }
  });

  ngOnInit(): void {
    const userId = this.userService.getCurrentUserId();
    if (!userId) return;

    this.predictorService
      .getAvailableCategories(userId, 'sanitization', [])
      .then((reasons) => this.availableReasons.set(reasons))
      .catch((err) => console.error('Fehler beim Laden der Reasons:', err));
  }

  public onSelectType(type: SandboxType): void {
    const previousType = this.selectedType();
    this.selectedType.set(type);
    this.step.set('edit');
    this.previewResult.set(null);
    this.checkError.set(null);

    if (type !== 'REGEX' && type !== previousType) {
      this.regexLiteralTrigger.update((n) => n + 1);
    }
  }

  public onStandardValueChange(val: string): void {
    this.standardValue.set(val);
    this.previewResult.set(null);
  }

  public onRegexStateChange(state: RegexPainterState): void {
    this.regexState.set(state);
    this.previewResult.set(null);
  }

  public onRegexLiteralAdded(_literalText: string): void {
    if (this.selectedType() === 'REGEX') {
      this.regexLiteralTrigger.update((n) => n + 1);
    }
  }

  public async openCheckStep(): Promise<void> {
    if (!this.canProceedToCheck()) return;

    this.checkText.set(this.activeSourceText());
    this.step.set('preview');
    await this.runBackendCheck();
  }

  public backToEdit(): void {
    this.step.set('edit');
  }

  public async runBackendCheck(): Promise<void> {
    const value = this.finalValue();
    if (!value || !this.canProceedToCheck()) return;

    this.isChecking.set(true);
    this.checkError.set(null);

    try {
      const response = await this.sanitizationService.testPattern(
        this.checkText(),
        value,
        this.selectedType()
      );
      this.previewResult.set(response);
    } catch (err) {
      console.error('Fehler beim Backend-Pattern-Check:', err);
      this.previewResult.set(null);
      this.checkError.set('Backend-Prüfung fehlgeschlagen. Bitte später erneut versuchen.');
    } finally {
      this.isChecking.set(false);
    }
  }

  public submitPattern(): void {
    const value = this.finalValue();
    if (!value || !this.canConfirmSave()) return;

    const type = this.selectedType();
    const reason = this.patternReason().trim() || 'SENSITIVE_DATA';

    this.sanitizationService.createPattern(value, type, reason);
    this.notificationService.showNotification(
      'Neues Muster aus der Sandbox in die Warteschlange eingereiht.',
      'success'
    );
    this.patternCreated.emit({
      selectedText: value,
      patternType: type,
      reason,
    });
  }

  public close(): void {
    this.cancelled.emit();
  }

  protected toggleHelp(): void {
    this.showHelp.update((v) => !v);
  }
}