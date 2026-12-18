import { signal } from "@angular/core";
import { MasterDataService } from "../../src/app/core/services/admin/master-data-service";

export interface MockMasterDataServiceOverrides {
  todoRoles?: string[];
  [key: string]: any;
}

export function createMockMasterDataService(overrides: MockMasterDataServiceOverrides = {}) {
  const todoRoles = signal<string[]>(overrides.todoRoles ?? []);
  const emptyList = signal<string[]>([]);

  const mock = {
    patternTypes: emptyList,
    departmentScopes: emptyList,
    allScopes: emptyList,
    departmentRoles: emptyList,
    projectRoles: emptyList,
    todoRoles,
    otherRoles: emptyList,
    allRoles: emptyList,
    resources: emptyList,
    actions: emptyList,
    specializations: emptyList,
    ...overrides
  };

  return mock as unknown as MasterDataService & typeof mock;
}