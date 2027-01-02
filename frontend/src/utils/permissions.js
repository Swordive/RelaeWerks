// The server decides (backend/app/permissions.py); the UI only hides what the signed-in role cannot use.
export const can = (user, permission) => Boolean(user?.permissions?.includes(permission));
