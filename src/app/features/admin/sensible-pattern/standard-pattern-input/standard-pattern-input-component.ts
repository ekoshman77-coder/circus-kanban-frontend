import { CommonModule } from '@angular/common';
import { Component, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

export type StandardPatternType =
  | 'EXACT'
  | 'KEYWORD_VALUE_AFTER'
  | 'KEYWORD_VALUE_BEFORE';

const DEFAULT_SAMPLE_TEXTS: Record<StandardPatternType, string> = {
  EXACT:
    'Bitte prüfe den Vorgang zu IBAN DE89370400440532013000 oder dem Stichwort geheim.',
  KEYWORD_VALUE_AFTER:
    'Mein neuer API-Key lautet: sk-live-987654321 und das Token ist tok_998877.',
  KEYWORD_VALUE_BEFORE:
    'Der Betrag 149,90 EUR ist fällig und die Nummer 4829 ist die PIN.',
};

@Component({
  selector: 'app-standard-pattern-input',
  imports: [CommonModule, FormsModule],
  templateUrl: './standard-pattern-input-component.html',
  styleUrl: './standard-pattern-input-component.css',
})
export class StandardPatternInputComponent {
  public patternType = input.required<StandardPatternType>();
  public value = input<string>('');

  public valueChange = output<string>();
  public textPickedFromSample = output<string>();
  public sampleTextChange = output<string>();

  public sampleText = signal<string>(DEFAULT_SAMPLE_TEXTS.KEYWORD_VALUE_AFTER);
  private hasCustomSampleText = false;

  constructor() {
    effect(() => {
      const type = this.patternType();
      if (!this.hasCustomSampleText) {
        const next = DEFAULT_SAMPLE_TEXTS[type];
        this.sampleText.set(next);
        this.sampleTextChange.emit(next);
      }
    });
  }

  public onSampleTextChange(nextText: string): void {
    this.hasCustomSampleText = true;
    this.sampleText.set(nextText);
    this.sampleTextChange.emit(nextText);
  }

  public resetSampleText(): void {
    this.hasCustomSampleText = false;
    const next = DEFAULT_SAMPLE_TEXTS[this.patternType()];
    this.sampleText.set(next);
    this.sampleTextChange.emit(next);
  }

  public onTextareaSelect(textarea: HTMLTextAreaElement): void {
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    if (start === end) return;

    const picked = textarea.value.substring(start, end).trim();
    if (picked.length >= 2) {
      this.valueChange.emit(picked);
      this.textPickedFromSample.emit(picked);
    }
  }
}