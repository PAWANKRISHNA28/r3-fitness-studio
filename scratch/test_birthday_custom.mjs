import * as XLSX from 'xlsx';

// Test member data
const members = [
  {
    id: 'R3-1001',
    name: 'Aarav Sharma',
    phone: '+91 98200 12345',
    dob: '1998-11-14',
    planId: 'custom',
    planName: '6 Months Transformation',
    customDurationDays: 180,
    amount: 5500,
    startDate: '2026-11-01',
    endDate: '2027-04-30',
    lastPaymentDate: '2026-11-01',
    lastPaymentAmount: 5500,
  },
  {
    id: 'R3-1002',
    name: 'Sneha Rao',
    phone: '+91 98200 67890',
    dob: '2000-05-20',
    planId: 'month_1',
    planName: '1 Month (30 Days)',
    amount: 999,
    startDate: '2026-11-10',
    endDate: '2026-12-10',
    lastPaymentDate: '2026-11-10',
    lastPaymentAmount: 999,
  }
];

const auditLogs = [
  {
    id: 'LOG-1',
    memberId: 'R3-1001',
    memberName: 'Aarav Sharma',
    phone: '+91 98200 12345',
    templateType: 'birthday',
    amount: 0,
    upiId: '',
    message: 'Happy Birthday Aarav Sharma!',
    timestamp: new Date().toISOString()
  }
];

const settings = {
  gymName: 'R3 Fitness Studio',
  upiId: 'r3fitness@icici',
  templates: {
    pre_expiry: 'Pre expiry test',
    overdue: 'Overdue test',
    birthday: 'Happy Birthday {name} from R3 Fitness Studio!'
  }
};

// Build Excel
const wb = XLSX.utils.book_new();
const memberHeaders = [
  'Member_ID', 'Name', 'Phone', 'Date_of_Birth', 'Plan_Name', 'Fee_INR', 'Start_Date', 'Expiry_Date', 'Days_Remaining', 'Fee_Status'
];
const memberRows = members.map(m => [
  m.id, m.name, m.phone, m.dob || '', m.planName, m.amount, m.startDate, m.endDate, 30, 'Fees Paid / Active'
]);
const wsMembers = XLSX.utils.aoa_to_sheet([memberHeaders, ...memberRows]);

const logHeaders = ['Log_ID', 'Member_ID', 'Member_Name', 'Phone', 'Template_Type', 'Sent_At'];
const logRows = auditLogs.map(l => [
  l.id, l.memberId, l.memberName, l.phone, l.templateType === 'birthday' ? 'Birthday Wish' : 'Pre-Expiry', l.timestamp
]);
const wsLogs = XLSX.utils.aoa_to_sheet([logHeaders, ...logRows]);

const settingsHeaders = ['Gym_Name', 'UPI_ID', 'Pre_Expiry_Template', 'Overdue_Template', 'Birthday_Template'];
const settingsRows = [
  [settings.gymName, settings.upiId, settings.templates.pre_expiry, settings.templates.overdue, settings.templates.birthday]
];
const wsSettings = XLSX.utils.aoa_to_sheet([settingsHeaders, ...settingsRows]);

XLSX.utils.book_append_sheet(wb, wsMembers, 'Members');
XLSX.utils.book_append_sheet(wb, wsLogs, 'Reminder_Logs');
XLSX.utils.book_append_sheet(wb, wsSettings, 'Settings');

const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' });

// Parse back
const readWb = XLSX.read(buffer, { type: 'buffer' });
console.log('Sheets found:', readWb.SheetNames);

const parsedMembersRaw = XLSX.utils.sheet_to_json(readWb.Sheets['Members']);
console.log('Parsed member 0 DOB:', parsedMembersRaw[0]['Date_of_Birth'], 'Plan:', parsedMembersRaw[0]['Plan_Name']);

const parsedSettingsRaw = XLSX.utils.sheet_to_json(readWb.Sheets['Settings']);
console.log('Parsed Birthday Template:', parsedSettingsRaw[0]['Birthday_Template']);

const parsedLogsRaw = XLSX.utils.sheet_to_json(readWb.Sheets['Reminder_Logs']);
console.log('Parsed Log Template Type:', parsedLogsRaw[0]['Template_Type']);

// Test birthday detection
function isBirthdayToday(dobIso, referenceDate = new Date('2026-11-14')) {
  if (!dobIso) return false;
  const parts = dobIso.trim().split('-');
  if (parts.length < 2) return false;
  const month = parts.length === 3 ? parseInt(parts[1], 10) : parseInt(parts[0], 10);
  const day = parts.length === 3 ? parseInt(parts[2], 10) : parseInt(parts[1], 10);
  return month === (referenceDate.getMonth() + 1) && day === referenceDate.getDate();
}

console.log('Aarav isBirthdayToday on 2026-11-14:', isBirthdayToday('1998-11-14'));
console.log('Sneha isBirthdayToday on 2026-11-14:', isBirthdayToday('2000-05-20'));
if (isBirthdayToday('1998-11-14') && !isBirthdayToday('2000-05-20')) {
  console.log('ALL VERIFICATIONS PASSED SUCCESSFULLY!');
}

