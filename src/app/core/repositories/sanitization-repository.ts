import { HttpClient } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { CreatePatternFromSelectionDto } from "./dto/create-pattern-from-selection";
import { sanitizeApiUrl } from "./links";
import { SensitivePatternDto } from "./dto/sensitive-pattern-dto";
import { TestSanitizationPatternRequestDto, TestSanitizationPatternResponseDto } from "./dto/test-sanitization-pattern.dto";

@Injectable({
  providedIn: 'root',
})
export class SanitizationRepository {
  private http = inject(HttpClient);

   public createPattern(dto: CreatePatternFromSelectionDto): Observable<void> {
      return this.http.post<void>(`${sanitizeApiUrl}/pattern-from-selection`, dto);
    }

    public getPatterns(): Observable<SensitivePatternDto[]> {
    return this.http.get<SensitivePatternDto[]>(`${sanitizeApiUrl}/patterns`);
  }

  public deletePattern(id: string): Observable<void> {
    return this.http.delete<void>(`${sanitizeApiUrl}/patterns/${id}`);
  }

  public testPatternAgainstText( dto: TestSanitizationPatternRequestDto ): Observable<TestSanitizationPatternResponseDto> {
    return this.http.post<TestSanitizationPatternResponseDto>(`${sanitizeApiUrl}/patterns/test`, dto);
  }
}