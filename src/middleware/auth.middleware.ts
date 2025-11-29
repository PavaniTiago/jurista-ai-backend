import { Context, Next } from 'hono';
import { getUserFromToken } from '../config/supabase';

export interface AuthUser {
  id: string;
  email?: string;
}

export async function authMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return c.json({ error: 'Missing or invalid authorization header' }, 401);
  }

  const token = authHeader.replace('Bearer ', '');

  try {
    const user = await getUserFromToken(token);

    c.set('user', {
      id: user.id,
      email: user.email,
    } as AuthUser);

    await next();
  } catch (error) {
    return c.json(
      { error: 'Invalid or expired token' },
      401
    );
  }
}

export function getAuthUser(c: Context): AuthUser {
  const user = c.get('user');

  if (!user) {
    throw new Error('User not authenticated');
  }

  return user as AuthUser;
}
