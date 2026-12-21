import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, merge } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleChange, MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTableModule } from '@angular/material/table';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { NgxEchartsDirective } from 'ngx-echarts';
import type { EChartsOption } from 'echarts';
import { AuthService } from '../../../core/services/auth.service';
import { DeviceService } from '../../../core/services/device.service';
import { ReadingService } from '../../../core/services/reading.service';
import { NotifyService } from '../../../core/services/notify.service';
import { SocketService } from '../../../core/services/socket.service';
import { Device } from '../../../core/models/device.model';
import { DeviceInsight, Reading, ReadingAnomaly } from '../../../core/models/reading.model';
import { applyServerErrors } from '../../../core/utils/form-errors';

const MAX_READINGS = 20;

@Component({
  selector: 'app-device-detail',
  imports: [
    DatePipe,
    DecimalPipe,
    ReactiveFormsModule,
    RouterLink,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule,
    MatTableModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressBarModule,
    MatTooltipModule,
    NgxEchartsDirective,
  ],
  templateUrl: './device-detail.component.html',
  styleUrl: './device-detail.component.scss',
})
export class DeviceDetailComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly deviceService = inject(DeviceService);
  private readonly readingService = inject(ReadingService);
  private readonly notify = inject(NotifyService);
  private readonly socket = inject(SocketService);
  private readonly destroyRef = inject(DestroyRef);

  readonly device = signal<Device | null>(null);
  readonly readings = signal<Reading[]>([]);
  readonly loading = signal(true);
  readonly toggling = signal(false);
  readonly submittingReading = signal(false);
  // A computer (laptop agent) has no switch and sends cpu/ram instead of voltage/current.
  readonly isComputer = computed(() => this.device()?.type === 'computer');
  readonly columns = computed(() =>
    this.isComputer() ? ['timestamp', 'cpu', 'ram'] : ['timestamp', 'voltage', 'current', 'anomaly']
  );
  readonly latestAnomaly = signal<ReadingAnomaly | null>(null);
  readonly insight = signal<DeviceInsight | null>(null);
  readonly loadingInsight = signal(false);

  private deviceId = '';

  readonly readingForm = this.fb.nonNullable.group({
    voltage: [230, [Validators.required, Validators.min(0), Validators.max(1000)]],
    current: [2.5, [Validators.required, Validators.min(0), Validators.max(500)]],
  });

  readonly canToggle = computed(() => {
    const dev = this.device();
    if (!dev) return false;
    const userId = this.auth.currentUser()?._id;
    return this.auth.isAdmin() || Boolean(userId && dev.assignedTo?._id === userId);
  });

  readonly chartOptions = computed<EChartsOption>(() => {
    // Readings arrive newest-first; reverse a copy so time runs left-to-right on the chart.
    const ordered = [...this.readings()].reverse();
    const labels = ordered.map((r) => new Date(r.timestamp).toLocaleTimeString());
    const pc = this.isComputer();
    const [nameA, nameB] = pc ? ['CPU (%)', 'RAM (%)'] : ['Voltage (V)', 'Current (A)'];

    return {
      tooltip: { trigger: 'axis' },
      legend: { data: [nameA, nameB], bottom: 0 },
      grid: { left: 50, right: 50, top: 24, bottom: 42 },
      xAxis: { type: 'category', data: labels },
      yAxis: [
        { type: 'value', name: nameA },
        { type: 'value', name: nameB },
      ],
      series: [
        {
          name: nameA,
          type: 'line',
          smooth: true,
          yAxisIndex: 0,
          itemStyle: { color: '#1976d2' },
          data: ordered.map((r) => (pc ? r.cpu : r.voltage)),
        },
        {
          name: nameB,
          type: 'line',
          smooth: true,
          yAxisIndex: 1,
          itemStyle: { color: '#ef6c00' },
          data: ordered.map((r) => (pc ? r.ram : r.current)),
        },
      ],
    };
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.deviceId = params.get('id') ?? '';
      this.latestAnomaly.set(null);
      this.insight.set(null);
      if (this.deviceId) this.loadAll();
    });

    this.bindSocketEvents();
  }

  loadAll(silent = false): void {
    if (!silent) this.loading.set(true);
    forkJoin({
      device: this.deviceService.getOne(this.deviceId),
      readings: this.readingService.list(this.deviceId, MAX_READINGS),
    }).subscribe({
      next: ({ device, readings }) => {
        this.device.set(device);
        this.readings.set(readings);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.notify.error(err.error?.message || 'Failed to load device details');
        if (err.status === 404 || err.status === 400) {
          this.router.navigate(['/devices']);
        }
      },
    });
  }

  onToggle(event: MatSlideToggleChange): void {
    const dev = this.device();
    if (!dev) return;

    this.toggling.set(true);

    this.deviceService.setSwitch(dev._id, event.checked).subscribe({
      next: (updated) => {
        this.toggling.set(false);
        this.device.set(updated);
        this.notify.success(`${updated.name} switched ${updated.isOn ? 'ON' : 'OFF'}`);
      },
      error: (err: HttpErrorResponse) => {
        this.toggling.set(false);
        event.source.checked = dev.isOn;
        this.notify.error(err.error?.message || 'Could not update device status');
      },
    });
  }

  submitReading(): void {
    if (this.readingForm.invalid) {
      this.readingForm.markAllAsTouched();
      return;
    }

    this.submittingReading.set(true);
    const { voltage, current } = this.readingForm.getRawValue();

    this.readingService.create(this.deviceId, { voltage, current }).subscribe({
      next: (reading) => {
        this.submittingReading.set(false);
        this.prependReading(reading);
        this.notify.success('Reading recorded');
      },
      error: (err: HttpErrorResponse) => {
        this.submittingReading.set(false);
        this.notify.error(applyServerErrors(this.readingForm, err));
      },
    });
  }

  getInsight(): void {
    this.loadingInsight.set(true);
    this.readingService.insight(this.deviceId).subscribe({
      next: (insight) => {
        this.loadingInsight.set(false);
        this.insight.set(insight);
      },
      error: (err: HttpErrorResponse) => {
        this.loadingInsight.set(false);
        this.notify.error(err.error?.message || 'Could not get AI insight');
      },
    });
  }

  private bindSocketEvents(): void {
    merge(
      this.socket.on<Device>('device:updated'),
      this.socket.on<Device>('device:statusChanged')
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((updated) => {
        if (updated._id === this.deviceId) {
          this.device.set(updated);
        }
      });

    this.socket
      .on<{ _id: string }>('device:deleted')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ _id }) => {
        if (_id === this.deviceId) {
          this.notify.error('This device was deleted');
          this.router.navigate(['/devices']);
        }
      });

    this.socket
      .on<Reading>('reading:new')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((reading) => {
        if (reading.deviceId === this.deviceId) {
          this.prependReading(reading);
        }
      });

    this.socket
      .on<ReadingAnomaly>('reading:anomaly')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((anomaly) => {
        if (anomaly.deviceId === this.deviceId) this.latestAnomaly.set(anomaly);
      });

    this.socket.reconnected$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (this.deviceId) this.loadAll(true);
      });
  }

  private prependReading(reading: Reading): void {
    this.readings.update((list) => {
      if (list.some((r) => r._id === reading._id)) return list;
      return [reading, ...list].slice(0, MAX_READINGS);
    });
    this.device.update((dev) => (dev ? { ...dev, lastSeen: reading.timestamp } : dev));
  }
}
