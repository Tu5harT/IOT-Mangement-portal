import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { MatTableModule } from '@angular/material/table';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../../core/services/auth.service';
import { UserService } from '../../../core/services/user.service';
import { NotifyService } from '../../../core/services/notify.service';
import { User } from '../../../core/models/user.model';
import { UserDialogComponent } from '../user-dialog/user-dialog.component';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-user-list',
  imports: [
    DatePipe,
    MatTableModule,
    MatButtonModule,
    MatIconModule,
    MatDialogModule,
    MatProgressBarModule,
    MatTooltipModule,
  ],
  templateUrl: './user-list.component.html',
})
export class UserListComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly notify = inject(NotifyService);
  private readonly dialog = inject(MatDialog);

  readonly users = signal<User[]>([]);
  readonly loading = signal(false);
  readonly columns = ['name', 'email', 'role', 'createdAt', 'actions'];

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading.set(true);
    this.userService.list().subscribe({
      next: (list) => {
        this.users.set(list);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.notify.error(err.error?.message || 'Failed to load users');
      },
    });
  }

  openAdd(): void {
    this.dialog
      .open(UserDialogComponent, { width: '420px', data: null })
      .afterClosed()
      .subscribe((created: User | undefined) => {
        if (!created) return;
        this.users.update((list) => [created, ...list]);
        this.notify.success(`User "${created.name}" created`);
      });
  }

  openEdit(user: User): void {
    this.dialog
      .open(UserDialogComponent, { width: '420px', data: user })
      .afterClosed()
      .subscribe((updated: User | undefined) => {
        if (!updated) return;
        this.users.update((list) => list.map((u) => (u._id === updated._id ? updated : u)));
        this.notify.success(`User "${updated.name}" updated`);
      });
  }

  confirmDelete(user: User): void {
    this.dialog
      .open(ConfirmDialogComponent, {
        width: '360px',
        data: {
          title: 'Delete User',
          message: `Delete "${user.name}" (${user.email})? Any devices assigned to them will become unassigned.`,
          confirmText: 'Delete',
        },
      })
      .afterClosed()
      .subscribe((confirmed) => {
        if (!confirmed) return;
        this.userService.remove(user._id).subscribe({
          next: () => {
            this.users.update((list) => list.filter((u) => u._id !== user._id));
            this.notify.success(`User "${user.name}" deleted`);
          },
          error: (err: HttpErrorResponse) => {
            this.notify.error(err.error?.message || 'Failed to delete user');
          },
        });
      });
  }
}
