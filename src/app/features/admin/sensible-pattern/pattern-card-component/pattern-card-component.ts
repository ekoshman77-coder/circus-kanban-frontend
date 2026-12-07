import { Component, input, signal } from '@angular/core';
import { SensitivePattern } from '../../../../core/models/sensitive-pattern';

@Component({
  selector: 'app-pattern-card-component',
  imports: [],
  templateUrl: './pattern-card-component.html',
  styleUrl: './pattern-card-component.css',
})
export class PatternCardComponent {
public pattern = input.required<SensitivePattern>();
  public isExpanded = signal<boolean>(false);

  public toggleRaw(event: MouseEvent): void {
    event.stopPropagation();
    this.isExpanded.update((v) => !v);
  }
}
