import { Component, signal } from '@angular/core';
import { WorkLogMineComponent } from '../work-logs-component/work-logs-component';
import { WorkLogTeamComponent } from '../work-logs-team-component/work-logs-team-component';
import { WorkLogAnalyticsComponent } from '../work-logs-analytics-component/work-logs-analytics-component';
import { WorkLogsDrawerComponent } from '../work-logs-drawer-component/work-logs-drawer-component';

export type WorkLogTab = 'mine' | 'team' | 'analytics';

@Component({
  selector: 'app-work-logs-tabs',
  imports: [WorkLogMineComponent, WorkLogTeamComponent, WorkLogAnalyticsComponent],
  templateUrl: './work-logs-tabs-component.html',
  styleUrl: './work-logs-tabs-component.css',
})
export class WorkLogsTabsComponent {
  protected activeTab = signal<WorkLogTab>('mine');

  protected setTab(tab: WorkLogTab): void {
    this.activeTab.set(tab);
  }
}
