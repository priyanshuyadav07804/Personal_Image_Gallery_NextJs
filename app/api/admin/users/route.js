import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { isAdmin } from "@/lib/adminUtils";
import { NextResponse } from "next/server";

export async function GET(req) {
  try {
    // Get the token from the Authorization header
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const token = authHeader.replace('Bearer ', '');
    
    // Verify current user with the token
    const { data: { user }, error: authError } = await supabaseAdmin.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ error: 'Invalid or expired session' }, { status: 401 });
    }

    // Check if user email is in admin allowlist
    if (!isAdmin(user.email)) {
      return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    // If admin: Fetch all users from Auth directly using admin client
    const { data: { users }, error: listError } = await supabaseAdmin.auth.admin.listUsers();

    if (listError) {
      console.error('Error listing users:', listError);
      return NextResponse.json({ error: listError.message }, { status: 500 });
    }

    // Format and return user data
    const formattedUsers = users.map(u => ({
      id: u.id,
      email: u.email,
      avatar_url: u.user_metadata?.avatar_url || null,
      full_name: u.user_metadata?.full_name || 'Anonymous User',
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at || null
    }));

    return NextResponse.json(formattedUsers);
  } catch (err) {
    console.error('Admin API exception:', err);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
