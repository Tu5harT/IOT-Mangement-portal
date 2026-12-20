import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { DEVICE_TYPES, Device, DeviceType } from '../../../core/models/device.model';
import { DeviceService } from '../../../core/services/device.service';
import { applyServerErrors } from '../../../core/utils/form-errors';

@Component({
  selector: 'app-device-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  templateUrl: './device-dialog.component.html',
})
export class DeviceDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly deviceService = inject(DeviceService);
  private readonly dialogRef = inject(MatDialogRef<DeviceDialogComponent, Device | undefined>);
  readonly existing = inject<Device | null>(MAT_DIALOG_DATA);

  readonly types = DEVICE_TYPES;
  readonly isEdit = Boolean(this.existing);
  readonly saving = signal(false);
  readonly errorMessage = signal('');

  readonly form = this.fb.nonNullable.group({
    name: [this.existing?.name ?? '', [Validators.required, Validators.minLength(2), Validators.maxLength(60)]],
    type: [(this.existing?.type ?? 'sensor') as DeviceType, [Validators.required]],
    serialNumber: [
      this.existing?.serialNumber ?? '',
      [Validators.required, Validators.pattern(/^[A-Za-z0-9_-]{3,30}$/)],
    ],
  });

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.errorMessage.set('');
    const payload = this.form.getRawValue();

    const request$ = this.existing
      ? this.deviceService.update(this.existing._id, payload)
      : this.deviceService.create(payload);

    request$.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.dialogRef.close(saved);
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.errorMessage.set(applyServerErrors(this.form, err));
      },
    });
  }
}
