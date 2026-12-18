import { DomainModel } from './domain-model';
import { generateLocalId } from '../shared/constants/id-const';
import { Identifiable } from './identifable';
import { WorkLogEntryJson } from '../repositories/dto/work-log-dto';

export class WorkLog implements Identifiable, DomainModel<WorkLog> {
  id: string;
  todoId: string;
  userId: string;
  timeSpentMinutes: number;
  roleType: string;
  createdAt: number;

  constructor(init: {
    id?: string;
    todoId: string;
    userId: string;
    timeSpentMinutes: number;
    roleType: string;
    createdAt?: number;
  }) {
    this.id = init.id ?? generateLocalId();
    this.todoId = init.todoId;
    this.userId = init.userId;
    this.timeSpentMinutes = init.timeSpentMinutes;
    this.roleType = init.roleType;
    this.createdAt = init.createdAt ?? Date.now();
  }

  public toJson(): WorkLogEntryJson {
    return {
      id: this.id,
      todoId: this.todoId,
      userId: this.userId,
      timeSpentMinutes: this.timeSpentMinutes,
      roleType: this.roleType,
      createdAt: this.createdAt
    };
  }

  static fromJson(json: WorkLogEntryJson): WorkLog {
    return new WorkLog({
      id: json.id,
      todoId: json.todoId,
      userId: json.userId,
      timeSpentMinutes: json.timeSpentMinutes,
      roleType: json.roleType,
      createdAt: json.createdAt
    });
  }

  public cloneWith(changes: Partial<WorkLog>): WorkLog {
    return new WorkLog({
      ...this,
      ...changes
    });
  }
}