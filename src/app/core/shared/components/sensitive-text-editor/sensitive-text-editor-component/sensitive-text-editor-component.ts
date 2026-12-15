import { Component, input, output, signal, effect, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SensitiveMatch } from '../../../../models/sensitive-match';
import { CreatePatternFromSelectionDto } from '../../../../repositories/dto/create-pattern-from-selection';
import { FormsModule } from '@angular/forms';
import { MasterDataService } from '../../../../services/admin/master-data-service';
import { SanitizationService } from '../../../../services/ai/sanitization/sanitization-service';
import { UniversalTagInputComponent } from '../../universal-tag-input-component/universal-tag-input-component';
import { UniversalPredictorService } from '../../../../services/ai/universal-predictor-service';
import { UserService } from '../../../../services/user/user-service';
import { NotificationService } from '../../../../services/notification/notification-service';
import { CreatePattern } from '../../../../models/create-pattern';
import { TestSanitizationPatternResponseDto } from '../../../../repositories/dto/test-sanitization-pattern.dto';

export interface TextSegment {
  text: string;
  textType: 'normal' | 'unknown' | 'approved' | 'unapproved';
  matchId?: string;
}

@Component({
  selector: 'app-sensitive-text-editor-component',
  standalone: true,
  imports: [CommonModule, FormsModule, UniversalTagInputComponent],
  templateUrl: './sensitive-text-editor-component.html',
  styleUrl: './sensitive-text-editor-component.css'
})
export class SensitiveTextEditorComponent {
  public text = input<string>('');
  public matches = input<SensitiveMatch[]>([]);
  public masterDataService = inject(MasterDataService);
  private predictorService = inject(UniversalPredictorService);
  public sanitizationService = inject(SanitizationService);
  private userService = inject(UserService);
  private notificationService = inject(NotificationService);

  public editFinished = output<Map<string, boolean | null>>();
  public cancelled = output<void>();
  public patternCreated = output<CreatePatternFromSelectionDto>();

  public feedbackMap = signal<Map<string, boolean | null>>(new Map());
  public patternTypes = this.masterDataService.patternTypes;
  public textMap = signal<TextSegment[]>([]);
  public isSaving = signal<boolean>(false);

  // Lern-Modus Zustände
  public isLearningModeActive = signal<boolean>(false);
  public selectedTextForPattern = signal<string>('');
  public selectedPatternType = signal<'EXACT' | 'KEYWORD_VALUE_BEFORE' | 'KEYWORD_VALUE_AFTER'>('KEYWORD_VALUE_AFTER');
  public patternReason = signal<string>('SENSITIVE_DATA');
  public availableReasons = signal<string[]>([]);

  public isTestingPattern = signal<boolean>(false);
  public patternTestError = signal<string | null>(null);
  public patternTestResult = signal<TestSanitizationPatternResponseDto | null>(null);

  // Versionstrigger, um den Lern-Text sauber auf den unveränderten Ausgangstext zurückzusetzen
  public learningTextResetKey = signal<number>(0);

  public selectablePatternTypes = computed(() =>
    (this.patternTypes() ?? []).filter((t) => t !== 'REGEX')
  );

  constructor() {
    effect(() => {
      const currentText = this.text();
      this.matches();

      if (currentText && currentText.length > 0) {
        this.parseTextWithMatches();
      } else {
        this.textMap.set([]);
      }
    });
  }

  public async testSelectedPattern(): Promise<void> {
    const selected = this.selectedTextForPattern().trim();
    const fullText = this.text();
    if (!selected || !fullText) return;

    this.isTestingPattern.set(true);
    this.patternTestError.set(null);
    this.patternTestResult.set(null);

    try {
      const result = await this.sanitizationService.testPattern(
        fullText,
        selected,
        this.selectedPatternType()
      );
      this.patternTestResult.set(result);
    } catch (err) {
      console.error('Fehler beim Testen des Musters:', err);
      this.patternTestError.set('Das Muster konnte gegen den Server nicht getestet werden.');
    } finally {
      this.isTestingPattern.set(false);
    }
  }

  public parseTextWithMatches(): void {
    const fullText = this.text();
    const rawMatches = this.matches() || [];
    const feedback = this.feedbackMap();

    if (!rawMatches || rawMatches.length === 0) {
      this.textMap.set([{ text: fullText, textType: 'normal' }]);
      return;
    }

    const sortedMatches = [...rawMatches].sort((a, b) => a.startIndex - b.startIndex);
    const segments: TextSegment[] = [];
    let currentIndex = 0;

    for (const match of sortedMatches) {
      if (match.startIndex > currentIndex) {
        segments.push({
          text: fullText.substring(currentIndex, match.startIndex),
          textType: 'normal'
        });
      }

      const currentStatus = feedback.has(match.id)
        ? feedback.get(match.id)
        : match.isApproved;

      let textType: 'unknown' | 'approved' | 'unapproved' = 'unknown';
      if (currentStatus === true) {
        textType = 'approved';
      } else if (currentStatus === false) {
        textType = 'unapproved';
      }

      segments.push({
        text: fullText.substring(match.startIndex, match.endIndex),
        textType,
        matchId: match.id
      });

      currentIndex = Math.max(currentIndex, match.endIndex);
    }

    if (currentIndex < fullText.length) {
      segments.push({
        text: fullText.substring(currentIndex),
        textType: 'normal'
      });
    }

    this.textMap.set(segments);
  }

  public onSegmentClick(segment: TextSegment): void {
    if (this.isLearningModeActive()) return;
    if (segment.textType === 'normal' || !segment.matchId) return;

    const currentMap = new Map(this.feedbackMap());
    const matchId = segment.matchId;
    const currentStatus = currentMap.get(matchId);

    let nextStatus: boolean | null = true;
    if (currentStatus === true) {
      nextStatus = false;
    } else if (currentStatus === false) {
      nextStatus = null;
    }

    currentMap.set(matchId, nextStatus);
    this.feedbackMap.set(currentMap);
    this.parseTextWithMatches();
  }

  public saveChanges(): void {
    this.editFinished.emit(this.feedbackMap());
  }

  public cancel(): void {
    this.cancelled.emit();
  }

  public toggleLearningMode(): void {
    const nextState = !this.isLearningModeActive();
    this.isLearningModeActive.set(nextState);
    this.resetLearningText();

    if (nextState) {
      this.loadExistingReasons();
    }
  }

  // Setzt ausschließlich den Lern-Modus-Textbereich und die aktuelle Auswahl zurück
  public resetLearningText(): void {
    window.getSelection()?.removeAllRanges();
    this.selectedTextForPattern.set('');
    this.patternReason.set('SENSITIVE_DATA');
    this.learningTextResetKey.update(k => k + 1);

    const container = document.querySelector('.learning-text-box') as HTMLElement | null;
    if (container) {
      container.scrollTop = 0;
    }
  }

  private loadExistingReasons(): void {
    const userId = this.userService.getCurrentUserId();
    if (!userId) return;

    this.predictorService.getAvailableCategories(userId, 'sanitization', []).then(reasons => {
      this.availableReasons.set(reasons);
    }).catch(err => {
      console.error('Fehler beim Laden der Reasons:', err);
    });
  }

  public onTextMouseUp(): void {
    if (!this.isLearningModeActive()) return;

    this.patternTestResult.set(null);
    this.patternTestError.set(null);

    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) return;

    const selectedString = selection.toString()?.trim();
    if (!selectedString || selectedString.length < 2) return;

    const fullText = this.text();
    let selStart = -1;
    let selEnd = -1;

    try {
      const range = selection.getRangeAt(0);
      const container = document.querySelector('.learning-text-box');

      if (container && container.contains(range.commonAncestorContainer)) {
        const preRange = range.cloneRange();
        preRange.selectNodeContents(container);
        preRange.setEnd(range.startContainer, range.startOffset);

        selStart = preRange.toString().length;
        selEnd = selStart + selectedString.length;
      } else {
        selStart = fullText.indexOf(selectedString);
        selEnd = selStart + selectedString.length;
      }
    } catch {
      selStart = fullText.indexOf(selectedString);
      selEnd = selStart + selectedString.length;
    }

    if (selStart === -1) return;

    const existingMatches = this.matches() || [];
    const hasOverlap = existingMatches.some(
      (match) => selStart < match.endIndex && selEnd > match.startIndex
    );

    if (hasOverlap) {
      console.warn('⚠️ Markierung überschneidet sich mit einem bereits vorhandenen Match!');
      selection.removeAllRanges();
      this.selectedTextForPattern.set('');

      this.notificationService.showNotification(
        'Die Markierung überschneidet sich mit einem bereits erkannten sensiblen Bereich.',
        'error'
      );
      return;
    }

    this.selectedTextForPattern.set(selectedString);
  }

  public onPatternTypeChange(newType: string): void {
    this.selectedPatternType.set(newType as any);
    this.patternTestError.set(null);
    this.patternTestResult.set(null);
  }

  public submitNewPattern(): void {
    const text = this.selectedTextForPattern();
    if (!text || text.trim().length === 0) return;

    const dto: CreatePattern = {
      selectedText: text,
      patternType: this.selectedPatternType(),
      reason: this.patternReason() || 'SENSITIVE_DATA'
    };

    this.isSaving.set(true);

    this.sanitizationService.createPattern(
      text,
      this.selectedPatternType(),
      this.patternReason() || 'SENSITIVE_DATA'
    );

    this.selectedTextForPattern.set('');
    this.patternReason.set('SENSITIVE_DATA');
    this.isLearningModeActive.set(false);
    this.isSaving.set(false);

    this.notificationService.showNotification(
      'Muster erfolgreich zur Erstellung in die Warteschlange eingereiht.',
      'success'
    );

    this.patternCreated.emit(dto);
  }
}