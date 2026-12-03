import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app/app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  const configuredFrontendUrl =
    process.env.FRONTEND_URL ?? 'http://localhost:4200';
  const frontendOrigin = new URL(configuredFrontendUrl).origin;
  app.enableCors({
    origin:
      process.env.NODE_ENV === 'production'
        ? [frontendOrigin]
        : [frontendOrigin, 'http://localhost:4200', 'http://127.0.0.1:4200'],
  });
  const globalPrefix = 'api/v1';
  app.setGlobalPrefix(globalPrefix);
  const port = process.env.IDENTITY_SERVICE_PORT ?? process.env.PORT ?? 3100;
  await app.listen(port);
  Logger.log(`🚀 Application is running on: http://localhost:${port}/${globalPrefix}`);
}

bootstrap();
