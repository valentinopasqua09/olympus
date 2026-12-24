// The name of this device in the log. The same one for my days and for the link between my devices.
export function deviceId(): string { try { const old = localStorage.getItem('olympus/device'); if (old) return old; const id = crypto.randomUUID(); localStorage.setItem('olympus/device', id); return id; } catch { return 'device'; } }
