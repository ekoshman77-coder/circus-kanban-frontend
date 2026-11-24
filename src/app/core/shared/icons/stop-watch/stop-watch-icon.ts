import { Component, input } from '@angular/core';

@Component({
  selector: 'app-stopwatch-icon',
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2.6"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="13" r="8"></circle>
      <path d="M12 9v4l2.5 1.5"></path>
      <path d="M9 2h6"></path>
      <path d="M19 5l1.5 1.5"></path>
    </svg>
  `,
})
export class StopwatchIconComponent {
  size = input<number>(16);
}