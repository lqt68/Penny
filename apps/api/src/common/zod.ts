import { applyDecorators, BadRequestException, PipeTransform } from '@nestjs/common';
import { ApiBody } from '@nestjs/swagger';
import { z } from 'zod';

/** Валідація тіла запиту тими самими Zod-схемами, що й на фронтенді (@penny/shared). */
export class ZodPipe<T extends z.ZodType> implements PipeTransform {
  constructor(private readonly schema: T) {}
  transform(value: unknown): z.infer<T> {
    const result = this.schema.safeParse(value);
    if (!result.success) {
      throw new BadRequestException({
        message: 'Помилка валідації',
        errors: result.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return result.data;
  }
}

/** Документує тіло запиту у Swagger на основі Zod-схеми. */
export function ApiZodBody(schema: z.ZodType) {
  let jsonSchema: Record<string, unknown> = { type: 'object' };
  try {
    jsonSchema = z.toJSONSchema(schema, { unrepresentable: 'any' }) as Record<string, unknown>;
    delete jsonSchema.$schema;
  } catch {
    /* схема не конвертується — лишаємо загальний object */
  }
  return applyDecorators(ApiBody({ schema: jsonSchema as never }));
}
