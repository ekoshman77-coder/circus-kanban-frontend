import { computed, inject, Injectable, signal } from '@angular/core';
import { SensitivePattern } from '../../models/sensitive-pattern';
import { SensitivePatternDataManager } from './sensitive-pattern-data.manager';

@Injectable({
  providedIn: 'root',
})
export class SensitivePatternService {
  private dataManager = inject(SensitivePatternDataManager);

  // --- REAKTIVER STATE (SIGNALS) ---
  public readonly patternsSignal = this.dataManager.allPatterns;
  public readonly searchQuerySignal = signal('');
  public readonly selectedTypeSignal = signal<string>('ALL');

public readonly filteredPatternsSignal = computed(() => {
    const patterns = this.patternsSignal();
    const query = this.searchQuerySignal().trim().toLowerCase();
    const selectedType = this.selectedTypeSignal();

    return patterns
      .filter((pattern) => {
        const matchesType =
          selectedType === 'ALL' || pattern.patternType === selectedType;

        if (!matchesType) {
          return false;
        }

        if (!query) {
          return true;
        }

        return (
          pattern.patternValue.toLowerCase().includes(query) ||
          pattern.reason.toLowerCase().includes(query) ||
          pattern.patternType.toLowerCase().includes(query)
        );
      })
      .sort((a, b) =>
        a.patternType.localeCompare(b.patternType) ||
        a.reason.localeCompare(b.reason) ||
        a.id.localeCompare(b.id)
      );
  });
  
  public readonly patternCountSignal = computed(() => this.patternsSignal().length);

  // --- AKTIONEN ---
  public deletePattern(pattern: SensitivePattern): void {
    this.dataManager.deletePattern(pattern);
  }

  public resetFilters(): void {
    this.searchQuerySignal.set('');
    this.selectedTypeSignal.set('ALL');
  }
}