import { Component, OnInit, computed, inject, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UniversalTagInputComponent } from '../../../../core/shared/components/universal-tag-input-component/universal-tag-input-component';
import { SanitizationService } from '../../../../core/services/ai/sanitization/sanitization-service';
import { UniversalPredictorService } from '../../../../core/services/ai/universal-predictor-service';
import { UserService } from '../../../../core/services/user/user-service';
import { NotificationService } from '../../../../core/services/notification/notification-service';
import { CreatePatternFromSelectionDto } from '../../../../core/repositories/dto/create-pattern-from-selection';
import { StandardPatternInputComponent, StandardPatternType } from '../standard-pattern-input/standard-pattern-input-component';
import { RegexPainterComponent, RegexPainterState } from '../regex-painter-component/regex-painter-component';

export type SandboxType = StandardPatternType | 'REGEX';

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

  public availableReasons = signal<string[]>([]);
  public selectedType = signal<SandboxType>('EXACT');
  public standardValue = signal<string>('');
  public regexState = signal<RegexPainterState>({ regex: '', isValid: true });
  public patternReason = signal<string>('SENSITIVE_DATA');

  public finalValue = computed<string>(() =>
    this.selectedType() === 'REGEX'
      ? this.regexState().regex
      : this.standardValue().trim()
  );

  public regexLiteralTrigger = signal<number>(0);

  public sandboxExtraParams = computed<Record<string, unknown>>(() => ({
    patternType: this.selectedType(),
  }));

  public standardPatternType = computed<StandardPatternType>(() => {
    const current = this.selectedType();
    return current === 'REGEX' ? 'EXACT' : current;
  });

  public canSubmit = computed<boolean>(() => {
    if (!this.finalValue()) return false;
    return this.selectedType() === 'REGEX' ? this.regexState().isValid : true;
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

    if (type !== 'REGEX' && type !== previousType) {
      this.regexLiteralTrigger.update((n) => n + 1);
    }
  }

  public onStandardValueChange(val: string): void {
    this.standardValue.set(val);
  }

  public onRegexStateChange(state: RegexPainterState): void {
    this.regexState.set(state);
  }

  public onRegexLiteralAdded(_literalText: string): void {
    if (this.selectedType() === 'REGEX') {
      this.regexLiteralTrigger.update((n) => n + 1);
    }
  }

  public submitPattern(): void {
    const value = this.finalValue();
    if (!value || !this.canSubmit()) return;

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
}