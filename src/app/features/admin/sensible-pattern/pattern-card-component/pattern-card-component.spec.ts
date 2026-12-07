import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PatternCardComponent } from './pattern-card-component';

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
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
