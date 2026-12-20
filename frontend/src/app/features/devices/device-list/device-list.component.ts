import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { debounceTime, distinctUntilChanged, merge } from 'rxjs';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelect, MatSelectModule } from '@angular/material/select';
import { MatSlideToggleChange, MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../../core/services/auth.service';
import { DeviceService } from '../../../core/services/device.service';
import { UserService } from '../../../core/services/user.service';
import { NotifyService } from '../../../core/services/notify.service';
import { SocketService } from '../../../core/services/socket.service';
import {
  DEVICE_STATUSES,
  DEVICE_TYPES,
  Device,
  DeviceStatus,
  DeviceType,
} from '../../../core/models/device.model';
import { User } from '../../../core/models/user.model';
import { DeviceDialogComponent } from '../device-dialog/device-dialog.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-device-list',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatDialogModule,
    MatProgressBarModule,
    MatTooltipModule,
  ],
  templateUrl: './device-list.component.html',
  styleUrl: './device-list.component.scss',
})
export class DeviceListComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly deviceService = inject(DeviceService);
  private readonly userService = inject(UserService);
  private readonly notify = inject(NotifyService);
  private readonly socket = inject(SocketService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);

  readonly devices = signal<Device[]>([]);
  readonly users = signal<User[]>([]);
  readonly loading = signal(false);
  readonly busyIds = signal<Set<string>>(new Set());

  readonly types = DEVICE_TYPES;
  readonly statuses = DEVICE_STATUSES;
  readonly columns = ['name', 'type', 'serialNumber', 'status', 'toggle', 'assignedTo', 'actions'];

  readonly searchControl = new FormControl('', { nonNullable: true });
  readonly statusControl = new FormControl<DeviceStatus | ''>('', { nonNullable: true });
  readonly typeControl = new FormControl<DeviceType | ''>('', { nonNullable: true });

  ngOnInit(): void {
    this.loadDevices();

    // Only admins can fetch the user list for the assignment dropdown.
    if (this.auth.isAdmin()) {
      this.userService.list().subscribe({
        next: (list) => this.users.set(list),
        error: () => this.notify.error('Could not load users for assignment dropdown'),
      });
    }

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadDevices());

    this.statusControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadDevices());

    this.typeControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadDevices());

    this.bindSocketEvents();
  }

  private bindSocketEvents(): void {
    this.socket
      .on<Device>('device:created')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((device) => {
        if (this.hasActiveFilters()) {
          this.loadDevices();
        } else {
          this.devices.update((list) =>
            list.some((d) => d._id === device._id) ? list : [device, ...list]
          );
        }
      });

    merge(
      this.socket.on<Device>('device:updated'),
      this.socket.on<Device>('device:statusChanged')
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((updated) => {
        if (this.hasActiveFilters()) {
          this.loadDevices();
        } else {
          this.replaceDevice(updated);
        }
      });

    this.socket
      .on<{ _id: string }>('device:deleted')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ _id }) => {
        this.devices.update((list) => list.filter((d) => d._id !== _id));
      });

    merge(this.socket.on<void>('devices:refresh'), this.socket.reconnected$)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadDevices());
  }

  loadDevices(): void {
    this.loading.set(true);
    this.deviceService
      .list({
        search: this.searchControl.value,
        status: this.statusControl.value,
        type: this.typeControl.value,
      })
      .subscribe({
        next: (list) => {
          this.devices.set(list);
          this.loading.set(false);
        },
        error: (err: HttpErrorResponse) => {
          this.loading.set(false);
          this.notify.error(err.error?.message || 'Failed to load devices');
        },
      });
  }

  hasActiveFilters(): boolean {
    return Boolean(this.searchControl.value.trim() || this.statusControl.value || this.typeControl.value);
  }

  clearFilters(): void {
    this.searchControl.setValue('', { emitEvent: false });
    this.statusControl.setValue('', { emitEvent: false });
    this.typeControl.setValue('', { emitEvent: false });
    this.loadDevices();
  }

  canToggle(device: Device): boolean {
    const userId = this.auth.currentUser()?._id;
    return this.auth.isAdmin() || Boolean(userId && device.assignedTo?._id === userId);
  }

  onToggle(device: Device, event: MatSlideToggleChange): void {
    const nextStatus: DeviceStatus = event.checked ? 'online' : 'offline';
    this.setBusy(device._id, true);

    this.deviceService.setStatus(device._id, nextStatus).subscribe({
      next: (updated) => {
        this.setBusy(device._id, false);
        this.replaceDevice(updated);
        this.notify.success(`${updated.name} is now ${updated.status}`);
      },
      error: (err: HttpErrorResponse) => {
        this.setBusy(device._id, false);
        // Revert the slide toggle visually if the API rejected the change.
        event.source.checked = device.status === 'online';
        this.notify.error(err.error?.message || 'Could not update device status');
      },
    });
  }

  onAssign(device: Device, userId: string | null, select: MatSelect): void {
    this.setBusy(device._id, true);
    this.deviceService.assign(device._id, userId).subscribe({
      next: (updated) => {
        this.setBusy(device._id, false);
        this.replaceDevice(updated);
        const ownerLabel = updated.assignedTo ? updated.assignedTo.name : 'Unassigned';
        this.notify.success(`${updated.name} assigned to ${ownerLabel}`);
      },
      error: (err: HttpErrorResponse) => {
        this.setBusy(device._id, false);
        select.value = device.assignedTo?._id ?? null;
        this.notify.error(err.error?.message || 'Failed to assign device');
      },
    });
  }

  openAdd(): void {
    this.dialog
      .open(DeviceDialogComponent, { width: '420px', data: null })
      .afterClosed()
      .subscribe((created: Device | undefined) => {
        if (!created) return;
        this.loadDevices();
        this.notify.success(`Device "${created.name}" created`);
      });
  }

  openEdit(device: Device): void {
    this.dialog
      .open(DeviceDialogComponent, { width: '420px', data: device })
      .afterClosed()
      .subscribe((updated: Device | undefined) => {
        if (!updated) return;
        this.replaceDevice(updated);
        this.notify.success(`Device "${updated.name}" updated`);
      });
  }

  confirmDelete(device: Device): void {
    this.dialog
      .open(ConfirmDialogComponent, {
        width: '360px',
        data: {
          title: 'Delete Device',
          message: `Delete "${device.name}" (${device.serialNumber})?`,
          confirmText: 'Delete',
        },
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed) return;
        this.deviceService.remove(device._id).subscribe({
          next: () => {
            this.devices.update((list) => list.filter((d) => d._id !== device._id));
            this.notify.success(`Device "${device.name}" deleted`);
          },
          error: (err: HttpErrorResponse) => {
            this.notify.error(err.error?.message || 'Failed to delete device');
          },
        });
      });
  }

  private replaceDevice(updated: Device): void {
    this.devices.update((list) => list.map((d) => (d._id === updated._id ? updated : d)));
  }

  private setBusy(id: string, busy: boolean): void {
    this.busyIds.update((set) => {
      const next = new Set(set);
      if (busy) next.add(id);
      else next.delete(id);
      return next;
    });
  }
}
