export const getAdminEmails = () => {
  const emails = process.env.NEXT_PUBLIC_ADMIN_EMAILS || '';
  return emails.split(',').map(email => email.trim().toLowerCase()).filter(Boolean);
};

export const isAdmin = (email) => {
  if (!email) return false;
  const adminEmails = getAdminEmails();
  return adminEmails.includes(email.toLowerCase());
};

export const requireAdmin = (user) => {
  if (!user || !isAdmin(user.email)) {
    throw new Error('Unauthorized: Admin access required');
  }
  return true;
};

export const DEMO_ADMIN_DURATION_MS = 60 * 60 * 1000; // 1 hour
export const NORMAL_USER_UPLOAD_LIMIT = 2;

export const isDemoAdminActive = (expiresAt) => {
  if (!expiresAt) return false;
  return new Date(expiresAt) > new Date();
};

export const canUpload = (imageCount, isAdmin, demoAdminExpiresAt) => {
  if (isAdmin) return true;
  if (isDemoAdminActive(demoAdminExpiresAt)) return true;
  return imageCount < NORMAL_USER_UPLOAD_LIMIT;
};
