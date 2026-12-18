import { signal } from "@angular/core";
import { UserModel } from "../../src/app/core/models/user-model";
import { AdminTeamService } from "../../src/app/core/services/admin/admin-team-service";

export interface MockAdminTeamServiceOverrides {
  initialUsers?: UserModel[];
  [key: string]: any;
}

export function createMockAdminTeamService(overrides: MockAdminTeamServiceOverrides = {}) {
  const adminUsersSignal = signal<UserModel[]>(overrides.initialUsers ?? []);

  const mock = {
    adminUsersSignal,
    approveMember: vi.fn(),
    deleteMember: vi.fn(),
    getUserById: vi.fn((id: string) => adminUsersSignal().find(u => u.id === id) ?? null),
    checkUnsavedData: vi.fn().mockReturnValue(null),
    resetData: vi.fn(),
    ...overrides,
  };

  return mock as unknown as AdminTeamService & typeof mock;
}
