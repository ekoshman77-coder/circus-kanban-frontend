import { Component, inject } from '@angular/core';
import { ModalManagerService, ModalType } from '../../../services/modal-service/modal-manager-service';
import { CommonModule } from '@angular/common';
import { ModalWorkLogComponent } from '../modal-work-log/modal-work-log';
import { GroupPlannerModalComponent } from '../../../../features/group-planner/group-planner-component/group-planner-component';

@Component({
  selector: 'app-modal-host',
  imports: [
    CommonModule, 
    ModalWorkLogComponent,
    GroupPlannerModalComponent
  ],
  templateUrl: './modal-host-component.html',
  styleUrl: './modal-host-component.css',
})
export class ModalHostComponent {
  protected modalManager = inject(ModalManagerService);
  protected ModalType = ModalType; // Damit das Enum im Template verfügbar ist
}
