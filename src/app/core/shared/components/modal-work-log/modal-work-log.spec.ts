import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ModalWorkLog } from './modal-work-log';

describe('ModalWorkLog', () => {
  let component: ModalWorkLog;
  let fixture: ComponentFixture<ModalWorkLog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ModalWorkLog]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ModalWorkLog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
