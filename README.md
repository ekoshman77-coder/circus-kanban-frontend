# Circus Kanban – Frontend 🚀
> Reaktives Fullstack-Ökosystem für agiles Projekt- und Selbstmanagement

> [!IMPORTANT]
> **Aktueller Entwicklungsstand:** Der neueste Quellcode und alle aktuellen Features befinden sich im Branch **`dev`**. Bitte wechsle auf GitHub über das Branch-Dropdown oben links zu `dev` (der Standard-Branch enthält einen älteren Stand).

Dieses Repository enthält das **Frontend** der Applikation, eine ganzheitliche Plattform, die klassisches Taskmanagement mit strategischer Projektplanung, Team-Kollaboration, KI-gestützten Empfehlungen und feingranularer Administration vereint.

🔗 **Zugehöriges Backend-Repository:** *SyncFocus & ProjectHub – Backend Engine (Kotlin & Spring Boot)*

---

## 🏗️ Technologischer Stack
* **Framework:** Angular 21 (Moderne Standalone-Architektur mit Signals & Reactive Control Flow)
* **Reaktivität & Datenfluss:** Angular Signals (`signal`, `computed`), RxJS-Pipelines, Reactive Forms
* **Architekturmuster:** Domain-Driven Design (DDD), Offline-First Queueing, Optimistic UI & State-Provider-Pattern
* **Interaktivität:** Angular CDK Drag & Drop (Kanban-Systeme & Quick-Trash)
* **UI/UX Design:** CSS3/SCSS (Custom Glassmorphism Look, dynamische Farb-Gradients, Responsive Layouts)
* **Netzwerk & Resilience:** HTTP-Interceptoren (Auth/Error Handling), LocalStorage-Persistenz & Offline-Sync

---

## 📖 Architektur-Handbuch & Dokumentation

### 1. Schichtenmodell & Domain-Driven Design (DDD)

Das System trennt fachliche Logik, Zustandshaltung, Daten-Fetching und Offline-Synchronisation strikt in vier Schichten:

```text
[ UI-Komponente ] 
       ↕ (nutzt Signals & Domain-Modelle)
[ Feature Service (z. B. WorkLogService, AdminTodoService) ] 
       ↕ (delegiert an)
[ Data Manager (z. B. WorkLogDataManagerService) ] 
       ├── 1. State Provider (Cache & Signals)
       └── 2. Central Queue Service (Offline-Sync & Rollback)
```

#### A. Domain-Modelle (`WorkLog`, `Todo`, etc.)
* **Verantwortung:** Kapseln die fachliche Datenstruktur und Geschäftslogik.
* **Regel:** Komponenten und Services kommunizieren ausschließlich über echte Domain-Modelle – rohe JSON-Objekte verlassen die Datenschicht nicht.

#### B. UI-Komponenten & Spiegelungsprinzip
* **Verantwortung:** Reines Rendering und Handling von Benutzeraktionen unter strikter Einhaltung des **Spiegelungsprinzips**
* **Regel:** Alle Signale und Methoden werden in der TypeScript-Klasse explizit gespiegelt (z. B. `public isOnline = this.adminTodoService.isOnline`), um direkte Aufrufe tiefer Abhängigkeiten im HTML-Template zu vermeiden[.

#### C. Feature Services / Facades (`WorkLogService`, `DepartmentService`)
* **Verantwortung:** Reaktive Schnittstelle für die UI-Komponenten.
* **Kernmuster:**
  * Konsolidieren rohe DataManager-Signale (z. B. `allWorkLogsPool`).
  * Stellen performante, abgeleitete `computed()`-Signals bereit (z. B. `sortedLogs`, `getLogsForTodo()`, `getLogsForUser()`, `getLogsForTodoAndUser()`), die stets chronologisch sortiert sind.
  * Kapseln Schreiboperationen (z. B. `addWorkLog`), sodass Komponenten sauber von der Infrastruktur entkoppelt bleiben.

#### D. State Provider (`ArrayStateProvider` & `EmptyStateProvider`)
* **Verantwortung:** Verwaltet den lokalen Cache und den reaktiven Zustand im Speicher.
* **Kernmerkmale:**
  * Hält den Zustand über Angular Signals (`getSignal(): Signal<T[]>`).
  * Persistiert Daten im lokalen Storage/Cache.
  * Verarbeitet Mutationen deterministisch über Action-Payloads (`applyActionPayload`), z. B. `SET_LOGS`, `CREATE_WORK_LOG`, `SET_LOGS_FOR_TODO`, `REMOVE_WORK_LOG`.
  * Für Services ohne lokalen Listen-State (wie die Text-Sanitization) kommt der spezialisierte `EmptyStateProvider` zum Einsatz.

#### E. Data Manager (`BaseQueueDataManager`)
* **Verantwortung:** Die Brücke zwischen lokaler UI, State Provider, Server-API und Offline-Queue.
* **Kernmuster:**
  * **Cache-First Loading:** UI-Abfragen prüfen zuerst den lokalen State. Fehlen Daten (z. B. für ein bestimmtes Todo), wird ein initialer Fetch vom Server ausgelöst (`SET_LOGS_FOR_TODO`).
  * **Optimistic Updates:** Erstellungen und Änderungen erzeugen sofort ein lokales Element mit einer temporären ID (`local-...`) und schreiben es in den State, noch bevor der Server antwortet.
  * **Batch Background Sync:** Im Hintergrund werden veraltete (*stale*) Datenpools über gebatchte Server-Anfragen aktualisiert (`fetchFromServer`), sofern die Offline-Queue leer ist.
  * **Queue-Delegation:** Alle Schreib-Transaktionen werden als `QueueItem` an die zentrale Queue übergeben.

---

### 2. Offline-First & Central Queue Architektur

#### 2.1. Betriebsmodi des Systems („Zwei-Hüte“-Modell)
Das System unterstützt zwei zentrale Betriebsmodi, die dynamisch über den `CentralQueueService` (Facade/Wrapper) gesteuert werden:
* **Live Mode (`LiveCentralQueueService`):** Standardmodus für den Produktivbetrieb. Änderungen werden lokal sofort angewendet (Optimistic Updates) und sequenziell über eine FIFO-Warteschlange an den Server gesendet. Bei Verbindungsabbrüchen (`ConnectionService`) pausiert der Versand und Anfragen werden im `LocalStorage` gepuffert.
* **Labor Mode (`LaborCentralQueueService`):** Isolierte Sandbox für sicheres Arbeiten von Praktikanten und Experimente. Mutationen werden lokal angewendet, aber nicht an den Server gesendet, sondern als **Draft-Ketten** gesammelt. Die Kette kann an Vorgesetzte/Betreuer exportiert oder beim Wechsel in den Live Mode auf den Server angewendet werden.
* **Sitzungssicherheit:** Hängende Netzwerkoperationen (`cancelInFlight$`) werden beim Logout sauber bereinigt.

#### 2.2. Queue-Payloads, ID-Mapping & Sanitization
* **Struktur:** Jedes `QueueItem` besitzt eine eindeutige ID, den `serviceName` (`DataManagerType` / `QueueHandlerName`), die `action` sowie ein typisiertes `payload` (erbend von `SnapshotPayload`).
* **Automatisches ID-Mapping:** Aktionen mit dem Präfix `CREATE_` (z. B. `CREATE_WORK_LOG`) werden von `BaseQueueDataManager` automatisch überwacht. Bei erfolgreichem Server-Response ersetzt `checkAndReplaceIds` die temporäre `local-`-ID im State und in nachfolgenden Queue-Items automatisch durch die echte Server-ID.
* **DisplayInfo für Entwürfe:** Jedes Payload trägt ein `displayInfo`-Objekt (z. B. `category: 'Zeit buchen'`, `title: todo.task`), damit der `DraftService` fehlerhafte Requests visuell verständlich aufbereiten kann.
* **Sanitization-Integration:** Der `SanitizationDataManager` sendet neue Muster (`CREATE_PATTERN` via `CreatePatternPayload`) ebenfalls über die Queue – inklusive Duplikatschutz (`HTTP 409`) und voller Labor-Modus-Tauglichkeit.

#### 2.3. Gezieltes Rollback & Fehlerbehandlung (Failure-Ketten)
* **Kein Überschreiben durch alte Snapshots:** Um den globalen Datenpool nicht durch veraltete Snapshots zu korrumpieren (was zwischenzeitlich geladene Daten überschreiben würde), löst `rollbackItem` bei Fehlern gezielt eine Entfernungs-Action über `applyActionPayload` aus (z. B. `REMOVE_WORK_LOG` mit `payload.id`).
* **Failure-Ketten & Drafts:** Fehlgeschlagene Requests im Live-Modus werden in `Failure-Ketten` umgewandelt und in die `DraftBox` überführt, wo sie korrigiert oder erneut gesendet werden können.
* **403 Forbidden & Eskalation:** Bei fehlenden RBAC-Rechten (`HTTP 403`) werden Drafts gesichert und können an Administratoren zur Freigabe eskaliert werden.

---

### 3. End-to-End Datenfluss am Beispiel „Arbeitszeit buchen“

1. **User-Aktion:** Die UI-Komponente ruft `workLogService.addWorkLog(workLog, todoTitle)` auf.
2. **Vorbereitung:** Service & DataManager generieren eine temporäre `local-`-ID und bauen das `WorkLogPayload` (inkl. `userId` für Multi-User-Delegation und `displayInfo` für die Draft-Box).
3. **Optimistic Update:** Das Log wird sofort via `CREATE_WORK_LOG` in den `WorkLogStateProvider` geschrieben – die UI aktualisiert sich ohne Latenz reaktiv über Signals.
4. **Queue Enqueue:** Das `QueueItem` wird in den `CentralQueueService` eingereiht.
5. **Netzwerk & Sync:**
   * **Online & Erfolg:** `executeQueueItem` sendet das Log an den Server. `BaseQueueDataManager` erkennt das `CREATE_`-Präfix und tauscht die `local-`-ID automatisch gegen die echte Server-ID aus.
   * **Fehlerfall:** `rollbackItem` fängt den Fehler ab, triggert gezielt `REMOVE_WORK_LOG` im StateProvider (entfernt das temporäre Log sauber) und übergibt den Entwurf an die `DraftBox`.

---

### 4. Manager Registry & Interface Uniformity

* **Enum & Record Konfiguration:** Alle Manager sind im `DataManagerType`-Enum definiert und werden beim Start über eine Record-Konstante zentral instantiiert und registriert.
* **Polymorphismus (`IQueueHandler`):** Jeder DataManager implementiert `IQueueHandler` für einheitliche Fetch-, Signal-, Rollback- und Rollforward-Operationen.
* **Bootstrapping & Cleanup:** Ermöglicht zweiphasiges Laden beim App-Start, vollständiges Cleanup beim Logout sowie präzise Ansprache einzelner Queue-Items.

---

### 5. Navigation, UI-Struktur & KI-Anbindung

* **App Header & Gamification:** Anzeige von Level-Icon, prozeduralem Level-Titel, dynamischem XP-Fortschrittsbalken (`progressPercent()`), Live-Verbindungsstatus (`ConnectionService`) und Draft-Badge.
* **Routing & Tools (`🧰`):**
  * **Haupt-Tabs:** Startseite (`/`), Aufgaben & Board (`/todopage`), Ideen (`/ideas`), Team (`/team`).
  * **Tools-Dropdown:** Smart Planner (`/planner`), Fokus-Timer (`/focus`), Statistiken (`/statistics`), Quick-Center (`/quick-center`) sowie das geschützte Admin-Board (`/admin` via `@if (isAdmin())` und Guards) mit User-/Projekt-Management (75%-Zone) und Admin Todo Board (Direct Fetch ohne Queue-Puffer).
* **Globale Overlays:** `StreakPanel`, `DraftBox` (Floating Button) und `GraduationModal` (Level-Up).
* **Smart AI Engine (Frontend-Integration):** Im Smart Planner schlagen ein Naive-Bayes-Klassifikator und ein Mini-Neural-Network parallel Prioritäten vor; Nutzerentscheidungen fließen als Reinforcement-Feedback zurück. Verdächtige Eingaben werden über die Textanomalie-Erkennung geprüft und können per Admin-in-the-Loop nachgeschult werden.

---

## 👥 Team & Projektbeteiligte

* **Elena Koshman** – Lead Developer & Software-Architektin
* **Gemini (Google)** – AI Collaborator & Co-Developer (Architektur, UI/UX-Design & Code-Entwicklung)