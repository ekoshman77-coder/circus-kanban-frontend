import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { todoApiUrl } from './links';
import { WorkLogBatchResponseDto, WorkLogEntryJson, WorkLogRequest, WorkLogResponseDto, WorkLogResponseItemDto } from './dto/work-log-dto';
import { WorkLog } from '../models/work-log';

export interface TeamWorkLogsRange {
    from: number;
    to: number;
}

@Injectable({
    providedIn: 'root'
})
export class WorkLogRepository {
    private http = inject(HttpClient);

    // 📥 Alle WorkLogs laden (JSON enthält bereits die todoId)
    public getWorkLogs(todoId: string): Observable<WorkLog[]> {
        return this.http.get<WorkLogEntryJson[]>(`${todoApiUrl}/${todoId}/worklogs`).pipe(
            map(jsonArray => jsonArray.map(json => {
                const entryJson: WorkLogEntryJson = {
                    ...json,
                    todoId
                }
                return WorkLog.fromJson(entryJson)
            }
            ))
        );
    }

    // 📤 Neuen WorkLog erstellen
    public addWorkLog(todoId: string, request: WorkLogRequest): Observable<WorkLog> {
        return this.http.post<WorkLogEntryJson>(`${todoApiUrl}/${todoId}/worklogs`, request).pipe(
            map(json => {
                const entryJson: WorkLogEntryJson = {
                    ...json,
                    todoId
                }
                return WorkLog.fromJson(entryJson)
            })
        );
    }

    public getTeamWorkLogs(range: TeamWorkLogsRange): Observable<WorkLog[]> {
        const params = new HttpParams()
            .set('from', range.from.toString())
            .set('to', range.to.toString());
        console.log("getTeamWorkLogs", params) 
        return this.http.get<WorkLogBatchResponseDto>(`${todoApiUrl}/worklogs/team`, { params }).pipe(
            map(response => {
                const allLogs: WorkLog[] = [];
                const grouped = response?.workLogsByTodoId ?? {};

                Object.keys(grouped).forEach(todoId => {
                    const dtos = grouped[todoId] ?? [];
                    dtos.forEach(dto => {
                        const json: WorkLogEntryJson = { ...dto, todoId };
                        allLogs.push(WorkLog.fromJson(json));
                    });
                });

                return allLogs;
            })
        );
    }
    
    // 🚀 Der neue Batch-Abruf mit starker Typisierung durch WorkLogBatchResponseDto
    public getWorkLogsForTodos(todoIds: string[]): Observable<WorkLog[]> {
        const params = new HttpParams().set('todoIds', todoIds.join(','));

        return this.http.get<WorkLogBatchResponseDto>(`${todoApiUrl}/worklogs/batch`, { params }).pipe(
            map(response => {
                const allLogs: WorkLog[] = [];

                // Wir wandeln die Map vom Server direkt in einen flachen Array um
                Object.keys(response.workLogsByTodoId).forEach(todoId => {
                    const dtos = response.workLogsByTodoId[todoId];
                    dtos.forEach(dto => {
                        const json: WorkLogEntryJson = { ...dto, todoId };
                        allLogs.push(WorkLog.fromJson(json));
                    });
                });

                return allLogs; // Schöner, flacher WorkLog[] Array!
            })
        );
    }
}