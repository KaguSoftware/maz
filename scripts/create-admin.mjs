// Creates (or promotes) an admin account for /admin.
// Usage: node --env-file=.env.local scripts/create-admin.mjs <email> [password]
//        Without a password, a strong one is generated and printed once.
//        node --env-file=.env.local scripts/create-admin.mjs --remove <email>
import { randomBytes } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (see .env.local).');
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function findUser(email) {
  for (let page = 1; ; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const user = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (user || data.users.length < 1000) return user ?? null;
  }
}

export async function createAdmin(email, password = randomBytes(18).toString('base64url')) {
  let user = await findUser(email);
  if (user) {
    const { error } = await db.auth.admin.updateUserById(user.id, { password, email_confirm: true });
    if (error) throw error;
  } else {
    const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) throw error;
    user = data.user;
  }
  const { error } = await db.from('admins').upsert({ user_id: user.id });
  if (error) throw error;
  return { id: user.id, email, password };
}

export async function removeAdmin(email) {
  const user = await findUser(email);
  if (!user) return false;
  const { error } = await db.auth.admin.deleteUser(user.id); // admins row goes with it (on delete cascade)
  if (error) throw error;
  return true;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  if (args[0] === '--remove') {
    console.log((await removeAdmin(args[1])) ? `Removed ${args[1]}.` : `No account for ${args[1]}.`);
  } else {
    const [email, password] = args;
    if (!email) {
      console.error('Usage: node --env-file=.env.local scripts/create-admin.mjs <email> [password]');
      process.exit(1);
    }
    const admin = await createAdmin(email, password);
    console.log(`Admin ready: ${admin.email}`);
    if (!password) console.log(`Password (shown once, change it after signing in): ${admin.password}`);
  }
}
