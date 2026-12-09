import { Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError, timeout } from 'rxjs';
import { environment } from '../../environments/environment';
import { catchError } from 'rxjs/operators';

export interface ContactMessage {
  name: string;
  email: string;
  message: string;
  subject?: string;
}

export interface ApiResponse {
  success: boolean;
  message?: string;
  error?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  private apiUrl = environment.apiUrl;
  private timeoutMs = 30000; // Render puede tardar en despertar tras un período sin tráfico.

  constructor(private http: HttpClient) { }

  sendContactMessage(contactData: ContactMessage): Observable<ApiResponse> {
    console.log('📤 Enviando mensaje de contacto...', contactData);
    
    return this.http.post<ApiResponse>(`${this.apiUrl}/contact`, contactData)
      .pipe(
        timeout(this.timeoutMs),
        catchError((error) => {
          console.error('❌ Error en sendContactMessage:', error);
          return throwError(() => ({
            success: false,
            error: this.getErrorMessage(error)
          }));
        })
      );
  }

  private getErrorMessage(error: any): string {
    if (error.name === 'TimeoutError') {
      console.error(`⏱️ Timeout: El servidor tardó más de ${this.timeoutMs / 1000} segundos en responder`);
      return 'El servidor está un poco lento. Usando alternativa...';
    }
    
    if (error instanceof HttpErrorResponse) {
      if (error.status === 429) {
        console.error('⛔ Rate limit: Demasiados intentos desde esta IP');
        return 'Intentaste enviar muchos mensajes. Espera 15 minutos.';
      }
      if (error.status === 0) {
        console.error('🌐 Error CORS o conexión rechazada');
        return 'No se puede conectar al servidor. Usando alternativa...';
      }
      if (error.status === 404) {
        console.error('🔍 Endpoint no encontrado');
        return 'El servidor no encontró el endpoint.';
      }
      if (error.status === 500) {
        console.error('⚙️ Error interno del servidor');
        return 'El servidor está teniendo problemas.';
      }
      if (error.error?.error) {
        return error.error.error;
      }
    }
    
    return 'Hubo un error al enviar. Intenta nuevamente.';
  }
}

