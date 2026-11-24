import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorkLogsTabsComponent } from './work-logs-tabs-component';

describe('WorkLogsTabsComponent', () => {
  let component: WorkLogsTabsComponent;
  let fixture: ComponentFixture<WorkLogsTabsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkLogsTabsComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorkLogsTabsComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
