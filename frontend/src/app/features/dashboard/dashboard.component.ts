import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { merge } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { NgxEchartsDirective } from 'ngx-echarts';
import type { EChartsOption } from 'echarts';
import { DashboardService } from '../../core/services/dashboard.service';
import { NotifyService } from '../../core/services/notify.service';
import { SocketService } from '../../core/services/socket.service';
import { DashboardSummary } from '../../core/models/dashboard.model';
import { ReadingAnomaly } from '../../core/models/reading.model';
import { DEVICE_TYPES } from '../../core/models/device.model';

@Component({
  selector: 'app-dashboard',
  imports: [
    DecimalPipe,
    RouterLink,
    MatCardModule,
    MatIconModule,
    MatButtonModule,
    MatProgressBarModule,
    NgxEchartsDirective,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly notify = inject(NotifyService);
  private readonly socket = inject(SocketService);
  private readonly destroyRef = inject(DestroyRef);

  readonly loading = signal(false);
  readonly latestAnomaly = signal<ReadingAnomaly | null>(null);
  readonly summary = signal<DashboardSummary>({
    total: 0,
    online: 0,
    offline: 0,
    byType: { sensor: 0, meter: 0, gateway: 0, actuator: 0, computer: 0 },
    avgVoltage: 0,
    avgCurrent: 0,
  });

  readonly donutOptions = computed<EChartsOption>(() => {
    const s = this.summary();
    return {
      tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
      legend: { bottom: 0 },
      color: ['#2e7d32', '#78909c'],
      series: [
        {
          name: 'Status',
          type: 'pie',
          radius: ['48%', '72%'],
          center: ['50%', '45%'],
          avoidLabelOverlap: true,
          label: { show: false },
          data: [
            { value: s.online, name: 'Online' },
            { value: s.offline, name: 'Offline' },
          ],
        },
      ],
    };
  });

  readonly barOptions = computed<EChartsOption>(() => {
    const byType = this.summary().byType;
    return {
      tooltip: { trigger: 'axis' },
      grid: { left: 40, right: 20, top: 20, bottom: 36 },
      xAxis: {
        type: 'category',
        data: DEVICE_TYPES.map((t) => t.charAt(0).toUpperCase() + t.slice(1)),
      },
      yAxis: { type: 'value', minInterval: 1 },
      series: [
        {
          name: 'Devices',
          type: 'bar',
          barWidth: '45%',
          itemStyle: { color: '#1976d2', borderRadius: [4, 4, 0, 0] },
          data: DEVICE_TYPES.map((t) => byType[t] ?? 0),
        },
      ],
    };
  });

  ngOnInit(): void {
    this.loadSummary();

    merge(
      this.socket.on('device:created'),
      this.socket.on('device:updated'),
      this.socket.on('device:deleted'),
      this.socket.on('device:statusChanged'),
      this.socket.on('devices:refresh'),
      this.socket.on('reading:new'),
      this.socket.reconnected$
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.loadSummary(true));

    this.socket
      .on<ReadingAnomaly>('reading:anomaly')
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((anomaly) => this.latestAnomaly.set(anomaly));
  }

  loadSummary(silent = false): void {
    if (!silent) this.loading.set(true);
    this.dashboardService.getSummary().subscribe({
      next: (data) => {
        this.summary.set(data);
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.loading.set(false);
        this.notify.error(err.error?.message || 'Failed to load dashboard summary');
      },
    });
  }
}
