import { z } from 'zod';

// Українські повідомлення про помилки валідації за замовчуванням
z.config(z.locales.uk());

export * from './constants';
export * from './auth';
export * from './design/schema';
export * from './design/templates';
export * from './types';
