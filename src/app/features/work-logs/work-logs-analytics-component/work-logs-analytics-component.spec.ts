import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorkLogsAnalyticsComponent } from './work-logs-analytics-component';

describe('WorkLogsAnalyticsComponent', () => {
  let component: WorkLogsAnalyticsComponent;
  let fixture: ComponentFixture<WorkLogsAnalyticsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkLogsAnalyticsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorkLogsAnalyticsComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
