import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { Component, computed, inject, signal } from '@angular/core';
import { SensitivePattern } from '../../../../core/models/sensitive-pattern';
import { SensitivePatternService } from '../../../../core/services/sensitive-pattern/sensitive-pattern-service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PatternSandboxModalComponent } from '../pattern-sandbox-modal/pattern-sandbox-modal';
import { UniversalPopupComponent } from '../../../../core/shared/components/universal-popup-component/universal-popup-component';
import { PatternCardComponent } from '../pattern-card-component/pattern-card-component';

@Component({
  selector: 'app-admin-sensible-pattern',
  imports: [
    CommonModule, 
    FormsModule, 
    DragDropModule, 
    PatternSandboxModalComponent,
    UniversalPopupComponent,
    PatternCardComponent
  ],
  templateUrl: './admin-sensible-pattern-component.html',
  styleUrl: './admin-sensible-pattern-component.css',
})
export class AdminSensiblePatternComponent {
  private patternService = inject(SensitivePatternService);

  public searchQuery = this.patternService.searchQuerySignal;
  public selectedType = this.patternService.selectedTypeSignal;
  public patterns = this.patternService.filteredPatternsSignal;
  public totalCount = this.patternService.patternCountSignal;

  public pendingDeletePattern = signal<SensitivePattern | null>(null);

  public isSandboxOpen = signal<boolean>(false);
  private expandedPatternIds = signal<Set<string>>(new Set());

  public hasActiveFilters = computed(
    () => this.searchQuery().trim().length > 0 || this.selectedType() !== 'ALL'
  );

  public isPatternExpanded(patternId: string): boolean {
    return this.expandedPatternIds().has(patternId);
  }

  public toggleRawPattern(patternId: string, event: MouseEvent): void {
    event.stopPropagation();
    const updated = new Set(this.expandedPatternIds());
    if (updated.has(patternId)) {
      updated.delete(patternId);
    } else {
      updated.add(patternId);
    }
    this.expandedPatternIds.set(updated);
  }

  public onDropInTrash(event: CdkDragDrop<any>): void {
    const draggedPattern = event.item.data as SensitivePattern;
    if (!draggedPattern) return;

    this.pendingDeletePattern.set(draggedPattern);
  }

  public confirmDeletePattern(pattern: SensitivePattern | null): void {
    this.pendingDeletePattern.set(null);
    if (!pattern) return;

    this.patternService.deletePattern(pattern);
  }

  public cancelDeletePattern(): void {
    this.pendingDeletePattern.set(null);
  }

  public openSandbox(): void {
    this.isSandboxOpen.set(true);
  }

  public closeSandbox(): void {
    this.isSandboxOpen.set(false);
  }

  public onPatternCreated(): void {
    this.closeSandbox();
  }

  public resetFilters(): void {
    this.patternService.resetFilters();
  }
}