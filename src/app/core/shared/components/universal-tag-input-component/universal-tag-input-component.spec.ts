import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UniversalTagInputComponent } from './universal-tag-input-component';
import { UniversalPredictorService } from '../../../services/ai/universal-predictor-service';
import { UserService } from '../../../services/user/user-service';
import { signal } from '@angular/core';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mockUserService } from '@tests/helpers/test-providers';

describe('UniversalTagInputComponent', () => {
  let component: UniversalTagInputComponent;
  let fixture: ComponentFixture<UniversalTagInputComponent>;

  const mockUserIdSignal = signal<string | null>('user-123');

  const mockPredictorService = {
    predict: vi.fn().mockResolvedValue('TOKEN'),
    getAvailableCategories: vi.fn().mockResolvedValue(['PIN', 'PASSWORD', 'TOKEN']),
  };

  beforeEach(async () => {
    vi.useFakeTimers();
    mockUserIdSignal.set('user-123');
    mockPredictorService.predict.mockReset().mockResolvedValue('TOKEN');
    mockPredictorService.getAvailableCategories
      .mockReset()
      .mockResolvedValue(['PIN', 'PASSWORD', 'TOKEN']);

    await TestBed.configureTestingModule({
      imports: [UniversalTagInputComponent],
      providers: [
        { provide: UserService, useValue: mockUserService },
        { provide: UniversalPredictorService, useValue: mockPredictorService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(UniversalTagInputComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('sollte die Komponente erfolgreich erstellen', () => {
    expect(component).toBeTruthy();
  });

  describe('📋 Normalmodus (predictOnlyByTrigger = false)', () => {
    it('sollte erst ab mindestens 2 Zeichen nach dem Debounce vorhersagen', async () => {
      fixture.componentRef.setInput('predictOnlyByTrigger', false);
      fixture.componentRef.setInput('textToWatch', 'A');
      fixture.detectChanges();

      await vi.advanceTimersByTimeAsync(450);
      expect(mockPredictorService.predict).not.toHaveBeenCalled();

      fixture.componentRef.setInput('textToWatch', 'API');
      fixture.detectChanges();

      await vi.advanceTimersByTimeAsync(450);
      expect(mockPredictorService.predict).toHaveBeenCalledTimes(1);
      expect(component.suggestedTag()).toBe('TOKEN');
    });

    it('sollte bei Änderung des predictionTrigger erneut vorhersagen', async () => {
      fixture.componentRef.setInput('predictOnlyByTrigger', false);
      fixture.componentRef.setInput('textToWatch', 'TOKEN');
      fixture.componentRef.setInput('predictionTrigger', 0);
      fixture.detectChanges();

      await vi.advanceTimersByTimeAsync(450);
      expect(mockPredictorService.predict).toHaveBeenCalledTimes(1);

      fixture.componentRef.setInput('predictionTrigger', 1);
      fixture.detectChanges();

      await vi.advanceTimersByTimeAsync(450);
      expect(mockPredictorService.predict).toHaveBeenCalledTimes(2);
    });
  });

  describe('🎯 Trigger-Modus (predictOnlyByTrigger = true)', () => {
    it('sollte vor einem Trigger nicht vorhersagen', async () => {
      fixture.componentRef.setInput('predictOnlyByTrigger', true);
      fixture.componentRef.setInput('textToWatch', 'DE-123');
      fixture.componentRef.setInput('predictionTrigger', 0);
      fixture.detectChanges();

      await vi.advanceTimersByTimeAsync(450);
      expect(mockPredictorService.predict).not.toHaveBeenCalled();
    });

    it('sollte nach Trigger-Änderung bei >= 2 Zeichen vorhersagen', async () => {
      fixture.componentRef.setInput('predictOnlyByTrigger', true);
      fixture.componentRef.setInput('textToWatch', 'DE-123');
      fixture.componentRef.setInput('predictionTrigger', 0);
      fixture.detectChanges();

      fixture.componentRef.setInput('predictionTrigger', 1);
      fixture.detectChanges();

      await vi.advanceTimersByTimeAsync(450);
      expect(mockPredictorService.predict).toHaveBeenCalledTimes(1);
      expect(component.suggestedTag()).toBe('TOKEN');
    });
  });

  describe('🏷️ Vorschlag übernehmen & valueChanged', () => {
    it('sollte beim Übernehmen des Vorschlags textInput setzen und valueChanged emittieren', () => {
      component.suggestedTag.set('TOKEN');
      const spyEmit = vi.spyOn(component.valueChanged, 'emit');

      component.acceptAiSuggestion();

      expect(component.textInput()).toBe('TOKEN');
      expect(component.suggestedTag()).toBeNull();
      expect(spyEmit).toHaveBeenCalledWith('TOKEN');
    });
  });
});
   