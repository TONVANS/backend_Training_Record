/* eslint-disable @typescript-eslint/no-unsafe-call */
import { NestFactory } from '@nestjs/core';
import { ValidationPipe, Logger } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import helmet from 'helmet';
import { AppModule } from './app.module';

/**
 * Bootstrap the NestJS application
 */
async function bootstrap() {
  const logger = new Logger('Bootstrap');

  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn', 'log', 'debug', 'verbose'],
  });

  const configService = app.get(ConfigService);

  // ========== SECURITY ==========

  // Enable Helmet for security headers
  app.use(helmet());

  // Enable CORS
  app.enableCors({
    origin: configService.get<string>('CORS_ORIGIN') || '*',
    credentials: true,
  });

  // ========== GLOBAL CONFIGURATION ==========

  // Set global API prefix
  const apiPrefix = configService.get<string>('API_PREFIX') || 'api/v1';
  app.setGlobalPrefix(apiPrefix);

  // Enable global validation pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // Strip properties that don't have decorators
      forbidNonWhitelisted: true, // Throw error if non-whitelisted properties are present
      transform: true, // Automatically transform payloads to DTO instances
      transformOptions: {
        enableImplicitConversion: true, // Enable implicit type conversion
      },
    }),
  );

  // ========== SWAGGER DOCUMENTATION ==========

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Training & Development System API')
    .setDescription(
      `
      Complete REST API for Training & Development Management System
      
      ## Features
      - **Authentication**: JWT-based authentication with role-based access control
      - **Employee Management**: Profile management and course viewing
      - **Training Programs**: Manage categories, courses, and materials
      - **Enrollment System**: Assign courses and track progress
      - **Dashboard & Analytics**: Real-time metrics and upcoming courses
      
      ## Location Logic
      - **ONLINE**: location stores the meeting link
      - **ONSITE + DOMESTIC**: location stores the venue name
      - **ONSITE + INTERNATIONAL**: country stores the country name
      
      ## Roles
      - **ADMIN**: Full access to all features
      - **EMPLOYEE**: Limited access to personal profile and enrolled courses
      `,
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter JWT token',
        in: 'header',
      },
      'JWT-auth',
    )
    .addTag('Authentication', 'User authentication and registration')
    .addTag('Employee Management', 'Employee profiles and course viewing')
    .addTag(
      'Training Management',
      'Training categories, courses, and materials',
    )
    .addTag('Enrollment Management', 'Course assignments and status tracking')
    .addTag(
      'Dashboard & Analytics',
      'Metrics, statistics, and upcoming courses',
    )
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      tagsSorter: 'alpha',
      operationsSorter: 'alpha',
    },
  });

  // ========== START SERVER ==========

  const port = configService.get<number>('PORT') || 3000;
  await app.listen(port);

  logger.log(
    `🚀 Application is running on: http://localhost:${port}/${apiPrefix}`,
  );
  logger.log(`📚 Swagger documentation: http://localhost:${port}/api/docs`);
  logger.log(`🔒 Environment: ${configService.get<string>('NODE_ENV')}`);
}

bootstrap();
