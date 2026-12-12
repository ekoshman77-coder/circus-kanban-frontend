import { computed, signal } from "@angular/core";
import { ConnectionService, ConnectionStatus } from "../../src/app/core/services/connection/connection-service";
import { of } from "rxjs";

export interface MockConnectionServiceOverrides {
  initialStatus?: ConnectionStatus;
  [key: string]: any;
}

export function createMockConnectionService(overrides: MockConnectionServiceOverrides = {}) {
  const status = signal<ConnectionStatus>(overrides.initialStatus ?? 'ONLINE');
  const isOnline = computed(() => status() === 'ONLINE');
  const isOffline = computed(() => status() === 'OFFLINE');

  const mock = {
    status,
    isOnline,
    isOffline,
    checkRealConnection: vi.fn().mockReturnValue(of(true)),
    ...overrides,
  };

  return mock as unknown as ConnectionService & typeof mock;
}