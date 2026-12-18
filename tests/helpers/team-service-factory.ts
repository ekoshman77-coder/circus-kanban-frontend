import { signal } from "@angular/core";
import { TeamService } from "../../src/app/core/services/team/team-service";
import { ProjectMember } from "../../src/app/core/models/project-member";

export interface MockTeamServiceOverrides {
  initialMembers?: ProjectMember[];
  [key: string]: any;
}

export function createMockTeamService(overrides: MockTeamServiceOverrides = {}) {
  const globalMembersSignal = signal<ProjectMember[]>(overrides.initialMembers ?? []);

  const mock = {
    globalMembersSignal,
    updateMember: vi.fn(),
    updateCoffeeAccount: vi.fn(),
    deleteMember: vi.fn(),
    createMember: vi.fn(),
    resetData: vi.fn(),
    ...overrides
  };

  return mock as unknown as TeamService & typeof mock;
}