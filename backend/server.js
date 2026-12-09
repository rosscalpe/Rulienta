import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import nodemailer from "nodemailer";
import rateLimit from "express-rate-limit";

dotenv.config();
const app = express();

// Configuración de CORS para múltiples orígenes
const allowedOrigins = [
  process.env.FRONTEND_URL,
  'https://rulienta-rosemarys-projects.vercel.app',
  'https://rulienta.vercel.app',
  'http://localhost:4200'
];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    } else {
      return callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());

// Rate limiting configurado por entorno
const isDev = process.env.NODE_ENV !== 'production';
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isDev ? 50 : 5, // 50 en desarrollo, 5 en producción
  message: { success: false, error: "Demasiados intentos. Intenta de nuevo en 15 minutos." },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => isDev, // No aplicar rate limit en desarrollo
});

const escapeHtml = (str) =>
  String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

// Configuración de Nodemailer con timeout y pool
const transporter = nodemailer.createTransport({
  service: process.env.EMAIL_SERVICE || 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  },
  pool: {
    maxConnections: 1,
    maxMessages: 5,
    rateDelta: 2000,
    rateLimit: 5
  },
  connectionTimeout: 5000,
  socketTimeout: 10000
});

// Verificar configuración de email
transporter.verify((error, success) => {
  if (error) {
    console.error('❌ Error en configuración de email:', error.message);
  } else {
    console.log('✅ Servidor de email configurado correctamente');
  }
});

app.get("/", (req, res) => {
  res.send("¡Backend funcionando!");
});

// Health check endpoint para Render.com cold start
app.get("/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Endpoint para enviar emails de contacto
app.post("/api/contact", contactLimiter, async (req, res) => {
  try {
    console.log('📧 Recibida petición de contacto desde:', req.ip);
    
    const { name, email, message, subject } = req.body;

    // Validación básica
    if (!name || !email || !message) {
      console.warn('⚠️ Validación falló: campos requeridos');
      return res.status(400).json({
        success: false,
        error: "Todos los campos son requeridos"
      });
    }

    // Validación de longitud
    if (name.length > 100 || email.length > 255 || message.length > 5000) {
      console.warn('⚠️ Validación falló: campos demasiado largos');
      return res.status(400).json({
        success: false,
        error: "Los campos exceden la longitud máxima"
      });
    }

    // Validación de email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      console.warn('⚠️ Validación falló: email inválido');
      return res.status(400).json({
        success: false,
        error: "Email inválido"
      });
    }

    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeMessage = escapeHtml(message).replace(/\n/g, '<br>');
    const safeSubject = subject ? escapeHtml(subject) : `Nuevo mensaje de ${safeName} - Portfolio Rulienta`;

    const mailOptions = {
      from: `"${process.env.EMAIL_FROM_NAME || 'Rulienta Portfolio'}" <${process.env.EMAIL_USER}>`,
      to: process.env.EMAIL_TO,
      subject: safeSubject,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #32a3a3; border-bottom: 2px solid #32a3a3; padding-bottom: 10px;">
            📧 Nuevo mensaje desde tu Portfolio
          </h2>

          <div style="background: #f8f9fa; padding: 20px; border-radius: 10px; margin: 20px 0;">
            <h3 style="color: #2d7a7a; margin-top: 0;">Información del contacto:</h3>
            <p><strong>👤 Nombre:</strong> ${safeName}</p>
            <p><strong>📧 Email:</strong> ${safeEmail}</p>
            <p><strong>📅 Fecha:</strong> ${new Date().toLocaleDateString('es-ES', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit'
            })}</p>
          </div>

          <div style="background: white; padding: 20px; border-left: 4px solid #32a3a3; margin: 20px 0;">
            <h3 style="color: #2d7a7a; margin-top: 0;">💬 Mensaje:</h3>
            <p style="line-height: 1.6; color: #333;">${safeMessage}</p>
          </div>

          <div style="background: #e8f5f5; padding: 15px; border-radius: 10px; margin: 20px 0;">
            <p style="margin: 0; color: #2d7a7a; font-size: 14px;">
              💡 <strong>Tip:</strong> Puedes responder directamente a este email para contactar con ${safeName}
            </p>
          </div>
        </div>
      `,
      replyTo: safeEmail
    };

    // Enviar email
    console.log('⏳ Enviando email a:', process.env.EMAIL_TO);
    await transporter.sendMail(mailOptions);

    console.log(`✅ Email enviado correctamente desde: ${email} (${name})`);

    res.json({
      success: true,
      message: "Mensaje enviado correctamente"
    });

  } catch (error) {
    // Diferenciar tipos de error
    if (error.message.includes('Invalid login')) {
      console.error('❌ Error de autenticación Gmail:', error.message);
      return res.status(500).json({
        success: false,
        error: "Error en configuración de email (credenciales)"
      });
    }
    
    if (error.message.includes('ETIMEDOUT') || error.message.includes('EHOSTUNREACH')) {
      console.error('❌ Error de red/conexión:', error.message);
      return res.status(503).json({
        success: false,
        error: "El servidor de email no está disponible. Intenta más tarde."
      });
    }
    
    if (error.code === 'ECONNREFUSED') {
      console.error('❌ Gmail rechazó la conexión:', error.message);
      return res.status(503).json({
        success: false,
        error: "El servidor de email rechazó la conexión. Intenta más tarde."
      });
    }

    console.error('❌ Error desconocido enviando email:', error.message);
    res.status(500).json({
      success: false,
      error: "Error interno del servidor. Inténtalo más tarde."
    });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Servidor en http://localhost:${PORT}`);
});