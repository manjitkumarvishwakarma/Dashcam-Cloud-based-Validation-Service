import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { cors: true });
  // await app.listen(process.env.PORT || 8080);

  const port = Number(process.env.PORT || 8080);
await app.listen(port, '0.0.0.0');
console.log(`API running on http://localhost:${port}`);
  
}
bootstrap();

console.log('API is running...');