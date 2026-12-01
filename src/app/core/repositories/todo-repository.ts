import { inject, Injectable } from '@angular/core';
import { TeamStatus, Todo } from '../models/todo';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { aiCategoriesApiUrl, sanitizeApiUrl, todoApiUrl } from './links';
import { LoggerService } from '../services/logger/logger-service';
import { TodoUpdateResponse } from './dto/dto-interface';
import { ITodoJSON } from './dto/todo-json';
import { AdminTodoFilter } from './dto/admin-todo-filter';
import { ISanitizationFeedbackDTO } from './dto/senisitive-feedback-dto';
import { IAdminTodosResponseDTO } from './dto/admin-todos-dto';


@Injectable({
  providedIn: 'root',
})
export class TodoRepository {
  private loggerService = inject(LoggerService)

  constructor(private http: HttpClient) { }

  // 📥 Alle To-Dos für diesen User-Namen/ID laden
  getTodos(): Observable<Todo[]> {
    console.log("TodoRepository: getTodos")
    const result = this.http.get<ITodoJSON[]>(todoApiUrl).pipe(
      map(jsonArray => jsonArray.map(json => this.mapToTodoClass(json)))
    );
    console.log("server antwortet for getTodos:", result)
    return result
  }

  // 📤 Neues To-Do senden (enthält im Body bereits die userId)
  createTodo(todo: Todo): Observable<Todo> {
    return this.http.post<ITodoJSON>(todoApiUrl, todo).pipe(
      map(json => this.mapToTodoClass(json))
    );
  }

  public updateTodo(todo: Todo): Observable<TodoUpdateResponse> {
    console.log("TodoRepository:: updateTodo", todo);

    // 🌟 Wir typisieren den HTTP-Aufruf mit unserem neuen Interface!
    return this.http.put<TodoUpdateResponse>(`${todoApiUrl}/${todo.id}`, todo).pipe(
      map(responseBody => {
        // Wir nutzen deine bewährte Hilfsmethode, um das rohe JSON wieder in die echte Klasse zu mappen
        const mappedTodo = this.mapToTodoClass(responseBody.todo);
        console.log("TodoRepository::update Todo result responseBody: ", responseBody)
        // Wir geben das Paket sauber strukturiert und voll typisiert an die nächste Schicht weiter
        const result = {
          todo: mappedTodo as any, // Cast, da mapToTodoClass die voll funktionsfähige Klasse zurückgibt
          gamificationResult: responseBody.gamificationResult,
          streakInfo: responseBody.streakInfo
        };
        console.log("TodoRepository::update Todo result: ", result)
        return result
      })
    );
  }
  
// 🗑️ 1. Einzelnes To-Do über den Mülleimer löschen
  // Geht an: DELETE /api/todos/{id}
  deleteTodo(id: string): Observable<void> {
    return this.http.delete<void>(`${todoApiUrl}/${id}`);
  }

  // 🗑️ 2. Erledigte private Aufgaben löschen (Footer links)
  // Geht an: POST /api/todos/completed?userId=xyz
  deleteCompleted(userId: string): Observable<void> {
    const params = new HttpParams().set('userId', userId);
    // WICHTIG: POST benötigt einen Body als 2. Parameter (den wir leer/null lassen). 
    // Die params übergeben wir im Konfigurationsobjekt als 3. Parameter!
    return this.http.post<void>(`${todoApiUrl}/completed`, null, { params });
  }

  // 🗑️ 3. Alle privaten Aufgaben löschen (Footer rechts)
  // Geht an: POST /api/todos/all?userId=xyz
  deleteAll(userId: string): Observable<void> {
    const params = new HttpParams().set('userId', userId);
    return this.http.post<void>(`${todoApiUrl}/all`, null, { params });
  }

  private mapToTodoClass(json: ITodoJSON): Todo {
    return Todo.fromJson(json);
  }

  /**
   * 🔮 KI-Vorschlag vom Server holen
   */
  public getAiCategorySuggestion(text: string, userId: string): Observable<{ suggestedCategory: string }> {
    this.loggerService.info("in todoRepository", "gtAiCategorySuggestion")
    const result = this.http.get<{ suggestedCategory: string }>(
      `${todoApiUrl}/predict?text=${encodeURIComponent(text)}&userId=${userId}`
    );
    this.loggerService.info("in todoRepository", "gtAiCategorySuggestion result ist da")
    return result
  }

  /**
   * 📋 Alle Kategorien vom Server holen (Dynamisch aus der Server-KI)
   */
  public getServerCategories(): Observable<string[]> {
    this.loggerService.info("in todoRepository", "getServerCategories über KI-Endpoint");

    // 🎯 Fix: Wir nutzen aiCategoriesApiUrl (/api/ai/categories) statt todoApiUrl
    // 🎯 Fix: Wir übergeben 'contextType=todo' anstelle von userId, wie vom AIController gefordert!
    const result = this.http.get<string[]>(`${aiCategoriesApiUrl}?contextType=todo`);

    this.loggerService.info("in todoRepository", "getServerCategories KI-Antwort erhalten");
    return result;
  }

  /**
 * 📋 Holt die für den User relevanten Todos (Projekt + Privat) inkl. Zeitfenster-Filter
 */
  public getRelevantTodos(daysLookback: number = 30): Observable<Todo[]> {
    const params = new HttpParams()
      .set('daysLookback', daysLookback.toString());

    return this.http.get<ITodoJSON[]>(`${todoApiUrl}/relevant`, { params }).pipe(
      map(jsonArray => jsonArray.map(json => this.mapToTodoClass(json)))
    );
  }

  /**
 * 🧠 Holt die KI-generierten Quick-Panel-Vorschläge vom Server
 */
  public getQuickPredictions(modus: 'PAUSE' | 'ACTIVE'): Observable<string[]> {
    const params = new HttpParams().set('modus', modus);
    return this.http.get<string[]>(`${todoApiUrl}/quick-predictions`, { params });
  }

  public getAdminTodosByFilter(filter: AdminTodoFilter): Observable<ITodoJSON[]> {
  return this.http.post<ITodoJSON[]>(`${todoApiUrl}/admin/filter`, filter);
  }

  /**
   * 👑 Admin: To-Do aus dem Archiv/Papierkorb wiederherstellen
   */
  public restoreAdminTodo(id: string): Observable<void> {
    return this.http.put<void>(`${todoApiUrl}/${id}/restore`, null);
  }

  /**
   * 🧹 Schickt das Admin-Feedback für sensible Daten an den SanitizationController
   */
  public sendSanitizationFeedback(feedbackDto: ISanitizationFeedbackDTO): Observable<Todo> {
    console.log("TodoRepository:: feedback", feedbackDto)
    return this.http.post<ITodoJSON>(`${sanitizeApiUrl}/apply`, feedbackDto).pipe(
      map(todo => Todo.fromJson(todo))
    );
  }

  /**
   * 👑 Admin: Alle aktiven und gelöschten Admin-To-Dos in zwei separaten Listen laden
   */
  public getAllAdminTodos(): Observable<IAdminTodosResponseDTO> {
    return this.http.get<IAdminTodosResponseDTO>(`${todoApiUrl}/admin`);
  }
}  
