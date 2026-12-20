import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';
import { Device, DeviceStatus, DeviceType } from '../models/device.model';

export interface DevicePayload {
  name: string;
  type: DeviceType;
  serialNumber: string;
}

export interface DeviceFilters {
  search?: string;
  status?: DeviceStatus | '';
  type?: DeviceType | '';
}

@Injectable({ providedIn: 'root' })
export class DeviceService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${API_BASE_URL}/devices`;

  list(filters: DeviceFilters = {}): Observable<Device[]> {
    let params = new HttpParams();
    if (filters.search?.trim()) params = params.set('search', filters.search.trim());
    if (filters.status) params = params.set('status', filters.status);
    if (filters.type) params = params.set('type', filters.type);
    return this.http.get<Device[]>(this.baseUrl, { params });
  }

  getOne(id: string): Observable<Device> {
    return this.http.get<Device>(`${this.baseUrl}/${id}`);
  }

  create(payload: DevicePayload): Observable<Device> {
    return this.http.post<Device>(this.baseUrl, payload);
  }

  update(id: string, payload: Partial<DevicePayload>): Observable<Device> {
    return this.http.put<Device>(`${this.baseUrl}/${id}`, payload);
  }

  remove(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${id}`);
  }

  assign(id: string, userId: string | null): Observable<Device> {
    return this.http.patch<Device>(`${this.baseUrl}/${id}/assign`, { userId });
  }

  setStatus(id: string, status: DeviceStatus): Observable<Device> {
    return this.http.patch<Device>(`${this.baseUrl}/${id}/status`, { status });
  }
}
