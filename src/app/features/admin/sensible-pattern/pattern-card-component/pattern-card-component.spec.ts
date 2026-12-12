import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PatternCardComponent } from './pattern-card-component';
import { SensitivePattern } from '../../../../core/models/sensitive-pattern';

describe('PatternCardComponent', () => {
  let component: PatternCardComponent;
  let fixture: ComponentFixture<PatternCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PatternCardComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PatternCardComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput(
      'pattern',
      new SensitivePattern({
        id: 'pattern-1',
        patternValue: 'geheim',
        patternType: 'EXACT',
        reason: 'Testgrund',
      })
    );
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});