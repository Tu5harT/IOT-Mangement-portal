import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { DeviceInsight, Reading } from '../models/reading.model';

export interface CreateReadingPayload {
  voltage: number;
  current: number;
}

@Injectable({ providedIn: 'root' })
export class ReadingService {
  private readonly http = inject(HttpClient);

  list(deviceId: string, limit = 20): Observable<Reading[]> {
    const params = new HttpParams().set('limit', limit);
    return this.http.get<Reading[]>(`${API_BASE_URL}/devices/${deviceId}/readings`, { params });
  }

  create(deviceId: string, payload: CreateReadingPayload): Observable<Reading> {
    return this.http.post<Reading>(`${API_BASE_URL}/devices/${deviceId}/readings`, payload);
  }

  insight(deviceId: string): Observable<DeviceInsight> {
    return this.http.post<DeviceInsight>(`${API_BASE_URL}/devices/${deviceId}/insight`, {});
  }
}
