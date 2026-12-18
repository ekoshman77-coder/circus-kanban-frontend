import { Component, effect, inject, input, OnInit, signal, OnDestroy, output } from '@angular/core';
import { UniversalPredictorService } from '../../../services/ai/universal-predictor-service';
import { UserService } from '../../../services/user/user-service';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';

@Component({
  selector: 'app-universal-tag-input-component',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './universal-tag-input-component.html',
  styleUrl: './universal-tag-input-component.css',
})
export class UniversalTagInputComponent implements OnInit, OnDestroy {
  private predictorService = inject(UniversalPredictorService);
  private userService = inject(UserService);

  public textToWatch = input<string>('');
  public contextType = input<'todo' | 'note' | 'sanitization'>('todo');
  public placeholder = input<string>('Kategorie...');
  public initialValue = input<string>('');
  public currentCategories = input<string[]>([]);

  // Generische Steuerung für trigger-basierte Vorhersagen & Zusatzparameter
  public predictOnlyByTrigger = input<boolean>(false);
  public predictionTrigger = input<unknown>(undefined);
  public extraParams = input<Record<string, unknown> | undefined>(undefined);

  public valueChanged = output<string>();

  // Interne UI-Signale
  public textInput = signal<string>('');
  public suggestedTag = signal<string | null>(null);
  public isDropdownOpen = signal<boolean>(false);
  public availableTags = signal<string[]>([]);
  public isAiLoading = signal<boolean>(false);
  public isUserTyping = signal<boolean>(false);

  private lastSeenInitialValue: string | null = null;
  private lastSeenTrigger: unknown = 0;
  private hasTriggeredAfterInit = false;
  private triggerSequence = 0;

  private searchSubject = new Subject<{ text: string; seq: number }>();
  private searchSubscription!: Subscription;

  constructor() {
    effect(() => {
      const text = this.textToWatch().trim();
      const onlyByTrigger = this.predictOnlyByTrigger();
      const trigger = this.predictionTrigger();
      const initVal = this.initialValue();

      this.syncInitialValue(initVal);
      this.handlePredictionWatch(text, onlyByTrigger, trigger);
    });
  }

  ngOnInit(): void {
    const initVal = this.initialValue();
    this.lastSeenInitialValue = initVal;
    if (initVal) {
      this.textInput.set(initVal);
    }

    this.searchSubscription = this.searchSubject
      .pipe(
        debounceTime(400),
        distinctUntilChanged(
          (prev, curr) => prev.text === curr.text && prev.seq === curr.seq
        )
      )
      .subscribe(({ text }) => {
        this.fetchAiSuggestion(text);
      });
  }

  ngOnDestroy(): void {
    if (this.searchSubscription) {
      this.searchSubscription.unsubscribe();
    }
  }

  private syncInitialValue(initVal: string): void {
    if (initVal !== this.lastSeenInitialValue) {
      this.lastSeenInitialValue = initVal;
      this.textInput.set(initVal);
    }
  }

private handlePredictionWatch(
  text: string,
  onlyByTrigger: boolean,
  trigger: unknown
): void {
  if (trigger !== this.lastSeenTrigger) {
    this.lastSeenTrigger = trigger;
    this.triggerSequence++;
  }

  if (onlyByTrigger) {
    const hasTriggered = typeof trigger === 'number' ? trigger > 0 : Boolean(trigger);
    if (hasTriggered && text.length >= 2) {
      this.queuePrediction(text, this.triggerSequence);
    }
    return;
  }

  if (text.length >= 2) {
    this.queuePrediction(text, this.triggerSequence);
  } else {
    this.resetPredictionState();
  }
}

  private queuePrediction(text: string, seq: number): void {
    this.isUserTyping.set(true);
    this.suggestedTag.set(null);
    this.searchSubject.next({ text, seq });
  }

  private resetPredictionState(): void {
    this.suggestedTag.set(null);
    this.isUserTyping.set(false);
    this.isAiLoading.set(false);
  }

  public async toggleDropdown(): Promise<void> {
    const wirdGeoeffnet = !this.isDropdownOpen();
    this.isDropdownOpen.set(wirdGeoeffnet);

    if (wirdGeoeffnet) {
      const userId = this.userService.getCurrentUserId();
      if (!userId) return;

      try {
        const frischeKategorien = await this.predictorService.getAvailableCategories(
          userId,
          this.contextType(),
          this.currentCategories()
        );
        this.availableTags.set(frischeKategorien);
      } catch (err) {
        console.error('Fehler beim Laden der Dropdown-Kategorien:', err);
      }
    }
  }

  private async fetchAiSuggestion(text: string): Promise<void> {
    const userId = this.userService.getCurrentUserId();
    if (!userId) return;

    this.isAiLoading.set(true);

    try {
      const vorschlag = await this.predictorService.predict(
        text,
        userId,
        this.contextType(),
        this.extraParams()
      );

      if (this.suggestedTag() !== vorschlag) {
        this.suggestedTag.set(vorschlag || null);
      }
    } catch (err) {
      console.error('Fehler bei Service-Vorhersage:', err);
      this.suggestedTag.set(null);
    } finally {
      this.isAiLoading.set(false);
      this.isUserTyping.set(false);
    }
  }

  public updateValue(value: string): void {
    this.textInput.set(value);
    this.valueChanged.emit(value);

    if (this.isDropdownOpen()) {
      this.isDropdownOpen.set(false);
    }
  }

  public acceptAiSuggestion(): void {
    const vorschlag = this.suggestedTag();
    if (vorschlag) {
      this.updateValue(vorschlag);
      this.suggestedTag.set(null);
      this.isDropdownOpen.set(false);
    }
  }

  public selectFromDropdown(tag: string): void {
    this.updateValue(tag);
    this.isDropdownOpen.set(false);
  }

}