import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PatternSandboxModalComponent } from './pattern-sandbox-modal';
import { SanitizationService } from '../../../../core/services/ai/sanitization/sanitization-service';
import { UniversalPredictorService } from '../../../../core/services/ai/universal-predictor-service';
import { UserService } from '../../../../core/services/user/user-service';
import { NotificationService } from '../../../../core/services/notification/notification-service';
import { CreatePatternFromSelectionDto } from '../../../../core/repositories/dto/create-pattern-from-selection';

describe('PatternSandboxModalComponent', () => {
  let component: PatternSandboxModalComponent;
  let fixture: ComponentFixture<PatternSandboxModalComponent>;

  const sanitizationServiceMock = {
    createPattern: vi.fn(),
  };

  const predictorServiceMock = {
    getAvailableCategories: vi.fn().mockResolvedValue(['PIN', 'TOKEN']),
    predict: vi.fn().mockResolvedValue(''),
  };

  const userServiceMock = {
    getCurrentUserId: vi.fn().mockReturnValue('user-123'),
    currentUser: signal({ id: 'user-123', username: 'TestUser' }),
  };

  const notificationServiceMock = {
    showNotification: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    predictorServiceMock.getAvailableCategories.mockResolvedValue(['PIN', 'TOKEN']);

    await TestBed.configureTestingModule({
      imports: [PatternSandboxModalComponent],
      providers: [
        { provide: SanitizationService, useValue: sanitizationServiceMock },
        { provide: UniversalPredictorService, useValue: predictorServiceMock },
        { provide: UserService, useValue: userServiceMock },
        { provide: NotificationService, useValue: notificationServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PatternSandboxModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('sollte erstellt werden und verfügbare Gründe beim Init laden', () => {
    expect(component).toBeTruthy();
    expect(predictorServiceMock.getAvailableCategories).toHaveBeenCalledWith(
      'user-123',
      'sanitization',
      []
    );
    expect(component.availableReasons()).toEqual(['PIN', 'TOKEN']);
  });

  it('sollte bei Standard-Typen submitPattern aktivieren und Muster speichern', () => {
    const created: CreatePatternFromSelectionDto[] = [];
    component.patternCreated.subscribe((dto) => created.push(dto));

    expect(component.canSubmit()).toBe(false);

    component.onStandardValueChange('  geheim-key  ');
    component.patternReason.set('TOKEN');
    expect(component.finalValue()).toBe('geheim-key');
    expect(component.canSubmit()).toBe(true);

    component.submitPattern();

    expect(sanitizationServiceMock.createPattern).toHaveBeenCalledWith(
      'geheim-key',
      'EXACT',
      'TOKEN'
    );
    expect(notificationServiceMock.showNotification).toHaveBeenCalled();
    expect(created).toEqual([
      {
        selectedText: 'geheim-key',
        patternType: 'EXACT',
        reason: 'TOKEN',
      },
    ]);
  });

  it('sollte im REGEX-Modus ungültige Regex-Zustände blockieren', () => {
    component.onSelectType('REGEX');
    component.onRegexStateChange({ regex: '[invalid', isValid: false });

    expect(component.canSubmit()).toBe(false);

    component.onRegexStateChange({ regex: '\\d{4}', isValid: true });
    expect(component.canSubmit()).toBe(true);
  });

  it('sollte beim Schließen cancelled emittieren', () => {
    const onCancel = vi.fn();
    component.cancelled.subscribe(onCancel);

    component.close();
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});