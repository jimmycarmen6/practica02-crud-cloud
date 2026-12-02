# CRUD Cloud con Node.js, PostgreSQL, Docker y Gmail
Aplicación web CRUD desplegada con Docker en Render, con persistencia en PostgreSQL y notificaciones por correo con Nodemailer.
## Sitio en producción
- URL: [https://mi-web-crud-latest.onrender.com](https://mi-web-crud-latest.onrender.com)
## Variables de entorno
Copia .env.example a .env y llena PORT, DATABASE_URL, EMAIL_USER y EMAIL_PASS.
## Despliegue con Docker
docker build -t mi-web-crud .
docker run -d -p 10000:10000 --env-file .env --name crud-app mi-web-crud
