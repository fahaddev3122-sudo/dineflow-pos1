import { z } from 'zod';
export const email = z.string().trim().toLowerCase().email('Enter a valid email');
export const password = z.string().min(8, 'At least 8 characters').max(72)
  .regex(/[A-Za-z]/, 'Include a letter').regex(/\d/, 'Include a number');
export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password') });
export const registerSchema = z.object({ full_name: z.string().trim().min(2, 'Enter your name').max(80), email, password });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({ password });
export const businessSchema = z.object({
  name: z.string().trim().min(2, 'Enter the business name').max(100),
  type: z.enum(['restaurant', 'cafe', 'fast_food', 'bakery', 'grocery', 'retail']),
  branch: z.string().trim().max(60), plan: z.string(),
});
export const contactSchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(100), email,
  message: z.string().trim().min(10, 'Tell us a little more').max(3000),
});
