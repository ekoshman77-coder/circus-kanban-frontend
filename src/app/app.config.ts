import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners, Type } from '@angular/core';
import { provideRouter } from '@angular/router';

import { routes } from './app.routes';
import { provideHttpClient, withInterceptors, withXsrfConfiguration } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { withCredentialsInterceptor } from './core/interceptors/with-credentials';
import { authErrorInterceptor } from './core/interceptors/auth-error-intercaptor';
import { AUTH_CONTEXT } from './core/services/user/auth-context';
import { UserService } from './core/services/user/user-service';
import { QueueHandlerName } from './core/enums/queue-handler-name';
import { DepartmentDataManager } from './core/services/admin/department-data-manager';
import { NoteDataManagerService } from './core/services/note/note-data-manager-service';
import { UserSettingsDataManager } from './core/services/user/user-settings-data-manager';
import { IQueueHandler } from './core/services/central-queue/queue-handler-interface';
import { AdminTeamManager } from './core/services/admin/admin-team-manager';
import { PlannerDataManagerService } from './core/services/ai/planner-data-manager-service';
import { FocusDataManagerService } from './core/services/focus/focus-data-manager-service';
import { PermissionDataManager } from './core/services/permissions/permission-data-manager';
import { ProjectDataManagerService } from './core/services/project/project-data-manager-service';
import { TeamDataManager } from './core/services/team/team-data-manager';
import { TodoDataManagerService } from './core/services/todo/todo-data-manager-service';
import { DraftService } from './core/services/draft-chains/draft-service';
import { DraftQueueDataManager } from './core/services/draft-chains/draft-data-manager';
import { AdminProjectDataManagerService } from './core/services/admin/projects/admin-project-data-manager';
import { AdminTodoDataManagerService } from './core/services/admin/todos/admin-todo-data-manager';
import { SanitizationDataManager } from './core/services/ai/sanitization/sanitization-data-manager';
import { WorkLogDataManagerService } from './core/services/todo/worklog/work-log-data-manager';
import { SensitivePatternDataManager } from './core/services/sensitive-pattern/sensitive-pattern-data.manager';

const DATA_MANAGER_REGISTRY: Record<QueueHandlerName, Type<IQueueHandler>> = {
  // 1. Höchste Priorität: Hauptfunktionalitäten
  [QueueHandlerName.TODO]: TodoDataManagerService,
  [QueueHandlerName.NOTE]: NoteDataManagerService,
  [QueueHandlerName.PROJECT]: ProjectDataManagerService,
  
  // 2. Mittlere Priorität: Täglicher Arbeitskontext
  [QueueHandlerName.USER_SETTINGS]: UserSettingsDataManager,
  [QueueHandlerName.PLANNER]: PlannerDataManagerService,
  [QueueHandlerName.FOCUS]: FocusDataManagerService,
  [QueueHandlerName.DRAFT]: DraftQueueDataManager,
  [QueueHandlerName.WORK_LOG]: WorkLogDataManagerService,
  
  // 3. Nachgelagerte Stammdaten & Berechtigungen
  [QueueHandlerName.TEAM]: TeamDataManager,
  [QueueHandlerName.DEPARTMENT]: DepartmentDataManager,
  [QueueHandlerName.PERMISSION]: PermissionDataManager,
  [QueueHandlerName.ADMIN_TEAM]: AdminTeamManager,
  [QueueHandlerName.ADMIN_PROJECT]: AdminProjectDataManagerService,
  [QueueHandlerName.ADMIN_TODO]: AdminTodoDataManagerService,
  [QueueHandlerName.SANITIZATION]: SanitizationDataManager,
  [QueueHandlerName.SENSITIVE_PATTERN]: SensitivePatternDataManager
};

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: AUTH_CONTEXT, useExisting: UserService },
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(
      withXsrfConfiguration({
        cookieName: 'XSRF-TOKEN',
        headerName: 'X-XSRF-TOKEN'
      }),
      withInterceptors([
        withCredentialsInterceptor,
        authErrorInterceptor
      ])
    ),
    
    // 🚀 Der moderne Angular Initializer:
    provideAppInitializer(() => {
      Object.values(DATA_MANAGER_REGISTRY).forEach(managerClass => {
        inject(managerClass);
      });
      inject(DraftService)
    }),

    provideAnimations(),
  ]
};