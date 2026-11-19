import { AuditLogEntry, Member, PaymentRecord } from '../types/gym';

export function createEmptyState(): {
  members: Member[];
  payments: PaymentRecord[];
  auditLogs: AuditLogEntry[];
} {
  return {
    members: [],
    payments: [],
    auditLogs: [],
  };
}
