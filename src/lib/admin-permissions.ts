export type AdminAuth = {
  role?: string;
  permissions?: string[];
};

export function isSuperAdmin(admin: AdminAuth | null | undefined): boolean {
  return admin?.role === 'super_admin';
}

export function hasPermission(admin: AdminAuth | null | undefined, permission: string): boolean {
  if (!admin) return false;
  if (isSuperAdmin(admin)) return true;
  return admin.permissions?.includes(permission) ?? false;
}

export function canManageUsers(admin: AdminAuth | null | undefined) {
  return hasPermission(admin, 'manage_users');
}

export function canManageOrders(admin: AdminAuth | null | undefined) {
  return hasPermission(admin, 'manage_orders');
}

export function canManageVendors(admin: AdminAuth | null | undefined) {
  return hasPermission(admin, 'manage_vendors');
}

export function canManageProducts(admin: AdminAuth | null | undefined) {
  return hasPermission(admin, 'manage_products');
}

export function canManagePayments(admin: AdminAuth | null | undefined) {
  return hasPermission(admin, 'manage_payments');
}

export function canViewAnalytics(admin: AdminAuth | null | undefined) {
  return hasPermission(admin, 'view_analytics');
}

export function canManageSettings(admin: AdminAuth | null | undefined) {
  return hasPermission(admin, 'manage_settings');
}

export function canManageAdmins(admin: AdminAuth | null | undefined) {
  return isSuperAdmin(admin) || hasPermission(admin, 'manage_admins');
}

export function canManageCareers(admin: AdminAuth | null | undefined) {
  return hasPermission(admin, 'manage_careers');
}

export function canManagePrint3d(admin: AdminAuth | null | undefined) {
  return hasPermission(admin, 'manage_print3d') || hasPermission(admin, 'manage_orders');
}

export function canManageNotifications(admin: AdminAuth | null | undefined) {
  return (
    hasPermission(admin, 'manage_notifications') || hasPermission(admin, 'manage_settings')
  );
}

export function canViewSimulator(admin: AdminAuth | null | undefined) {
  return canManageUsers(admin) || canManagePayments(admin) || canManageSettings(admin);
}

export function canSetSimulatorPrices(admin: AdminAuth | null | undefined) {
  return canManagePayments(admin) || canManageSettings(admin);
}

/** Audit log viewers: manage_admins or manage_settings (matches API). */
export function canViewAudit(admin: AdminAuth | null | undefined) {
  return canManageAdmins(admin) || canManageSettings(admin);
}
