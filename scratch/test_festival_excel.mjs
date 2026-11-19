import * as XLSX from 'xlsx';

const settings = {
  gymName: 'R3 Fitness Studio',
  upiId: 'r3fitness@upi',
  templates: {
    pre_expiry: 'Pre-expiry test',
    overdue: 'Overdue test',
    birthday: 'Birthday test',
    festival_event: 'Happy Diwali {name}! ✨ Best wishes from R3 Fitness Studio!'
  }
};

const auditLogs = [
  {
    id: 'LOG-FEST-1',
    memberId: 'R3-1001',
    memberName: 'Pooja Hegde',
    phone: '+91 98200 11111',
    templateType: 'festival_event',
    timestamp: new Date().toISOString()
  }
];

const wb = XLSX.utils.book_new();
const settingsHeaders = [
  'Gym_Name', 'UPI_ID', 'Pre_Expiry_Template', 'Overdue_Template', 'Birthday_Template', 'Festival_Event_Template'
];
const settingsRows = [
  [settings.gymName, settings.upiId, settings.templates.pre_expiry, settings.templates.overdue, settings.templates.birthday, settings.templates.festival_event]
];
const wsSettings = XLSX.utils.aoa_to_sheet([settingsHeaders, ...settingsRows]);

const logHeaders = ['Log_ID', 'Member_ID', 'Member_Name', 'Phone', 'Template_Type', 'Sent_At'];
const logRows = auditLogs.map(l => [
  l.id, l.memberId, l.memberName, l.phone,
  l.templateType === 'festival_event' ? 'Festival / Event Wish' : 'Pre-Expiry',
  l.timestamp
]);
const wsLogs = XLSX.utils.aoa_to_sheet([logHeaders, ...logRows]);

XLSX.utils.book_append_sheet(wb, wsSettings, 'Settings');
XLSX.utils.book_append_sheet(wb, wsLogs, 'Reminder_Logs');

const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'buffer' });

// Parse back
const readWb = XLSX.read(buffer, { type: 'buffer' });
const parsedSettings = XLSX.utils.sheet_to_json(readWb.Sheets['Settings'])[0];
console.log('Parsed Festival Template:', parsedSettings['Festival_Event_Template']);

const parsedLogs = XLSX.utils.sheet_to_json(readWb.Sheets['Reminder_Logs'])[0];
console.log('Parsed Log Type:', parsedLogs['Template_Type']);

const templateRaw = String(parsedLogs['Template_Type']).toLowerCase();
const parsedType = templateRaw.includes('festival') || templateRaw.includes('event') ? 'festival_event' : 'pre_expiry';
console.log('Resolved Template Type:', parsedType);

if (
  parsedSettings['Festival_Event_Template'] === settings.templates.festival_event &&
  parsedType === 'festival_event'
) {
  console.log('EXCEL FESTIVAL ROUND-TRIP TEST PASSED!');
}

