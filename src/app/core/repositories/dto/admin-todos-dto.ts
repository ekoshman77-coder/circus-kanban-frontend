import { ITodoJSON } from "./todo-json";

export interface IAdminTodosResponseDTO {
  active: ITodoJSON[];
  deleted: ITodoJSON[];
}