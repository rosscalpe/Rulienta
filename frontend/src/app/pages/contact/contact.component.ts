import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClientModule } from '@angular/common/http';
import { ViewportScroller } from '@angular/common';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { TranslationService } from '../../services/translation.service';
import { ApiService, ContactMessage } from '../../services/api.service';

interface ContactForm {
  name: string;
  email: string;
  message: string;
}

@Component({
  selector: 'app-contact',
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule, TranslatePipe],
  templateUrl: './contact.component.html',
  styleUrl: './contact.component.css'
})
export class ContactComponent {
  form: ContactForm = {
    name: '',
    email: '',
    message: ''
  };

  isSubmitting = false;
  submitMessage = '';
  submitSuccess = false;

  socialLinks = [
    {
      name: 'LinkedIn',
      url: 'https://linkedin.com/in/rosemary-calderon',
      icon: 'fab fa-linkedin'
    },
    {
      name: 'Instagram',
      url: 'https://instagram.com/rulienta',
      icon: 'fab fa-instagram'
    },
    {
      name: 'Email',
      url: 'mailto:rosemarycalderonp@gmail.com',
      icon: 'fas fa-envelope'
    }
  ];

  constructor(
    private translationService: TranslationService,
    private cdr: ChangeDetectorRef,
    private apiService: ApiService,
    private viewportScroller: ViewportScroller
  ) {
    // Scroll to top cuando se carga el componente
    this.viewportScroller.scrollToPosition([0, 0]);

    // Suscribirse a los cambios de idioma de forma más segura
    this.translationService.currentLanguage$.subscribe(() => {
      // Usar setTimeout para evitar problemas con el ciclo de detección de cambios
      setTimeout(() => {
        this.cdr.detectChanges();
      });
    });
  }

  async onSubmit() {
    if (!this.isValidForm()) {
      return;
    }

    this.isSubmitting = true;
    this.submitMessage = '';

    try {
      // Simular envío de email - aquí integrarías con tu backend o servicio de email
      await this.sendEmail();
      this.submitSuccess = true;
      this.submitMessage = '✅ Mensaje recibido. Te responderemos en 24 horas.';
      this.resetForm();

      // Limpiar el mensaje después de 5 segundos
      setTimeout(() => {
        this.submitMessage = '';
        this.cdr.detectChanges();
      }, 5000);

    } catch (error) {
      this.submitSuccess = false;
      this.submitMessage = '❌ Se abrirá tu cliente de email para enviar el mensaje.';

      // Limpiar el mensaje de error después de 6 segundos
      setTimeout(() => {
        this.submitMessage = '';
        this.cdr.detectChanges();
      }, 6000);

    } finally {
      this.isSubmitting = false;
      this.cdr.detectChanges();
    }
  }

  private isValidForm(): boolean {
    return !!(this.form.name.trim() &&
              this.form.email.trim() &&
              this.form.message.trim() &&
              this.isValidEmail(this.form.email));
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  private async sendEmail(): Promise<void> {
    const contactData: ContactMessage = {
      name: this.form.name.trim(),
      email: this.form.email.trim(),
      message: this.form.message.trim(),
      subject: `Mensaje desde Portfolio - ${this.form.name}`
    };

    console.log('📧 Enviando contacto:', contactData);

    return new Promise((resolve, reject) => {
      // Intentar primero con el API
      this.apiService.sendContactMessage(contactData).subscribe({
        next: (response) => {
          console.log('✅ Respuesta del servidor:', response);
          if (response.success) {
            console.log('✅ Email enviado correctamente via API');
            resolve();
          } else {
            console.error('❌ Error del servidor:', response.error);
            this.triggerMailtoFallback(contactData);
            reject(new Error(response.error || 'El servidor no pudo enviar el mensaje.'));
          }
        },
        error: (error) => {
          console.error('❌ Error en API, intentando fallback mailto...', error);
          this.triggerMailtoFallback(contactData);
          reject(error);
        },
        complete: () => {
          console.log('✓ Petición completada');
          this.cdr.detectChanges();
        }
      });
    });
  }

  private triggerMailtoFallback(contactData: ContactMessage): void {
    const emailBody = `
Nombre: ${contactData.name}
Email: ${contactData.email}

Mensaje:
${contactData.message}
    `.trim();

    const mailtoLink = `mailto:rosemarycalderonp@gmail.com?subject=${encodeURIComponent(contactData.subject || '')}&body=${encodeURIComponent(emailBody)}`;
    
    console.log('📧 Usando fallback MAILTO');
    console.log('Abriendo cliente de email...');
    
    // Abrir el cliente de email del usuario
    window.location.href = mailtoLink;
  }

  private resetForm(): void {
    this.form = {
      name: '',
      email: '',
      message: ''
    };
  }
}
