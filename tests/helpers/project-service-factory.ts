import { computed, signal } from '@angular/core';
import { vi } from 'vitest';
import { of } from 'rxjs';
import { ProjectService } from '../../src/app/core/services/project/project-service';
import { TeamService } from '../../src/app/core/services/team/team-service';
import { MasterDataService } from '../../src/app/core/services/admin/master-data-service';
import { Project } from '../../src/app/core/models/project';
import { ProjectMember } from '../../src/app/core/models/project-member';

export interface MockProjectServiceOverrides {
  initialProjects?: Project[];
  [key: string]: any;
}

export function createMockProjectService(overrides: MockProjectServiceOverrides = {}) {
  const allProjectsPool = signal<Project[]>(overrides.initialProjects ?? []);
  const activeProjectIdSignal = signal<string | null>(null);
  const activeMilestoneIdSignal = signal<string | null>(null);
  const degradedMilestones = signal<string[]>([]);
  const dashboardStatsSignal = signal<any>(null);

  const myProjectsList = computed(() => allProjectsPool());
  const projectsList = computed(() => allProjectsPool());
  const degradedMilestonesSignal = computed(() => degradedMilestones());
  const activeMilestoneId = activeMilestoneIdSignal.asReadonly();
  const activeProjectId = activeProjectIdSignal.asReadonly();
  const currentProjectMembersSignal = computed<ProjectMember[]>(() => {
    const id = activeProjectIdSignal();
    const proj = allProjectsPool().find(p => p.id === id);
    return proj?.teamMembers ?? [];
  });
  const suggestions = computed(() => null);
  const dashboardStats = dashboardStatsSignal.asReadonly();

  const mock = {
    allProjectsPool,
    myProjectsList,
    projectsList,
    degradedMilestonesSignal,
    activeMilestoneId,
    activeProjectId,
    currentProjectMembersSignal,
    suggestions,
    dashboardStats,
    setDegradedWereShown: vi.fn(),
    setActiveProjectId: vi.fn((id: string | null) => activeProjectIdSignal.set(id)),
    setActiveMilestoneId: vi.fn((id: string | null) => activeMilestoneIdSignal.set(id)),
    getProjectIdByMilestoneId: vi.fn().mockReturnValue(null),
    calculateMilestoneStatus: vi.fn().mockReturnValue('Offen'),
    calculateMilestoneProgress: vi.fn().mockReturnValue(0),
    updateMilestoneInProject: vi.fn(),
    saveCalculatedProject: vi.fn(),
    updateCalculatedProject: vi.fn(),
    removeProject: vi.fn(),
    addMemberToProject: vi.fn(),
    removeMemberFromProject: vi.fn(),
    getProjectUsersSignal: vi.fn(() => signal([])),
    getProjectUsers$: vi.fn(() => of([])),
    acceptSuggestion: vi.fn(),
    degradeSuggestion: vi.fn(),
    ignoreSuggestions: vi.fn(),
    loadMilestoneSuggestions: vi.fn(),
    loadDashboardStatistics: vi.fn(),
    cleanSuggestions: vi.fn(),
    hasPermission: vi.fn().mockReturnValue(true),
    resetData: vi.fn(),
    ...overrides
  };

  return mock as unknown as ProjectService & typeof mock;
}
