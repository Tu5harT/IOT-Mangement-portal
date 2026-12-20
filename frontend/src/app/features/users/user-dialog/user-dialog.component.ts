import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { User, UserRole } from '../../../core/models/user.model';
import { UserPayload, UserService } from '../../../core/services/user.service';
import { applyServerErrors } from '../../../core/utils/form-errors';

@Component({
  selector: 'app-user-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
  ],
  templateUrl: './user-dialog.component.html',
})
export class UserDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly userService = inject(UserService);
  private readonly dialogRef = inject(MatDialogRef<UserDialogComponent, User | undefined>);
  readonly existing = inject<User | null>(MAT_DIALOG_DATA);

  readonly isEdit = Boolean(this.existing);
  readonly saving = signal(false);
  readonly errorMessage = signal('');

  readonly form = this.fb.nonNullable.group({
    name: [this.existing?.name ?? '', [Validators.required, Validators.minLength(2)]],
    email: [this.existing?.email ?? '', [Validators.required, Validators.email]],
    role: [(this.existing?.role ?? 'user') as UserRole, [Validators.required]],
    password: [
      '',
      this.existing ? [Validators.minLength(6)] : [Validators.required, Validators.minLength(6)],
    ],
  });

  save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.errorMessage.set('');
    const { name, email, role, password } = this.form.getRawValue();

    const payload: UserPayload = { name, email, role };
    // Only send password when creating, or when the admin actually typed a new password on edit.
    if (!this.isEdit || password.trim()) {
      payload.password = password;
    }

    const request$ = this.existing
      ? this.userService.update(this.existing._id, payload)
      : this.userService.create(payload);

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
