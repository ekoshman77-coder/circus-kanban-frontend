import { Routes } from '@angular/router';
import { WelcomeComponent } from './features/welcome/welcome-component/welcome-component';
import { TodoPageComponent } from './features/todo/todo-page-component/todo-page-component';
import { StatisticBoardComponent } from './features/statistic-board/statistic-board-component/statistic-board-component';
import { PlannerComponent } from './features/planner/planner-component/planner-component'; // Pfad prüfen!
import { authGuard } from './core/guards/auth-guard';
import { FocusTimerComponent } from './features/focus-timer/focus-timer-component/focus-timer-component';
import { QuickActionCenterComponent } from './features/quick-todo/quick-action-center-component/quick-action-center-component';
import { onlineGuard } from './core/guards/online-guard';
import { IdeaPageComponent } from './features/idea-board/idea-page-component/idea-page-component';
import { ProjectCalculatorComponent } from './features/idea-board/project-calculator-component/project-calculator-component';
import { TeamManagementComponent } from './features/team-management/team-management-component/team-management-component';
import { AdminBoardComponent } from './features/admin/admin-board-component/admin-board-component';
import { adminGuard } from './core/guards/admin-guard';
import { BlueprintPageComponent } from './features/planner/blueprint-page-component/blueprint-page-component';
import { WorkLogsTabsComponent } from './features/work-logs/work-logs-tabs-component/work-logs-tabs-component';

export const routes: Routes = [
    { 
      path: "", 
      component: WelcomeComponent 
    },
    { 
      path: "todopage", 
      component: TodoPageComponent,
      canActivate: [authGuard]
    },
    { 
      path: "statistics", 
      component: StatisticBoardComponent,
      canActivate: [authGuard]
    },
    { 
      path: "planner", 
      component: PlannerComponent,
      canActivate: [authGuard]
    },
    { 
      path: "focus", 
      component: FocusTimerComponent,
      canActivate: [authGuard, onlineGuard]
    },
    { 
      path: "quick-center", 
      component: QuickActionCenterComponent,
      canActivate: [authGuard]
    }, 
    { 
      path: "ideas", 
      component: IdeaPageComponent,
      canActivate: [authGuard]
    },
    { 
      path: "calculator", 
      component: ProjectCalculatorComponent,
      canActivate: [authGuard]
    },
    { 
      path: "team", 
      component: TeamManagementComponent,
      canActivate: [authGuard]
    },
    { 
      path: "blueprint", 
      component: BlueprintPageComponent,
      canActivate: [authGuard]
    },
    { 
      path: "work-logs", 
      component: WorkLogsTabsComponent,
      canActivate: [authGuard]
    },
    { 
      path: "admin", 
      component: AdminBoardComponent,
      canActivate: [authGuard, adminGuard]
    }
];