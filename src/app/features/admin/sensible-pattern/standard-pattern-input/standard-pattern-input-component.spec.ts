import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StandardPatternInputComponent } from './standard-pattern-input-component';

describe('StandardPatternInputComponent', () => {
  let component: StandardPatternInputComponent;
  let fixture: ComponentFixture<StandardPatternInputComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StandardPatternInputComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StandardPatternInputComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('patternType', 'EXACT');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});