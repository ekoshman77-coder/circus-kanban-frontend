import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorkLogsDrawerComponent } from './work-logs-drawer-component';

describe('WorkLogsDrawerComponent', () => {
  let component: WorkLogsDrawerComponent;
  let fixture: ComponentFixture<WorkLogsDrawerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkLogsDrawerComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorkLogsDrawerComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
