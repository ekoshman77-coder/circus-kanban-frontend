import { SensitivePattern } from '../../models/sensitive-pattern';
import { ArrayStateProvider } from '../central-queue/state-providers/array-state-provider';

export class SensitivePatternStateProvider extends ArrayStateProvider<SensitivePattern> {
  protected override storageKey = 'global_sensitive_patterns_pool';
  protected modelStatic = SensitivePattern;

  constructor() {
    super([]);
  }

  public override applyActionPayload(action: string, payload: any): void {
    switch (action) {
      case 'SET_PATTERNS': {
        const patterns = Array.isArray(payload?.patterns)
          ? payload.patterns.map((p: any) =>
              p instanceof SensitivePattern ? p : SensitivePattern.fromJson(p)
            )
          : [];
        this.setRawState(patterns);
        break;
      }
      case 'DELETE': {
        if (payload?.id) {
          this.removeItemById(payload.id);
        }
        break;
      }
    }
  }
}