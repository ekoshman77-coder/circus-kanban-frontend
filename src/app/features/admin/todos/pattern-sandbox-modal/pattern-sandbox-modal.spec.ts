import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PatternSamdboxModal } from './pattern-sandbox-modal';

describe('PatternSamdboxModal', () => {
  let component: PatternSamdboxModal;
  let fixture: ComponentFixture<PatternSamdboxModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PatternSamdboxModal]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PatternSamdboxModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
