import { Injectable, signal } from '@angular/core';

// 🗂️ Alle zentralen Modals als Enum für absolute Typsicherheit
export enum ModalType {
  WORK_LOG = 'WORK_LOG',
  TODO_EDIT = 'TODO_EDIT',
  EFFORT = 'EFFORT'
}

@Injectable({
  providedIn: 'root'
})
export class ModalManagerService {
  // Welches Modal ist gerade aktiv? (null = keins ist offen)
  public activeModal = signal<ModalType | null>(null);
  
  // Übergabedaten (z.B. { todoId, todoTitle })
  public modalData = signal<any>(null);

  public open(modal: ModalType, data?: any): void {
    this.modalData.set(data || null);
    this.activeModal.set(modal);
  }

  public close(): void {
    this.activeModal.set(null);
    this.modalData.set(null);
  }
}