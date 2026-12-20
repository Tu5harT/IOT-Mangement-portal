import { Injectable, NgZone, inject, signal } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { Socket, io } from 'socket.io-client';
import { SOCKET_URL } from '../config/api.config';
import { AuthService } from './auth.service';

export type SocketConnectionState = 'connected' | 'reconnecting' | 'disconnected';

@Injectable({ providedIn: 'root' })
export class SocketService {
  private readonly auth = inject(AuthService);
  private readonly ngZone = inject(NgZone);

  private socket: Socket | null = null;
  private needsSyncOnConnect = false;
  private readonly reconnectedSubject = new Subject<void>();

  readonly connectionState = signal<SocketConnectionState>('disconnected');
  readonly reconnected$ = this.reconnectedSubject.asObservable();

  connect(): void {
    if (this.socket || !this.auth.isLoggedIn()) return;

    this.needsSyncOnConnect = false;
    this.connectionState.set('reconnecting');

    this.socket = io(SOCKET_URL, {
      // Callback runs on every connect/reconnect so a refreshed token is always sent.
      auth: (cb) => cb({ token: this.auth.getToken() }),
    });

    this.socket.on('connect', () => {
      this.ngZone.run(() => {
        this.connectionState.set('connected');
        if (this.needsSyncOnConnect) {
          this.needsSyncOnConnect = false;
          this.reconnectedSubject.next();
        }
      });
    });

    this.socket.on('disconnect', () => {
      this.ngZone.run(() => {
        if (this.auth.isLoggedIn()) {
          this.needsSyncOnConnect = true;
          this.connectionState.set('reconnecting');
        } else {
          this.connectionState.set('disconnected');
        }
      });
    });

    this.socket.on('connect_error', (err) => {
      this.ngZone.run(() => {
        if (err.message === 'Unauthorized') {
          this.disconnect();
          this.auth.logout();
          return;
        }
        this.needsSyncOnConnect = true;
        this.connectionState.set('reconnecting');
      });
    });
  }

  disconnect(): void {
    if (!this.socket) {
      this.connectionState.set('disconnected');
      return;
    }
    this.socket.removeAllListeners();
    this.socket.disconnect();
    this.socket = null;
    this.needsSyncOnConnect = false;
    this.connectionState.set('disconnected');
  }

  on<T>(event: string): Observable<T> {
    if (!this.socket && this.auth.isLoggedIn()) {
      this.connect();
    }

    return new Observable<T>((subscriber) => {
      const activeSocket = this.socket;
      if (!activeSocket) return;

      const handler = (payload: T) => {
        this.ngZone.run(() => subscriber.next(payload));
      };
      activeSocket.on(event, handler);

      return () => activeSocket.off(event, handler);
    });
  }
}
