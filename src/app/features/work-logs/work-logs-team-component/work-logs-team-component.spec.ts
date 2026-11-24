import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorkLogsTeamComponent } from './work-logs-team-component';

describe('WorkLogsTeamComponent', () => {
  let component: WorkLogsTeamComponent;
  let fixture: ComponentFixture<WorkLogsTeamComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkLogsTeamComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorkLogsTeamComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
