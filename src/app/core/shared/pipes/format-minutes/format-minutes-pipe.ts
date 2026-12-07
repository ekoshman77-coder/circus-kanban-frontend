import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'formatMinutes',
  standalone: true
})
export class FormatMinutesPipe implements PipeTransform {
  transform(totalMinutes: number | null | undefined): string {
    if (!totalMinutes || isNaN(totalMinutes) || totalMinutes <= 0) {
      return '0 Min.';
    }

    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    let formated: string = hours > 0? `${hours} Std. ` : ""
    return formated + (minutes > 0? `${minutes} Min.`:  "").trim()
  }
}